/* Beythaus Cut / bounded automatic material assignment.
   Computes independently-audited candidates, NEVER claims global optimality. */
(function(root){
 'use strict';
 function createAllocator({optimize,audit,offcutMetrics,binCost}){
  if([optimize,audit,offcutMetrics,binCost].some(f=>typeof f!=='function'))throw Error('Allocator dependencies missing');
  const policy=root.BeythausMaterialPolicy;
  if(!policy)throw Error('Material policy missing');
  function allocate(base,{maxCandidates=48,deadline=Infinity}={}){
   const rows=[...new Set(base.parts.map(p=>p.order))],choices=new Map();
   for(const order of rows){
    const p=base.parts.find(x=>x.order===order);
    const valid=base.stocks.filter(s=>s.qty>0&&s.category===p.category&&
     (p.t===null||(s.t!==null&&Math.abs(p.t-s.t)<1e-6))&&
     (p.rotate?[false,true]:[false]).some(rotated=>
      policy.grainAllows(p,s,rotated)&&
      (rotated?p.w:p.l)<=s.l-2*base.trim+1e-6&&
      (rotated?p.l:p.w)<=s.w-2*base.trim+1e-6));
    const opts=[...new Set(valid.map(s=>s.material))].sort((a,b)=>{
     const unitCost=key=>Math.min(...valid.filter(s=>s.material===key)
      .map(s=>{const c=binCost(s,{priceMode:'panel'});return c===null?Infinity:c/(s.l*s.w)}));
     return unitCost(a)-unitCost(b)||a.localeCompare(b)
    });
    if(!opts.length)throw Error('Parça '+p.label+' için izin verilen uygun stok yok.');
    choices.set(order,opts)
   }
   const assignments=[],allocation=new Map(),seen=new Set();
   const estimatedSpace=rows.reduce((n,k)=>Math.min(1e12,n*choices.get(k).length),1);
   const offer=map=>{
    const signature=JSON.stringify(rows.map(order=>map.get(order)));
    if(seen.has(signature)||assignments.length>=maxCandidates)return;
    seen.add(signature);assignments.push(new Map(map));
   };
   // A geometry-blind capacity score is only a search hint. The candidate
   // still goes through the same optimizer and two physical audits.
   const demand=new Map(),capacity=new Map();
   const add=(map,key,n)=>map.set(key,(map.get(key)||0)+n);
   for(const p of base.parts)add(demand,p.order,p.l*p.w);
   for(const s of base.stocks)if(s.qty>0)add(capacity,s.material,s.qty*
    Math.max(0,s.l-2*base.trim)*Math.max(0,s.w-2*base.trim));
   const cheapestLoad=new Map();
   for(const order of rows)add(cheapestLoad,choices.get(order)[0],demand.get(order));
   const overload=[...cheapestLoad].some(([key,value])=>value>(capacity.get(key)||0)*(1+1e-9));
   if(estimatedSpace>1&&overload){
    // Allocate inflexible and large rows first. Try four deliberate
    // starts before the old price-ordered enumeration, not instead of it.
    for(let variant=0;variant<4&&Date.now()<deadline;variant++){
     const ordered=rows.slice().sort((a,b)=>choices.get(a).length-choices.get(b).length||
      (variant===2?demand.get(a)-demand.get(b):demand.get(b)-demand.get(a))||
      (variant===3?b-a:a-b));
     const assigned=new Map(),used=new Map();
     for(const order of ordered){
      const options=choices.get(order);
      const rank=(key,index)=>{
       const cap=capacity.get(key)||1,remaining=cap-(used.get(key)||0)-demand.get(order);
       // Exceeding area is not an allowed reason to drop a material or
       // declare infeasibility. Penalize it only while ordering starts.
       return Math.max(0,-remaining/cap)*1000+
        (variant===1?Math.abs(remaining)/cap:1-remaining/cap)+
        (variant===3?.15*index:0);
      };
      let key=options[0],value=rank(key,0);
      for(let i=1;i<options.length;i++){
       const score=rank(options[i],i);
       if(score<value){key=options[i];value=score}
      }
      assigned.set(order,key);add(used,key,demand.get(order));
     }
     offer(assigned);
    }
   }
   function enumerate(index){
    if(assignments.length>=maxCandidates)return;
    if(index===rows.length){offer(allocation);return}
    for(const key of choices.get(rows[index])){
     allocation.set(rows[index],key);enumerate(index+1);
     if(assignments.length>=maxCandidates)break
    }
   }
   enumerate(0);
   let economic=null,minimum=null,area=null,tried=0;
   const largest=entry=>root.BeythausCandidatePool?.largestOffcut(entry.plan,entry.data)??offcutMetrics(entry.plan).usableArea;
   const compareOffcut=(a,b)=>largest(b)-largest(a);
   const feasible=r=>!!r&&r.plan.unplaced.length===0;
   function compareCost(a,b){
    if(!b)return -1;
    if(feasible(a)!==feasible(b))return feasible(a)?-1:1;
    if(a.plan.unplaced.length!==b.plan.unplaced.length)return a.plan.unplaced.length-b.plan.unplaced.length;
    if(a.plan.unknownCostBins!==b.plan.unknownCostBins)return a.plan.unknownCostBins-b.plan.unknownCostBins;
    if(a.plan.cost!==null&&b.plan.cost!==null&&Math.abs(a.plan.cost-b.plan.cost)>.01)return a.plan.cost-b.plan.cost;
    return compareOffcut(a,b)
   }
   function compareArea(a,b){
    if(!b)return -1;
    if(feasible(a)!==feasible(b))return feasible(a)?-1:1;
    if(a.plan.unplaced.length!==b.plan.unplaced.length)return a.plan.unplaced.length-b.plan.unplaced.length;
    if(Math.abs(a.plan.stockArea-b.plan.stockArea)>1e-5)return a.plan.stockArea-b.plan.stockArea;
    return compareOffcut(a,b)
   }
   function compareCount(a,b){
    if(!b)return -1;
    if(feasible(a)!==feasible(b))return feasible(a)?-1:1;
    if(a.plan.unplaced.length!==b.plan.unplaced.length)return a.plan.unplaced.length-b.plan.unplaced.length;
    if(a.plan.bins.length!==b.plan.bins.length)return a.plan.bins.length-b.plan.bins.length;
    return compareOffcut(a,b)
   }
   const stockSizes=new Set(base.stocks.filter(s=>s.qty>0).map(s=>s.l+'x'+s.w));
   for(const map of assignments){
    if(tried&&Date.now()>=deadline)break;
    tried++;
    const data={...base,parts:base.parts.map(p=>({...p,material:map.get(p.order)}))};
    const plan=optimize(data,false,false);
    if(!audit(plan,data).ok)continue;
    const entry={data,plan};
    if(compareCost(entry,economic)<0)economic=entry;
    if(compareCount(entry,minimum)<0)minimum=entry;
    if(compareArea(entry,area)<0)area=entry;
    if(stockSizes.size>1&&Date.now()<deadline){
     const countPlan=optimize(data,false,false,'minimum');
     const countEntry={data,plan:countPlan};
     if(audit(countPlan,data).ok){
      if(compareCount(countEntry,minimum)<0)minimum=countEntry;
      if(compareCost(countEntry,economic)<0)economic=countEntry;
      if(compareArea(countEntry,area)<0)area=countEntry
     }
    }
   }
   if(!economic&&!minimum)throw Error('Doğrulanabilir bir otomatik yerleşim bulunamadı.');
   const improve=(entry,objective,compare)=>{
    if(!entry)return null;
    if(Date.now()>=deadline)return entry;
    const plan=optimize(entry.data,true,false,objective);
    if(!audit(plan,entry.data).ok)return entry;
    const candidate={data:entry.data,plan};
    // Preserve each incumbent according to the objective that selected it.
    return compare(candidate,entry)<=0?candidate:entry
   };
   economic=improve(economic,'economic',compareCost);
   minimum=improve(minimum,'minimum',compareCount);
   area=improve(area,'area',compareArea);
   if(compareCost(minimum,economic)<0)economic=minimum;
   if(compareCount(economic,minimum)<0)minimum=economic;
   if(compareArea(economic,area)<0)area=economic;
   if(compareArea(minimum,area)<0)area=minimum;
   return {economic,minimum,area,
    candidates:tried,estimatedSpace,proven:false}
  }
  return {allocate}
 }
 const api=Object.freeze({version:1,createAllocator});
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 root.BeythausMaterialAllocator=api;
})(typeof self!=='undefined'?self:typeof window!=='undefined'?window:globalThis);
