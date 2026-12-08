'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib'),path=require('node:path');
const L=require('../independent-b1/lib.js');
const R=require('../commercial-stage0/reference.cjs');
const solver=require('../../docs/engine/anchored-stock-exchange.js');
const {engine}=L.loadEngine();
const common={material:'panel|synthetic',category:'panel',grain:'length',t:18,rotate:false};
const P=(id,l,w)=>({...common,id,label:id,l,w});
const S=(id,l,w,price,qty)=>({...common,id,l,w,price,qty,priceUnit:'panel'});
const big=S('big',100,75,100,3),small=S('small',43,23,11,1),short=S('short',24,39,13,1);
const fixture={kerf:1.5,trim:1,stocks:[big,small,short],
 parts:[P('long1',58,28),P('long2',58,28),...Array.from({length:8},(_,i)=>P('small'+i,17,15))]};
const incumbent={bins:[big,big,big].map(stock=>({stock})),cost:300};
const price=s=>s.price,search=(d,extra={})=>solver.search(d,incumbent,{deadline:Date.now()+450,price,mkBin:engine.mkBin,...extra});
const toPlan=(bins)=>{
 const placed=bins.flatMap(b=>b.placed);
 return {bins,unplaced:[],placedCount:placed.length,partArea:placed.reduce((a,p)=>a+p.w*p.h,0),
 stockArea:bins.reduce((a,b)=>a+b.stock.l*b.stock.w,0),
 cost:bins.reduce((a,b)=>a+b.stock.price,0),unknownCostBins:0};
};
const validate=(data,bins)=>{
 const plan=toPlan(bins);
 const ref=R.score(data,plan),audit=engine.auditCutPlan(plan,data);
 assert(ref.ok&&ref.complete,ref.errors.join(';'));
 assert(audit.ok,audit.issues.join(';'));
 assert(verifyInventory(plan,data));
 return plan;
};
function verifyInventory(plan,data){
 const used=new Map();
 for(const b of plan.bins)used.set(b.stock.id,(used.get(b.stock.id)||0)+1);
 return data.stocks.every(s=>(used.get(s.id)||0)<=s.qty);
}
const options=search(fixture);assert(options.length);
for(const bins of options)validate(fixture,bins);
assert.equal(toPlan(options[0]).bins.length,4);
const repeated={...fixture,stocks:[big,{...small,qty:2}]};
const withinQty=search(repeated);assert(withinQty.length);validate(repeated,withinQty[0]);
for(const rejected of [
 {...fixture,stocks:[big,small,{...short,qty:0}]},
 {...fixture,stocks:[big,small,{...short,price:null}]},
 {...fixture,stocks:[big,small,{...short,t:15}]},
 {...fixture,parts:fixture.parts.map((p,i)=>i? p:{...p,grain:'width'})},
 {...fixture,parts:fixture.parts.map((p,i)=>i? p:{...p,rotate:true})}
])assert.equal(search(rejected).length,0);
assert.equal(search(fixture,{maxWork:1}).length,0);
assert.equal(search(fixture,{deadline:Date.now()-1}).length,0);

const campaign=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'../commercial-stage0/results/campaign.json.gz'))));
const {data}=campaign.instances.find(x=>x.seed===930101);
const group='panel|front18';
const front={...data,parts:data.parts.filter(p=>p.material===group),stocks:data.stocks.filter(s=>s.material===group)};
const full=front.stocks.find(s=>s.l===3660);
const anchored=solver.search(front,{bins:Array.from({length:3},()=>({stock:full})),cost:3*full.price},
 {deadline:Date.now()+450,price,mkBin:engine.mkBin});
assert(anchored.length,'diagnostic group should find a cheaper full layout from input alone');
assert.equal(validate(front,anchored[0]).cost,6265);
for(const objective of ['count','cost']){
 const worker=L.loadWorker('initial-plan-worker.js');
 worker.onmessage({data:{type:'first-plan',requestId:42,data,objective,
  settings:{mode:'guillotine',materialMode:'manual',priceMode:'panel',offcutMinEdgeMm:50,offcutMinAreaCm2:100}}});
 assert.equal(worker.result?.type,'first-finished',worker.result?.message);
 const candidates=worker.messages.filter(m=>m.type==='first-candidate');
 for(const m of candidates){const ref=R.score(data,m.plan);assert(ref.ok&&ref.complete,ref.errors.join(';'))}
 assert(candidates.length);
 const last=candidates.at(-1);
 if(objective==='count')assert(!candidates.some(m=>m.source==='anchored-stock-exchange'));
 else if(candidates.some(m=>m.source==='anchored-stock-exchange'))assert(last.plan.cost<=23813);
 else {
  // The work slot can legitimately expire on a loaded runner. Absence is not
  // an optimum claim; the direct deterministic template above is mandatory.
  assert(last.plan.cost<=25408,'optional time limit must retain the old complete result');
 }
}
console.log('Anchored physical stock exchange and reserved cost objective verified.');
