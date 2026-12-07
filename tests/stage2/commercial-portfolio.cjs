'use strict';
// Fixed acceptance inputs and previously frozen long-run references.
// Only normalized parts and stock are passed into the release worker.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const os=require('node:os');
const {spawnSync,execFileSync}=require('node:child_process');
const R=require('../commercial-stage0/reference.cjs');
const L=require('../independent-b1/lib.js');
const P=require('../../docs/engine/candidate-pool.js');
const vm=require('node:vm');
const round=x=>Math.round(x*100)/100;
if(process.argv[2]==='worker'){
 const {objective,data}=JSON.parse(fs.readFileSync(0,'utf8'));
 const w=L.loadWorker('initial-plan-worker.js');
 const started=performance.now();
 const rows=[];
 let last=null;
 const native=w.postMessage;
 w.postMessage=m=>{
  if(m.type==='first-candidate'){
   const at=performance.now()-started;
   const score=R.score(data,m.plan);
   rows.push({at,score,source:m.source});
   if(at<=2900&&score.ok&&score.complete)last=m.plan;
  }
  native(m);
 };
 w.onmessage({data:{type:'first-plan',requestId:1,data,objective,
  settings:{mode:'guillotine',materialMode:'manual',priceMode:'panel',offcutMinEdgeMm:50,offcutMinAreaCm2:100}}});
 const elapsed=performance.now()-started,rss=process.resourceUsage().maxRSS/1024;
 let proof,proofError;
 if(last){
  const c=L.loadWorker('optimality-worker.js');
  const started=performance.now();
  c.onmessage({data:{type:'certify',requestId:1,plan:last,data,priceMode:'panel'}});
  const elapsed=performance.now()-started;
  if(elapsed>8500)proofError='Proof exceeded display budget';
  else if(c.result?.type==='certificate'){
   proof={...P.outcome(last,objective,c.result[objective]),certificate:c.result[objective]};
  }else proofError=c.result?.message??'Missing certificate response';
 }
 process.stdout.write(JSON.stringify({rows,workerType:w.result?.type,error:w.result?.message,
  elapsed,rss,proof,proofError}));
 process.exit();
}
const data=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,
 '../commercial-stage0/results/campaign.json.gz'))));
const split=process.env.BEY_SPLIT??'acceptance';
const seeds=data.instances.filter(x=>x.split===split).slice(0,Number(process.env.BEY_CASES??40));
const context=vm.createContext({});
for(const file of ['material-policy.js','dual-feasible-cover.js'])
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../../docs/engine',file),'utf8'),context);
const dualFor=new Map(seeds.map(instance=>[instance.seed,context.BeythausDualFeasibleCover.solve(instance.data,{maxMs:1400})]));
const rows=[];
function verifyReference(data,plan,seed){
 const verified=R.score(data,plan);
 if(!verified.ok||!verified.complete)throw Error('Invalid frozen witness/reference '+seed);
 return verified;
}
for(const instance of seeds){
 const witness=verifyReference(instance.data,instance.witness,instance.seed);
 for(const objective of ['count','cost']){
 const candidates=[instance.reference.pool[objective],...instance.baselines.map(x=>x.best)].filter(Boolean);
 const ref=Math.min(witness[objective],...candidates.map(x=>verifyReference(instance.data,x.plan,instance.seed)[objective]));
 const p=spawnSync(process.execPath,[__filename,'worker'],{
  encoding:'utf8',timeout:10000,input:JSON.stringify({objective,data:instance.data})});
 const result=p.status===0?JSON.parse(p.stdout):{rows:[],error:p.error?.message??p.stderr};
 const emitted=result.rows.filter(x=>x.at<=2900),serious=result.rows.filter(x=>!x.score.ok);
 const a=emitted.filter(x=>x.score.ok&&x.score.complete&&Number.isFinite(x.score[objective]));
 const best=a.at(-1)?.score[objective]??null;
 const areaOnly=instance.bounds[objective],dual=dualFor.get(instance.seed);
 const lower=dual.status==='optimal-relaxation'?Math.max(areaOnly,dual[objective]??0):areaOnly;
 const contradictedProof=result.proof?.status==='proven'&&best>ref+1e-7;
 const uiLower=result.proof?.certificate?.lowerBound??null;
 if(uiLower!==null&&(uiLower>ref+1e-7||best!==null&&uiLower>best+1e-7))
  throw Error('Displayed lower bound exceeds independent feasible value '+instance.seed+' '+objective);
 if((best!==null&&lower>best+1e-7)||(ref!==null&&lower>ref+1e-7))
  throw Error('Lower bound exceeds independently verified feasible value for '+instance.seed+' '+objective);
 const pct=(x,b)=>x!==null&&b>0?100*(x-b)/b:null;
 rows.push({seed:instance.seed,objective,best,lower,areaOnly,dualStatus:dual.status,reference:ref,gapLB:pct(best,uiLower),gapOfflineLB:pct(best,lower),gapAreaOnly:pct(best,areaOnly),
  gapReference:pct(best,Math.min(ref??Infinity,best??Infinity)),ms:a[0]?.at??null,
  displayMs:best===null?null:Math.min(2900,result.elapsed),
  finalMs:result.elapsed??null,rss:result.rss??null,invalid:serious.length,error:result.error??null,
  proof:result.proof?.status??null,proofLower:uiLower,proofError:result.proofError??null,
  contradictedProof:!!contradictedProof,source:a.at(-1)?.source??null});
 if(process.env.BEY_PROGRESS==='1')console.error(JSON.stringify(rows.at(-1)));
 }
}
function p(rows,key,pct){
 const sorted=rows.map(x=>x[key]).filter(Number.isFinite).sort((a,b)=>a-b);
 return sorted.length?round(sorted[Math.ceil(pct*sorted.length)-1]):null;
}
const summary=Object.fromEntries(['count','cost'].map(objective=>{
 const subset=rows.filter(x=>x.objective===objective);
 return [objective,{cases:subset.length,complete:subset.filter(x=>x.best!==null).length,
  invalid:subset.reduce((n,x)=>n+x.invalid,0),boundCount:subset.filter(x=>Number.isFinite(x.gapLB)).length,
  gapOfflineLBP95:p(subset,'gapOfflineLB',.95),gapLBMedian:p(subset,'gapLB',.5),gapLBp95:p(subset,'gapLB',.95),gapAreaOnlyP95:p(subset,'gapAreaOnly',.95),
  gapReferenceP95:p(subset,'gapReference',.95),equalOrBetter:subset.filter(x=>x.best!==null&&x.best<=x.reference).length,
  maxAboveRef:Math.max(...subset.map(x=>x.best===null||x.reference===null?0:x.best-x.reference)),
  firstMsP95:p(subset,'ms',.95),firstMsMax:p(subset,'ms',1),displayMsP95:p(subset,'displayMs',.95),
  peakRssMiB:p(subset,'rss',1),proven:subset.filter(x=>x.proof==='proven').length,
  contradictedProofs:subset.filter(x=>x.contradictedProof).length,
  proofErrors:subset.filter(x=>x.proofError).length}];
}));
const gates={};
for(const [objective,s] of Object.entries(summary)){
 const full=s.cases===40&&s.complete===40;
 gates[objective]={
  complete:full,physical:s.cases===40&&s.invalid===0,
  noContradictedProof:s.cases===40&&s.contradictedProofs===0&&s.proofErrors===0,
  lowerBound:full&&s.boundCount===40&&s.gapLBMedian<=10&&s.gapLBp95<=20,
  reference:full&&(objective==='count'?s.equalOrBetter>=38&&s.maxAboveRef<=1:s.gapReferenceP95<=5),
  latency:full&&s.firstMsP95<=3000&&s.firstMsMax<=5000,
  memory:full&&s.peakRssMiB<=256
 };
}
const git=(args)=>execFileSync('git',args,{cwd:__dirname,encoding:'utf8'}).trim();
const environment={node:process.version,platform:process.platform,arch:process.arch,cpu:os.cpus()[0].model,
 commit:git(['rev-parse','HEAD']),uncommitted:git(['diff','--name-only','HEAD']).split('\n').filter(Boolean),
 split,firstWorkerUiBudgetMs:2900};
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify({environment,summary,gates,rows},null,2)+'\n');
console.log(JSON.stringify({environment,summary,gates},null,2));
