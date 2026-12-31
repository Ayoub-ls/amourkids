-- Run once on a fresh Supabase project in SQL Editor.
begin;
create table public.products (
 id text primary key check(id ~ '^[a-z0-9-]{1,64}$'),
 title text[] not null check(cardinality(title)=2),
 description text[] not null check(cardinality(description)=2),
 tip text[] not null check(cardinality(tip)=2),
 topic int not null check(topic between 1 and 4),
 min_age int not null check(min_age>=0), max_age int not null check(max_age>=min_age),
 price int not null check(price between 1 and 1000000),
 pair_price int check(pair_price between price and 2*price),
 stock int not null default 0 check(stock>=0),
 images text[] not null check(cardinality(images)>0), video text,
 position int not null default 0, active boolean not null default false
);
create table public.delivery_zones (
 code text primary key check(code ~ '^[0-9]{2,3}$'),
 title text[] not null check(cardinality(title)=2),
 home int check(home>=0),desk int check(desk>=0),
 active boolean not null default false,
 check(not active or home is not null or desk is not null)
);
create table public.orders (
 reference text primary key default ('AK-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,12))),
 request_id uuid unique not null, created_at timestamptz default now() not null,
 customer text not null,phone text not null check(phone ~ '^0[567][0-9]{8}$'),
 zone text not null references public.delivery_zones(code),commune text not null,
 method text not null check(method in ('home','desk')),address text not null,
 delivery_fee integer not null, total integer not null,items jsonb not null,
 status text not null default 'pending' check(status in ('pending','confirmed','shipped','delivered','cancelled','returned')),
 tracking_number text
);
create index orders_phone_time on public.orders(phone, created_at desc);
create index orders_recent on public.orders(created_at desc,reference);
create index orders_zone on public.orders(zone);
alter table public.orders enable row level security;
alter table public.products enable row level security;
alter table public.delivery_zones enable row level security;
revoke all on public.orders,public.products,public.delivery_zones from public,anon,authenticated;
grant select,insert,update on public.products,public.delivery_zones,public.orders to service_role;

create function public.place_cod_order(payload jsonb) returns text language plpgsql
security invoker set search_path=public,pg_temp as $$
declare
 req uuid := (payload->>'request_id')::uuid;
 mob text := payload->>'phone';
 ref text; shipping int; amount int:=0; line jsonb; n int; prod public.products%rowtype;
 snapshot jsonb:='[]';
begin
 perform pg_advisory_xact_lock(hashtextextended(mob,0));
 select reference into ref from public.orders where request_id=req and phone=mob;
 if found then return ref; end if;
 if (select count(*) from public.orders where phone=mob and created_at>now()-interval '15 minutes')>=3 then
  raise exception 'rate_limit'; end if;
 select case payload->>'method' when 'desk' then desk when 'home' then home end into shipping
 from public.delivery_zones where active and code=payload->>'zone' for share;
 if shipping is null or shipping is distinct from (payload->>'fee')::int or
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
 if amount+shipping is distinct from (payload->>'total')::int then raise exception 'changed'; end if;
 insert into public.orders(request_id,customer,phone,zone,commune,method,address,delivery_fee,total,items)
 values(req,payload->>'name',mob,payload->>'zone',payload->>'commune',payload->>'method',payload->>'address',shipping,amount+shipping,snapshot)
 returning reference into ref;
 return ref;
end $$;
revoke all on function public.place_cod_order(jsonb) from public,anon,authenticated;
grant execute on function public.place_cod_order(jsonb) to service_role;

-- Cancelling a pending or confirmed order releases its reserved stock once.
create function public.release_stock() returns trigger language plpgsql
security invoker set search_path=public,pg_temp as $$
declare item jsonb;
begin
 if old.status <> new.status and not (
   (old.status='pending' and new.status in ('confirmed','cancelled')) or
   (old.status='confirmed' and new.status in ('shipped','cancelled')) or
   (old.status='shipped' and new.status in ('delivered','returned')) or
   (old.status='delivered' and new.status='returned')
 ) then raise exception 'Invalid order transition'; end if;
 if old.status='cancelled' and new.status<>'cancelled' then raise exception 'Cancelled order is closed'; end if;
 if new.status='cancelled' and old.status<>'cancelled' then
  if old.status not in ('pending','confirmed') then raise exception 'Mark returned and inspect before restocking'; end if;
  for item in select value from jsonb_array_elements(old.items) order by value->>'id' loop
   update public.products set stock=stock+(item->>'qty')::int where id=item->>'id';
  end loop;
 end if;
 return new;
end $$;
revoke all on function public.release_stock() from public,anon,authenticated;
create trigger release_reservation before update of status on public.orders for each row execute function public.release_stock();

-- Only public marketing assets belong here.
insert into storage.buckets(id,name,public,allowed_mime_types)
 values('amourkids','amourkids',true,array['image/webp','image/jpeg','image/png','video/mp4'])
 on conflict (id) do nothing;
commit;
