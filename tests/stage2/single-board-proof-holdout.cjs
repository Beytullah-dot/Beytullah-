'use strict';
// New seeds, not used to design the shape bound, distinct from prior campaigns.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {spawnSync}=require('node:child_process');
const {apartment}=require('../commercial-stage0/generator.cjs');
const R=require('../commercial-stage0/reference.cjs');
const baseline=process.env.BEY_BASELINE_ROOT;
assert(baseline,'set BEY_BASELINE_ROOT to the independent prior release checkout');
const roots=[baseline,path.resolve(__dirname,'../..')],rows=[];
const start=Number(process.env.BEY_HOLDOUT_START??934500);
assert(Number.isSafeInteger(start)&&start>0);
for(let seed=start;seed<start+12;seed++){
 const {data,witness}=R.addWitness(apartment(seed));
 const physical=R.score(data,witness);
 assert(physical.ok&&physical.complete);
 for(const objective of ['count','cost']){
  const comparison=roots.map(root=>{
   const started=performance.now();
   const p=spawnSync(process.execPath,[path.join(root,'tests/stage2/commercial-portfolio.cjs'),'worker'],{
    input:JSON.stringify({data,objective}),encoding:'utf8',timeout:16000});
   assert.equal(p.status,0,p.error?.message??p.stderr);
   const result=JSON.parse(p.stdout);
   assert(!result.proofError,result.proofError);
   assert(!result.rows.some(x=>!x.score.ok),'invalid physical candidate');
   const complete=result.rows.filter(x=>x.at<=2900&&x.score.ok&&x.score.complete&&Number.isFinite(x.score[objective]));
   assert(complete.length,'no complete candidate');
   const best=complete.at(-1).score[objective],lower=result.proof?.certificate.lowerBound;
   if(lower!=null)assert(lower<=best+1e-7&&lower<=physical[objective]+1e-7,'bound contradicts a physical witness');
   return {best,lower,proof:result.proof?.status,ms:complete[0].at,totalMs:performance.now()-started};
  });
  rows.push({seed,objective,comparison});
 }
}
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(rows,null,2)+'\n');
assert(!rows.some(({comparison:[before,after]})=>after.best>before.best),'timed plan regressed');
assert(!rows.some(({comparison:[before,after]})=>before.lower!=null&&(after.lower==null||after.lower<before.lower-1e-7)),'bound regressed');
console.log('Fresh commercial shape-proof holdout: '+rows.length+' complete paired results; no worse plan or lower bound.');
