'use strict';
const assert=require('node:assert/strict');
const L=require('../independent-b1/lib.js');
for(const scale of [1,1.25]){
 // The 9×4 relaxed shape dominates 10×4 but its 1 mm terminal strip
 // is narrower than a 3 mm kerf. Rotating one part consumes that strip.
 const data=L.mkData([L.mkPart(0,3*scale,4*scale,{rotate:true}),
  L.mkPart(1,3*scale,4*scale,{rotate:false})],
  [L.mkStock(0,10*scale,7*scale,1,100)],3*scale,0);
 const w=L.loadWorker('optimization-worker.js');
 const run=(input,nodes=150000)=>w.GuillotineExact.feasible(input.parts,
   input.stocks,1,input,Date.now()+4000,nodes);
 const result=run(data);
 assert.equal(result.status,'feasible');
 assert.equal(result.layout.length,1);
 const bins=result.layout.map(b=>({stock:b.stock,placed:b.pieces,cuts:b.cuts,free:b.free}));
 const plan={bins,unplaced:[],placedCount:2,partArea:24*scale*scale,
  stockArea:70*scale*scale,cost:100,unknownCostBins:0};
 assert(L.verifyPlan(data,plan).complete,'complete physical replay');
 assert(L.loadEngine().engine.auditCutPlan(plan,data).ok,'production audit');
 assert.equal(run(data,1).status,'unknown','resource limit is not infeasibility');
 if(scale===1)assert.equal(run({...data,parts:data.parts.map(p=>({...p,rotate:false}))}).status,
  'infeasible','strict terminal slack with no rotation has no witness');
}
console.log('Small-job recovery: verified integer and fractional witnesses; cap stays unknown and impossible variant rejected.');
