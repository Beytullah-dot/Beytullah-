/* Isolated first-plan calculation and audited multi-objective portfolio. */
'use strict';
importScripts('./engine/material-policy.js','./engine/optimality-certificate.js',
 './engine/physical-verifier.js','./engine/production-audit.js','./engine/mixed-strip-patterns.js',
 './engine/guillotine-block-repair.js','./engine/cutting-engine.js','./engine/material-allocator.js',
 './engine/candidate-pool.js','./engine/multiplicity-search.js','./engine/anchored-stock-exchange.js','./engine/stock-quota-repack.js','./engine/single-board-removal.js');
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
  // Material groups use disjoint authorized stock rows. Keep a verified
  // per-group incumbent so the best layout for one group need not be
  // discarded just because another group lost on the same strategy.
  const canon=s=>String(s).trim().toLocaleLowerCase('tr-TR');
  const groups=new Map();
  for(const p of data.parts){
   const key=canon(p.material);
   if(!groups.has(key))groups.set(key,{...data,parts:[],stocks:[]});
   groups.get(key).parts.push(p);
  }
  for(const s of data.stocks)groups.get(canon(s.material))?.stocks.push(s);
  const mixed=cfg.mode==='guillotine'&&groups.size>1;
  const perGroup=new Map([...groups].map(([key])=>[key,self.BeythausCandidatePool.create({evaluate})]));
  function aggregate(bins,unplaced=[]){
   const costs=bins.map(b=>engine.binCost(b.stock,{priceMode:cfg.priceMode,m3:data.m3}));
   const unknownCostBins=costs.filter(x=>x===null).length;
   return {bins,unplaced,placedCount:bins.reduce((n,b)=>n+b.placed.length,0),
    partArea:bins.reduce((n,b)=>n+b.placed.reduce((a,p)=>a+p.w*p.h,0),0),
    stockArea:bins.reduce((n,b)=>n+b.stock.l*b.stock.w,0),
    cost:unknownCostBins?null:costs.reduce((a,b)=>a+b,0),unknownCostBins};
  }
  function offer(plan,source){
   const prior=pool.get(selected)?.plan;
   if(!pool.offer(plan,data,source))return;
   if(prior!==plan&&pool.get(selected)?.plan===plan)post('first-candidate',{plan,source});
   if(!mixed)return;
   const bucket=new Map();
   for(const bin of plan.bins){
    const key=canon(bin.stock.material);
    if(!groups.has(key))return; // Never splice misclassified stock.
    if(!bucket.has(key))bucket.set(key,[]);
    bucket.get(key).push(bin);
   }
   for(const [key,input] of groups){
    const gp=aggregate(bucket.get(key)||[]);
    if(gp.placedCount!==input.parts.length)continue;
    perGroup.get(key).offer(gp,input,source);
   }
   const winners=[...perGroup.values()].map(p=>p.get(selected));
   if(winners.some(x=>!x?.complete))return;
   const combined={...aggregate(winners.flatMap(x=>x.plan.bins)),search:plan.search};
   if(pool.offer(combined,data,'mixed-objectives')&&pool.get(selected)?.plan===combined)
    post('first-candidate',{plan:combined,source:'mixed-objectives'});
  }
  const sequence=cfg.mode==='guillotine'?[selected,...Object.keys(objectives).filter(x=>x!==selected)]:[selected];
  offer(engine.optimize(data,false,false,objectives[selected]),selected);
  if(mixed&&data.parts.length>=24&&pool.get(selected)?.complete){
   // Leave room for the final transfer through the live 2.9 s timeout.
   const hardEnd=started+2320;
   let remaining=groups.size,changed=false;
   for(const [key,input] of groups){
    const groupPool=perGroup.get(key),incumbent=groupPool.get(selected);
    const now=Date.now(),budget=Math.floor((hardEnd-now)/remaining--);
    if(!incumbent?.complete||budget<30)continue;
    const candidate=engine.searchPortfolioGroup(input,incumbent.plan,selected,
     {deadline:now+Math.floor(budget*.75),maxTrials:420});
    if(candidate&&groupPool.offer(candidate,input,'group-portfolio')&&groupPool.get(selected)?.plan===candidate)changed=true;
    const repair=engine.improveStockMix(groupPool.get(selected).plan,input,selected,
     {deadline:now+budget,maxTrials:64});
    if(repair&&groupPool.offer(repair,input,'stock-mix')&&groupPool.get(selected)?.plan===repair)changed=true;
   }
   if(changed){
    const bestGroups=[...perGroup.values()].map(p=>p.get(selected));
    if(bestGroups.every(x=>x?.complete))
     offer(aggregate(bestGroups.flatMap(x=>x.plan.bins)),'group-portfolio');
   }
   if(selected==='cost'&&Number.isFinite(pool.get(selected)?.plan.cost)){
    let improved=false;
    const end=Math.min(started+2300,Date.now()+200);
    for(const [key,input] of groups){
     if(Date.now()+15>=end)break;
     const groupPool=perGroup.get(key),prior=groupPool.get(selected);
     if(!prior?.complete)continue;
     let options;
     try{options=self.BeythausStockQuotaRepack.search(input,prior.plan,
      {deadline:end,optimize:engine.optimize,
       price:s=>engine.binCost(s,{priceMode:cfg.priceMode,m3:data.m3})})}
     catch(_){continue}
     for(const bins of options){
      if(Date.now()>=started+2550)break;
      const plan=aggregate(bins);
      if(groupPool.offer(plan,input,'stock-quota-repack')&&groupPool.get(selected)?.plan===plan)
       improved=true;
     }
    }
    if(improved){
     const winners=[...perGroup.values()].map(p=>p.get(selected));
     if(winners.every(x=>x?.complete))
      offer(aggregate(winners.flatMap(x=>x.plan.bins)),'stock-quota-repack');
    }
   }
   if(selected==='cost'&&Number.isFinite(pool.get(selected)?.plan.cost)){
    let improved=false;
    const end=Math.min(started+2350,Date.now()+105);
    for(const [key,input] of groups){
     if(Date.now()+8>=end)break;
     const groupPool=perGroup.get(key),prior=groupPool.get(selected);
     if(!prior?.complete)continue;
     let options;
     try{options=self.BeythausSingleBoardRemoval.search(input,prior.plan,
      {deadline:Math.min(end,Date.now()+65),mkBin:engine.mkBin,repack:engine.searchFixedBoards,
       price:s=>engine.binCost(s,{priceMode:cfg.priceMode,m3:data.m3})})}
     catch(_){continue}
     for(const bins of options){
      if(Date.now()>=started+2550)break;
      const plan=aggregate(bins);
      if(groupPool.offer(plan,input,'single-board-removal')&&groupPool.get(selected)?.plan===plan)
       improved=true;
     }
    }
    if(improved){
     const winners=[...perGroup.values()].map(p=>p.get(selected));
     if(winners.every(x=>x?.complete))
      offer(aggregate(winners.flatMap(x=>x.plan.bins)),'single-board-removal');
    }
   }
   // All candidate paths share the existing final deadline. The extra
   // area-first start can only enter the audited pool after the incumbent.
   if(selected!=='area'&&data.parts.length<=250&&data.stocks.length<=32&&Date.now()<started+2370){
    const areaStart=engine.optimize(data,false,false,'area',{deadline:started+2550});
    if(areaStart)offer(areaStart,'alternate-stock-order');
   }
   // Opening a smaller stock first sometimes creates a better giyotin
   // arrangement even for cost/count. Keep the existing incumbent, and
   // try that alternative only within the remaining first result budget.
   if(selected!=='area'){
    const bridgeEnd=started+2550;
    let pending=groups.size,improved=false;
    for(const [key,input] of groups){
     const now=Date.now(),budget=Math.floor((bridgeEnd-now)/pending--);
     const groupPool=perGroup.get(key),prior=groupPool.get(selected);
     if(!prior?.complete||budget<35)continue;
     const area=engine.searchPortfolioGroup(input,prior.plan,selected,
      {deadline:now+Math.floor(budget*.63),maxTrials:input.parts.length<=35?144:90,restartPolicy:'area-sweep'});
     if(area&&groupPool.offer(area,input,'alternate-stock-order')&&groupPool.get(selected)?.plan===area)improved=true;
     const diverse=engine.searchPortfolioGroup(input,groupPool.get(selected).plan,selected,
      {deadline:now+budget,maxTrials:180,restartPolicy:'diverse',offset:9109});
     if(diverse&&groupPool.offer(diverse,input,'alternate-stock-order')&&groupPool.get(selected)?.plan===diverse)improved=true;
    }
    if(improved){
     const winners=[...perGroup.values()].map(p=>p.get(selected));
     if(winners.every(x=>x?.complete))
      offer(aggregate(winners.flatMap(x=>x.plan.bins)),'alternate-stock-order');
    }
   }
   if(selected==='cost'&&Number.isFinite(pool.get(selected)?.plan.cost)){
    let improved=false;
    // The existing stock bridge runs first; spend only its remaining time.
    const end=Math.min(started+2535,Date.now()+95);
    for(const [key,input] of groups){
     if(Date.now()>=end)break;
     const groupPool=perGroup.get(key),prior=groupPool.get(selected);
     if(!prior?.complete)continue;
     let options;
     try{options=self.BeythausAnchoredStockExchange.search(input,prior.plan,
      {deadline:Math.min(end,Date.now()+65),mkBin:engine.mkBin,
       price:s=>engine.binCost(s,{priceMode:cfg.priceMode,m3:data.m3})})}
     catch(_){continue} // Optional search cannot invalidate the verified incumbent.
     for(const bins of options){
      if(Date.now()>=started+2550)break;
      const plan=aggregate(bins);
      if(groupPool.offer(plan,input,'anchored-stock-exchange')&&groupPool.get(selected)?.plan===plan)
       improved=true;
     }
    }
    if(improved){
     const winners=[...perGroup.values()].map(p=>p.get(selected));
     if(winners.every(x=>x?.complete))
      offer(aggregate(winners.flatMap(x=>x.plan.bins)),'anchored-stock-exchange');
    }
   }
  }else{
   for(let i=0;i<sequence.length;i++){
    if(Date.now()-started>=2200)break;
    const target=sequence[i];
    offer(engine.optimize(data,i===0,false,objectives[target]),target);
   }
  }
  if(cfg.mode==='guillotine'&&groups.size===1&&data.parts.length>=9&&
     data.parts.length<=90&&Date.now()-started<1700){
   const types=new Set(data.parts.map(p=>JSON.stringify([p.l,p.w,p.material,p.t,p.category,p.grain,!!p.rotate])));
   if(types.size<=3){
    const advanced=self.BeythausMultiplicitySearch.solve(data,{objective:selected,
     priceMode:cfg.priceMode,maxMs:350,maxStates:9000,maxCoverTransitions:40000,maxJoins:100000});
    if(advanced.plan)offer(advanced.plan,'stock-multiplicity');
   }
  }
  if(mixed&&data.parts.length>=24&&!pool.get(selected)?.complete){
   // Perturb only iteration order; retain every original part and stock
   // identity. The chosen plan is still checked against the full input.
   for(let trial=0;trial<4&&Date.now()-started<2050;trial++){
    let seed=0x9e3779b9^(trial+1);
    const shuffle=values=>{
     const out=values.slice();
     for(let i=out.length-1;i>0;i--){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const j=seed%(i+1);[out[i],out[j]]=[out[j],out[i]];
     }return out;
    };
    const rerun={...data,parts:shuffle(data.parts),stocks:shuffle(data.stocks)};
    offer(engine.optimize(rerun,false,false,objectives[selected]),'ordered-restart');
   }
  }
  if(!pool.get(selected))throw Error('Fiziksel denetimden geçen yerleşim bulunamadı.');
  post('first-finished',{});
 } catch(error){
  post('first-error',{message:String(error?.message||error)});
 }
};
