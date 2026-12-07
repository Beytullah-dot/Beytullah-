'use strict';
// Synthetic two-session PostgreSQL integration test. Only run against the
// throwaway database started by CI (or a caller-supplied local psql executable).
const assert=require('node:assert/strict');
const {spawn,spawnSync}=require('node:child_process');
const {setTimeout:delay}=require('node:timers/promises');
const psql=process.env.BEY_TEST_PSQL||'docker';
const args=(process.env.BEY_TEST_PSQL?[]:['exec','-i','beythaus-ci-postgres','psql','-U','postgres'])
 .concat(['-X','-A','-t','-q','-v','ON_ERROR_STOP=1']);
const owner='11111111-1111-4111-8111-111111111111',member='22222222-2222-4222-8222-222222222222';
const authenticate=id=>"set role authenticated; set request.jwt.claim.sub='"+id+"'; ";
function query(sql){
 const result=spawnSync(psql,args,{encoding:'utf8',input:sql,timeout:5000});
 if(result.status!==0)throw Error(result.error?.message||result.stderr);
 return result.stdout.trim();
}
function session(){
 const child=spawn(psql,args,{stdio:['pipe','pipe','pipe']});
 let output='',error='';
 child.stdout.on('data',chunk=>output+=chunk);
 child.stderr.on('data',chunk=>error+=chunk);
 child.stdin.on('error',()=>{});
 const done=new Promise(resolve=>{
  child.on('error',e=>resolve({status:-1,output,error:e.message}));
  child.on('close',status=>resolve({status,output,error}));
 });
 return {child,done,output:()=>output,error:()=>error};
}
async function waitFor(fn,label){
 for(let i=0;i<60;i++){
  if(fn())return;
  await delay(90);
 }
 throw Error('Timed out: '+label);
}
function payload(id){
 return {
  batchId:'RACE-'+id,projectName:'Synthetic two-session race',signature:'race-'+id,
  usedFull:[{id:'RACE-STOCK',qty:1,expectedVersion:1}],consumed:[],
  created:[{id:'RACE-OFFCUT-'+id,binIndex:0,l:49,w:100,location:'Test'}],
  planSnapshot:{kerf:2,trim:0,bins:[{sourceType:'full',sourceId:'RACE-STOCK',
   stock:{l:100,w:100,t:18,material:'Race Test'},
   cuts:[{axis:'vertical',source:{x:0,y:0,w:100,h:100},at:50}],
   pieces:[{id:'RACE-CUT-'+id,x:0,y:0,w:49,h:100,rotated:false}]}]}
 };
}
(async()=>{
 const ws=query(authenticate(owner)+"select public.beythaus_cloud_create_workspace('Synthetic race test');");
 assert.match(ws,/^[0-9a-f-]{36}$/);
 const invite=query(authenticate(owner)+`select public.beythaus_cloud_create_invite('${ws}'::uuid);`);
 assert.match(invite,/^[a-zA-Z0-9_-]+$/);
 query(authenticate(member)+`select public.beythaus_cloud_join('${invite}');`);
 query(authenticate(owner)+`select public.beythaus_cloud_save_full_stock('${ws}',
 'fabcdef0-0000-4000-8000-000000000100',
 '{"id":"RACE-STOCK","l":100,"w":100,"t":18,"qty":1,"category":"panel","material":"Race Test","price":100,"priceUnit":"panel"}');`);
 const produce=id=>`select public.beythaus_cloud_production_v2('${ws}', 'fabcdef0-0000-4000-8000-00000000010${id}',$$\n${JSON.stringify(payload(id))}\n$$::jsonb);\n`;
 const first=session(),second=session();
 try{
  first.child.stdin.write("set application_name='beythaus_race_sender';\n"+
   authenticate(owner)+"begin; set local statement_timeout='10s';\n"+produce(1));
  await waitFor(()=>query("select count(*) from pg_stat_activity where application_name='beythaus_race_sender' and state='idle in transaction' and query like 'select public.beythaus_cloud_production_v2%';")==='1',
   'successful first RPC with open transaction');
  second.child.stdin.end("set application_name='beythaus_race_waiter'; set statement_timeout='10s';\n"+
   authenticate(member)+"\n\\set VERBOSITY verbose\n"+produce(2));
  await waitFor(()=>query("select count(*) from pg_stat_activity where application_name='beythaus_race_waiter' and wait_event_type='Lock';")==='1',
   'second authenticated session blocked on the live row lock');
  first.child.stdin.end('commit;\n');
  const [a,b]=await Promise.all([first.done,second.done]);
  assert.equal(a.status,0,a.error);
  assert.notEqual(b.status,0);
  assert.match(b.error,/40001/,b.error);
  const snap=JSON.parse(query(authenticate(member)+`select public.beythaus_cloud_snapshot_v2('${ws}');`));
  assert.equal(snap.fullStocks.length,1);
  assert.equal(snap.fullStocks[0].qty,0);
  assert.equal(snap.fullStocks[0].version,2);
  assert.equal(snap.batches.length,1);
  assert.equal(snap.pieces.length,1);
  assert.equal(snap.pieces[0].id,'RACE-OFFCUT-1');
  console.log('Actual PostgreSQL row-lock race: two authenticated users, one production, one stale rejection, no partial records.');
 }finally{
  first.child.kill();second.child.kill();
 }
})().catch(e=>{console.error(e);process.exitCode=1});
