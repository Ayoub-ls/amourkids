-- Apply once, after schema.sql and admin.sql.
begin;
alter table public.delivery_zones
  add column quote_by_phone boolean not null default false,
  drop constraint delivery_zones_check,
  add constraint valid_tariff check (
    case when quote_by_phone then home is null and desk is null
    else not active or home is not null or desk is not null end
  );
alter table public.orders
  alter column delivery_fee drop not null,
  alter column total drop not null,
  add column subtotal integer;
update public.orders set subtotal=total-delivery_fee;
alter table public.orders alter column subtotal set not null,
  add constraint consistent_order_total check(
    (delivery_fee is null and total is null and status in ('pending','cancelled'))
    or (delivery_fee is not null and delivery_fee between 0 and 1000000 and total is not null and total=subtotal+delivery_fee)
  );
grant update(delivery_fee) on public.orders to authenticated;
create function amour_private.set_order_total() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if old.delivery_fee is distinct from new.delivery_fee then
   if old.status <> 'pending' or new.status not in ('pending','confirmed') then
     raise exception 'Shipping is locked'; end if;
   new.total:=old.subtotal+new.delivery_fee;
 end if;
 return new;
end $$;
revoke all on function amour_private.set_order_total() from public,anon,authenticated;
create trigger agree_delivery before update of delivery_fee on public.orders
 for each row execute function amour_private.set_order_total();

create or replace function public.place_cod_order(payload jsonb) returns text language plpgsql
security invoker set search_path=public,pg_temp as $$
declare
 req uuid := (payload->>'request_id')::uuid;
 mob text := payload->>'phone';
 ref text; shipping int; by_phone boolean; amount int:=0; line jsonb; n int; prod public.products%rowtype;
 snapshot jsonb:='[]';
begin
 perform pg_advisory_xact_lock(hashtextextended(mob,0));
 select reference into ref from public.orders where request_id=req and phone=mob;
 if found then return ref; end if;
 if (select count(*) from public.orders where phone=mob and created_at>now()-interval '15 minutes')>=3 then
  raise exception 'rate_limit'; end if;
 select quote_by_phone, case payload->>'method' when 'desk' then desk when 'home' then home end into by_phone,shipping
 from public.delivery_zones where active and code=payload->>'zone' for share;
 if not found or (shipping is null and not by_phone) or shipping is distinct from (payload->>'fee')::int or
 coalesce(jsonb_array_length(payload->'items'),0) not between 1 and 20 then raise exception 'changed'; end if;
 for line in select value from jsonb_array_elements(payload->'items') order by value->>'id' loop
  n:=(line->>'qty')::int;
  select * into prod from public.products where id=line->>'id' and active for update;
  if not found or n is null or n not between 1 and 9 or prod.stock<n or prod.price is distinct from (line->>'price')::int then
   raise exception 'changed'; end if;
  update public.products set stock=stock-n where id=prod.id;
  amount:=amount+(n/2)*coalesce(prod.pair_price,2*prod.price)+(n%2)*prod.price;
  snapshot:=snapshot||jsonb_build_object('id',prod.id,'title',prod.title,'qty',n,'price',prod.price,'pair_price',prod.pair_price);
 end loop;
 if amount+coalesce(shipping,0) is distinct from (payload->>'total')::int then raise exception 'changed'; end if;
 insert into public.orders(request_id,customer,phone,zone,commune,method,address,delivery_fee,total,items,subtotal)
 values(req,payload->>'name',mob,payload->>'zone',payload->>'commune',payload->>'method',payload->>'address',shipping,amount+shipping,snapshot,amount)
 returning reference into ref;
 return ref;
end $$;
revoke all on function public.place_cod_order(jsonb) from public,anon,authenticated;
grant execute on function public.place_cod_order(jsonb) to service_role;

commit;
