/* Safe integer stock-multiset bounds from necessary rectangle-packing
 * conditions. Fixed material assignment only. Incomplete search proves
 * nothing. No real layout or production side effects. */
(function(root){
'use strict';
const P=root.BeythausMaterialPolicy;
const norm=x=>String(x??'').trim().toLocaleLowerCase('tr-TR');
const compatible=(p,s)=>norm(p.material)===norm(s.material)&&
 (p.t==null||s.t!=null&&Math.abs(p.t-s.t)<1e-6);
function solve(data,{priceMode='panel',maxNodes=160000,maxMs=500}={}){
 const deadline=Date.now()+maxMs;
 let nodes=0,totalCount=0,totalCost=0,knownCost=true;
 const groups=[];
 const stop=status=>({status,count:null,cost:null,nodes});
 if(!P||!Array.isArray(data?.parts)||!data.parts.length||!Array.isArray(data.stocks))
  return stop('invalid');
 const dims=[data.kerf,data.trim,...data.parts.flatMap(p=>[p.l,p.w]),...data.stocks.flatMap(s=>[s.l,s.w])];
 let scale=1;
 const good=(v,f)=>Number.isFinite(v)&&v>=0&&Number.isSafeInteger(Math.round(v*f))&&Math.round(v*f)/f===v;
 while(scale<=1000&&dims.some(v=>!good(v,scale)))scale*=10;
 if(scale>1000)return stop('unsupported-precision');
 const g=v=>Math.round(v*scale),k=g(data.kerf),t=g(data.trim);
 const materials=new Map();
 for(const p of data.parts){
  const key=norm(p.material);
  if(!materials.has(key))materials.set(key,[]);
  materials.get(key).push(p);
 }
 for(const [material,parts] of materials){
  if(Date.now()>=deadline)return stop('unknown-limit');
  const stocks=data.stocks.filter(s=>norm(s.material)===material&&s.qty>0&&g(s.l)>2*t&&g(s.w)>2*t);
  if(!stocks.length||stocks.length>8||parts.length>500||
     stocks.some(s=>!Number.isSafeInteger(s.qty)))return stop('scope-limited');
  const W=stocks.map(s=>g(s.l)-2*t+k),H=stocks.map(s=>g(s.w)-2*t+k);
  const areas=W.map((w,i)=>w*H[i]),totalQty=stocks.map(s=>Math.min(parts.length,s.qty));
  if(!areas.every(Number.isSafeInteger)||
    !Number.isSafeInteger(areas.reduce((sum,a,i)=>sum+a*totalQty[i],0)))return stop('unsupported-precision');
  const prices=stocks.map(s=>{
   const price=P.stockPrice(s,{priceMode,m3:data.m3});
   if(!Number.isFinite(price)||price<0)return null;
   let cents=Math.floor(price*100);
   if(!Number.isSafeInteger(cents))return null;
   if(cents/100>price)cents--;
   return cents;
  });
  const canCost=prices.every(x=>x!==null)&&
   Number.isSafeInteger(prices.reduce((sum,v,i)=>sum+v*totalQty[i],0));
  if(!canCost)knownCost=false;
  const boxes=parts.map(p=>{
   const o=(p.rotate!==false?[false,true]:[false]).filter(r=>P.grainAllows(p,null,r))
    .map(r=>[g(r?p.w:p.l)+k,g(r?p.l:p.w)+k])
    .filter(([w,h])=>w>k&&h>k);
   const byStock=stocks.map((s,i)=>compatible(p,s)?o.filter(([w,h])=>w<=W[i]&&h<=H[i]):[]);
   const mask=byStock.reduce((m,x,i)=>x.length?m|(1<<i):m,0);
   return {o:o.filter(([w,h])=>byStock.some(a=>a.some(([x,y])=>x===w&&y===h))),byStock,mask,area:(g(p.l)+k)*(g(p.w)+k)};
  });
  if(boxes.some(b=>!b.mask||!Number.isSafeInteger(b.area))||
     !Number.isSafeInteger(boxes.reduce((s,b)=>s+b.area,0)))return stop('no-bound');
  const unique=new Map();
  function add(demand,cap){
   if(!demand||!Number.isSafeInteger(demand)||!cap.every(Number.isSafeInteger))return;
   const key=cap.join(',');
   if((unique.get(key)?.demand??0)<demand)unique.set(key,{demand,cap});
  }
  // Hall-style necessary cut: parts that fit exclusively in a stock subset
  // must fit there collectively; expand every part and usable board by kerf.
  for(let mask=1;mask<(1<<stocks.length);mask++){
   const demand=boxes.reduce((sum,b)=>(b.mask&~mask)===0?sum+b.area:sum,0);
   add(demand,areas.map((a,i)=>mask&(1<<i)?a:0));
  }
  // Floor(w/a), floor(h/b) are conservative scales: on any chain of
  // nonoverlapping intervals their sum is at most floor(stockSpan/a).
  // Packing dimensions can be rescaled by longest chains for each axis.
  // Every rectangle pair is still separated on at least one axis, so its
  // scaled area contributes to the available product capacity.
  const boxClasses=new Map();
  for(const box of boxes){
   const key=JSON.stringify([box.mask,box.o]);
   const previous=boxClasses.get(key);
   if(previous)previous.qty++;else boxClasses.set(key,{...box,qty:1});
  }
  const compact=[...boxClasses.values()];
  const steps=(spans,axis)=>{
   const count=new Map();
   for(const box of compact)for(const v of new Set(box.o.map(row=>row[axis])))
    count.set(v,(count.get(v)||0)+box.qty);
   const common=[...count].sort((a,b)=>b[1]-a[1]||b[0]-a[0]).slice(0,16).map(x=>x[0]);
   return [1,...new Set(spans.flatMap(d=>[2,3,4,5,6].map(i=>Math.floor(d/i)+1)).concat(common).filter(a=>a>1))];
  };
  // A chain cannot use more physical copies of an orientation width than
  // exist in the order. Counting both rotations independently can only
  // relax that limit. A bitset finds the largest possible sum of raw spans;
  // fallback to the full span is safe for large or interrupted domains.
  function attainableSpan(span,i,axis){
   if(span>120000||Date.now()>=deadline)return span;
   const quantities=new Map();
   for(const b of boxes)for(const v of new Set(b.byStock[i].map(o=>o[axis])))
    quantities.set(v,(quantities.get(v)||0)+1);
   let bits=1n;
   const mask=(1n<<BigInt(span+1))-1n;
   for(const [v,n] of quantities){
    let remaining=Math.min(n,Math.floor(span/v));
    for(let chunk=1;remaining>0;chunk*=2){
     const take=Math.min(chunk,remaining);remaining-=take;
     bits=(bits|(bits<<BigInt(v*take)))&mask;
    }
   }
   return bits.toString(2).length-1;
  }
  function axisScales(spans,axis){
   const widths=stocks.map((_,i)=>[...new Set(boxes.flatMap(b=>b.byStock[i].map(o=>o[axis])))]);
   const all=steps(spans,axis);
   const scaling=[...all.map(a=>({a,up:false})),
    ...all.filter(a=>a>1).slice(0,22).map(a=>({a,up:true})),
    ...[...new Set(spans.flatMap(d=>[2,3,4,5,6].map(i=>Math.floor(d/i)+1)))].map(a=>({a,threshold:true}))];
   return scaling.map(({a,up,threshold})=>{
    const weight=x=>threshold?Number(x>=a):up?Math.ceil(x/a):Math.floor(x/a);
    const capacity=spans.map((span,i)=>{
     if(a===1)return attainableSpan(span,i,axis);
     const lengths=new Map();
     for(const l of widths[i]){
      const units=weight(l);
      if(units>0&&(!lengths.has(units)||l<lengths.get(units)))lengths.set(units,l);
     }
     if(!lengths.size)return 0;
     // Compute a safe scaled capacity by unbounded one-dimensional
     // knapsack over compatible orientation widths. Ignoring item counts
     // can only increase capacity. Ratio upper bound is valid on fallback.
     let cap=0;
     for(const [u,l] of lengths){
      if(!Number.isSafeInteger(span*u))return up?span:Math.floor(span/a);
      cap=Math.max(cap,Math.floor(span*u/l));
     }
     if(!Number.isSafeInteger(cap)||cap>400||Date.now()>=deadline)
      return up?span:Math.floor(span/a);
     const min=new Float64Array(cap+1);min.fill(Infinity);min[0]=0;
     let best=0;
     for(let u=1;u<=cap;u++){
      for(const [q,l] of lengths)if(q<=u)min[u]=Math.min(min[u],min[u-q]+l);
      if(min[u]<=span)best=u;
     }
     return best;
    });
    return {weight,capacity};
   });
  }
  const xScales=axisScales(W,0),yScales=axisScales(H,1);
  let pairs=0;
  for(const xAxis of xScales)for(const yAxis of yScales){
   if((++pairs&127)===0&&Date.now()>=deadline)return stop('unknown-limit');
   let demand=0;
   for(const x of compact){
    let min=Infinity;
    for(const [w,h] of x.o)min=Math.min(min,xAxis.weight(w)*yAxis.weight(h));
    demand+=min*x.qty;
   }
   add(demand,xAxis.capacity.map((w,i)=>w*yAxis.capacity[i]));
  }
  // Trim constraint count, not the actual quantity domain: discarding a
  // necessary constraint can only make this lower bound weaker.
  const rank=x=>x.demand/Math.max(1,x.cap.reduce((n,c,i)=>n+c*totalQty[i],0));
  const constraints=[...unique.values()].sort((a,b)=>rank(b)-rank(a)).slice(0,120);
  const tails=Array.from({length:stocks.length+1},()=>new Float64Array(constraints.length));
  for(let i=stocks.length-1;i>=0;i--)for(let j=0;j<constraints.length;j++)
   tails[i][j]=tails[i+1][j]+constraints[j].cap[i]*totalQty[i];
  let bestCount=Infinity,bestCost=Infinity,limited=false;
  const used=new Float64Array(constraints.length);
  // Each recursive level restores its own additions on every return.
  const performed=new Uint32Array(stocks.length);
  // Tracking is explicit so an early budget exit cannot poison siblings.
  function enumerate(i,count,spent){
   if(++nodes>maxNodes||(nodes%128===0&&Date.now()>=deadline)){limited=true;return}
   if(count>=bestCount&&(!canCost||spent>=bestCost))return;
   let complete=true;
   for(let j=0;j<constraints.length;j++){
    const d=constraints[j].demand-used[j];
    if(d>tails[i][j])return;
    if(d>0)complete=false;
   }
   if(complete){bestCount=Math.min(bestCount,count);if(canCost)bestCost=Math.min(bestCost,spent);return}
   if(i===stocks.length)return;
   const unit=prices[i]??0,cap=totalQty[i];
   for(let q=0;q<=cap&&!limited;q++){
    enumerate(i+1,count+q,spent+q*unit);
    if(q<cap&&!limited){
     for(let j=0;j<constraints.length;j++)used[j]+=constraints[j].cap[i];
     performed[i]++;
    }
   }
   for(let j=0;j<constraints.length;j++)used[j]-=performed[i]*constraints[j].cap[i];
   performed[i]=0;
  }
  enumerate(0,0,0);
  if(limited)return stop('unknown-limit');
  if(!Number.isFinite(bestCount)||canCost&&!Number.isFinite(bestCost))return stop('no-bound');
  totalCount+=bestCount;
  if(canCost)totalCost+=bestCost;
  groups.push({material,count:bestCount,cost:canCost?bestCost/100:null});
 }
 return {status:'optimal-relaxation',count:totalCount,cost:knownCost&&Number.isSafeInteger(totalCost)?totalCost/100:null,nodes,groups};
}
const api=Object.freeze({solve});root.BeythausDualFeasibleCover=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof self!=='undefined'?self:typeof window!=='undefined'?window:globalThis);
