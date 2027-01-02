-- ─────────────────────────────────────────────────────────────────────────────
-- Auditoria de segurança · SÓ LEITURA (não altera nada)
--
-- Corre cada bloco no Supabase → SQL Editor e cola-me o resultado (não tem segredos).
-- Todos são SELECT, por isso são seguros. Com isto vejo o que falta e escrevo o SQL de correção.
-- ─────────────────────────────────────────────────────────────────────────────

-- 1) Tabelas do schema public e se têm RLS ligado. Qualquer "rls_ativo = false" é grave.
select c.relname as tabela, c.relrowsecurity as rls_ativo, c.relforcerowsecurity as rls_forcado
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r'
order by c.relrowsecurity, c.relname;

-- 2) Todas as regras (policies) das tabelas public: quem pode ler/escrever o quê.
select tablename as tabela, policyname as regra, permissive, roles, cmd, qual as usando, with_check
from pg_policies
where schemaname = 'public'
order by tablename, cmd, policyname;

-- 3) Vistas em public (podem ignorar o RLS se não forem "security_invoker").
select c.relname as vista, coalesce(c.reloptions::text, '(sem opções)') as opcoes
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind in ('v','m')
order by c.relname;

-- 4) Funções "security definer" em public (correm com os poderes do dono, ignoram o RLS).
select p.proname as funcao, pg_get_function_identity_arguments(p.oid) as argumentos,
       p.prosecdef as security_definer, p.proconfig as config
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prosecdef
order by p.proname;

-- 5) Buckets de armazenamento: público? limite de tamanho? tipos permitidos?
select id, name, public, file_size_limit, allowed_mime_types
from storage.buckets
order by name;

-- 6) Regras do armazenamento (quem pode escrever/apagar nas pastas).
select policyname as regra, cmd, roles, qual as usando, with_check
from pg_policies
where schemaname = 'storage' and tablename = 'objects'
order by cmd, policyname;

-- 7) Permissões diretas do papel "anon" (utilizador sem sessão) nas tabelas public.
select table_name as tabela, string_agg(privilege_type, ', ' order by privilege_type) as privilegios
from information_schema.role_table_grants
where table_schema = 'public' and grantee = 'anon'
group by table_name
order by table_name;
