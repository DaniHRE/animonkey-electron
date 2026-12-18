create or replace function public.desktop_get_user_role(p_user_id uuid)
returns text
language sql
stable
set search_path = ''
as $$
  select user_roles.role
  from private.user_roles as user_roles
  where user_roles.user_id = p_user_id
  order by user_roles.role
  limit 1;
$$;

revoke all on function public.desktop_get_user_role(uuid)
  from public, anon, authenticated;
grant execute on function public.desktop_get_user_role(uuid) to service_role;
