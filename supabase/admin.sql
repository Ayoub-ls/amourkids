-- Run after schema.sql. Access requires an approved, confirmed Supabase Auth user.
begin;
create schema if not exists amour_private;
revoke all on schema amour_private from public,anon,authenticated;
create table amour_private.admins (
  email text primary key check(email=lower(trim(email)) and email like '%@%')
);
revoke all on amour_private.admins from public,anon,authenticated;
create function amour_private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users u join amour_private.admins a on a.email=lower(u.email)
    where u.id=auth.uid() and u.email_confirmed_at is not null
  )
$$;
revoke all on function amour_private.is_admin() from public,anon,authenticated;
grant usage on schema amour_private to authenticated;
grant execute on function amour_private.is_admin() to authenticated;
-- Distinguish an empty shop from an account with no permissions.
create function public.is_store_admin() returns boolean
language sql stable security invoker set search_path = '' as $$
  select amour_private.is_admin()
$$;
revoke all on function public.is_store_admin() from public,anon,authenticated;
grant execute on function public.is_store_admin() to authenticated;
-- Stale dashboard edits must not overwrite checkout or another admin's updates.
alter table public.products add column revision bigint not null default 0;
alter table public.delivery_zones add column revision bigint not null default 0;
alter table public.orders add column revision bigint not null default 0;
create function amour_private.bump_revision() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
 new.revision := old.revision+1;
 return new;
end $$;
revoke all on function amour_private.bump_revision() from public,anon,authenticated;
create trigger product_revision before update on public.products
 for each row execute function amour_private.bump_revision();
create trigger zone_revision before update on public.delivery_zones
 for each row execute function amour_private.bump_revision();
create trigger order_revision before update on public.orders
 for each row execute function amour_private.bump_revision();
grant select,insert,update on public.products,public.delivery_zones to authenticated;
grant select,update(status,tracking_number) on public.orders to authenticated;
create policy manage_products on public.products for all to authenticated
  using ((select amour_private.is_admin())) with check ((select amour_private.is_admin()));
create policy manage_zones on public.delivery_zones for all to authenticated
  using ((select amour_private.is_admin())) with check ((select amour_private.is_admin()));
create policy read_orders on public.orders for select to authenticated
  using ((select amour_private.is_admin()));
create policy update_orders on public.orders for update to authenticated
  using ((select amour_private.is_admin())) with check ((select amour_private.is_admin()));
create policy upload_store_media on storage.objects for insert to authenticated
  with check (bucket_id='amourkids' and (select amour_private.is_admin()));
commit;
