-- Store the first successful confirmation for internal reporting only.
alter table public.orders add column first_confirmed_at timestamptz;
create function amour_private.stamp_first_confirmation()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  new.first_confirmed_at := now();
  return new;
end;
$$;
revoke all on function amour_private.stamp_first_confirmation() from public, anon, authenticated, service_role;
create trigger stamp_first_confirmation before update of status on public.orders
for each row when (old.status = 'pending' and new.status = 'confirmed' and old.first_confirmed_at is null)
execute function amour_private.stamp_first_confirmation();
