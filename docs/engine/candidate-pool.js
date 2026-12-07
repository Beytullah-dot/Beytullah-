/* Rank audited plans independently of the strategy that produced them.
 * Proofs are never copied between candidates. All sizes are normalized mm. */
(function(root){
'use strict';
const objectives=['count','cost','area'];
const EPS=1e-7;
function create({evaluate}){
 if(typeof evaluate!=='function')throw new TypeError('Candidate audit required');
 const best={count:null,cost:null,area:null};
 function better(a,b,target){
  if(!b)return true;
  if(a.complete!==b.complete)return a.complete;
  if(a.placed!==b.placed)return a.placed>b.placed;
  const av=a[target],bv=b[target];
  if(av===null||bv===null){
   if(av!==bv)return av!==null;
   // Neither candidate has an economic score. Prefer geometry, not a
   // partial sum masquerading as the recorded total cost.
  }else{
   if(av<bv-EPS)return true;
   if(av>bv+EPS)return false;
  }
  return a.offcut>b.offcut+EPS;
 }
 function offer(plan,data,source){
  const e=evaluate(plan,data);
  if(!e.ok)return false;
  const entry={plan,data,source,complete:e.complete,placed:e.placed,
   count:e.count,area:e.area,cost:e.cost,offcut:e.offcut};
  for(const target of objectives)if(better(entry,best[target],target))best[target]=entry;
  return true;
 }
 return {offer,get:target=>best[target]??null};
}
function largestOffcut(plan,data){
 let area=0;
 const minEdge=data.minEdge??50,minArea=data.minArea??10000;
 for(const bin of plan.bins)for(const r of bin.free||[]){
  if(r.w>=minEdge&&r.h>=minEdge&&r.w*r.h>=minArea)area=Math.max(area,r.w*r.h);
 }
 return area;
}
function outcome(plan,target,certificate){
 if(!plan||plan.unplaced?.length)return {status:'incomplete'};
 if(target==='cost'&&(plan.cost===null||certificate?.status==='unknown-price'||
  certificate?.groups?.some(g=>g.status==='unknown-price')))return {status:'unknown-price'};
 const upper=target==='count'?plan.bins.length:target==='area'?plan.stockArea:plan.cost;
 const lower=certificate?.lowerBound;
 if(certificate?.proven===true&&Number.isFinite(upper))return {status:'proven'};
 if(Number.isFinite(lower)&&lower>0&&Number.isFinite(upper)&&upper>=lower)
  return {status:'gap',percent:100*(upper-lower)/lower};
 return {status:'unproven'};
}
const api=Object.freeze({create,largestOffcut,outcome});
root.BeythausCandidatePool=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof self!=='undefined'?self:typeof window!=='undefined'?window:globalThis);
