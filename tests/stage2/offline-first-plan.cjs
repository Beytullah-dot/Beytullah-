'use strict';
const assert=require('node:assert/strict');
const {webkit,devices}=require('playwright');
const http=require('node:http'),fs=require('node:fs/promises'),path=require('node:path');
const root=path.resolve(__dirname,'../../docs');
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css',
 '.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
(async()=>{
 let browser,available=true,successfulAfterOutage=0;
 const server=http.createServer(async(req,res)=>{
  if(!available){req.socket.destroy();return}
  try{
   const name=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
   if(!name.startsWith(root+path.sep)){res.writeHead(404).end();return}
   const body=await fs.readFile(name);
   if(!available){successfulAfterOutage++;req.socket.destroy();return}
   res.writeHead(200,{'content-type':types[path.extname(name)]||'application/octet-stream',
    'cache-control':'no-store'}).end(body);
  }catch{res.writeHead(404).end()}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port+'/index.html';
 try{
  browser=await webkit.launch({headless:true});
  const context=await browser.newContext({...devices['iPhone 13'],serviceWorkers:'allow'});
  const local=new URL(url).origin;
  await context.route(u=>u.origin!==local,route=>route.abort());
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url,{waitUntil:'load'});
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:12000});
  const warmed=await page.evaluate(async()=>{
   const names=(await caches.keys()).filter(k=>k.startsWith('beythaus-cut-'));
   const paths=['./index.html','./initial-plan-worker.js','./engine/cutting-engine.js',
    './engine/physical-verifier.js','./engine/multiplicity-search.js','./engine/candidate-pool.js'];
   return {names,hits:await Promise.all(paths.map(async p=>!!(await caches.match(p))))};
  });
  assert.equal(warmed.names.length,1);
  assert(warmed.hits.every(Boolean),'first-plan worker dependency not in PWA cache');
  // WebKit's developer offline toggle can reject navigation before the SW
  // receives it. Drop the actual network connection to the fixture instead.
  available=false;
  server.closeAllConnections();
  await page.goto(url+'?offline-reload=1',{waitUntil:'load'});
  await page.evaluate(()=>{
   const app=window.BeythausCut,d=app.defaultData(),c={category:'panel',material:'OFFLINE-QA',t:18};
   Object.assign(d,{unit:'mm',mode:'guillotine',materialMode:'single',singleCategory:'panel',
    singleMaterial:c.material,kerf:2,trim:0,objective:'count',useRemnantStock:false,
    parts:[{...c,id:'cut',label:'TEST',l:60,w:70,qty:2,rotate:false,grain:''}],
    stocks:[{...c,id:'test-board',l:125,w:80,qty:2,price:120,priceUnit:'panel'}]});
   app.setState(d);app.run();
  });
  await page.waitForFunction(()=>window.BeythausCut.getLastAudit()?.ok,null,{timeout:12000});
  const result=await page.evaluate(()=>{
   const app=window.BeythausCut,plan=app.getPlanSnapshot();
   return {valid:window.BeythausPhysicalVerifier.verifyPlan(app.normalize(),plan).complete,
    count:plan.bins.length,stock:app.getState().stocks[0].qty};
  });
  assert.deepEqual(errors,[]);
  assert.equal(successfulAfterOutage,0);
  assert.deepEqual(result,{valid:true,count:1,stock:2});
  console.log('Warm PWA cache: WebKit recalculates a verified guillotine cut offline without consuming stock.');
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
