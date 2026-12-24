-- ─────────────────────────────────────────────────────────────────────────────
-- Likes no feed · deixar os amigos verem aos que deste like
--
-- Hoje cada pessoa só vê os seus próprios likes. Para o feed dizer «o Fulano gostou de…»
-- é preciso que os AMIGOS ACEITES possam ler as linhas de `likes` uns dos outros.
-- Quem não é amigo continua sem ver nada. Seguro de repetir.
-- ─────────────────────────────────────────────────────────────────────────────

drop policy if exists "likes_select_amigos" on public.likes;
create policy "likes_select_amigos" on public.likes
  for select
  using (
    user_id = auth.uid()
    or exists (
      select 1 from public.friendships f
      where f.status = 'accepted'
        and ((f.requester_id = auth.uid() and f.addressee_id = likes.user_id)
          or (f.addressee_id = auth.uid() and f.requester_id = likes.user_id))
    )
  );

-- (só leitura) Conferir: deve listar as regras de likes, incluindo «likes_select_amigos»
select policyname, cmd from pg_policies where schemaname = 'public' and tablename = 'likes';
