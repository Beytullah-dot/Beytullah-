'use strict';
const assert=require('node:assert/strict');
const {webkit,devices}=require('playwright');
const url=process.env.BEYTHAUS_TEST_URL||'http://127.0.0.1:8765/index.html';
(async()=>{
 const browser=await webkit.launch({headless:true});
 try {
  const context=await browser.newContext({...devices['iPhone 13'],serviceWorkers:'block'});
  await context.route('**/*',route=>{
   const u=new URL(route.request().url());
   if(u.origin===new URL(url).origin)return route.continue();
   if(u.href.startsWith('https://cdn.jsdelivr.net/npm/pdfmake@0.2.23/build/'))
    return route.fulfill({path:require.resolve('pdfmake/build/'+u.pathname.split('/').pop()),
     contentType:'application/javascript'});
   return route.abort();
  });
  await context.addInitScript(()=>{
   const Native=window.Worker;
   window.__initial=[];
   window.Worker=function(url,options){
    const w=new Native(url,options);
    if(!String(url).includes('initial-plan-worker.js'))return w;
    const call={w,stopped:false};window.__initial.push(call);
    const post=w.postMessage.bind(w),stop=w.terminate.bind(w);
    w.postMessage=(job,...rest)=>{call.job=job;if(window.__initial.length>1)post(job,...rest)};
    w.terminate=()=>{call.stopped=true;stop()};
    return w;
   };
  });
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url,{waitUntil:'load'});
  await page.evaluate(()=>{
   const app=window.BeythausCut,d=app.defaultData(),c={category:'panel',material:'FIRST-SYNTHETIC',t:18};
   Object.assign(d,{unit:'mm',mode:'guillotine',materialMode:'single',singleCategory:'panel',
    singleMaterial:c.material,kerf:2,trim:0,objective:'cost',useRemnantStock:false});
   d.parts=[{...c,id:'a',label:'A',l:60,w:70,qty:2,rotate:false,grain:''}];
   d.stocks=[{...c,id:'large',l:130,w:80,qty:1,price:90,priceUnit:'panel'},
    {...c,id:'small',l:62,w:72,qty:2,price:30,priceUnit:'panel'}];
   app.setState(d);app.run();
   const old=window.__initial[0];
   document.querySelector('[data-objective=count]').click();
   if(!old.stopped)throw Error('Old first plan Worker was not cancelled.');
   app.run();
   // Model a queued message delivered after termination.
   old.w.onmessage({data:{type:'first-error',requestId:old.job.requestId,message:'stale-failure'}});
  });
  await page.waitForFunction(()=>window.BeythausCut.getLastAudit()?.ok,null,{timeout:12000});
  const seen=await page.evaluate(()=>{
   const app=window.BeythausCut,p=app.getPlanSnapshot(),d=app.normalize();
   return {count:p.bins.length,objective:app.getState().objective,valid:window.BeythausPhysicalVerifier.verifyPlan(d,p).complete,
    requests:window.__initial.map(x=>x.job.objective),stale:document.body.innerText.includes('stale-failure'),
    stocks:app.getState().stocks.map(x=>x.qty)};
  });
  assert.deepEqual(errors,[]);
  assert.deepEqual(seen,{count:1,objective:'count',valid:true,requests:['cost','count'],stale:false,stocks:[1,2]});
  console.log('Initial Worker browser: first result cancelled, stale reply ignored, levha plan verified, stock unchanged.');
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
