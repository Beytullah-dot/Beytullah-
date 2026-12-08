'use strict';
// The production worker sees only inputs, never the reference layouts.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const {spawnSync}=require('node:child_process');
const {apartment}=require('../commercial-stage0/generator.cjs');
const R=require('../commercial-stage0/reference.cjs');
const current=path.resolve(__dirname,'../..');
const prior=process.env.BEY_BASELINE_ROOT;
const frozen=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'../commercial-stage0/results/campaign.json.gz'))));
const targeted=[930124,930122].map(seed=>frozen.instances.find(i=>i.seed===seed));
// These seeds are outside both original commercial splits. They are not used
// to choose production search parameters or to make optimum claims.
const fresh=process.env.BEY_STOCK_MATRIX==='1'?
 Array.from({length:12},(_,i)=>R.addWitness(apartment(934200+i))):[];
function run(root,data,objective){
 const w=spawnSync(process.execPath,[path.join(root,'tests/stage2/commercial-portfolio.cjs'),'worker'],{
  encoding:'utf8',input:JSON.stringify({data,objective}),timeout:15000});
 assert.equal(w.status,0,w.error?.message??w.stderr);
 const r=JSON.parse(w.stdout);
 assert(!r.rows.some(x=>!x.score.ok),'a candidate failed independent physical replay');
 assert(!r.proofError,r.proofError);
 const winner=r.rows.filter(x=>x.at<=2900&&x.score.ok&&x.score.complete&&Number.isFinite(x.score[objective])).at(-1);
 assert(winner,'no physical complete candidate inside first-plan window');
 return {value:winner.score[objective],boards:winner.score.count,cost:winner.score.cost,
  firstMs:r.rows.find(x=>x.score.ok&&x.score.complete).at,lastMs:winner.at,rss:r.rss,
  source:winner.source,lower:r.proof?.certificate?.lowerBound};
}
const rows=[];
for(const i of [...targeted,...fresh]){
 for(const objective of ['count','cost']){
  const old=prior?run(prior,i.data,objective):null;
  const next=run(current,i.data,objective);
  if(old&&next.value>old.value)console.error('Observed regression',i.seed,objective,old.value,next.value);
  if(i.seed===930124)assert(next.value<=(objective==='count'?15:28048));
  if(i.seed===930122&&objective==='cost')assert(next.value<=20942);
  if(next.lower!=null)assert(next.lower<=next.value);
  rows.push({seed:i.seed,objective,old,next});
 }
}
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(rows,null,2)+'\n');
assert(!rows.some(r=>r.old&&r.next.value>r.old.value),'a comparison regressed');
console.log('Alternate stock order: '+rows.length+' worker results, '+rows.filter(x=>x.old&&x.next.value<x.old.value).length+' measured gains, physical audits passed.');
