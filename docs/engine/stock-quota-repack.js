/* Bounded cost-only experiment. Try a cheaper stock multiset of identical
 * count, then repack from original parts. Neither quota nor search failure
 * is a proof. Caller verifies each resulting tree with both auditors. */
(function(root){
'use strict';
const EPS=1e-7;
function candidates(input,incumbent,price,deadline){
 const {parts,stocks,kerf:k,trim}=input;
 if(Date.now()>=deadline||!Number.isFinite(incumbent.cost)||
    parts.length<8||parts.length>200||stocks.length>12||
    !Number.isFinite(k)||k<0||!Number.isFinite(trim)||trim<0||
    incumbent.unplaced?.length||incumbent.bins.length<2||
    parts.some(p=>p.category!=='panel'||!Number.isFinite(p.l)||!Number.isFinite(p.w)||
     p.l<=0||p.w<=0))return [];
 const originals=new Map(stocks.map(s=>[s.id,s])),counts=new Map();
 if(originals.size!==stocks.length)return [];
 const choices=new Map();
 for(const s of stocks){
  if(s.category!=='panel'||!Number.isSafeInteger(s.qty)||s.qty<1||
     !Number.isFinite(s.l)||!Number.isFinite(s.w)||s.l<=2*trim||s.w<=2*trim)continue;
  const p=price(s);
  if(!Number.isFinite(p)||p<0)continue;
  const w=s.l-2*trim,h=s.w-2*trim;
  choices.set(s.id,{s,p,w,h,area:(w+k)*(h+k)});
 }
 let capacity=0;
 for(const b of incumbent.bins){
  const v=choices.get(b.stock.id);
  if(!v)return [];
  const n=(counts.get(v.s.id)||0)+1;
  if(n>v.s.qty)return [];
  counts.set(v.s.id,n);capacity+=v.area;
 }
 const demand=parts.reduce((sum,p)=>sum+(p.l+k)*(p.w+k),0),out=[];
 for(const [id,count] of counts){
  for(const [other,to] of choices){
   if(Date.now()>=deadline)return [];
   const from=choices.get(id);
   // Only compare similarly sized panels in this neighborhood. Tiny
   // remnants and exchanges that alter the number of boards are separate.
   if(other===id||to.p>=from.p-EPS||to.area<from.area*.8-EPS||
      (to.s.t??null)!==(from.s.t??null))continue;
   const upper=Math.min(2,count,to.s.qty-(counts.get(other)||0));
   for(let n=upper;n>0;n--){
    if(capacity+n*(to.area-from.area)+.001<demand)continue;
    const caps=new Map(counts);
    caps.set(id,count-n);caps.set(other,(caps.get(other)||0)+n);
    const limited=stocks.filter(s=>caps.get(s.id)>0).map(s=>({...s,qty:caps.get(s.id)}));
    out.push({limited,gain:n*(from.p-to.p)});
   }
  }
 }
 return out.sort((a,b)=>b.gain-a.gain).slice(0,2);
}
function search(input,incumbent,{optimize,price,deadline}){
 const proposals=candidates(input,incumbent,price,deadline);
 const originals=new Map(input.stocks.map(s=>[s.id,s])),out=[];
 for(const {limited} of proposals){
  if(Date.now()+12>=deadline)break;
  const p=optimize({...input,stocks:limited},false,false,'economic',{deadline,maxTrials:24,keepComplete:true});
  if(!p||p.unplaced?.length||p.placedCount!==input.parts.length||
     p.bins.length!==incumbent.bins.length||!Number.isFinite(p.cost)||
     p.cost>=incumbent.cost-EPS)continue;
  if(p.bins.some(b=>!originals.has(b.stock.id)))continue;
  // Quotas are search hints, never replacement inventory descriptors.
  out.push(p.bins.map(b=>({...b,stock:originals.get(b.stock.id)})));
  break; // Highest nominal saving first; leave time for other material groups.
 }
 return out;
}
const api=Object.freeze({search});root.BeythausStockQuotaRepack=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof self!=='undefined'?self:globalThis);
