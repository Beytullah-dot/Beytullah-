'use strict';
const assert=require('node:assert/strict');
const L=require('../independent-b1/lib.js');
const G=require('../independent-b1/gen.js');
const w=L.loadWorker('optimality-worker.js');
const solve=(d,opts)=>w.BeythausDualFeasibleCover.solve(d,{maxMs:5000,...opts});
const parts=Array.from({length:12},(_,i)=>L.mkPart(i,i<8?396:596,716,{rotate:false}));
const stocks=[L.mkStock(0,2800,2100,9,2300),L.mkStock(1,3660,1830,9,3013)];
const narrow=L.mkData(parts,stocks,3.2,10);
const r=solve(narrow);
assert.equal(r.status,'optimal-relaxation');
assert.equal(r.count,1);
assert.equal(r.cost,3013,'2 rows on the cheaper sheet cannot hold all expanded widths');
assert.equal(solve({...narrow,stocks:stocks.map((s,i)=>({...s,price:i?s.price:null}))}).cost,null);
const limited=solve(narrow,{maxNodes:1});
assert.deepEqual(JSON.parse(JSON.stringify(limited)),{status:'unknown-limit',count:null,cost:null,nodes:2});
let checked=0;
for(const name of ['generic','boundary','grain']){
 for(let seed=0;seed<50;seed++)for(const allowNarrowScrapCuts of [false,true]){
  const data={...G.family(name,173800+seed),allowNarrowScrapCuts};
  if(!data.parts.length||data.parts.length>8)continue;
  const o=L.oracle(data,{sliver:allowNarrowScrapCuts?'relaxed':'strict'});
  const dual=solve(data);
  if(o.feasible){
   assert.equal(dual.status,'optimal-relaxation');
   assert(dual.count<=o.count,JSON.stringify({name,seed,allowNarrowScrapCuts,dual,o}));
   if(Number.isFinite(o.cost))assert(dual.cost===null||dual.cost<=o.cost+1e-7);
   checked++;
  }
 }
}
assert(checked>=100);
console.log('Independent exact oracle: '+checked+' feasible strict/relaxed cases; no count or cost bound exceeded optimum.');
