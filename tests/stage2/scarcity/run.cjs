'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), crypto = require('node:crypto'), path = require('node:path');
const { spawnSync, execFileSync } = require('node:child_process');
const G = require('./fixtures.cjs');
const R = require('../../commercial-stage0/reference.cjs');
const L = require('../../independent-b1/lib.js');

const hash = value => crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
const settings = mode => ({mode:'guillotine', materialMode:mode, priceMode:'panel', offcutMinEdgeMm:50, offcutMinAreaCm2:100});
const objectiveKey = {count:'minimum', cost:'economic'};
const same = (a,b) => assert.equal(JSON.stringify(a), JSON.stringify(b));
const round = x => Math.round(x*100)/100;

function assignmentIsAuthorized(base, assigned) {
  assert(Array.isArray(assigned?.parts) && assigned.parts.length === base.parts.length);
  same(assigned.stocks,base.stocks);
  for (const key of ['kerf','trim','m3','allowNarrowScrapCuts']) assert.equal(assigned[key],base[key]);
  const requested = new Map(base.parts.map(p=>[p.id,p]));
  for (const {material,...p} of assigned.parts) {
    const input = requested.get(p.id);
    assert(input, 'unexpected/duplicate assigned demand ' + p.id);
    const {material:ignored,...original} = input;
    same(p,original);
    assert(base.stocks.some(s=>s.material===material && s.category===p.category &&
      s.t===p.t && s.qty>0), 'assigned unauthorized stock class');
    requested.delete(p.id);
  }
}

function stockCountFloor(f) {
  // Ignore decoration only in automatic mode, while retaining thickness.
  // This enlarges the feasible set; never use a fixed-assignment floor for auto.
  const relaxed = f.mode==='auto'
    ? {...f.data,parts:f.data.parts.map(p=>({...p,material:'panel|any'})),
        stocks:f.data.stocks.map(s=>({...s,material:'panel|any'}))}
    : f.typed;
  return R.lowerBounds(relaxed);
}

function references(f) {
  const audit=L.loadEngine(settings(f.mode)).engine.auditCutPlan;
  const check = plan => {
    const v=R.score(f.typed,plan);
    const bins=plan.bins.map(b=>({...b,cuts:b.cuts.map((cut,i)=>({...cut,number:i+1}))}));
    const placed=bins.flatMap(b=>b.placed);
    const completed={...plan,bins,placedCount:placed.length,partArea:placed.reduce((n,p)=>n+p.w*p.h,0),
      stockArea:bins.reduce((n,b)=>n+b.stock.l*b.stock.w,0)};
    assert(v.ok && v.complete && audit(completed,f.typed).ok, 'physical reference rejected for ' + f.seed);
    return v;
  };
  const witness = check(f.witness);
  const keys = [...new Set(f.typed.parts.map(p=>p.material))];
  const results = {};
  for (const goal of Object.keys(objectiveKey)) {
    // Bounded deterministic independent portfolios, not certified optima:
    // each stock row belongs to exactly one decoration in this known assignment.
    const plans = keys.map(material=>{
      const group={...f.typed,parts:f.typed.parts.filter(p=>p.material===material),
        stocks:f.typed.stocks.filter(s=>s.material===material)};
      let plan={bins:f.witness.bins.filter(b=>b.stock.material===material),unplaced:[]};
      let best=R.score(group,plan);
      for(let variant=0;variant<24;variant++){
        const proposal=R.construct(group,f.seed+variant*131,goal,variant);
        const value=R.score(group,proposal);
        assert(value.ok, 'independent constructive reference invalid');
        if(R.better(value,best,goal)){best=value;plan=proposal;}
      }
      return plan;
    });
    results[goal]=check({bins:plans.flatMap(p=>p.bins),unplaced:[]});
  }
  return {witness,references:results};
}

function worker() {
  const {data,mode,goal,prove} = JSON.parse(fs.readFileSync(0,'utf8'));
  const w = L.loadWorker('initial-plan-worker.js');
  const deadline = mode==='auto'?4700:2900;
  const t0=performance.now(), emitted=[];
  let finishedAt=null;
  const native=w.postMessage;
  w.postMessage=event=>{
    if(event.type==='first-candidate')emitted.push({event, at:performance.now()-t0});
    if(event.type==='first-finished'||event.type==='first-error')finishedAt=performance.now()-t0;
    native(event);
  };
  w.onmessage({data:{type:'first-plan',requestId:1,objective:goal,data,settings:settings(mode)}});
  const rss=process.resourceUsage().maxRSS/1024, elapsedMs=performance.now()-t0;
  const {engine}=L.loadEngine(settings(mode));
  let invalid=0, completedAt=null, picked=null, displayMs=null, firstSource=null, endSource=null, bestPlaced=0;
  const verify = (plan,input) => {
    const v = R.score(input,plan);
    if(!engine.auditCutPlan(plan,input).ok || !v.ok){invalid++;return null;}
    return v;
  };
  if(mode==='auto' && w.result?.allocation) {
    const allocation=w.result.allocation;
    for(const key of ['minimum','economic','area']){
      const entry=allocation[key];
      if(!entry)continue;
      assignmentIsAuthorized(data,entry.data);
      const v=verify(entry.plan,entry.data);
      if(key===objectiveKey[goal]&&v&&finishedAt<=deadline)bestPlaced=entry.plan.placedCount;
      if(key===objectiveKey[goal]&&v?.complete&&finishedAt<=deadline){
        completedAt=displayMs=finishedAt;
        firstSource=endSource='automatic';
        picked={entry,v};
      }
    }
  }else{
    for(const {event,at} of emitted){
      const v=verify(event.plan,data);
      if(v&&at<=deadline)bestPlaced=Math.max(bestPlaced,event.plan.placedCount);
      if(!v?.complete||at>deadline)continue;
      if(completedAt===null){completedAt=at;firstSource=event.source;}
      picked={entry:{plan:event.plan,data},v};
      endSource=event.source;
    }
    if(picked)displayMs=Math.min(finishedAt??elapsedMs,deadline);
  }
  let certificate=null, proofError=null, proofMs=null;
  if(picked&&prove){
    const p=L.loadWorker('optimality-worker.js');
    const start=performance.now();
    p.onmessage({data:{type:'certify',requestId:2,plan:picked.entry.plan,data,
      allowMaterialAssignment:mode==='auto',priceMode:'panel'}});
    proofMs=performance.now()-start;
    if(p.result?.type==='certificate')certificate=p.result[goal];
    else proofError=p.result?.message??'Missing certificate';
    if(proofMs>8500){certificate=null;proofError='Exceeded 8.5 s proof budget';}
  }
  process.stdout.write(JSON.stringify({status:w.result?.type,workerError:w.result?.message??null,
    best:picked?.v[goal]??null,largestOffcut:picked?.v.largestOffcut??null,invalid,
    missing:!picked,bestPlaced,firstMs:completedAt,displayMs,elapsedMs,rss,firstSource,endSource,
    lower:certificate?.lowerBound??null,proven:certificate?.proven===true,proofMs,proofError,
    tried:w.result?.allocation?.candidates??null, assignmentSpace:w.result?.allocation?.estimatedSpace??null}));
}

function run() {
  const selected=process.env.BEY_SCARCITY_SPLIT??'all';
  assert(['all','development','holdout'].includes(selected),'invalid split');
  const checkOnly=process.argv.includes('--check-fixtures');
  const rows=[], inputs=[], cases=[];
  for(const manifest of G.manifest.filter(m=>selected==='all'||selected===m[1])){
    const f=G.fixture(manifest), floor=stockCountFloor(f);
    const w=R.score(f.typed,f.witness);
    const engine=L.loadEngine(settings(f.mode)).engine;
    assert(w.ok&&w.complete&&engine.auditCutPlan(f.witness,f.typed).ok,'witness failed double audit');
    assert.equal(w.count,f.boards);
    assert(floor.count>=20&&w.count<=25,'20–25 bound range is not guaranteed');
    assert(f.data.parts.some(p=>p.grain==='width')&&f.data.parts.some(p=>p.grain==='length'&&!p.rotate));
    assert(f.data.stocks.length>1&&f.data.stocks.every(s=>s.qty<30));
    assert(!f.data.stocks.some(s=>s.id===f.excluded.id));
    assert(!f.data.parts.some(p=>p.x!==undefined||p.y!==undefined));
    const wrong={bins:f.witness.bins.map((b,i)=>i?b:{...b,stock:f.excluded}),unplaced:[]};
    assert(!R.score(f.typed,wrong).ok&&!engine.auditCutPlan(wrong,f.typed).ok,'unauthorized stock accepted');
    const firstStock=f.witness.bins[0].stock.id;
    const short={...f.typed,stocks:f.typed.stocks.map(s=>s.id===firstStock?{...s,qty:s.qty-1}:s)};
    assert(!R.score(short,f.witness).ok&&!engine.auditCutPlan(f.witness,short).ok,'stock quantity overrun accepted');
    const digest=hash(f.data);
    inputs.push({seed:f.seed,split:f.split,mode:f.mode,digest,parts:f.data.parts.length,
      types:new Set(f.typed.parts.map(p=>[p.l,p.w,p.t,p.grain,p.rotate,p.material].join('/'))).size,
      fullStockCount:f.boards,stockTotal:f.data.stocks.reduce((n,s)=>n+s.qty,0),kerf:f.data.kerf,trim:f.data.trim,
      repetition:f.repetition,lowerCount:floor.count,lowerCost:floor.cost});
    cases.push({f,floor});
  }
  const lock=JSON.parse(fs.readFileSync(require.resolve('./manifest.json'),'utf8'));
  same(inputs,lock.filter(m=>selected==='all'||selected===m.split));
  if(checkOnly){console.log(JSON.stringify({checked:inputs.length,manifest:hash(inputs)}));return;}
  for(const {f,floor} of cases){
    const ref=references(f);
    for(const goal of Object.keys(objectiveKey)){
      const p=spawnSync(process.execPath,[__filename,'worker'],{encoding:'utf8',timeout:16000,
        input:JSON.stringify({data:f.data,mode:f.mode,goal,prove:true})});
      const result=p.status===0?JSON.parse(p.stdout):{missing:true,best:null,invalid:null,workerError:p.error?.message??p.stderr};
      const frozenRef=ref.references[goal][goal];
      const pct=(a,b)=>Number.isFinite(a)&&b>0?round(100*(a-b)/b):null;
      const contradiction=(result.lower!=null&&(result.lower>frozenRef+1e-7||
        result.best!=null&&result.lower>result.best+1e-7))||
        (result.proven&&(result.best>frozenRef+1e-7||Math.abs(result.best-result.lower)>1e-7));
      const row={seed:f.seed,split:f.split,mode:f.mode,goal,demand:f.data.parts.length,...result,reference:frozenRef,
        referenceOffcut:ref.references[goal].largestOffcut,independentLower:floor[goal],
        gapReference:pct(result.best,frozenRef),gapLower:pct(result.best,result.lower),
        gapIndependentLower:pct(result.best,floor[goal]),contradiction};
      rows.push(row);
      if(process.env.BEY_PROGRESS==='1')console.error(JSON.stringify(row));
    }
  }
  const quantile=(rs,key,p)=>{const x=rs.map(r=>r[key]).filter(Number.isFinite).sort((a,b)=>a-b);return x.length?round(x[Math.ceil(x.length*p)-1]):null;};
  const summary={};
  for(const split of ['development','holdout'])for(const mode of ['single','manual','auto'])for(const goal of Object.keys(objectiveKey)){
    const rs=rows.filter(r=>r.split===split&&r.mode===mode&&r.goal===goal);
    if(!rs.length)continue;
    summary[[split,mode,goal].join('/')]={cases:rs.length,full:rs.filter(r=>!r.missing).length,
      unknownAudit:rs.filter(r=>r.invalid===null).length,invalid:rs.reduce((n,r)=>n+(r.invalid??0),0),
      proofErrors:rs.filter(r=>r.proofError).length,contradictions:rs.filter(r=>r.contradiction).length,
      measuredBounds:rs.filter(r=>r.lower!=null).length,referenceP95:quantile(rs,'gapReference',.95),
      firstMsP95:quantile(rs,'firstMs',.95),workerMsP95:quantile(rs,'elapsedMs',.95),peakMiB:quantile(rs,'rss',1)};
  }
  const environment={head:execFileSync('git',['rev-parse','HEAD'],{cwd:__dirname,encoding:'utf8'}).trim(),
    source:process.env.BEY_SCARCITY_LABEL??'checkout docs/',node:process.version,cpu:os.cpus()[0].model,
    sourceDigests:Object.fromEntries(['initial-plan-worker.js','engine/guillotine-block-repair.js','engine/optimality-certificate.js'].map(file=>
      [file,crypto.createHash('sha256').update(fs.readFileSync(path.join(L.SRC,file))).digest('hex')])),
    firstPlanBudgetMs:{single:2900,manual:2900,auto:4700}};
  const output=process.argv[2];
  if(output)fs.writeFileSync(output,JSON.stringify({environment,inputs,summary,rows},null,2)+'\n');
  console.log(JSON.stringify({environment,summary},null,2));
  assert(!rows.some(r=>r.invalid!==0||r.contradiction),'verification failure: see report');
}
if(process.argv[2]==='worker')worker();else run();
