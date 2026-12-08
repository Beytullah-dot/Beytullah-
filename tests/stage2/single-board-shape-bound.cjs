'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib'),path=require('node:path');
const L=require('../independent-b1/lib.js');
const R=require('../commercial-stage0/reference.cjs');
const P=require('../../docs/engine/candidate-pool.js');
const {assess}=require('../../docs/engine/single-board-shape-bound.js');
const iso={material:'panel|shape',category:'panel',t:18,grain:'',priceUnit:'panel'};
const piece=(id,l,w,rotate=false)=>({...iso,id,l,w,rotate});
const stock=(id,l,w,qty=1)=>({...iso,id,l,w,qty,price:100});
const pair=[piece('a',3.1,2.2),piece('b',3.1,2.2)];
const fraction={trim:.2,kerf:.35};
assert.equal(assess(pair,[stock('equal',6.95,2.6)],fraction),'may-fit');
assert.equal(assess(pair,[stock('short',6.8,2.7)],fraction),'one-board-impossible');
assert.equal(assess(pair,[stock('short',6.8,2.7),stock('enough',6.95,2.6)],fraction),'may-fit');
assert.equal(assess(pair,[stock('short',6.8,2.7),stock('empty',6.95,2.6,0)],fraction),'one-board-impossible');
assert.equal(assess(pair,[stock('short',6.8,2.7)],{...fraction,maxMs:0}),'unknown');
assert.equal(assess(pair,[stock('short',6.8,2.7)],{...fraction,maxWork:1}),'unknown');
assert.equal(assess(pair,[stock('equal',6.95,2.6)],{...fraction,maxStates:2}),'unknown');
assert.equal(assess(pair,[stock('malformed',NaN,2.7)],fraction),'unknown');
const movable=[piece('a',3,2),piece('b',3,2)];
assert.equal(assess(movable,[stock('wide',5,3)],{kerf:.5,trim:0}),'one-board-impossible');
assert.equal(assess(movable.map(p=>({...p,rotate:true})),[stock('wide',5,3)],{kerf:.5,trim:0}),'may-fit');
// The independent oracle tests actual cut positions and masks, rather
// than building extent skylines or compressing duplicate parts.
const rng=L.rng(81842109);
let fit=0,excluded=0;
for(let i=0;i<220;i++){
 const parts=Array.from({length:rng.int(2,6)},(_,j)=>
  piece('p'+j,rng.int(2,7),rng.int(2,7),rng.int(0,1)===1));
 const stocks=Array.from({length:rng.int(1,2)},(_,j)=>stock('s'+j,rng.int(6,14),rng.int(6,14)));
 const data={parts,stocks,kerf:rng.int(0,2),trim:rng.int(0,1),m3:25000};
 const truth=L.oracle(data).count===1;
 const result=assess(parts,stocks,{...data,maxMs:2000});
 assert.notEqual(result,'unknown');
 if(truth){fit++;assert.equal(result,'may-fit','false exclusion at '+i)}
 if(result==='one-board-impossible'){excluded++;assert(!truth)}
}
assert(fit>=30&&excluded>=30,'oracle mix must exercise both directions');
const frozen=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'../commercial-stage0/results/campaign.json.gz'))));
const {data}=frozen.instances.find(i=>i.seed===930124);
const k='panel|front18',front=data.parts.filter(p=>p.material===k),shapes=data.stocks.filter(s=>s.material===k);
assert.equal(front.length,15);assert.equal(shapes.length,2);
for(const s of shapes)assert.equal(assess(front,[s],data),'one-board-impossible');
const worker=L.loadWorker('initial-plan-worker.js');
worker.onmessage({data:{type:'first-plan',requestId:16,data,objective:'cost',
 settings:{mode:'guillotine',materialMode:'manual',priceMode:'panel',offcutMinEdgeMm:50,offcutMinAreaCm2:100}}});
const plan=worker.messages.filter(m=>m.type==='first-candidate').at(-1).plan;
const audited=R.score(data,plan);
assert(audited.ok&&audited.complete);
assert.equal(audited.count,15);
function verify(options={}){
 const w=L.loadWorker('optimality-worker.js');
 w.onmessage({data:{type:'certify',requestId:17,data,plan,priceMode:'panel',...options}});
 assert.equal(w.result.type,'certificate');
 assert.equal(w.result.requestId,17);
 return w.result;
}
const result=verify();
assert.equal(result.count.method,'single-board-guillotine-shape');
assert.equal(result.count.lowerBound,15);
assert.equal(P.outcome(plan,'count',result.count).status,'proven');
assert.equal(result.cost.lowerBound,27955);
assert.equal(P.outcome(plan,'cost',result.cost).status,'gap');
assert(result.cost.lowerBound<plan.cost);
const auto=verify({allowMaterialAssignment:true});
assert.notEqual(auto.count.method,'single-board-guillotine-shape');
const unknown=verify({data:{...data,stocks:[...data.stocks,{...shapes[0],id:'unknown',price:null}]}});
assert.equal(unknown.cost.status,'unknown-price');
assert.equal(unknown.cost.proven,false);
const alias=verify({data:{...data,stocks:[...data.stocks,{...shapes[0],id:'alias',l:8000,w:8000,material:k.toUpperCase()}]}});
assert.notEqual(alias.count.method,'single-board-guillotine-shape');
console.log('Single-board shape proof: '+fit+' independent feasible, '+excluded+' safely excluded; shipped worker proves 15 and bounds cost without a cost-optimal label.');
if(process.argv[2]){
 const {spawnSync}=require('node:child_process');
 assert(front.every(p=>p.rotate===false)&&data.trim===0);
 for(const s of shapes){
  const down=v=>Math.floor(v*100)-1,up=v=>Math.ceil(v*100)+1;
  const input=[front.length+' '+up(s.l)+' '+up(s.w)+' '+down(data.kerf),
   ...front.map(p=>down(p.l)+' '+down(p.w))].join('\n')+'\n';
  const r=spawnSync(process.argv[2],{input,encoding:'utf8',timeout:30000});
  assert.equal(r.status,0,r.stderr||r.stdout||r.error?.message);
  assert.match(r.stdout,/32767 masks.*IMPOSSIBLE/);
  console.log(s.l+'×'+s.w+': '+r.stdout.trim());
 }
}
