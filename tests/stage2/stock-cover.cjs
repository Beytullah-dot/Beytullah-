'use strict';
const assert=require('node:assert/strict');
const L=require('../independent-b1/lib.js');
const O=require('../independent-b1/pareto.js');
const fs=require('node:fs');
const path=require('node:path');
const worker=L.loadWorker('advanced-search-worker.js');
const optimize=(data,opts)=>worker.BeythausMultiplicitySearch.solve(data,{maxMs:6000,...opts});
const scrap=(p,d)=>Math.max(0,...p.bins.flatMap(b=>b.free||[]).filter(r=>r.w>=(d.minEdge??50)&&r.h>=(d.minEdge??50)&&r.w*r.h>=(d.minArea??10000)).map(r=>r.w*r.h));
const cases=[
 ['980002-strict-area','area'],
 ['980012-relaxed-cost','cost'],
 ['980013-strict-cost','cost']
];
for(const [id,objective] of cases){
 const payload=JSON.parse(fs.readFileSync(path.join(__dirname,'results','diagnostic-'+id+'.json')));
 const data=payload.data??payload.input;
 assert(data?.parts?.length&&data?.stocks?.length,id+' input missing');
 const oracle=O.solve(data,{sliver:data.allowNarrowScrapCuts?'relaxed':'strict'});
 const legacy=optimize(data,{objective,coverStrategy:'legacy'});
 const result=optimize(data,{objective});
 const score=p=>p?objective==='area'?p.stockArea:p.cost:null;
 if(result.plan){
  const {engine}=L.loadEngine();
  assert(L.verifyPlan(data,result.plan).complete,id+' incomplete/invalid independent replay');
  assert(engine.auditCutPlan(result.plan,data).ok,id+' invalid production audit');
  assert(score(result.plan)>=oracle[objective]-1e-7,id+' below physical oracle');
 }
 if(id.startsWith('980002')||id.startsWith('980012'))assert.equal(score(result.plan),oracle[objective],id+' fixed-cover regression');
 if(id.startsWith('980013')){
  const incumbent=payload.verifiedWitness.plan;
  worker.onmessage({data:{type:'construct',requestId:1,mode:'guillotine',objective,priceMode:'panel',
    data:{...data,enableMultiplicitySolver:true},incumbent}});
  assert.equal(score(worker.result.plan),oracle[objective],'budget-limited cover must preserve verified incumbent');
 }
 if(legacy.plan){
  assert(result.plan,id+' new cover lost legacy complete result');
  assert(score(result.plan)<=score(legacy.plan)+1e-7,id+' new cover is worse');
 }
 console.log(id,JSON.stringify({legacy:score(legacy.plan),newCover:score(result.plan),oracle:oracle[objective],limit:result.limitReason}));
}
// Identical cost, different physical stock rows; don't discard the better offcut.
const tie={...L.mkData([L.mkPart(0,10,10)],[L.mkStock(0,20,20,1,10),L.mkStock(1,30,30,1,10)],1,0),minEdge:1,minArea:1};
const tieResult=optimize(tie,{objective:'cost'});
assert.equal(tieResult.plan.cost,10);
assert.equal(tieResult.plan.bins[0].stock.id,tie.stocks[1].id);
assert(scrap(tieResult.plan,tie)>200);
assert(L.verifyPlan(tie,tieResult.plan).complete);
const limited=optimize(tie,{objective:'cost',maxCoverTransitions:1});
assert(limited.limitReasons.includes('coverStates'));
assert.equal(limited.proof,'none');
console.log('Aynı maliyette büyük artık ve sert geçiş sınırı doğrulandı.');
