'use strict';
const assert=require('node:assert/strict');
const R=require('../../commercial-stage0/reference.cjs');
const L=require('../../independent-b1/lib.js');
// Every cut is an exact 2-by-2 tile. Sixteen distinct demand rows each
// permit both 18 mm materials; the cheap material has only eight slots.
const part=(i,opts={})=>L.mkPart(i,40,40,{t:18,material:'__AUTO__',grain:'length',rotate:false,...opts});
const stock=(i,qty,price,material,t=18)=>L.mkStock(i,84,84,qty,price,{material,t});
const parts=Array.from({length:16},(_,i)=>part(i));
const body=stock(0,2,50,'panel|cheap'),front=stock(1,2,70,'panel|other');
const excluded=stock(90,20,1,'panel|excluded');
const wrongThickness=stock(2,100,5,'panel|thin',8);
const settings={mode:'guillotine',materialMode:'auto',priceMode:'panel',offcutMinEdgeMm:50,offcutMinAreaCm2:100};
function run(data,goal){
 const w=L.loadWorker('initial-plan-worker.js'),serialized=JSON.stringify(data);
 w.onmessage({data:{type:'first-plan',requestId:2,objective:goal,data,settings}});
 assert.equal(w.result.type,'first-finished',w.result.message);
 assert.equal(JSON.stringify(data),serialized,'stock or requested pieces changed');
 assert.equal(w.result.allocation.proven,false);
 const entry=w.result.allocation[goal==='count'?'minimum':'economic'];
 const expectedById=new Map(data.parts.map(p=>[p.id,p]));
 const materialsByOrder=new Map();
 for(const assigned of entry.data.parts){
  const requested=expectedById.get(assigned.id);
  assert(requested);
  const {material,...rest}=assigned;
  assert.deepEqual(rest,JSON.parse(JSON.stringify({...requested,material:undefined})));
  expectedById.delete(assigned.id);
  const set=materialsByOrder.get(assigned.order)||new Set();
  set.add(material);materialsByOrder.set(assigned.order,set);
 }
 assert.equal(expectedById.size,0);
 assert([...materialsByOrder.values()].every(s=>s.size===1),'quantity row split');
 assert(entry.plan.bins.every(b=>b.stock.id!==excluded.id&&b.stock.id!==wrongThickness.id));
 const score=R.score(entry.data,entry.plan);
 const audit=L.loadEngine(settings).engine.auditCutPlan(entry.plan,entry.data);
 assert(score.ok&&audit.ok,'independent and production audits must pass');
 return {score,entry,tried:w.result.allocation.candidates};
}
const data=L.mkData(parts,[body,front,wrongThickness],4,0);
for(const goal of ['count','cost']){
 const r=run(data,goal);
 console.log(goal,r.entry.plan.placedCount,r.score.count,r.score.cost,r.tried);
 if(process.env.OBSERVE_BASELINE!=='1'){
  assert(r.score.complete,'capacity-feasible work stalled on a partial assignment');
  assert.equal(r.score.count,4);assert.equal(r.score.cost,240);
 }
}
const fullSize=L.mkData(Array.from({length:80},(_,i)=>part(i)),
 [{...body,qty:10},{...front,qty:10},wrongThickness],4,0);
for(const goal of ['count','cost']){
 const r=run(fullSize,goal);
 console.log('20-board',goal,r.entry.plan.placedCount,r.score.count,r.score.cost,r.tried);
 if(process.env.OBSERVE_BASELINE!=='1'){
  assert(r.score.complete);assert.equal(r.score.count,20);assert.equal(r.score.cost,1200);
 }
}
if(process.env.OBSERVE_BASELINE!=='1'){
 const repeated=parts.map((p,i)=>({...p,order:Math.floor(i/2)}));
 assert(run({...data,parts:repeated},'cost').score.complete);
 const unknown=run({...data,stocks:[body,{...front,price:null},wrongThickness]},'cost');
 assert(unknown.score.complete);assert.equal(unknown.score.cost,null);
 assert.equal(unknown.entry.plan.cost,null,'unknown stock price treated as zero');
 const exhausted=run({...data,stocks:[body,{...front,qty:1},wrongThickness]},'count');
 assert(!exhausted.score.complete,'insufficient authorized stock gained fictitious units');
}
