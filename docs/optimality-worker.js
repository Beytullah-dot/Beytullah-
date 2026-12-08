/* Beythaus Cut — bounded, cancelable global cost/area proof worker.
 * Receives an already independently audited physical plan from the UI.
 * Proof uses relaxed exact integer stock quantity-cover optimization.
 */
'use strict';
importScripts('./engine/material-policy.js','./engine/fullspan-strip-exact.js',
 './engine/optimality-certificate.js','./engine/dual-feasible-cover.js',
 './engine/single-board-shape-bound.js');
self.onmessage=event=>{
 const job=event.data||{};
 if(job.type!=='certify')return;
 try{
  const started=Date.now();
  const options={auditOK:true,maxStates:120000,maxMs:2200,
   allowMaterialAssignment:!!job.allowMaterialAssignment,
   priceMode:job.priceMode,m3:job.m3};
  const area=self.BeythausOptimalityCertificate.certify(job.plan,job.data,
   {...options,objective:'area'});
  let cost=self.BeythausOptimalityCertificate.certify(job.plan,job.data,
   {...options,objective:'cost'});
  let count=self.BeythausOptimalityCertificate.certify(job.plan,job.data,
   {...options,objective:'count'});
  // Never apply a fixed-material relaxation to an automatic assignment.
  if(!job.allowMaterialAssignment&&job.plan.unplaced.length===0&&
     job.plan.placedCount===job.data.parts.length){
   const dual=self.BeythausDualFeasibleCover.solve({...job.data,m3:job.m3},
    {priceMode:job.priceMode,maxMs:1400});
   function strengthen(old,objective,value){
    const lower=dual[objective];
    if(dual.status!=='optimal-relaxation'||old.proven||!Number.isFinite(lower)||
       !Number.isFinite(value)||lower>value||lower<=(old.lowerBound??-Infinity))return old;
    const gap=value-lower;
    return {...old,lowerBound:lower,method:'dual-feasible-stock-cover',status:'gap',
     gap,gapPercent:value>0?100*gap/value:null};
   }
   count=strengthen(count,'count',job.plan.bins.length);
   cost=strengthen(cost,'cost',job.plan.cost);
  }
  // Run the optional shape bound after existing proofs; never replace a
  // completed result with UNKNOWN or let this experiment consume its budget.
  try{
   ({count,cost}=self.BeythausSingleBoardShapeBound.strengthen(job.data,count,cost,
    options,self.BeythausMaterialPolicy.stockPrice,8000-(Date.now()-started)));
  }catch(_optionalError){/* preserve the already computed certificates */}
  self.postMessage({type:'certificate',requestId:job.requestId,area,cost,count});
 }catch(error){
  self.postMessage({type:'error',requestId:job.requestId,
   message:String(error?.message||error)});
 }
};
