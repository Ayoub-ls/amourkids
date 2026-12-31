-- After phone-shipping.sql. No tracking data in public API responses.
begin;
create table amour_private.meta_orders(
  reference text primary key references public.orders(reference) on delete cascade,
  attribution jsonb, created_at timestamptz not null default now(),
  confirmed_at timestamptz, next_attempt timestamptz,
  attempts int not null default 0, first_attempt timestamptz,
  sent_at timestamptz, result text
);
alter table amour_private.meta_orders enable row level security;
revoke all on amour_private.meta_orders from public,anon,authenticated,service_role;
grant usage on schema amour_private to service_role;
grant insert(reference,attribution) on amour_private.meta_orders to service_role;
create index meta_ready on amour_private.meta_orders(next_attempt) where next_attempt is not null;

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
 values(req,payload->>'name',mob,payload->>'zone',payload->>'commune',payload->>'method',coalesce(payload->>'address',''),shipping,amount+shipping,snapshot,amount)
 returning reference into ref;
 if payload#>>'{meta,consent}'='true' and length(payload#>>'{meta,ua}') between 1 and 512
    and payload#>>'{meta,path}' ~ '^/(checkout|toy/[a-z0-9-]{1,64})$' then
   insert into amour_private.meta_orders(reference,attribution)
   values(ref,jsonb_strip_nulls(jsonb_build_object(
     'client_user_agent',payload#>>'{meta,ua}', 'fbp',payload#>>'{meta,fbp}', 'fbc',payload#>>'{meta,fbc}',
     'site',case when payload#>>'{meta,site}'='amourkids.vercel.app' then 'amourkids.vercel.app' end,
     'path',payload#>>'{meta,path}')));
 end if;
 return ref;
end $$;
revoke all on function public.place_cod_order(jsonb) from public,anon,authenticated;
grant execute on function public.place_cod_order(jsonb) to service_role;



-- Run only after a committed status change can be queued. No network call in checkout or confirmation.
create function amour_private.record_confirmation() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.status='confirmed' and old.status='pending' then
   update amour_private.meta_orders set confirmed_at=now(),next_attempt=now()
    where reference=new.reference and confirmed_at is null and attribution is not null;
 elsif new.status in ('returned','cancelled') then
   delete from amour_private.meta_orders where reference=new.reference and sent_at is null;
 end if;
 return new;
end $$;
revoke all on function amour_private.record_confirmation() from public,anon,authenticated,service_role;
create trigger meta_confirmed after update of status on public.orders for each row
 when (old.status is distinct from new.status) execute function amour_private.record_confirmation();

create or replace function amour_private.purchase_event(o public.orders,m amour_private.meta_orders)
returns jsonb language sql stable security invoker set search_path='' as $$
select jsonb_build_object(
 'event_name','Purchase','event_id','confirmed-'||o.reference,
 'event_time',floor(extract(epoch from m.confirmed_at))::bigint,'action_source','website',
 'event_source_url',(case when m.attribution->>'site'='amourkids.vercel.app'
     then 'https://amourkids.vercel.app' else 'https://amourkids.netlify.app' end)||(m.attribution->>'path'),
 'user_data',(m.attribution-'path'-'site')||jsonb_build_object(
   'ph',jsonb_build_array(encode(sha256(convert_to('213'||substr(o.phone,2),'UTF8')),'hex'))),
 'custom_data',jsonb_build_object('currency','DZD','value',o.subtotal,'order_id',o.reference,
 'content_type','product','contents',(select jsonb_agg(jsonb_build_object('id',i->>'id','quantity',(i->>'qty')::int)) from jsonb_array_elements(o.items)i),
 'num_items',(select sum((i->>'qty')::int) from jsonb_array_elements(o.items)i)))
$$;
revoke all on function amour_private.purchase_event(public.orders,amour_private.meta_orders) from public,anon,authenticated,service_role;
commit;
