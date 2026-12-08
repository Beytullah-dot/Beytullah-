/* Constructive search only: exchange one of three equal full panels for
 * two smaller ones. The long fixed-direction pieces anchor a left strip on
 * each retained panel. Try two more vertical columns alongside each strip.
 * Return only physical cut trees; the caller independently audits them.
 */
(function(root){
'use strict';
const eps=1e-7;
const round=x=>Math.round(x*1e6)/1e6;
function search(input,incumbent,{deadline,maxWork=60000,price,mkBin}){
 const {parts,stocks,kerf:k,trim}=input;
 if(!Number.isFinite(deadline)||Date.now()>=deadline||
    !Number.isFinite(k)||k<0||!Number.isFinite(trim)||trim<0||
    parts.length<9||parts.length>30||stocks.length>12||
    !Number.isFinite(incumbent.cost)||incumbent.bins.length!==3||
    parts.some(p=>p.rotate!==false||p.grain==='width'||p.category!=='panel'||
     !Number.isFinite(p.l)||!Number.isFinite(p.w)||p.l<=0||p.w<=0||
     (p.t??null)!==(parts[0].t??null)))return [];
 const id=incumbent.bins[0].stock.id;
 if(!incumbent.bins.every(b=>b.stock.id===id))return [];
 const large=stocks.find(s=>s.id===id&&s.qty>=3);
 const w=s=>round(s.l-2*trim),h=s=>round(s.w-2*trim);
 const compatible=s=>(s.category==='panel'&&(parts[0].t==null||Math.abs(parts[0].t-s.t)<1e-6));
 if(!large||!compatible(large)||!Number.isFinite(price(large))||price(large)<0)return [];
 const W=w(large),H=h(large);
 const long=parts.filter(p=>2*p.l+k>W).sort((a,b)=>b.l-a.l||b.w-a.w);
 const small=parts.filter(p=>2*p.l+k<=W);
 if(long.length<2||long.length>9||small.length<5||small.length>21||
    long.some(p=>p.l>W||p.w>H))return [];
 const sum=(g,get)=>g.reduce((a,p)=>a+get(p),0);
 const height=g=>sum(g,p=>p.w)+Math.max(0,g.length-1)*k;
 const widths=[...new Set(small.map(p=>p.l))].sort((a,b)=>a-b);
 if(widths.length>5)return [];
 let left=maxWork;
 const spend=()=>--left>=0&&((left&63)!==0||Date.now()<deadline);
 const gap=(span,size)=>Math.abs(span-size)<eps||span>=size+k-eps;
 const sizeOK=(r,p)=>gap(r[0],p.l)&&gap(r[1],p.w);
 // Seeds for each spare stock: one piece or two sharing one full cut.
 function patterns(s){
  const out=[],W=w(s),H=h(s);
  for(let i=0;i<small.length;i++){
   const a=small[i];
   if(sizeOK([W,H],a))out.push({i,j:-1,axis:'vertical',area:a.l*a.w});
   for(let j=i+1;j<small.length;j++){
    if(!spend())return [];
    const b=small[j],area=a.l*a.w+b.l*b.w;
    if(gap(W,a.l+b.l+k)&&gap(H,a.w)&&gap(H,b.w))
     out.push({i,j,axis:'vertical',area});
    if(gap(H,a.w+b.w+k)&&gap(W,a.l)&&gap(W,b.l))
     out.push({i,j,axis:'horizontal',area});
   }
  }
  return out.sort((a,b)=>b.area-a.area).slice(0,36);
 }
 const options=stocks.filter(s=>s.id!==id&&s.qty>0&&compatible(s)&&
  w(s)>0&&h(s)>0&&w(s)*h(s)<W*H&&Number.isFinite(price(s))&&price(s)>=0)
  .map(s=>({s,p:price(s),patterns:patterns(s)})).filter(s=>s.patterns.length);
 const pairs=[];
 for(let i=0;i<options.length;i++)for(let j=i;j<options.length;j++){
  const a=options[i],b=options[j],cost=2*price(large)+a.p+b.p;
  if(i===j&&a.s.qty<2||cost>=incumbent.cost-eps)continue;
  pairs.push({a,b,cost});
 }
 pairs.sort((a,b)=>a.cost-b.cost);
 const choices=(span)=>widths.flatMap((a,i)=>widths.slice(i)
  .filter(b=>gap(span,a+b+k)).map(b=>[a,b]));
 const boards=[];
 // Two equal stock rows: force the first anchor to the first board to
 // remove mirrored states; no stock identity or input order is changed.
 for(let mask=1;mask<(1<<long.length)-1;mask+=2){
  if(!spend())break;
  const a=[],b=[];long.forEach((p,i)=>(mask&(1<<i)?a:b).push(p));
  if(!gap(H,height(a))||!gap(H,height(b)))continue;
  const x=Math.max(...a.map(p=>p.l)),y=Math.max(...b.map(p=>p.l));
  if(a.some(p=>!gap(x,p.l))||b.some(p=>!gap(y,p.l)))continue;
  for(const ca of choices(W-x-k))for(const cb of choices(W-y-k)){
   if(!spend())break;
   boards.push({a,b,x,y,ca,cb});
  }
 }
 if(!boards.length)return [];
 const ordered=small.map((p,i)=>({p,i})).sort((a,b)=>b.p.l-a.p.l||b.p.w-a.p.w);
 function stack(cols,used){
  const fills=[0,0,0,0],out=[[],[],[],[]];
  function place(i){
   if(!spend())return false;
   if(i===ordered.length)return fills.every(v=>v>0&&gap(H,v));
   const {p,i:idx}=ordered[i];
   if(used&(1<<idx))return place(i+1);
   const seen=new Set();
   for(let j=0;j<4;j++){
    const previous=fills[j],key=cols[j]+','+previous;
    if(seen.has(key)||!gap(cols[j],p.l)||previous+p.w+(previous?k:0)>H+eps)continue;
    seen.add(key);fills[j]=round(previous+p.w+(previous?k:0));out[j].push(p);
    if(place(i+1))return true;
    out[j].pop();fills[j]=previous;
   }
   return false;
  }
  return place(0)?out:null;
 }
 const bits=p=>(1<<p.i)|(p.j<0?0:1<<p.j);
 const pieces=p=>p.j<0?[small[p.i]]:[small[p.i],small[p.j]];
 function build({a,b,x,y,ca,cb},rows,pair,p,q){
  const keep=(bin,r)=>{if(r&&r.w>eps&&r.h>eps)bin.free.push(r)};
  function cut(bin,r,axis,n,label){
   const vert=axis==='vertical',span=vert?r.w:r.h;
   if(Math.abs(span-n)<eps)return [r,null];
   if(n<=0||!gap(span,n))throw Error('unsafe cut');
   const at=round((vert?r.x:r.y)+n+k/2);
   bin.cuts.push({x1:vert?at:r.x,y1:vert?r.y:at,x2:vert?at:round(r.x+r.w),
    y2:vert?round(r.y+r.h):at,axis,at,source:{...r},label,number:bin.cuts.length+1});
   return vert?[{...r,w:n},{...r,x:round(r.x+n+k),w:round(r.w-n-k)}]:
    [{...r,h:n},{...r,y:round(r.y+n+k),h:round(r.h-n-k)}];
  }
  function fill(bin,r,items,axis){
   const vert=axis==='vertical';
   for(const p of items){
    const [slice,rest]=cut(bin,r,axis,vert?p.l:p.w,p.label);
    const [cell,off]=cut(bin,slice,vert?'horizontal':'vertical',vert?p.w:p.l,p.label);
    bin.placed.push({...p,x:cell.x,y:cell.y,w:p.l,h:p.w,rotated:false});
    keep(bin,off);r=rest;
   }
   keep(bin,r);
  }
  try{
   const retained=[[a,x,ca,rows[0],rows[1]],[b,y,cb,rows[2],rows[3]]].map(([anchors,wide,col,r0,r1])=>{
    const bin=mkBin(large,trim);
    const [strip,right]=cut(bin,bin.free.pop(),'vertical',wide,'Boy şeridi');
    fill(bin,strip,anchors,'horizontal');
    const [c0,rest]=cut(bin,right,'vertical',col[0],'Yan şerit');
    const [c1,off]=cut(bin,rest,'vertical',col[1],'Yan şerit');
    fill(bin,c0,r0,'horizontal');fill(bin,c1,r1,'horizontal');keep(bin,off);
    return bin;
   });
   return retained.concat([[pair.a.s,p],[pair.b.s,q]].map(([s,t])=>{
    const bin=mkBin(s,trim);
    fill(bin,bin.free.pop(),pieces(t),t.axis);
    return bin;
   }));
  }catch(_){return null}
 }
 const found=[];
 for(const pair of pairs){
  for(const layout of boards){
   const cols=[...layout.ca,...layout.cb];
   for(const p of pair.a.patterns)for(const q of pair.b.patterns){
    if(!spend())return found;
    if(bits(p)&bits(q))continue;
    const rows=stack(cols,bits(p)|bits(q));
    if(!rows)continue;
    const bins=build(layout,rows,pair,p,q);
    if(bins)found.push(bins);
    // Permit a few different physical layouts to compete for usable
    // offcut without running another unconstrained optimization.
    if(found.length>=4)return found;
   }
  }
 }
 return found;
}
const api=Object.freeze({search});root.BeythausAnchoredStockExchange=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof self!=='undefined'?self:globalThis);
