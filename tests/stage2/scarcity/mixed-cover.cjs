'use strict';
const assert=require('node:assert/strict');
const G=require('./fixtures.cjs'), R=require('../../commercial-stage0/reference.cjs');
const L=require('../../independent-b1/lib.js');
// Development-only fixture. The held-out projects are not regression tuning inputs.
const f=G.fixture(G.manifest.find(row=>row[0]===461269));
const reference=R.score(f.typed,f.witness);
const lower=R.lowerBounds(f.typed);
assert.equal(reference.count,25);
assert.equal(reference.count,lower.count);
assert.equal(reference.cost,lower.cost);
const settings={mode:'guillotine',materialMode:'manual',priceMode:'panel',offcutMinEdgeMm:50,offcutMinAreaCm2:100};
const engine=L.loadEngine(settings).engine;

function solve(data,goal){
 const worker=L.loadWorker('initial-plan-worker.js');
 const inputs=JSON.stringify(data);
 worker.onmessage({data:{type:'first-plan',requestId:9,objective:goal,data,settings}});
 assert.equal(worker.result.type,'first-finished',worker.result.message);
 assert.equal(JSON.stringify(data),inputs,'Original authorized stock changed');
 const candidates=worker.messages.filter(row=>row.type==='first-candidate');
 assert(candidates.length>0);
 return candidates.map(({plan})=>{
  assert(engine.auditCutPlan(plan,data).ok,'Production audit failed');
  const score=R.score(data,plan);
  assert(score.ok,'Independent physical replay failed');
  return score;
 });
}
for(const objective of ['count','cost']){
 const a=solve(f.data,objective).at(-1);
 assert(a.complete,'Mixed short-stock plan left pieces unplaced: '+objective);
 assert.equal(a[objective],reference[objective]);
}
const limited={...f.data,stocks:f.data.stocks.map(s=>s.id==='s3'?{...s,qty:0}:s)};
assert(R.lowerBounds(limited).count===Infinity,'Negative must be infeasible even in the area relaxation');
assert(!solve(limited,'count').some(p=>p.complete),'Inventory-limited request gained impossible stock');
console.log('Mixed 25-board count/cost, two audits and stock-cap negative passed.');
