-- ─────────────────────────────────────────────────────────────────────────────
-- Likes · listas, tier lists e reviews numa só tabela
--
-- Corre no Supabase → SQL Editor, um bloco de cada vez. Todos são seguros de repetir.
-- Não apaga as tabelas antigas (collection_likes / tierlist_likes): copia os likes que já existem.
--
-- Porque é que os likes não funcionavam: o contador era atualizado pelo cliente numa lista que
-- é de OUTRA pessoa (a regra só deixa o dono alterar) e a chamada estava mal escrita. Agora o
-- cliente só insere/apaga em `likes` e é um gatilho da base de dados que atualiza o contador.
-- ─────────────────────────────────────────────────────────────────────────────

-- 1) Tabela dos likes (um por pessoa e por alvo)
create table if not exists public.likes (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind        text not null check (kind in ('collection', 'tierlist', 'review')),
  target_id   text not null,            -- lista/tier list: o id; review: "<id do dono>:<id do item>"
  owner_id    uuid,                     -- dono do alvo (para reviews)
  created_at  timestamptz not null default now(),
  unique (user_id, kind, target_id)
);
create index if not exists likes_target_idx on public.likes (kind, target_id);

alter table public.likes enable row level security;
drop policy if exists "likes_select_own" on public.likes;
drop policy if exists "likes_insert_own" on public.likes;
drop policy if exists "likes_delete_own" on public.likes;
create policy "likes_select_own" on public.likes for select using (user_id = auth.uid());
create policy "likes_insert_own" on public.likes for insert with check (user_id = auth.uid());
create policy "likes_delete_own" on public.likes for delete using (user_id = auth.uid());

-- 2) Contadores nas listas e tier lists (colunas que a app já lê)
alter table public.collections add column if not exists likes_count integer not null default 0;
alter table public.tierlists   add column if not exists likes_count integer not null default 0;

-- 3) Gatilho: ao dar/tirar um like, atualiza o contador (corre com permissões da base de dados,
--    por isso funciona em listas de outras pessoas)
create or replace function public.sync_like_count() returns trigger
language plpgsql security definer set search_path = public as $$
declare k text; t text;
begin
  k := coalesce(new.kind, old.kind);
  t := coalesce(new.target_id, old.target_id);
  if k = 'tierlist' then
    update public.tierlists set likes_count = (select count(*) from public.likes where kind = 'tierlist' and target_id = t) where id::text = t;
  elsif k = 'collection' then
    update public.collections set likes_count = (select count(*) from public.likes where kind = 'collection' and target_id = t) where id::text = t;
  end if;
  return null;
end $$;

drop trigger if exists likes_sync_count on public.likes;
create trigger likes_sync_count after insert or delete on public.likes
  for each row execute function public.sync_like_count();

-- 4) Contagem por alvo (não expõe quem deu like). Usada nas reviews.
create or replace function public.like_counts(p_kind text, p_ids text[])
returns table (target_id text, n bigint)
language sql stable security definer set search_path = public as $$
  select l.target_id, count(*) as n
  from public.likes l
  where l.kind = p_kind and l.target_id = any(p_ids)
  group by l.target_id
$$;
revoke all on function public.like_counts(text, text[]) from public;
grant execute on function public.like_counts(text, text[]) to authenticated;

-- 5) Copiar os likes que já existiam nas tabelas antigas (se existirem)
do $$
begin
  if to_regclass('public.tierlist_likes') is not null then
    insert into public.likes (user_id, kind, target_id)
      select user_id, 'tierlist', tierlist_id::text from public.tierlist_likes
      on conflict do nothing;
  end if;
  if to_regclass('public.collection_likes') is not null then
    insert into public.likes (user_id, kind, target_id)
      select user_id, 'collection', collection_id::text from public.collection_likes
      on conflict do nothing;
  end if;
end $$;

-- 6) Acertar os contadores com os likes reais
update public.tierlists t set likes_count = (select count(*) from public.likes l where l.kind = 'tierlist' and l.target_id = t.id::text);
update public.collections c set likes_count = (select count(*) from public.likes l where l.kind = 'collection' and l.target_id = c.id::text);

-- 7) (só leitura) Conferir
select kind, count(*) as likes from public.likes group by kind;
