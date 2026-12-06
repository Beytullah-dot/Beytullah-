/* Isolated first-plan calculation and audited multi-objective portfolio. */
'use strict';
importScripts('./engine/material-policy.js','./engine/optimality-certificate.js',
 './engine/physical-verifier.js','./engine/production-audit.js','./engine/mixed-strip-patterns.js',
 './engine/guillotine-block-repair.js','./engine/cutting-engine.js','./engine/material-allocator.js',
 './engine/candidate-pool.js');
self.onmessage=event=>{
 const job=event.data||{},data=job.data;
 if(job.type!=='first-plan')return;
 const post=(type,value)=>self.postMessage({type,requestId:job.requestId,...value});
 try {
  const cfg=job.settings,selected=job.objective;
  if(!['area','cost','count'].includes(selected)||!['guillotine','nest'].includes(cfg?.mode)||
   !Array.isArray(data?.parts)||!Array.isArray(data?.stocks))throw Error('Hesaplama girdileri geçersiz.');
  const started=Date.now(),engine=self.BeythausCutEngine.createEngine({getState:()=>cfg,
   val:x=>x==null||String(x).trim()===''?NaN:Number(x),mkey:s=>String(s).trim().toLocaleLowerCase('tr-TR'),
   fmt:(x,n=1)=>Number.isFinite(x)?Number(x).toFixed(n):'—'});
  const objectives={count:'minimum',area:'area',cost:'economic'};
  const evaluate=(plan,input)=>{
   const audit=engine.auditCutPlan(plan,input);
   const replay=cfg.mode==='guillotine'?self.BeythausPhysicalVerifier.verifyPlan(input,plan):null;
   if(!audit.ok||replay&&!replay.ok)return {ok:false};
   return {ok:true,complete:plan.unplaced.length===0,placed:plan.placedCount,count:plan.bins.length,
    area:plan.stockArea,cost:plan.cost,
    offcut:cfg.mode==='guillotine'?self.BeythausCandidatePool.largestOffcut(plan,input):0};
  };
  if(cfg.materialMode==='auto'){
   const allocator=self.BeythausMaterialAllocator.createAllocator({optimize:engine.optimize,
    audit:(plan,input)=>evaluate(plan,input),offcutMetrics:engine.offcutMetrics,binCost:engine.binCost});
   const allocation=allocator.allocate(data,{deadline:started+3300});
   post('first-finished',{allocation});return;
  }
  const pool=self.BeythausCandidatePool.create({evaluate});
  const sequence=cfg.mode==='guillotine'?[selected,...Object.keys(objectives).filter(x=>x!==selected)]:[selected];
  const first=engine.optimize(data,false,false,objectives[selected]);
  if(pool.offer(first,data,selected))post('first-candidate',{plan:first,source:selected});
  for(let i=0;i<sequence.length;i++){
   if(Date.now()-started>=2200)break;
   const target=sequence[i],plan=engine.optimize(data,i===0,false,objectives[target]);
   if(pool.offer(plan,data,target)){
    const best=pool.get(selected);
    if(best?.plan===plan)post('first-candidate',{plan,source:target});
   }
  }
  if(!pool.get(selected))throw Error('Fiziksel denetimden geçen yerleşim bulunamadı.');
  post('first-finished',{});
 } catch(error){
  post('first-error',{message:String(error?.message||error)});
 }
};
