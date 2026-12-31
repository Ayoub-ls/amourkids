-- Install once in Supabase. Store META_CAPI_ACCESS_TOKEN only in Vault.
begin;
create extension if not exists http with schema extensions;
create extension if not exists pg_cron;
-- Limit access to the newly installed HTTP extension to privileged maintenance.
do $$
declare f regprocedure;
begin
 for f in select p.oid::regprocedure from pg_proc p join pg_depend d on d.objid=p.oid and d.classid='pg_proc'::regclass
    join pg_extension e on e.oid=d.refobjid and d.refclassid='pg_extension'::regclass
    where e.extname='http' and d.deptype='e' loop
 execute format('revoke execute on function %s from public, anon, authenticated',f);
 end loop;
end $$;

create function amour_private.send_purchases() returns void
 language plpgsql security invoker set search_path='' set statement_timeout='45s' as $$
declare
 token text; job record; code integer; body text; accepted boolean;
begin
 delete from amour_private.meta_orders where created_at<now()-interval '30 days' and confirmed_at is null
 or sent_at<now()-interval '30 days';
 update amour_private.meta_orders set attribution=null,next_attempt=null,result='expired'
 where next_attempt is not null and (confirmed_at < now()-interval '6 days 23 hours' or first_attempt<now()-interval '46 hours');
 if not exists(select 1 from amour_private.meta_orders where next_attempt<=now()) then return; end if;
 select trim(decrypted_secret) into token from vault.decrypted_secrets where name='META_CAPI_ACCESS_TOKEN';
 -- A pasted dashboard URL must never start retries or be sent as a credential.
 if coalesce(length(token),0)<20 or token ~ '://|[[:space:]]' then return; end if;
 for job in
  select m.reference,m.attempts,amour_private.purchase_event(o,m) as event
  from amour_private.meta_orders m join public.orders o on o.reference=m.reference
  where m.confirmed_at is not null and m.sent_at is null and m.next_attempt<=now()
    and o.status in ('confirmed','shipped','delivered')
  order by m.next_attempt limit 5 for update of m skip locked
 loop
   code:=null; accepted:=false;
   begin
    select h.status,h.content into code,body from extensions.http((
      'POST','https://graph.facebook.com/v25.0/938366407778561/events',
      array[extensions.http_header('Authorization','Bearer '||token)],
      'application/json',jsonb_build_object('data',jsonb_build_array(job.event))::text
    )::extensions.http_request) h;
    accepted:=coalesce(code=200 and (body::jsonb->>'events_received')::int=1,false);
   exception when others then
    accepted:=false;
   end;
   update amour_private.meta_orders set
    attempts=attempts+1,first_attempt=coalesce(first_attempt,now()),
    sent_at=case when accepted then now() end,
    attribution=case when not accepted then attribution end,
    result=case when accepted then 'accepted' else coalesce('HTTP '||code,'transport error') end,
    next_attempt=case when not accepted then now()+interval '1 minute'*power(2,least(attempts,6)) end
   where reference=job.reference;
 end loop;
end $$;
revoke all on function amour_private.send_purchases() from public,anon,authenticated,service_role;
select cron.schedule('amourkids-confirmed-meta','* * * * *','select amour_private.send_purchases()');
commit;
