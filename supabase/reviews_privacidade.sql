-- ─────────────────────────────────────────────────────────────────────────────
-- Reviews públicas · privacidade das notas pessoais
--
-- Corre isto no Supabase → SQL Editor, DEPOIS de teres aberto a app (com a versão nova)
-- uma vez em cada conta: é a app que move as notas para a linha "__notes__".
-- Podes correr cada bloco por si; todos são seguros de repetir.
-- ─────────────────────────────────────────────────────────────────────────────

-- 1) (só leitura) Ver as regras atuais da tabela library
select policyname, cmd, permissive, qual
from pg_policies
where schemaname = 'public' and tablename = 'library';

-- 2) A linha "__notes__" (notas privadas) só pode ser lida pelo próprio dono.
--    A regra é RESTRITIVA: soma-se às que já existem, por isso não é preciso saber os nomes delas.
drop policy if exists "library_notes_so_dono" on public.library;
create policy "library_notes_so_dono"
  on public.library
  as restrictive
  for select
  using (media_id <> '__notes__' or user_id = auth.uid());

-- 3) (só leitura) Conferir: quantas notas ainda estão dentro dos itens (formato antigo).
--    Depois de abrires a app em cada conta, isto deve dar 0.
select user_id, count(*) as notas_por_migrar
from public.library
where media_id not like '\_\_%' and (data::jsonb ? 'userNote') and coalesce(data::jsonb->>'userNote','') <> ''
group by user_id;
