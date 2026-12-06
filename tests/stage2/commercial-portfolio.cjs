'use strict';
// Fixed acceptance inputs and previously frozen long-run references.
// Only normalized parts and stock are passed into the release worker.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const {spawnSync}=require('node:child_process');
const R=require('../commercial-stage0/reference.cjs');
const L=require('../independent-b1/lib.js');
const vm=require('node:vm');
const round=x=>Math.round(x*100)/100;
if(process.argv[2]==='worker'){
 const {objective,data}=JSON.parse(fs.readFileSync(0,'utf8'));
 const w=L.loadWorker('initial-plan-worker.js');
 const started=performance.now();
 const rows=[];
 const native=w.postMessage;
 w.postMessage=m=>{
  if(m.type==='first-candidate')rows.push({at:performance.now()-started,score:R.score(data,m.plan)});
  native(m);
 };
 w.onmessage({data:{type:'first-plan',requestId:1,data,objective,
  settings:{mode:'guillotine',materialMode:'manual',priceMode:'panel',offcutMinEdgeMm:50,offcutMinAreaCm2:100}}});
 process.stdout.write(JSON.stringify({rows,workerType:w.result?.type,error:w.result?.message,
  elapsed:performance.now()-started,rss:process.resourceUsage().maxRSS/1024}));
 process.exit();
}
const data=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,
 '../commercial-stage0/results/campaign.json.gz'))));
const split=process.env.BEY_SPLIT??'acceptance';
const seeds=data.instances.filter(x=>x.split===split).slice(0,Number(process.env.BEY_CASES??40));
const context=vm.createContext({});
for(const file of ['material-policy.js','dual-feasible-cover.js'])
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../../docs/engine',file),'utf8'),context);
const dualFor=new Map(seeds.map(instance=>[instance.seed,context.BeythausDualFeasibleCover.solve(instance.data,{maxMs:1000})]));
const rows=[];
for(const instance of seeds)for(const objective of ['count','cost']){
 const p=spawnSync(process.execPath,[__filename,'worker'],{
  encoding:'utf8',timeout:5250,input:JSON.stringify({objective,data:instance.data})});
 const result=p.status===0?JSON.parse(p.stdout):{rows:[],error:p.error?.message??p.stderr};
 const emitted=result.rows.filter(x=>x.at<=5000),serious=emitted.filter(x=>!x.score.ok);
 const a=emitted.filter(x=>x.score.ok&&x.score.complete&&Number.isFinite(x.score[objective]));
 const best=a.at(-1)?.score[objective]??null;
 const areaOnly=instance.bounds[objective],dual=dualFor.get(instance.seed);
 const lower=dual.status==='optimal-relaxation'?Math.max(areaOnly,dual[objective]??0):areaOnly;
 const ref=instance.reference.pool[objective]?.score[objective]??null;
 if((best!==null&&lower>best+1e-7)||(ref!==null&&lower>ref+1e-7))
  throw Error('Lower bound exceeds independently verified feasible value for '+instance.seed+' '+objective);
 const pct=(x,b)=>x!==null&&b>0?100*(x-b)/b:null;
 rows.push({seed:instance.seed,objective,best,lower,areaOnly,dualStatus:dual.status,reference:ref,gapLB:pct(best,lower),gapAreaOnly:pct(best,areaOnly),
  gapReference:pct(best,Math.min(ref??Infinity,best??Infinity)),ms:a[0]?.at??null,
  finalMs:result.elapsed??null,rss:result.rss??null,invalid:serious.length,error:result.error??null});
 if(process.env.BEY_PROGRESS==='1')console.error(JSON.stringify(rows.at(-1)));
}
function p(rows,key,pct){
 const sorted=rows.map(x=>x[key]).filter(Number.isFinite).sort((a,b)=>a-b);
 return sorted.length?round(sorted[Math.ceil(pct*sorted.length)-1]):null;
}
const summary=Object.fromEntries(['count','cost'].map(objective=>{
 const subset=rows.filter(x=>x.objective===objective);
 return [objective,{cases:subset.length,complete:subset.filter(x=>x.best!==null).length,
  invalid:subset.reduce((n,x)=>n+x.invalid,0),gapLBMedian:p(subset,'gapLB',.5),gapLBp95:p(subset,'gapLB',.95),gapAreaOnlyP95:p(subset,'gapAreaOnly',.95),
  gapReferenceP95:p(subset,'gapReference',.95),equalOrBetter:subset.filter(x=>x.best!==null&&x.best<=x.reference).length,
  maxAboveRef:Math.max(...subset.map(x=>x.best===null||x.reference===null?0:x.best-x.reference)),
  firstMsP95:p(subset,'ms',.95),firstMsMax:p(subset,'ms',1),peakRssMiB:p(subset,'rss',1)}];
}));
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify({summary,rows},null,2)+'\n');
console.log(JSON.stringify(summary,null,2));
