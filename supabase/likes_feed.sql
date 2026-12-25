-- ─────────────────────────────────────────────────────────────────────────────
-- Likes no feed · saber quem gostou das TUAS listas, tier lists e reviews
--
-- Cada pessoa continua sem ver os likes que os outros dão a outras coisas. Esta regra só deixa
-- o DONO de uma lista, tier list ou review ver os likes que ela recebeu. Seguro de repetir.
-- (Se já tinhas corrido a primeira versão deste ficheiro, o primeiro comando remove-a.)
-- ─────────────────────────────────────────────────────────────────────────────

drop policy if exists "likes_select_amigos" on public.likes;
drop policy if exists "likes_select_do_dono" on public.likes;

create policy "likes_select_do_dono" on public.likes
  for select
  using (
    user_id = auth.uid()                                   -- os teus likes
    or (kind = 'review' and owner_id = auth.uid())         -- likes nas tuas reviews
    or (kind = 'collection' and exists (select 1 from public.collections c where c.id::text = likes.target_id and c.user_id = auth.uid()))
    or (kind = 'tierlist'   and exists (select 1 from public.tierlists   t where t.id::text = likes.target_id and t.user_id = auth.uid()))
  );

-- (só leitura) Conferir: deve listar «likes_select_do_dono» e «likes_select_own»
select policyname, cmd from pg_policies where schemaname = 'public' and tablename = 'likes';
