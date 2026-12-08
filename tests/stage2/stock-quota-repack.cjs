'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib'),path=require('node:path');
const L=require('../independent-b1/lib.js'),R=require('../commercial-stage0/reference.cjs');
const quota=require('../../docs/engine/stock-quota-repack.js'),{engine}=L.loadEngine();
const common={material:'panel|quota-test',category:'panel',grain:'length',t:18,rotate:false};
const stocks=[{...common,id:'large',l:70,w:70,price:100,qty:2,priceUnit:'panel'},
 {...common,id:'discount',l:68,w:68,price:60,qty:1,priceUnit:'panel'}];
const small={kerf:1.5,trim:2,parts:Array.from({length:8},(_,i)=>({...common,id:'p'+i,label:'p'+i,l:30,w:30})),stocks};
const prior=engine.optimize({...small,stocks:stocks.slice(0,1)},false,false,'economic');
assert.equal(prior.bins.length,2);
function price(s){return s.price}
function search(d,p,other={}){
 return quota.search(d,p,{deadline:Date.now()+900,optimize:engine.optimize,price,...other});
}
function check(bins,input){
 const parts=bins.flatMap(b=>b.placed);
 const plan={bins,unplaced:[],placedCount:parts.length,partArea:parts.reduce((a,p)=>a+p.w*p.h,0),
  stockArea:bins.reduce((a,b)=>a+b.stock.l*b.stock.w,0),cost:bins.reduce((a,b)=>a+price(b.stock),0),unknownCostBins:0};
 const replay=R.score(input,plan),audit=engine.auditCutPlan(plan,input);
 assert(replay.ok&&replay.complete,replay.errors.join('; '));
 assert(audit.ok,audit.issues.join('; '));
 for(const b of plan.bins)assert.equal(b.stock,input.stocks.find(s=>s.id===b.stock.id),'Use original stock descriptor');
 return plan;
}
const original=JSON.stringify(small);
const [proposal]=search(small,prior);
assert(proposal);
assert.equal(check(proposal,small).cost,160);
assert.equal(JSON.stringify(small),original,'Never mutate inventory');
for(const patched of [{qty:0},{price:null},{t:15},{l:44,w:44}]){
 assert.equal(search({...small,stocks:[stocks[0],{...stocks[1],...patched}]},prior).length,0);
}
assert.equal(search(small,{...prior,cost:null}).length,0);
assert.equal(search(small,prior,{deadline:Date.now()-1}).length,0);

const campaign=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'../commercial-stage0/results/campaign.json.gz'))));
const {data}=campaign.instances.find(x=>x.seed===930104);
for(const [material,ids,want] of [['panel|body18',Array(10).fill('s1'),23004],['panel|front18',['s4','s5'],3910]]){
 const sub={...data,parts:data.parts.filter(p=>p.material===material),stocks:data.stocks.filter(s=>s.material===material)};
 const bins=ids.map(id=>({stock:sub.stocks.find(s=>s.id===id)}));
 const existing={bins,cost:bins.reduce((sum,b)=>sum+price(b.stock),0)};
 const [candidate]=search(sub,existing);
 assert(candidate,'find a new layout from parts and allowed stock only');
 assert.equal(check(candidate,sub).cost,want);
}
for(const objective of ['count','cost']){
 const worker=L.loadWorker('initial-plan-worker.js');
 worker.onmessage({data:{type:'first-plan',requestId:32,data,objective,
  settings:{mode:'guillotine',materialMode:'manual',priceMode:'panel',offcutMinEdgeMm:50,offcutMinAreaCm2:100}}});
 assert.equal(worker.result?.type,'first-finished',worker.result?.message);
 const candidates=worker.messages.filter(m=>m.type==='first-candidate');
 assert(candidates.length);
 for(const m of candidates){const r=R.score(data,m.plan);assert(r.ok&&r.complete,r.errors.join('; '))}
 const quotaPlans=candidates.filter(m=>m.source==='stock-quota-repack');
 if(objective==='count')assert.equal(quotaPlans.length,0);
 else if(quotaPlans.length)assert(quotaPlans.at(-1).plan.cost<41071);
}
console.log('Cheaper same-count quota, isolated physical replay and cost-only dispatch passed.');
