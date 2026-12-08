\set ON_ERROR_STOP on
-- This must never target a deployed database. The entire rehearsal, including
-- its synthetic fixtures and DDL, is rolled back.
do $$begin
 if current_database()<>'beythaus_guard_rehearsal' or
    to_regprocedure('public.beythaus_physical_tree_v1(jsonb,jsonb)') is not null then
  raise exception 'Expected a disposable rehearsal database with only migrations 000001 and 000002';
 end if;
end$$;
begin;
set local lock_timeout='2s';
set local statement_timeout='15s';
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
set local role authenticated;
select public.beythaus_cloud_create_workspace('Synthetic rollout rehearsal') as rollout_ws \gset
select set_config('test.rollout_workspace', :'rollout_ws',true);
select public.beythaus_cloud_save_full_stock(:'rollout_ws',
 'd0000000-0000-4000-8000-000000000001',
 '{"id":"ROLLOUT-F","l":100,"w":100,"t":18,"qty":3,"category":"panel","material":"Rehearsal","price":100,"priceUnit":"panel"}');
reset role;

create function pg_temp.rollout_payload(batch text, version integer, remnant_len numeric)
returns jsonb language sql as $$
 select jsonb_build_object('batchId',batch,'projectName','Synthetic rehearsal','extraCost',12.5,
  'usedFull',jsonb_build_array(jsonb_build_object('id','ROLLOUT-F','qty',1,'expectedVersion',version)),
  'consumed','[]'::jsonb,'created',jsonb_build_array(jsonb_build_object(
    'id','R-'||batch,'binIndex',0,'l',remnant_len,'w',100)),
  'planSnapshot','{"kerf":2,"trim":0,"bins":[{"sourceType":"full","sourceId":"ROLLOUT-F",
   "stock":{"l":100,"w":100,"t":18,"material":"Rehearsal"},
   "cuts":[{"axis":"vertical","source":{"x":0,"y":0,"w":100,"h":100},"at":50}],
   "pieces":[{"id":"P-TEST","x":0,"y":0,"w":49,"h":100}]}]}'::jsonb);
$$;
-- Compare every row value across the schema transition, not just row counts.
create function pg_temp.rollout_rows() returns jsonb language plpgsql as $$
declare name text; entries jsonb; fingerprint jsonb:='{}';
begin
 foreach name in array array['full_stocks','stock','batches','production_records','operations','events','full_stock_movements','members'] loop
  execute format('select coalesce(jsonb_agg(to_jsonb(roll_row.*) order by to_jsonb(roll_row.*)),''[]'')
                  from public.%I roll_row where workspace_id=$1', 'beythaus_'||name)
   into entries using current_setting('test.rollout_workspace')::uuid;
  fingerprint=fingerprint||jsonb_build_object(name,entries);
 end loop;
 return fingerprint;
end$$;

set local role authenticated;
select set_config('test.rollout_legacy_receipt',public.beythaus_cloud_production_v2(:'rollout_ws',
 'd0000000-0000-4000-8000-000000000002',pg_temp.rollout_payload('legacy',1,49))::text,true);
reset role;
select set_config('test.rollout_initial_rows',pg_temp.rollout_rows()::text,true) as baseline_rows \gset
do $$declare rows jsonb:=pg_temp.rollout_rows();
begin
 if (rows->'full_stocks'->0->>'qty')::int is distinct from 2 or
    (rows->'full_stocks'->0->>'version')::int is distinct from 2 or
    (rows->'production_records'->0->>'id') is distinct from 'legacy' or
    (rows->'production_records'->0->>'total_cost')::numeric is distinct from 63.5 or
    jsonb_array_length(rows->'stock')<>1 then
   raise exception 'Historical stock/archive fixture did not establish the expected state';
 end if;
end$$;

savepoint before_rollout;
\i :guard_sql

do $$begin
 if pg_temp.rollout_rows() is distinct from current_setting('test.rollout_initial_rows')::jsonb then
  raise exception 'Guard installation changed historical rows';
 end if;
 if (select count(*) from pg_trigger where tgrelid='public.beythaus_production_records'::regclass
      and tgname='beythaus_production_physical_guard' and tgenabled='O' and not tgisinternal)<>1 then
  raise exception 'Expected exactly one new enabled guard';
 end if;
 if has_function_privilege('authenticated','public.beythaus_physical_tree_v1(jsonb,jsonb)','execute')
    or has_function_privilege('anon','public.beythaus_physical_tree_v1(jsonb,jsonb)','execute')
    or has_function_privilege('authenticated','public.beythaus_production_physical_guard_v1()','execute')
    or has_function_privilege('anon','public.beythaus_production_physical_guard_v1()','execute') then
  raise exception 'Internal guard unexpectedly executable by clients';
 end if;
end$$;

set local role authenticated;
do $$declare w uuid:=current_setting('test.rollout_workspace')::uuid; receipt jsonb;
begin
 receipt=public.beythaus_cloud_production_v2(w,'d0000000-0000-4000-8000-000000000002',
     pg_temp.rollout_payload('legacy',1,49));
 if receipt is distinct from current_setting('test.rollout_legacy_receipt')::jsonb then
  raise exception 'Existing receipt was invalidated by activation';
 end if;
 begin
  perform public.beythaus_cloud_production_v2(w,'d0000000-0000-4000-8000-000000000003',
      pg_temp.rollout_payload('rejected',2,48));
  raise exception 'Invalid geometry was accepted';
 exception when sqlstate '22023' then
  if sqlerrm not like '%distinct residual leaf%' then raise; end if;
 end;
end$$;
reset role;
do $$begin
 if pg_temp.rollout_rows() is distinct from current_setting('test.rollout_initial_rows')::jsonb then
  raise exception 'Replay or rejected plan changed stock/archive/operations';
 end if;
end$$;

set local role authenticated;
select public.beythaus_cloud_production_v2(:'rollout_ws','d0000000-0000-4000-8000-000000000004',
 pg_temp.rollout_payload('new',2,49));
reset role;
do $$declare rows jsonb:=pg_temp.rollout_rows();
begin
 if (rows->'full_stocks'->0->>'qty')::int is distinct from 1 or
    (rows->'full_stocks'->0->>'version')::int is distinct from 3 or
    jsonb_array_length(rows->'production_records')<>2 or jsonb_array_length(rows->'stock')<>2 then
  raise exception 'Valid production failed to create exactly one protected record';
 end if;
end$$;

rollback to savepoint before_rollout;
do $$begin
 if to_regprocedure('public.beythaus_physical_tree_v1(jsonb,jsonb)') is not null or
    to_regprocedure('public.beythaus_production_physical_guard_v1()') is not null or
    exists(select 1 from pg_trigger where tgrelid='public.beythaus_production_records'::regclass
     and tgname='beythaus_production_physical_guard') then
  raise exception 'Partial DDL left after rollback';
 end if;
 if pg_temp.rollout_rows() is distinct from current_setting('test.rollout_initial_rows')::jsonb then
  raise exception 'Rollback changed the saved historical records';
 end if;
end$$;
\i :guard_sql
do $$begin
 if pg_temp.rollout_rows() is distinct from current_setting('test.rollout_initial_rows')::jsonb or
    (select count(*) from pg_trigger where tgrelid='public.beythaus_production_records'::regclass
      and tgname='beythaus_production_physical_guard' and tgenabled='O' and not tgisinternal)<>1 then
  raise exception 'Clean retry did not preserve the historical archive and exactly one active guard';
 end if;
end$$;
rollback;

select 'Guard rollout PASS: legacy archive/cost unchanged, replay unchanged, invalid plan atomic, valid plan succeeds, rollback and reapply clean';
