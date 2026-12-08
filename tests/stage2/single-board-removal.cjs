'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib'),path=require('node:path');
const L=require('../independent-b1/lib.js'),R=require('../commercial-stage0/reference.cjs');
const stage=require('../../docs/engine/single-board-removal.js'),{engine}=L.loadEngine();
const archive=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'../commercial-stage0/results/campaign.json.gz'))));
const settings={mode:'guillotine',materialMode:'manual',priceMode:'panel',offcutMinEdgeMm:50,offcutMinAreaCm2:100};
const price=s=>s.price;
function search(data,plan,overrides={}){
 return stage.search(data,plan,{deadline:Date.now()+500,mkBin:engine.mkBin,repack:engine.searchFixedBoards,price,...overrides});
}
function checkGroup(boards,input){
 const placed=boards.flatMap(b=>b.placed),plan={bins:boards,unplaced:[],placedCount:placed.length,
  partArea:placed.reduce((a,p)=>a+p.w*p.h,0),stockArea:boards.reduce((a,b)=>a+b.stock.l*b.stock.w,0),
  cost:boards.reduce((a,b)=>a+price(b.stock),0),unknownCostBins:0};
 const replay=R.score(input,plan),audit=engine.auditCutPlan(plan,input);
 assert(replay.ok&&replay.complete,replay.errors.join('; '));assert(audit.ok,audit.issues.join('; '));
 assert.equal(plan.bins.length,3);return plan;
}
for(const [seed,material,ids,expected,wholeExpected] of [
 [930134,'panel|front18',['s4','s5','s5','s7'],7981,34144],
 [930116,'panel|back8',['s8','s8','s9','s10'],3144,29052]
]){
 const {data}=archive.instances.find(x=>x.seed===seed);
 const sub={...data,parts:data.parts.filter(p=>p.material===material),stocks:data.stocks.filter(s=>s.material===material)};
 const bins=ids.map(id=>({stock:sub.stocks.find(s=>s.id===id)})),prior={bins,cost:bins.reduce((a,b)=>a+price(b.stock),0)};
 const frozen=JSON.stringify(sub),options=search(sub,prior);
 assert(options.length,'recover a physical deletion from raw demand and stock');
 assert(options.some(candidate=>checkGroup(candidate,sub).cost===expected));
 assert.equal(JSON.stringify(sub),frozen,'Never modify authorized inventory');
 assert.equal(search(sub,{...prior,cost:null}).length,0);
 assert.equal(search(sub,prior,{deadline:Date.now()-1}).length,0);
 assert.equal(search({...sub,stocks:sub.stocks.map(s=>s.id===ids[0]?{...s,qty:0}:s)},prior).length,0);
 assert.equal(search({...sub,stocks:sub.stocks.map(s=>s.id===ids[0]?{...s,price:null}:s)},prior).length,0);
 assert.equal(search({...sub,parts:sub.parts.map(p=>({...p,category:'masif'}))},prior).length,0);
 for(const objective of ['count','cost']){
  const worker=L.loadWorker('initial-plan-worker.js');
  worker.onmessage({data:{type:'first-plan',requestId:4,data,objective,settings}});
  assert.equal(worker.result?.type,'first-finished',worker.result?.message);
  const candidates=worker.messages.filter(m=>m.type==='first-candidate');
  assert(candidates.length);
  for(const m of candidates){const r=R.score(data,m.plan);assert(r.ok&&r.complete,r.errors.join('; '))}
  const tagged=candidates.filter(m=>m.source==='single-board-removal');
  if(objective==='count')assert.equal(tagged.length,0);
  else if(tagged.length&&seed===930134)assert.equal(candidates.at(-1).plan.cost,wholeExpected);
 }
}
console.log('Sheet deletion: two raw-input groups, cost-only worker dispatch and conservative negative checks passed.');
