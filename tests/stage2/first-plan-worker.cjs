'use strict';
const assert=require('node:assert/strict');
const L=require('../independent-b1/lib.js');
const P=require('../../docs/engine/candidate-pool.js');
// Candidate qualification precedes ranking; same-cost smaller scrap loses.
const pool=P.create({evaluate:x=>x});
for(const row of [
 {ok:true,complete:true,placed:2,count:1,cost:50,area:100,offcut:10},
 {ok:true,complete:true,placed:2,count:2,cost:40,area:160,offcut:40},
 {ok:true,complete:true,placed:2,count:2,cost:40,area:160,offcut:50},
 {ok:false,complete:true,placed:2,count:1,cost:1,area:2,offcut:99},
 {ok:true,complete:false,placed:1,count:1,cost:10,area:10,offcut:99}
])pool.offer(row,null,'fixture');
assert.equal(pool.get('count').cost,50);
assert.equal(pool.get('cost').offcut,50);
assert.equal(pool.get('area').area,100);
const parts=[L.mkPart(0,60,70),L.mkPart(1,60,70)];
const stocks=[L.mkStock(0,130,80,1,90),L.mkStock(1,62,72,2,30)];
const data={...L.mkData(parts,stocks,2,0),minEdge:1,minArea:1};
for(const objective of ['count','area','cost']){
 const worker=L.loadWorker('initial-plan-worker.js');
 worker.onmessage({data:{type:'first-plan',requestId:17,objective,data,
  settings:{mode:'guillotine',materialMode:'single',priceMode:'panel',offcutMinEdgeMm:1,offcutMinAreaCm2:0.01}}});
 assert.equal(worker.result.type,'first-finished',worker.result.message);
 const candidates=worker.messages.filter(m=>m.type==='first-candidate');
 assert(candidates.length>0);
 for(const m of candidates){
  assert.equal(m.requestId,17);
  assert(L.verifyPlan(data,m.plan).complete,'complete independently replayed witness');
 }
 const plan=candidates.at(-1).plan;
 assert.equal(plan.bins.length,objective==='count'?1:2);
 assert.equal(plan.cost,objective==='count'?90:60);
}
console.log('Audited first-plan worker and count/area/cost portfolio separation passed.');
assert.deepEqual(P.outcome({bins:[{}],unplaced:[],cost:45},'cost',{lowerBound:40}),{status:'gap',percent:12.5});
assert.deepEqual(P.outcome({bins:[{}],unplaced:[],cost:40},'cost',{lowerBound:40}),{status:'gap',percent:0});
assert.deepEqual(P.outcome({bins:[{}],unplaced:[],cost:40},'cost',{lowerBound:40,proven:true}),{status:'proven'});
assert.deepEqual(P.outcome({bins:[{}],unplaced:[],cost:null},'cost',null),{status:'unknown-price'});
assert.deepEqual(P.outcome({bins:[{}],unplaced:[{}],cost:40},'cost',null),{status:'incomplete'});
// The shipped first-plan path uses the bounded multiplicity solver only
// for its narrow supported class, not as a general exact method.
const repeated={...data,parts:Array.from({length:12},(_,i)=>L.mkPart(i,22,22)),
 stocks:[L.mkStock(0,100,100,2,100)],kerf:3};
const repeatedWorker=L.loadWorker('initial-plan-worker.js');
let multiplicityCalls=0;
const real=repeatedWorker.BeythausMultiplicitySearch.solve;
repeatedWorker.BeythausMultiplicitySearch.solve=(...args)=>{multiplicityCalls++;return real(...args)};
repeatedWorker.onmessage({data:{type:'first-plan',requestId:18,objective:'count',data:repeated,
 settings:{mode:'guillotine',materialMode:'single',priceMode:'panel',offcutMinEdgeMm:1,offcutMinAreaCm2:0.01}}});
assert.equal(multiplicityCalls,1);
assert(repeatedWorker.messages.some(m=>m.type==='first-candidate'&&L.verifyPlan(repeated,m.plan).complete));
