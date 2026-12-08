/* Try deleting one sheet from an audited cost plan. Small, bounded
 * constructive searches only; every output requires both physical audits. */
(function(root){
'use strict';
function anchored(d,boards,{deadline,mkBin}){
 const k=d.kerf,t=d.trim;
 if(d.parts.some(p=>p.rotate!==false||p.grain==='width'||
    (p.t??null)!==(d.parts[0].t??null)))return null;
 const ordered=boards.slice().sort((a,b)=>a.l-b.l);
 const [narrow,wide,wide2]=ordered;
 if(!(narrow.l<wide.l&&narrow.w>=wide.w&&wide.l===wide2.l&&wide.w===wide2.w)||
    boards.some(s=>(s.t??null)!==(wide.t??null)))return null;
const W=s=>s.l-2*t,H=s=>s.w-2*t;
const big=d.parts.filter(p=>2*p.l+k>W(wide)),small=d.parts.filter(p=>2*p.l+k<=W(wide));
if(big.length<6||big.length>14||small.length<6||small.length>20)return null;
let work=60000;
const spend=()=>--work>=0&&((work&63)!==0||Date.now()<deadline);
const fits=(n,span)=>n<=span+1e-7&&(Math.abs(n-span)<1e-7||n+k<=span+1e-7);
const height=rows=>rows.reduce((s,p)=>s+p.w+k,0)-k;
const buckets=[...new Set(big.map(p=>[p.l,p.w].join(',')))].map(tag=>big.filter(p=>[p.l,p.w].join(',')===tag));
const widthSet=[...new Set(small.map(p=>p.l))].sort((a,b)=>a-b);
if(buckets.length>5||widthSet.length>5)return null;
const selections=[];
function combos(i,q){
 if(!spend()||selections.length>=768)return;
 if(i===buckets.length){if(q.some(Boolean))selections.push(q);return}
 for(let n=0;n<=buckets[i].length;n++)combos(i+1,q.concat(n))
}
combos(0,[]);
const select=(counts,skip=counts.map(()=>0))=>buckets.flatMap((b,i)=>b.slice(skip[i],skip[i]+counts[i])).sort((a,b)=>b.w-a.w||b.l-a.l);
function widths(used){
 if(!used.length||!fits(height(used),H(wide)))return [];
 const strip=Math.max(...used.map(p=>p.l));
 if(used.some(p=>!fits(p.l,strip)))return [];
 const span=W(wide)-strip-k;
 return widthSet.flatMap((a,i)=>widthSet.slice(i).filter(b=>fits(a+b+k,span)).map(b=>({cols:[a,b],strip})));
}
function stack(rem,cols){
 const out=cols.map(()=>[]),size=cols.map(()=>0);
 function go(i){
  if(!spend())return false;
  if(i===rem.length)return size.every(s=>s&&fits(s,H(wide)));
  const p=rem[i],seen=new Set();
  for(let j=0;j<cols.length;j++){
   const a=size[j],key=cols[j]+','+a;
   if(seen.has(key)||!fits(p.l,cols[j])||a+p.w+(a?k:0)>H(wide))continue;
   seen.add(key);size[j]=a+p.w+(a?k:0);out[j].push(p);
   if(go(i+1))return true;size[j]=a;out[j].pop();
  }
  return false;
 }
 return go(0)?out:null;
}
function tails(h){
 const out=[];
 for(let i=0;i<small.length;i++){
  if(!spend())return [];
  const a=small[i];if(!fits(a.w,h))continue;
  for(let j=i+1;j<small.length;j++){
   const b=small[j];if(!fits(b.w,h)||!fits(a.l+b.l+k,W(narrow)))continue;
   out.push([a,b]);
   for(let n=j+1;n<small.length;n++){
    if(!spend())return [];
    const c=small[n];if(fits(c.w,h)&&fits(a.l+b.l+c.l+2*k,W(narrow)))out.push([a,b,c])
   }
  }
 }
 return out.sort((a,b)=>b.reduce((sum,p)=>sum+p.w*p.l,0)-a.reduce((sum,p)=>sum+p.w*p.l,0));
}
const round=x=>Math.round(x*1e6)/1e6;
function cut(b,r,axis,n,label){
 const x=axis==='vertical',span=x?r.w:r.h;
 if(Math.abs(span-n)<1e-7)return [r,null];
 if(!fits(n,span))throw Error('cut not representable');
 const at=round((x?r.x:r.y)+n+k/2);
 b.cuts.push({x1:x?at:r.x,y1:x?r.y:at,x2:x?at:round(r.x+r.w),y2:x?round(r.y+r.h):at,
  axis,at,source:{...r},label,number:b.cuts.length+1});
 return x?[{...r,w:n},{...r,x:round(r.x+n+k),w:round(r.w-n-k)}]:
  [{...r,h:n},{...r,y:round(r.y+n+k),h:round(r.h-n-k)}];
}
function keep(b,r){if(r&&r.w>0&&r.h>0)b.free.push(r)}
function fill(b,r,list,axis){
 const x=axis==='vertical';
 for(const p of list){
  const [slice,rest]=cut(b,r,axis,x?p.l:p.w,p.label);
  const [cell,waste]=cut(b,slice,x?'horizontal':'vertical',x?p.w:p.l,p.label);
  b.placed.push({...p,x:cell.x,y:cell.y,w:p.l,h:p.w,rotated:false});keep(b,waste);r=rest;
 }
 return r;
}
for(const q0 of selections){
 if(!spend())return null;
 const l0=select(q0),tailHeight=H(narrow)-height(l0)-k;
 if(tailHeight<=0||l0.some(p=>!fits(p.l,W(narrow))))continue;
 const tailSets=tails(tailHeight);if(!tailSets.length)continue;
 for(const q1 of selections){
  if(!spend())return null;
  const q2=buckets.map((b,i)=>b.length-q0[i]-q1[i]);if(q2.some(n=>n<0))continue;
  const l1=select(q1,q0),l2=select(q2,q0.map((n,i)=>n+q1[i]));
  for(const a of widths(l1))for(const b of widths(l2))for(const tail of tailSets){
   if(!spend())return null;
   const ids=new Set(tail.map(p=>p.id)),remaining=small.filter(p=>!ids.has(p.id)).sort((a,b)=>b.l-a.l||b.w-a.w);
   const rows=stack(remaining,[...a.cols,...b.cols]);if(!rows)continue;
   try{
    const short=mkBin(narrow,t),last=fill(short,short.free.pop(),l0,'horizontal');
    keep(short,fill(short,last,tail,'vertical'));
    const gr=[[l1,a],[l2,b]].map(([anchors,p],i)=>{
     const bin=mkBin(i?wide2:wide,t);
     const [strip,right]=cut(bin,bin.free.pop(),'vertical',p.strip,'anchor');
     keep(bin,fill(bin,strip,anchors,'horizontal'));
     const [one,rest]=cut(bin,right,'vertical',p.cols[0],'column');
     const [two,off]=cut(bin,rest,'vertical',p.cols[1],'column');
     keep(bin,fill(bin,one,rows[2*i],'horizontal'));keep(bin,fill(bin,two,rows[2*i+1],'horizontal'));keep(bin,off);
     return bin;
    });
    return [short,...gr];
   }catch(_){}
  }
 }
}
return null;
}

function search(input,incumbent,{deadline,price,mkBin,repack}){
 const {parts,stocks,kerf,trim}=input;
 if(!Number.isFinite(deadline)||Date.now()+8>=deadline||
    !Number.isFinite(incumbent.cost)||incumbent.bins.length!==4||
    parts.length<10||parts.length>32||stocks.length>12||
    !Number.isFinite(kerf)||kerf<0||!Number.isFinite(trim)||trim<0||
    parts.some(p=>p.category!=='panel'||!Number.isFinite(p.l)||!Number.isFinite(p.w)||p.l<=0||p.w<=0))
  return [];
 const byId=new Map(stocks.map(s=>[s.id,s])),used=new Map(),rows=[];
 if(byId.size!==stocks.length)return [];
 const w=s=>s.l-2*trim,h=s=>s.w-2*trim;
 const area=s=>(w(s)+kerf)*(h(s)+kerf);
 for(const b of incumbent.bins){
  const s=byId.get(b.stock.id);
  if(!s||s.category!=='panel'||!Number.isSafeInteger(s.qty)||s.qty<=0||
     !Number.isFinite(w(s))||!Number.isFinite(h(s))||w(s)<=0||h(s)<=0||
     !Number.isFinite(price(s))||price(s)<0)return [];
  const n=(used.get(s.id)||0)+1;
  if(n>s.qty)return [];
  used.set(s.id,n);rows.push(s);
 }
 const sum=rows.reduce((n,s)=>n+area(s),0);
 const demand=parts.reduce((n,p)=>n+(p.l+kerf)*(p.w+kerf),0);
 const drops=rows.map((s,i)=>({s,i})).filter(({s})=>price(s)>0&&sum-area(s)+.001>=demand)
  .sort((a,b)=>area(a.s)-area(b.s)||price(b.s)-price(a.s));
 const seen=new Set(),out=[];
 for(const {s,i} of drops){
  if(Date.now()+8>=deadline||seen.size>=2)break;
  if(seen.has(s.id))continue;
  seen.add(s.id);
  const boards=rows.filter((_,j)=>j!==i);
  const a=anchored(input,boards,{deadline:Math.min(deadline,Date.now()+35),mkBin});
  if(a){out.push(a);continue}
  const b=repack(input,boards,{deadline,maxTrials:128});
  if(b?.bins.length===3&&b.placedCount===parts.length&&Number.isFinite(b.cost)&&b.cost<incumbent.cost)
   out.push(b.bins);
 }
 return out;
}
const api=Object.freeze({search});root.BeythausSingleBoardRemoval=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof self!=='undefined'?self:globalThis);
