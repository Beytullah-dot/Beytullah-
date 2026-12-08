'use strict';
// A separate synthetic PostgreSQL session holds the table as a writer would.
// Never run against a deployed database.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {spawn,spawnSync}=require('node:child_process');
const {setTimeout:delay}=require('node:timers/promises');
const client=process.env.BEY_TEST_PSQL||'docker';
const args=(process.env.BEY_TEST_PSQL?[]:['exec','-i','beythaus-ci-postgres','psql','-U','postgres'])
 .concat(['-X','-A','-t','-q','-d','beythaus_guard_rehearsal','-v','ON_ERROR_STOP=1']);
const guard=fs.readFileSync(path.join(__dirname,'../supabase/migrations/20261122_000003_server_physical_cut_guard.sql'),'utf8');
function invoke(sql){
 const result=spawnSync(client,args,{input:sql,encoding:'utf8',timeout:5000});
 if(result.error)throw result.error;
 return result
}
const absent=`select current_database()='beythaus_guard_rehearsal'
 and to_regprocedure('public.beythaus_physical_tree_v1(jsonb,jsonb)') is null
 and to_regprocedure('public.beythaus_production_physical_guard_v1()') is null
 and not exists(select 1 from pg_trigger where tgrelid='public.beythaus_production_records'::regclass
  and tgname='beythaus_production_physical_guard')
 and not exists(select 1 from public.beythaus_workspaces);`;
function assertClean(){
 const result=invoke(absent);
 assert.equal(result.status,0,result.stderr);
 assert.equal(result.stdout.trim(),'t','expected a clean disposable DB without the physical guard')
}
(async()=>{
 assertClean();
 const holder=spawn(client,args,{stdio:['pipe','pipe','pipe']});
 let output='',error='';
 holder.stdout.on('data',chunk=>output+=chunk);
 holder.stderr.on('data',chunk=>error+=chunk);
 holder.stdin.on('error',()=>{});
 const closed=new Promise(resolve=>{
  holder.on('error',e=>resolve({status:-1,error:e.message}));
  holder.on('close',status=>resolve({status,error}))
 });
 try{
  holder.stdin.write("begin; set local idle_in_transaction_session_timeout='10s';\n"+
   "lock table public.beythaus_production_records in row exclusive mode; select 'LOCK_READY';\n");
  for(let i=0;i<40&&!output.includes('LOCK_READY');i++)await delay(65);
  assert.match(output,/LOCK_READY/,error);
  const blocked=invoke("\\set VERBOSITY verbose\nbegin; set local lock_timeout='450ms';\n"+guard+"\ncommit;\n");
  assert.notEqual(blocked.status,0);
  assert.match(blocked.stderr,/55P03: canceling statement due to lock timeout/,blocked.stderr);
  assertClean();
  holder.stdin.end('rollback;\n');
  const done=await closed;
  assert.equal(done.status,0,done.error);
  assertClean();
  console.log('Guard DDL lock PASS: SQLSTATE 55P03, transaction left no functions, trigger or fixture rows.')
 }finally{holder.kill()}
})().catch(error=>{console.error(error);process.exitCode=1});
