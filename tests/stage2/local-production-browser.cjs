'use strict';
// Synthetic, loopback-only acceptance of the real local production UI.
// No sign-in, external stock request or real iPhone is involved.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {webkit,devices}=require('playwright');
const parsePdf=require('pdf-parse/lib/pdf-parse.js');
const V=require('../physical-guillotine-verifier.cjs');
const LEDGER='beythaus-cut-remnant-library-v1';
const WORKSPACE='beythaus-cut-project-library-v1';
const PROJECT='Beythaus test üretimi';
const EXTRA='Sentetik atölye gideri';
const BASE='http://127.0.0.1:8765';
const out=path.resolve(process.env.BEY_LOCAL_PRODUCTION_REPORT||'tests/stage2/results/local-production');
const wait={timeout:25000};
const seed={version:1,pieces:[{id:'R-SYNTHETIC',l:220,w:175,t:18,material:'ARTIK-TEST',
 category:'panel',grain:'length',bookValue:31,location:'TEST-RAF',status:'available',createdAt:1700000000000}],
 batches:[],movements:[],defaultLocation:'TEST-RAF',fullStocks:null};
const pdfAssets=new Set(['pdfmake.min.js','vfs_fonts.js']);
const closeTo=(a,b)=>assert(Math.abs(a-b)<1e-7,JSON.stringify({a,b}));
const money=n=>new Intl.NumberFormat('tr-TR',{style:'currency',currency:'TRY',maximumFractionDigits:2}).format(n);
const stripped=s=>s.replace(/\s+/g,'');
async function read(page){
 return page.evaluate(({ledger,workspace})=>{
  const a=window.BeythausCut;
  return {stateQty:a.getState().stocks.find(s=>s.id==='F-SYNTHETIC')?.qty,
   ledger:a.getRemnantDB(),saved:JSON.parse(localStorage.getItem(ledger)),
   project:JSON.parse(localStorage.getItem(workspace))};
 },{ledger:LEDGER,workspace:WORKSPACE});
}
async function clickConfirm(page,accept){
 const dialog=page.waitForEvent('dialog',wait);
 const action=page.locator('#bhApprove').click(wait);
 const prompt=await dialog;
 assert.match(prompt.message(),/Üretim fiziksel olarak tamamlandı mı/);
 if(accept)await prompt.accept();else await prompt.dismiss();
 await action;
}
async function main(){
 const browser=await webkit.launch({headless:true});
 try{
  const context=await browser.newContext({...devices['iPhone 13'],serviceWorkers:'block',acceptDownloads:true});
  await context.route('**/*',route=>{
   const u=new URL(route.request().url());
   if(u.origin===BASE)return route.continue();
   const name=u.pathname.split('/').at(-1);
   if(u.origin==='https://cdn.jsdelivr.net'&&u.pathname.startsWith('/npm/pdfmake@0.2.23/build/')&&pdfAssets.has(name))
    return route.fulfill({path:require.resolve('pdfmake/build/'+name),contentType:'application/javascript'});
   return route.abort();
  });
  await context.addInitScript(({ledger,workspace,seed})=>{
   if(!localStorage.getItem(ledger))localStorage.setItem(ledger,JSON.stringify(seed));
   const original=Storage.prototype.setItem;
   Storage.prototype.setItem=function(key,value){
    if((window.__testFailLedger&&key===ledger)||(window.__testFailProject&&
     (key==='beythaus-cut-v2'||key===workspace)))throw new DOMException('Synthetic quota','QuotaExceededError');
    return original.call(this,key,value);
   };
   // Verify the download fallback; Web Share handoff requires a real phone.
   Object.defineProperty(navigator,'canShare',{value:()=>false,configurable:true});
  },{ledger:LEDGER,workspace:WORKSPACE,seed});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(BASE+'/index.html',{waitUntil:'load',timeout:30000});
  await page.waitForFunction(()=>window.BeythausCutWorkspace&&window.BeythausCut, null,wait);
  await page.evaluate(project=>{
   const a=window.BeythausCut;
   const common={category:'panel',t:18,qty:1,grain:'length',rotate:false};
   a.setState({...a.defaultData(),project,unit:'mm',kerf:3,trim:5,
    offcutMinEdgeMm:50,offcutMinAreaCm2:20,materialMode:'manual',objective:'cost',
    parts:[{...common,id:'P-FULL',label:'TAM-PARCA',material:'TAM-TEST',l:260,w:160},
      {...common,id:'P-REM',label:'ARTIK-PARCA',material:'ARTIK-TEST',l:150,w:100}],
    stocks:[{...common,id:'F-SYNTHETIC',material:'TAM-TEST',l:600,w:400,qty:2,price:120,priceUnit:'panel'}]});
   if(a.isCloudInventory())throw Error('Synthetic test must remain local');
  },PROJECT);
  const before=await read(page);
  assert.equal(before.stateQty,2);
  assert.equal(before.ledger.pieces[0].status,'available');
  assert.equal(before.ledger.batches.length,0);
  await page.locator('#mobileRunBtn').click(wait);
  await page.waitForFunction(()=>!document.querySelector('#bhApprove').disabled,null,wait);
  const first=await page.evaluate(()=>{
   const a=window.BeythausCut;return {data:a.normalize(),plan:a.getPlanSnapshot()};
  });
  const checked=V.verifyPlan(first.data,first.plan);
  assert(checked.ok&&checked.complete,JSON.stringify(checked));
  assert.equal(first.plan.bins.length,2);
  assert.deepEqual((await read(page)).ledger,before.ledger,'calculation consumed inventory');
  await clickConfirm(page,false);
  assert.deepEqual((await read(page)).ledger,before.ledger,'dismissed confirm wrote inventory');
  await page.locator('#bhDrawerHandle').click(wait);
  await page.locator('#bhWorkspaceDrawer [data-bh-view="inventory"]').click(wait);
  await page.locator('#productionExtraCost').fill('12.50',wait);
  await page.locator('#productionExtraNote').fill(EXTRA,wait);
  await page.locator('#bhBackToPlan').click(wait);

  // Storage failure before the authoritative ledger write cannot partially
  // consume old stock, create remnants, or create a cost/archive entry.
  await page.evaluate(()=>{window.__testFailLedger=true});
  await clickConfirm(page,true);
  await page.waitForFunction(()=>document.querySelector('#toast').textContent.includes('Envanter kaydedilemedi'),null,wait);
  let d=await read(page);
  assert.deepEqual(d.ledger,before.ledger);
  assert.deepEqual(d.saved,before.saved);
  assert.equal(d.stateQty,2);

  // Even when the secondary project cache cannot save, a successful ledger
  // commit remains authoritative on reload.
  await page.evaluate(()=>{window.__testFailLedger=false;window.__testFailProject=true});
  await clickConfirm(page,true);
  await page.waitForFunction(()=>document.querySelector('#bhApprove').disabled,null,wait);
  d=await read(page);
  assert.equal(d.stateQty,1);
  assert.equal(d.ledger.fullStocks[0].qty,1);
  assert.deepEqual(d.saved,d.ledger);
  assert.equal(d.project[0].data.stocks[0].qty,2,'secondary-save failure was not exercised');
  assert.equal(d.ledger.pieces.find(x=>x.id==='R-SYNTHETIC').status,'used');
  assert.equal(d.ledger.batches.length,1);
  const batch=d.ledger.batches[0];
  assert(batch.productionCompleted);
  assert.deepEqual(batch.usedFullStocks,[{id:'F-SYNTHETIC',qty:1}]);
  assert.deepEqual(batch.usedIds,['R-SYNTHETIC']);
  assert.equal(batch.planSnapshot.kerf,3);
  assert.equal(batch.planSnapshot.trim,5);
  assert.deepEqual(batch.planSnapshot.bins.flatMap(b=>b.pieces.map(p=>p.label)).sort(),['ARTIK-PARCA','TAM-PARCA']);
  const created=d.ledger.pieces.filter(p=>batch.createdIds.includes(p.id));
  assert(created.length>=1);
  const events=d.ledger.movements.filter(m=>m.batchId===batch.id);
  assert.equal(events.filter(m=>m.type==='consumed'&&m.pieceId==='R-SYNTHETIC').length,1);
  assert.equal(events.filter(m=>m.type==='created').length,created.length);
  for(const r of created){
   assert.equal(r.location,'TEST-RAF');
   assert(r.status==='available'&&r.t===18&&r.l>=50&&r.w>=50);
   const full=r.material==='TAM-TEST';
   closeTo(r.bookValue,(full?120:31)*r.l*r.w/(full?600*400:220*175));
  }
  closeTo(batch.grossStockCost,151);
  closeTo(batch.offcutBookValue,created.reduce((a,b)=>a+b.bookValue,0));
  closeTo(batch.materialCost,151-batch.offcutBookValue);
  closeTo(batch.extraCost,12.5);assert.equal(batch.extraNote,EXTRA);
  closeTo(batch.totalCost,batch.materialCost+12.5);

  // Invoke the same guard again after the button is disabled.
  assert.equal(await page.evaluate(()=>window.BeythausCut.registerRemnantProduction()),false);
  assert.deepEqual((await read(page)).ledger,d.ledger);
  await page.reload({waitUntil:'load'});
  await page.waitForFunction(()=>window.BeythausCutWorkspace&&window.BeythausCut,null,wait);
  const reloaded=await read(page);
  assert.equal(reloaded.stateQty,1,'stale project cache restored consumed stock');
  assert.deepEqual(reloaded.ledger,d.ledger);
  // Change current inputs, then export exclusively from the saved production.
  await page.evaluate(()=>{
   const a=window.BeythausCut,s=a.getState();
   a.setState({...s,project:'CURRENT-NOT-ARCHIVE',kerf:9,parts:[]});
  });
  await page.locator('#bhDrawerHandle').click(wait);
  await page.locator('#bhWorkspaceDrawer [data-bh-view="costs"]').click(wait);
  assert.match(await page.locator('#bhCostRecords').innerText(),/Beythaus test üretimi/);
  assert.match(await page.locator('#bhCostRecords').innerText(),/Sentetik atölye gideri/);
  const downloaded=page.waitForEvent('download',{timeout:30000});
  await page.locator('[data-bh-cost-pdf]').click(wait);
  const file=await downloaded;
  assert.equal(file.suggestedFilename(),'Beythaus-Cut-Uretim-'+batch.id+'.pdf');
  const bytes=fs.readFileSync(await file.path());
  assert.equal(bytes.subarray(0,5).toString(),'%PDF-');
  fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'archive.pdf'),bytes);
  const pages=[];
  const pdf=await parsePdf(new Uint8Array(bytes),{pagerender:async p=>{
   const text=(await p.getTextContent()).items.map(item=>item.str).join(' ');
   pages.push(text);
   return text;
  }});
  const text=pdf.text.replace(/\s+/g,' ');
  assert.match(text,/ÜRETİM ARŞİVİ/);
  assert.match(text,/Beythaus test üretimi/);
  assert.match(text,/Kesim payı: 3 mm/);
  assert.match(text,/Kenar payı: 5 mm/);
  assert.match(text,/TAM-PARCA/);assert.match(text,/ARTIK-PARCA/);
  assert.match(text,/KESİM SIRASI/);
  for(const [material,label] of [['TAM-TEST','TAM-PARCA'],['ARTIK-TEST','ARTIK-PARCA']]){
   const sheet=pages.map(stripped).find(t=>new RegExp('STOK[12]·'+material).test(t));
   assert(sheet?.includes(label),'archived stock heading separated from its drawing/first part: '+material);
  }
  assert.doesNotMatch(pdf.text,/CURRENT-NOT-ARCHIVE/);
  assert(stripped(pdf.text).includes(stripped(money(batch.totalCost))),'archived total missing from PDF');
  assert.deepEqual((await read(page)).ledger,d.ledger,'PDF export wrote inventory');
  assert.deepEqual(errors,[]);

  fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'evidence.json'),JSON.stringify({
   scope:'synthetic local production, iPhone 13 WebKit emulation, external requests blocked',
   controls:['calculation unchanged','dismiss unchanged','ledger-quota unchanged','duplicate unchanged',
    'project cache failure recovered from ledger','archive download unchanged','stock headers stay with drawings'],
   stockBefore:before.stateQty,stockAfter:d.stateQty,stockAfterReload:reloaded.stateQty,
   consumedRemnants:batch.usedIds.length,createdRemnants:created.length,cost:batch.totalCost,
   batchCount:d.ledger.batches.length,incomingPlanChecks:{ok:checked.ok,placed:checked.placed,boards:checked.count},pdfPages:pdf.numpages
  },null,2)+'\n');
  console.log('PASS local production: calculation/dismiss/quota/double-submit guard, full stock and remnant movement, reload recovery, recorded cost and archived PDF.');
 }finally{await browser.close()}
}
main().catch(error=>{console.error(error.message,error.details??'',error.stack||error);process.exitCode=1});
