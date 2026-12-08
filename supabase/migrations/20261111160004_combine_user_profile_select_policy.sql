
drop policy if exists users_read_self on public.users;
drop policy if exists users_read_opted_in_profiles on public.users;
drop policy if exists users_read_visible_profiles on public.users;
create policy users_read_visible_profiles on public.users
  for select to authenticated
  using ((select next_auth.uid()) = id or show_activity is true);
