-- ─────────────────────────────────────────────────────────────────────────────
-- Listas e Tier Lists: visibilidade a sério (privada / amigos / pública)
-- Corre isto UMA vez no Supabase: SQL Editor → New query → colar → Run.
-- É seguro voltar a correr (usa IF NOT EXISTS / DROP POLICY IF EXISTS).
--
-- ATENÇÃO — o que isto muda nas listas que já tens:
--   • Todas as Listas e Tier Lists EXISTENTES passam a "private" (só tu as vês).
--     Até hoje o campo existia mas ninguém o lia, e o valor por defeito era
--     "public" sem teres escolhido nada. Depois publicas as que quiseres.
--   • As novas nascem "private".
-- ─────────────────────────────────────────────────────────────────────────────

-- 1) Colunas -----------------------------------------------------------------
alter table public.collections add column if not exists visibility  text    not null default 'private';
alter table public.collections add column if not exists notify_feed boolean not null default true;
alter table public.collections add column if not exists updated_at  timestamptz;
alter table public.collections add column if not exists feed_at     timestamptz;  -- última vez que o feed foi avisado
alter table public.collections add column if not exists feed_added  integer not null default 0; -- itens novos desde esse aviso
alter table public.collections add column if not exists published_at timestamptz;             -- quando deixou de ser privada

alter table public.tierlists add column if not exists visibility  text    not null default 'private';
alter table public.tierlists add column if not exists notify_feed boolean not null default true;
alter table public.tierlists add column if not exists updated_at  timestamptz;
alter table public.tierlists add column if not exists published_at timestamptz;

-- Só aceita estes três valores
alter table public.collections drop constraint if exists collections_visibility_chk;
alter table public.collections add  constraint collections_visibility_chk check (visibility in ('private','friends','public'));
alter table public.tierlists   drop constraint if exists tierlists_visibility_chk;
alter table public.tierlists   add  constraint tierlists_visibility_chk   check (visibility in ('private','friends','public'));

-- 2) Tudo o que já existe fica privado (ver aviso no topo) --------------------
update public.collections set visibility = 'private';
update public.tierlists   set visibility = 'private';

-- 3) Quem é amigo de quem (para as regras abaixo) -----------------------------
create or replace function public.is_friend_of(owner uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.friendships f
    where f.status = 'accepted'
      and ((f.requester_id = auth.uid() and f.addressee_id = owner)
        or (f.addressee_id = auth.uid() and f.requester_id = owner))
  );
$$;

-- 4) Regras de leitura (RLS) --------------------------------------------------
alter table public.collections enable row level security;
alter table public.tierlists   enable row level security;

drop policy if exists "collections_read" on public.collections;
create policy "collections_read" on public.collections for select using (
  user_id = auth.uid()
  or visibility = 'public'
  or (visibility = 'friends' and public.is_friend_of(user_id))
);

drop policy if exists "tierlists_read" on public.tierlists;
create policy "tierlists_read" on public.tierlists for select using (
  user_id = auth.uid()
  or visibility = 'public'
  or (visibility = 'friends' and public.is_friend_of(user_id))
);

-- Escrita: só o dono (se já tinhas estas regras, isto apenas as repõe iguais)
drop policy if exists "collections_insert" on public.collections;
create policy "collections_insert" on public.collections for insert with check (user_id = auth.uid());
drop policy if exists "collections_update" on public.collections;
create policy "collections_update" on public.collections for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "collections_delete" on public.collections;
create policy "collections_delete" on public.collections for delete using (user_id = auth.uid());

drop policy if exists "tierlists_insert" on public.tierlists;
create policy "tierlists_insert" on public.tierlists for insert with check (user_id = auth.uid());
drop policy if exists "tierlists_update" on public.tierlists;
create policy "tierlists_update" on public.tierlists for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "tierlists_delete" on public.tierlists;
create policy "tierlists_delete" on public.tierlists for delete using (user_id = auth.uid());

-- 5) Índices para a Home e o feed ---------------------------------------------
create index if not exists collections_user_vis_idx on public.collections (user_id, visibility, created_at desc);
create index if not exists tierlists_user_vis_idx   on public.tierlists   (user_id, visibility, created_at desc);

-- 6) Verificação -------------------------------------------------------------
-- Mostra TODAS as regras que existem nestas duas tabelas. As regras de leitura
-- somam-se (basta uma deixar passar). Se vires aqui outra regra de "select" com
-- using = true (ou parecida), é ela que deixa toda a gente ver tudo: apaga-a com
--   drop policy "<nome>" on public.<tabela>;
select tablename, policyname, cmd, qual
from pg_policies
where schemaname = 'public' and tablename in ('collections','tierlists')
order by tablename, cmd, policyname;
