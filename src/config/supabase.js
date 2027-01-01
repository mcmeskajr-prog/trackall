import { createClient } from '@supabase/supabase-js';
import { withoutPrivateNote } from '../lib/reviews';
import { expandFriendRevisions } from '../lib/revisions';
import { tr } from '../translations';

// ─── Supabase Config ─────────────────────────────────────────────────────────
const SUPABASE_URL = 'https://kgclapivcpjqxbtomaue.supabase.co';
const SUPABASE_KEY = 'sb_publishable_YhoOLoNbQda5iWgCUjLPvQ_HoO4uZ4B';
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// ─── Auth State Persistence ──────────────────────────────────────────────────
// Link de «esqueci-me da palavra-passe»: o Supabase volta à app com type=recovery no endereço e abre uma sessão.
// Guardamos já (antes de ele limpar o endereço) que há uma recuperação a meio, e também no localStorage:
// assim outro separador aberto a seguir não entra na conta sem a nova palavra-passe estar escolhida.
const RECOVERY_KEY = 'trackall_recovery';
const RECOVERY_MAX_MS = 60 * 60 * 1000; // uma ligação esquecida a meio deixa de bloquear ao fim de 1 h
const readRecoveryFlag = () => {
  try { const t = Number(localStorage.getItem(RECOVERY_KEY)); return !!t && Date.now() - t < RECOVERY_MAX_MS; } catch { return false; }
};
let recoveryPending = false;
try {
  recoveryPending = /[#&?]type=recovery/.test(window.location.hash + window.location.search);
  if (recoveryPending) localStorage.setItem(RECOVERY_KEY, String(Date.now()));
} catch {}

supabase.auth.onAuthStateChange((event, session) => {
  if (event === 'PASSWORD_RECOVERY') {
    recoveryPending = true;
    try { localStorage.setItem(RECOVERY_KEY, String(Date.now())); } catch {}
    try { window.dispatchEvent(new CustomEvent('trackall-recovery')); } catch {}
  }
  if (session) {
    localStorage.setItem('supabase.auth.token', JSON.stringify(session));
  } else {
    localStorage.removeItem('supabase.auth.token');
  }
});

// ─── Wrapper ─────────────────────────────────────────────────────────────────
// Só as colunas que o perfil de um amigo precisa (nunca `select *`: ver profile_private)
const FRIEND_PROFILE_COLS = 'id, name, bio, avatar, banner, accent, username, favorites, bg_color, bg_image, bg_overlay, bg_blur, bg_parallax, bg_separate_devices, bg_color_mobile, hide_banner_mobile, panel_bg, panel_opacity, sidebar_color';

const supa = {
  _user: null,

  // O código de convite vai nos metadados: o trigger `enforce_invite` (auth.users) valida e consome-o no servidor.
  // Nome de utilizador livre? (função pública do Supabase, ver docs/supabase_username_signup.sql). Se a função não existir não bloqueia o registo.
  async usernameAvailable(username) {
    try {
      const { data, error } = await supabase.rpc('username_available', { u: username });
      if (error) return true;
      return data !== false;
    } catch { return true; }
  },

  async signUp(email, password, inviteCode = "", username = "") {
    const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { invite_code: inviteCode, username: username || undefined } } });
    if (error) {
      // O Supabase esconde a mensagem do trigger atrás de "Database error saving new user"
      if (/database error/i.test(error.message)) throw new Error(tr("Código de convite inválido ou já utilizado.", "Invalid or already used invite code."));
      throw new Error(error.message);
    }
    supa._user = data.user;
    return data;
  },

  async signIn(email, password) {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw new Error(error.message);
    supa._user = data.user;
    // Rede de segurança: se o perfil ainda não tem username, aplica o escolhido no registo (guardado nos metadados da conta)
    try {
      const un = String(data.user?.user_metadata?.username || "").trim().toLowerCase();
      if (un) await supabase.from('profiles').update({ username: un }).eq('id', data.user.id).or('username.is.null,username.eq.');
    } catch { /* sem efeito: o trigger do Supabase já deve ter guardado */ }
    return data;
  },

  // Envia o email com a ligação para escolher uma nova palavra-passe. Não revela se o email existe.
  async resetPassword(email) {
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
    if (error && /rate limit|too many|seconds/i.test(error.message)) throw new Error(error.message);
    // qualquer outro erro é ignorado de propósito: a resposta é igual exista a conta ou não
  },

  isRecovery() { return recoveryPending || readRecoveryFlag(); },
  clearRecovery() { recoveryPending = false; try { localStorage.removeItem(RECOVERY_KEY); } catch {} },
  // Desistir a meio: termina a sessão temporária deste dispositivo e volta ao ecrã de entrar.
  async cancelRecovery() {
    supa.clearRecovery();
    try { await supabase.auth.signOut({ scope: 'local' }); } catch {}
  },

  // Só funciona com a sessão temporária que o link do email abre.
  async updatePassword(password) {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw new Error(error.message);
  },

  async signOut() {
    // scope "local": termina só a sessão deste dispositivo (por defeito o Supabase termina em todos, ex.: o telemóvel)
    await supabase.auth.signOut({ scope: "local" });
    supa._user = null;
  },

  async getSession() {
    const { data } = await supabase.auth.getSession();
    if (data?.session?.user) {
      supa._user = data.session.user;
      return data.session.user;
    }
    return null;
  },

  // Campos privados (chaves/URLs pessoais) vivem em `profile_private` (RLS: só o próprio). `profiles` é legível por outros utilizadores.
  async getProfile(userId) {
    const [{ data }, { data: priv }] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', userId).single(),
      supabase.from('profile_private').select('tmdb_key, worker_url, drive_client_id').eq('id', userId).maybeSingle(),
    ]);
    return data ? { ...data, ...(priv || {}) } : data;
  },

  async upsertProfile(userId, profileData) {
    const PRIVATE = ['tmdb_key', 'worker_url', 'drive_client_id'];
    const pub = {}, priv = {};
    Object.keys(profileData || {}).forEach(k => { (PRIVATE.includes(k) ? priv : pub)[k] = profileData[k]; });
    if (Object.keys(priv).length) {
      const { error } = await supabase.from('profile_private').upsert({ id: userId, ...priv, updated_at: new Date().toISOString() });
      if (error) throw error;
    }
    if (Object.keys(pub).length) {
      const { data, error } = await supabase.from('profiles')
        .update({ ...pub, updated_at: new Date().toISOString() }).eq('id', userId).select('id');
      if (error) throw error;
      if (!data || data.length === 0) throw new Error(tr("Perfil não encontrado ou sem permissão para atualizar", "Profile not found or no permission to update"));
    }
  },

  async getLibrary(userId) {
    const { data, error } = await supabase.from('library').select('media_id, data').eq('user_id', userId);
    if (error) { console.error('getLibrary error:', error); return {}; }
    const lib = {};
    (data || []).forEach(row => {
      if (row.media_id && !row.media_id.startsWith('__') && row.data) {
        lib[row.media_id] = { ...row.data, id: row.media_id };
      }
    });
    return lib;
  },

  async upsertLibraryItem(userId, mediaId, mediaData) {
    // A nota privada nunca vai dentro do item (os amigos leem os itens): vai para a linha "__notes__"
    if (!String(mediaId).startsWith('__')) mediaData = withoutPrivateNote(mediaData);
    const row = { user_id: userId, media_id: mediaId, data: mediaData, updated_at: new Date().toISOString() };
    // 1.º tentativa: upsert por (user_id, media_id)
    const first = await supabase.from('library').upsert(row, { onConflict: 'user_id,media_id' });
    if (!first.error) return;
    console.warn('[TrackAll] upsert falhou, a tentar update/insert:', first.error.message || first.error);
    // Plano B (não depende de constraints): atualiza a linha; se não existir, insere
    const upd = await supabase.from('library').update({ data: mediaData, updated_at: row.updated_at }).eq('user_id', userId).eq('media_id', mediaId).select('media_id');
    if (upd.error) throw upd.error;
    if (!upd.data || upd.data.length === 0) {
      const ins = await supabase.from('library').insert(row);
      if (ins.error) throw ins.error;
    }
  },

  async deleteLibraryItem(userId, mediaId) {
    const { error } = await supabase.from('library').delete().eq('user_id', userId).eq('media_id', mediaId);
    if (error) throw error;
  },

  async updateFavorites(userId, favorites) {
    await supabase.from('profiles').update({ favorites }).eq('id', userId);
  },

  // ── Amigos ─────────────────────────────────────────────────────────────────
  // Tabela única: friendships { id, requester_id, addressee_id, status: 'pending'|'accepted'|'declined' }.
  // (As antigas funções em 'friend_requests' escreviam numa tabela que nada lia — pedidos nunca apareciam.)
  // Perfil "leve" de uma pessoa (sem imagens de fundo): é o que as listas e o feed precisam.
  async _lightProfiles(ids) {
    const uniq = [...new Set((ids || []).filter(Boolean))];
    if (!uniq.length) return {};
    let { data, error } = await supabase.from('profiles').select('id, username, name, avatar, accent').in('id', uniq);
    if (error) { // coluna em falta? tenta o mínimo
      console.warn('profiles (leve) falhou, a tentar o mínimo:', error.message);
      ({ data } = await supabase.from('profiles').select('id, username, name, avatar').in('id', uniq));
    }
    const map = {};
    (data || []).forEach(p => { map[p.id] = p; });
    return map;
  },

  async searchUsers(query) {
    const q = String(query || '').trim().replace(/[%,()]/g, ' ');
    if (!q) return [];
    const { data, error } = await supabase.from('profiles').select('id, username, name, avatar, accent')
      .or(`username.ilike.%${q}%,name.ilike.%${q}%`).limit(12);
    if (error) { console.error('searchUsers error:', error); throw new Error(error.message); }
    return data || [];
  },

  async sendFriendRequest(fromUserId, toUserId) {
    const { error } = await supabase.from('friendships').insert({ requester_id: fromUserId, addressee_id: toUserId, status: 'pending' });
    if (error) throw new Error(error.message);
  },

  async acceptFriendRequest(requestId) {
    const { error } = await supabase.from('friendships').update({ status: 'accepted' }).eq('id', requestId);
    if (error) throw new Error(error.message);
  },

  async declineFriendRequest(requestId) {
    // recusar = apagar a linha (assim a pessoa pode voltar a pedir mais tarde)
    const { error } = await supabase.from('friendships').delete().eq('id', requestId);
    if (error) throw new Error(error.message);
  },

  async removeFriend(userId, friendId) {
    const { error } = await supabase.from('friendships').delete().or(`and(requester_id.eq.${userId},addressee_id.eq.${friendId}),and(requester_id.eq.${friendId},addressee_id.eq.${userId})`);
    if (error) throw new Error(error.message);
  },

  // Devolve as linhas de friendships já com { requester, addressee } (perfis leves) — mesma forma que o FriendsView espera.
  async getFriendships(userId) {
    const { data, error } = await supabase.from('friendships').select('*').or(`requester_id.eq.${userId},addressee_id.eq.${userId}`);
    if (error) { console.error('getFriendships error:', error); throw new Error(error.message); }
    const rows = data || [];
    const profs = await supa._lightProfiles(rows.flatMap(r => [r.requester_id, r.addressee_id]));
    return rows.map(r => ({
      ...r,
      requester: profs[r.requester_id] || { id: r.requester_id },
      addressee: profs[r.addressee_id] || { id: r.addressee_id },
    }));
  },

  // Biblioteca de um amigo no MESMO formato da nossa: { [media_id]: item }. Nunca o array de linhas cru,
  // e sem as linhas especiais (ids que começam por "__").
  async getFriendLibrary(friendId) {
    const { data, error } = await supabase.from('library').select('media_id, data').eq('user_id', friendId);
    if (error) { console.error('getFriendLibrary error:', error); throw new Error(error.message); }
    const lib = {};
    (data || []).forEach(row => { if (row.media_id && !row.media_id.startsWith('__') && row.data) lib[row.media_id] = { ...withoutPrivateNote(row.data), id: row.media_id }; });
    return lib;
  },

  // Hall of Fame de um amigo: { hall: [], featured: item|null } (linha especial "__hall_of_fame__")
  async getFriendHall(friendId) {
    const { data } = await supabase.from('library').select('data').eq('user_id', friendId).eq('media_id', '__hall_of_fame__').maybeSingle();
    const d = data?.data || {};
    return { hall: Array.isArray(d.hall) ? d.hall : [], featured: d.featured || null, layout: d.layout === 'classic' ? 'classic' : null, chars: Array.isArray(d.chars) ? d.chars : [] };
  },

  async getFriendProfile(friendId) {
    const { data, error } = await supabase.from('profiles').select(FRIEND_PROFILE_COLS).eq('id', friendId).maybeSingle();
    if (error) { console.error('getFriendProfile error:', error); throw new Error(error.message); }
    return data;
  },

  // Tudo o que o perfil de um amigo precisa, em paralelo
  async getFriendData(friendId) {
    const [profile, library, hallRow] = await Promise.all([
      supa.getFriendProfile(friendId),
      supa.getFriendLibrary(friendId),
      supa.getFriendHall(friendId).catch(() => ({ hall: [], featured: null, layout: null })),
    ]);
    const hall = hallRow.hall.length ? hallRow.hall : (Array.isArray(profile?.hall_of_fame) ? profile.hall_of_fame : []);
    return { profile, library, hall, featured: hallRow.featured, layout: hallRow.layout || null, chars: hallRow.chars || [] };
  },

  // Atividade recente de vários amigos numa só consulta (só campos leves, só "completo"/"assistindo",
  // mais recentes primeiro). Se o servidor não aceitar a ordenação/filtro por JSON, faz um fallback simples.
  async getFriendsActivity(friendIds, limit = 150) {
    const ids = [...new Set(friendIds || [])];
    if (!ids.length) return [];
    const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
    const clean = (r) => ({
      id: r.media_id, userId: r.user_id, title: r.title || '', type: r.type || '',
      cover: r.cover || null, thumbnailUrl: r.thumb || null,
      customCover: r.customCover && !String(r.customCover).startsWith('data:') ? r.customCover : null,
      userStatus: r.userStatus || '', userRating: num(r.userRating), addedAt: num(r.addedAt),
      hasReview: !!(r.review && String(r.review).trim()),
      review: String(r.review || '').trim().slice(0, 600), reviewAt: num(r.reviewAt),
      revisions: Array.isArray(r.revisions) ? r.revisions : [],
    });
    const cols = "media_id, user_id, title:data->>title, type:data->>type, cover:data->>cover, thumb:data->>thumbnailUrl, customCover:data->>customCover, userStatus:data->>userStatus, userRating:data->>userRating, addedAt:data->>addedAt, review:data->>review, reviewAt:data->>reviewAt, revisions:data->revisions";
    let { data, error } = await supabase.from('library').select(cols)
      .in('user_id', ids).neq('media_id', '__hall_of_fame__')
      .in('data->>userStatus', ['completo', 'assistindo'])
      .not('data->>addedAt', 'is', null)
      .order('data->>addedAt', { ascending: false, nullsFirst: false }).limit(limit);
    if (error) {
      console.warn('getFriendsActivity: consulta otimizada falhou, a usar fallback —', error.message);
      const res = await supabase.from('library').select(cols).in('user_id', ids).neq('media_id', '__hall_of_fame__').limit(1500);
      if (res.error) throw new Error(res.error.message);
      data = (res.data || []).filter(r => r.userStatus === 'completo' || r.userStatus === 'assistindo');
    }
    // «Completar outra vez»: um título antigo que um amigo voltou a completar não está entre os mais recentes por addedAt, por isso vai-se buscar à parte
    let again = [];
    if (!error) {
      const rv = await supabase.from('library').select(cols).in('user_id', ids).neq('media_id', '__hall_of_fame__')
        .eq('data->>userStatus', 'completo').not('data->revisions', 'is', null).limit(100);
      if (!rv.error) again = rv.data || [];
    }
    const seen = new Set();
    const rows = [...(data || []), ...again].filter(r => { const k = r.user_id + '|' + r.media_id; return seen.has(k) ? false : (seen.add(k), true); });
    return expandFriendRevisions(rows.map(clean).filter(i => i.addedAt && i.title)).sort((a, b) => b.addedAt - a.addedAt).slice(0, limit);
  },

  // Reviews partilhadas dos amigos (de qualquer estado), mais recentes primeiro
  async getFriendsReviews(friendIds, limit = 40) {
    const ids = [...new Set(friendIds || [])];
    if (!ids.length) return [];
    const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
    const cols = "media_id, user_id, title:data->>title, type:data->>type, cover:data->>cover, thumb:data->>thumbnailUrl, customCover:data->>customCover, userRating:data->>userRating, addedAt:data->>addedAt, review:data->>review, reviewAt:data->>reviewAt";
    let { data, error } = await supabase.from('library').select(cols).in('user_id', ids)
      .not('media_id', 'like', '\\_\\_%').not('data->>review', 'is', null).neq('data->>review', '')
      .order('data->>reviewAt', { ascending: false, nullsFirst: false }).limit(limit);
    if (error) {
      console.warn('getFriendsReviews: consulta otimizada falhou, a usar fallback —', error.message);
      const res = await supabase.from('library').select(cols).in('user_id', ids).limit(1500);
      if (res.error) { console.warn('getFriendsReviews:', res.error.message); return []; }
      data = (res.data || []).filter(r => r.review && String(r.review).trim() && !String(r.media_id).startsWith('__'));
    }
    return (data || []).map(r => ({
      id: r.media_id, userId: r.user_id, title: r.title || '', type: r.type || '',
      cover: r.cover || null, thumbnailUrl: r.thumb || null,
      customCover: r.customCover && !String(r.customCover).startsWith('data:') ? r.customCover : null,
      userRating: num(r.userRating), addedAt: num(r.addedAt),
      review: String(r.review || '').trim().slice(0, 600), reviewAt: num(r.reviewAt) || num(r.addedAt),
    })).filter(i => i.title && i.review && i.reviewAt).sort((a, b) => b.reviewAt - a.reviewAt).slice(0, limit);
  },

  // Amigos que têm este item: estado, nota e review partilhada (nunca a nota privada). Uma só consulta.
  async getFriendsItemInfo(friendIds, mediaId) {
    const ids = [...new Set(friendIds || [])];
    if (!ids.length || !mediaId) return [];
    const { data, error } = await supabase.from('library')
      .select('user_id, userStatus:data->>userStatus, userRating:data->>userRating, review:data->>review, addedAt:data->>addedAt')
      .eq('media_id', mediaId).in('user_id', ids);
    if (error) { console.warn('getFriendsItemInfo:', error.message); return []; }
    const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
    return (data || []).map(r => ({ userId: r.user_id, userStatus: r.userStatus || '', userRating: num(r.userRating), review: (r.review || '').trim(), addedAt: num(r.addedAt) }))
      .sort((a, b) => (b.review ? 1 : 0) - (a.review ? 1 : 0) || b.addedAt - a.addedAt);
  },

  async getPopularTierlists() {
    const { data } = await supabase.from('tierlists').select('*').order('likes_count', { ascending: false }).limit(20);
    return data;
  },

  async getUserTierlists(userId) {
    const { data } = await supabase.from('tierlists').select('*').eq('user_id', userId).order('created_at', { ascending: false });
    return data;
  },

  // Aceita (userId, { title, tiers, visibility… }) ou a forma antiga (userId, title, tiers, extra).
  async createTierlist(userId, a, tiers, extra) {
    const body = typeof a === 'string' ? { title: a, tiers, ...(extra || {}) } : a;
    const { data } = await supabase.from('tierlists').insert({ user_id: userId, ...body, created_at: new Date().toISOString() }).select().single();
    return data;
  },

  async updateTierlist(tierlistId, a, tiers, extra) {
    const body = typeof a === 'string' ? { title: a, tiers, ...(extra || {}) } : a;
    await supabase.from('tierlists').update({ ...body, updated_at: new Date().toISOString() }).eq('id', tierlistId);
  },

  // Listas e tier lists que um amigo (ou qualquer pessoa) deixa ver ao utilizador atual.
  // As regras do Supabase (RLS) também filtram; aqui pedimos só o que interessa e escondemos as privadas.
  async getVisibleLists(userId) {
    const [c, t] = await Promise.all([
      supabase.from('collections').select('*').eq('user_id', userId).in('visibility', ['public', 'friends']).order('created_at', { ascending: false }),
      supabase.from('tierlists').select('*').eq('user_id', userId).in('visibility', ['public', 'friends']).order('created_at', { ascending: false }),
    ]);
    return { collections: c.data || [], tierlists: t.data || [] };
  },

  // Para a Home e o feed: o que os amigos criaram ou mudaram, do mais recente para o mais antigo.
  async getFriendsLists(friendIds, limit = 40) {
    const ids = [...new Set(friendIds || [])];
    if (!ids.length) return [];
    const [c, t] = await Promise.all([
      supabase.from('collections').select('*').in('user_id', ids).in('visibility', ['public', 'friends']).order('created_at', { ascending: false }).limit(limit),
      supabase.from('tierlists').select('*').in('user_id', ids).in('visibility', ['public', 'friends']).order('created_at', { ascending: false }).limit(limit),
    ]);
    const rows = [
      ...(c.data || []).map(r => ({ ...r, kind: 'list' })),
      ...(t.data || []).map(r => ({ ...r, kind: 'tier' })),
    ];
    const when = (r) => new Date(r.updated_at || r.created_at || 0).getTime();
    return rows.sort((a, b) => when(b) - when(a)).slice(0, limit);
  },

  async deleteTierlist(tierlistId) {
    await supabase.from('tierlists').delete().eq('id', tierlistId);
  },

  // ─── Likes (tabela única `likes`: listas, tier lists e reviews) ───
  // Devolve true (ficou com like), false (tirou o like) ou null (erro: nada mudou).
  async toggleLike(userId, kind, targetId, ownerId = null) {
    const tid = String(targetId);
    const { data: existing, error: e1 } = await supabase.from('likes').select('id').eq('user_id', userId).eq('kind', kind).eq('target_id', tid).maybeSingle();
    if (e1) { console.warn('toggleLike:', e1.message); return null; }
    if (existing) {
      const { error } = await supabase.from('likes').delete().eq('id', existing.id);
      if (error) { console.warn('toggleLike:', error.message); return null; }
      return false;
    }
    const { error } = await supabase.from('likes').insert({ user_id: userId, kind, target_id: tid, owner_id: ownerId });
    if (error && error.code !== '23505') { console.warn('toggleLike:', error.message); return null; }
    return true;
  },

  // Ids (texto) dos alvos a que o utilizador deu like
  async getMyLikes(userId, kind) {
    const { data, error } = await supabase.from('likes').select('target_id').eq('user_id', userId).eq('kind', kind);
    if (error) { console.warn('getMyLikes:', error.message); return []; }
    return (data || []).map(r => r.target_id);
  },

  // { alvo: nº de likes } para uma lista de alvos (função SQL, não expõe quem deu like)
  async getLikeCounts(kind, ids) {
    const list = [...new Set((ids || []).map(String))];
    if (!list.length) return {};
    const { data, error } = await supabase.rpc('like_counts', { p_kind: kind, p_ids: list });
    if (error) { console.warn('getLikeCounts:', error.message); return {}; }
    const out = {};
    (data || []).forEach(r => { out[r.target_id] = Number(r.n) || 0; });
    return out;
  },

  // ─── Feed: quem gostou das TUAS listas, tier lists e reviews ───
  // A regra da base de dados só deixa o dono ver estes likes. Devolve eventos com o alvo resolvido e o perfil de quem deu like.
  async getLikesOnMine(userId, limit = 20) {
    if (!userId) return [];
    const { data: likes, error } = await supabase.from('likes').select('user_id, kind, target_id, created_at')
      .neq('user_id', userId).order('created_at', { ascending: false }).limit(limit);
    if (error) { console.warn('getLikesOnMine:', error.message); return []; }
    const rows = likes || [];
    if (!rows.length) return [];
    const idsOf = (k) => [...new Set(rows.filter(r => r.kind === k).map(r => r.target_id))];
    const mediaIds = [...new Set(rows.filter(r => r.kind === 'review').map(r => r.target_id.slice(r.target_id.indexOf(':') + 1)))];
    const [cols, tiers, revRows, profs] = await Promise.all([
      idsOf('collection').length ? supabase.from('collections').select('*').in('id', idsOf('collection')).eq('user_id', userId) : { data: [] },
      idsOf('tierlist').length ? supabase.from('tierlists').select('*').in('id', idsOf('tierlist')).eq('user_id', userId) : { data: [] },
      mediaIds.length ? supabase.from('library').select('media_id, title:data->>title, type:data->>type, cover:data->>cover, thumb:data->>thumbnailUrl, customCover:data->>customCover, rating:data->>userRating, review:data->>review').eq('user_id', userId).in('media_id', mediaIds) : { data: [] },
      supa._lightProfiles(rows.map(r => r.user_id)),
    ]);
    const colBy = Object.fromEntries((cols.data || []).map(r => [String(r.id), { ...r, kind: 'list' }]));
    const tierBy = Object.fromEntries((tiers.data || []).map(r => [String(r.id), { ...r, kind: 'tier' }]));
    const revBy = Object.fromEntries((revRows.data || []).map(r => [`${userId}:${r.media_id}`, r]));
    const out = [];
    rows.forEach(l => {
      const at = Date.parse(l.created_at) || 0;
      const by = l.user_id, who = profs[by] || { id: by };
      if (l.kind === 'collection' && colBy[l.target_id]) out.push({ by, who, at, kind: 'list', row: colBy[l.target_id] });
      else if (l.kind === 'tierlist' && tierBy[l.target_id]) out.push({ by, who, at, kind: 'tier', row: tierBy[l.target_id] });
      else if (l.kind === 'review' && revBy[l.target_id]) {
        const r = revBy[l.target_id];
        if (!String(r.review || '').trim()) return;
        out.push({ by, who, at, kind: 'review', item: { id: r.media_id, title: r.title || '', type: r.type || '', cover: r.cover || null, thumbnailUrl: r.thumb || null, customCover: r.customCover && !String(r.customCover).startsWith('data:') ? r.customCover : null } });
      }
    });
    return out;
  },

  async toggleTierlistLike(userId, tierlistId) { return this.toggleLike(userId, 'tierlist', tierlistId); },
  async getUserLikes(userId) { return this.getMyLikes(userId, 'tierlist'); },

  async getUserCollections(userId) {
    const { data } = await supabase.from('collections').select('*').eq('user_id', userId).order('created_at', { ascending: false });
    return data;
  },

  async createCollection(userId, collectionData) {
    const { data } = await supabase.from('collections').insert({ user_id: userId, ...collectionData, created_at: new Date().toISOString() }).select().single();
    return data;
  },

  async updateCollection(collectionId, collectionData) {
    await supabase.from('collections').update({ ...collectionData, updated_at: new Date().toISOString() }).eq('id', collectionId);
  },

  async deleteCollection(collectionId) {
    await supabase.from('collections').delete().eq('id', collectionId);
  },

  async toggleCollectionLike(userId, collectionId) { return this.toggleLike(userId, 'collection', collectionId); },
  async getUserCollectionLikes(userId) { return this.getMyLikes(userId, 'collection'); },

  // Envia uma imagem (Blob) para o Storage e devolve o URL público curto,
  // em vez de guardarmos a imagem toda como texto base64 na base de dados
  // (isso é o que fazia o guardar do banner/avatar encravar).
  async uploadImage(userId, blob, filename) {
    const path = `${userId}/${filename}`;
    if (!blob || blob.size > 5 * 1024 * 1024) throw new Error(tr("Imagem demasiado grande (máx. 5 MB)", "Image too large (max 5 MB)"));
    if (blob.type && !/^image\/(jpeg|png|webp|gif)$/.test(blob.type)) throw new Error(tr("Formato de imagem não suportado", "Unsupported image format"));
    const { error } = await supabase.storage.from('profile-images').upload(path, blob, {
      upsert: true,
      contentType: blob.type || 'image/jpeg',
    });
    if (error) throw new Error(error.message);
    const { data } = supabase.storage.from('profile-images').getPublicUrl(path);
    return data.publicUrl;
  }
};

export { supabase, supa };