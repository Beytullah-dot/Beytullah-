'use strict';
// All API responses are synthetic and intercepted. The production app UI,
// real Worker, stock guards and versioned request shape remain unmodified.
// SQL locking/RLS are separately exercised by cloud-production-race.cjs.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {webkit,devices}=require('playwright');
const V=require('../physical-guillotine-verifier.cjs');
const BASE='http://127.0.0.1:8765',API='https://fixture-beythaus.supabase.co';
const LEDGER='beythaus-cut-remnant-library-v1',CONFIG='beythaus-cloud-config-v1';
const workspace={id:'00000000-0000-4000-8000-000000000067',name:'Sentetik ortak atölye',defaultLocation:'QA RAF'};
const stock={id:'00000000-0000-4000-8000-000000000068',l:600,w:400,t:18,qty:1,version:5,category:'panel',
 material:'ORTAK-TEST',grain:'length',priceUnit:'panel',price:120,location:'QA RAF',notes:''};
const tokens={owner:'synthetic-owner-token',member:'synthetic-member-token'};
const wait={timeout:25000};
const fees={owner:12.5,member:7.5};
const baseline=process.env.BEY_CLOUD_OBSERVE_BASELINE==='1';
const failedRefresh=process.env.BEY_CLOUD_REFRESH_FAILURE==='1';
const out=path.resolve('tests/stage2/results/shared-cloud-browser'+(failedRefresh?'-refresh-failure':'')+'.json');
const state={stock:{...stock},pieces:[],batches:[],movements:[],requests:[],attempts:[],unknown:[]};
const headers={'access-control-allow-origin':BASE,
 'access-control-allow-headers':'apikey, authorization, content-type',
 'access-control-allow-methods':'POST, GET, OPTIONS'};
const now=1700000000000;
const reply=(route,body,status=200)=>route.fulfill({status,headers,json:body});
const clone=x=>JSON.parse(JSON.stringify(x));
function snapshot(){return clone({workspace,fullStocks:[state.stock],pieces:state.pieces,
 batches:state.batches,movements:state.movements});}

function completeFixtureRequest(request){
 const {payload,operation}=request;
 const before={...state.stock};
 const created=payload.created.map(r=>({id:r.id,l:r.l,w:r.w,t:18,category:'panel',material:stock.material,
  grain:stock.grain,bookValue:stock.price*r.l*r.w/(stock.l*stock.w),location:'QA RAF',
  notes:'',status:'available',version:1,sourceKey:operation+':'+r.id,projectName:payload.projectName,createdAt:now}));
 const offcut=created.reduce((sum,r)=>sum+r.bookValue,0), material=stock.price-offcut;
 state.stock={...before,qty:0,version:6};
 state.pieces=created;
 state.movements=created.map((p,i)=>({id:'QA-EVENT-'+i,at:now,type:'created',source:'production',
  pieceId:p.id,projectName:payload.projectName,batchId:payload.batchId,before:null,after:p}));
 state.batches=[{id:payload.batchId,projectName:payload.projectName,createdAt:now,productionCompleted:true,
  usedFullStocks:[{id:stock.id,qty:1}],usedIds:[],createdIds:created.map(p=>p.id),grossStockCost:stock.price,
  offcutBookValue:offcut,materialCost:material,extraCost:payload.extraCost,extraNote:payload.extraNote,
  totalCost:material+payload.extraCost,planSnapshot:payload.planSnapshot}];
}
async function routeFixture(route){
 const q=route.request(),u=new URL(q.url());
 if(u.origin===BASE)return route.continue();
 if(u.origin!==API)return route.abort(); // no access to a real project, even by mistake
 if(q.method()==='OPTIONS')return route.fulfill({status:204,headers});
 assert.equal(q.headers()['apikey'],'sb_publishable_synthetic_fixture');
 const payload=q.postDataJSON()||{};
 if(u.pathname==='/auth/v1/token'&&u.searchParams.get('grant_type')==='password'){
  const role=String(payload.email).split('@')[0];
  assert(tokens[role]&&payload.password==='SyntheticFixtureOnly');
  return reply(route,{access_token:tokens[role],refresh_token:'fixture-'+role,expires_in:3600});
 }
 const role=Object.keys(tokens).find(k=>'Bearer '+tokens[k]===q.headers().authorization);
 assert(role,'unexpected non-fixture identity');
 const endpoint=u.pathname.split('/').at(-1);
 if(endpoint==='beythaus_cloud_workspaces')return reply(route,[{...workspace,role:role==='owner'?'owner':'member'}]);
 if(endpoint==='beythaus_cloud_snapshot_v2'){
  assert.equal(payload.p_workspace,workspace.id);
  if(failedRefresh&&state.loser===role&&!state.injectedFailure){
   state.injectedFailure=true;
   return reply(route,{message:'Synthetic temporary snapshot failure'},503);
  }
  return reply(route,snapshot());
 }
 if(endpoint==='beythaus_cloud_production_v2'){
  assert.equal(payload.p_workspace,workspace.id);
  const p=payload.p_payload;
  assert.deepEqual(p.usedFull,[{id:stock.id,qty:1,expectedVersion:5}]);
  assert.deepEqual(p.consumed,[]);
  assert.equal(p.planSnapshot.bins[0].sourceId,stock.id);
  assert.equal(p.planSnapshot.bins.length,1);
  assert(p.planSnapshot.bins[0].cuts.length>0&&p.created.length>0);
  assert.match(payload.p_operation,/^[0-9a-f-]{36}$/);
  const arrival={route,role,operation:payload.p_operation,payload:p};
  state.attempts.push({role,operation:payload.p_operation,version:p.usedFull[0].expectedVersion,extraCost:p.extraCost,extraNote:p.extraNote});
  await new Promise(resolve=>{
   state.requests.push({...arrival,resolve});
   if(state.requests.length!==2)return;
   (async()=>{
    const [winner,loser]=state.requests;
    assert.notEqual(winner.role,loser.role);
    assert.notEqual(winner.operation,loser.operation);
    completeFixtureRequest(winner);
    state.winner=winner.role;state.loser=loser.role;
    await Promise.all([reply(winner.route,{ok:true}),
     reply(loser.route,{code:'40001',message:'full stock changed'},409)]);
   })().then(()=>state.requests.forEach(r=>r.resolve()),error=>{
    state.unknown.push(String(error.message||error));state.requests.forEach(r=>r.resolve());
   });
  });
  return;
 }
 state.unknown.push(u.pathname);
 return reply(route,{code:'FIXTURE_UNHANDLED',message:'Unexpected fixture path'},404);
}

async function openPage(browser,role,qty){
 const context=await browser.newContext({...devices['iPhone 13'],serviceWorkers:'block'});
 await context.route('**/*',routeFixture);
 await context.addInitScript(({cfg,key})=>localStorage.setItem(key,JSON.stringify(cfg)),
  {key:CONFIG,cfg:{url:API,key:'sb_publishable_synthetic_fixture'}});
 const page=await context.newPage(),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto(BASE+'/index.html',{waitUntil:'load'});
 await page.waitForFunction(()=>window.BeythausCutWorkspace&&window.BeythausCut,null,wait);
 await page.evaluate(({role,qty})=>{
  const a=window.BeythausCut;
  const base={category:'panel',t:18,grain:'length',rotate:false};
  a.setState({...a.defaultData(),project:'Bulut QA '+role,unit:'mm',kerf:3,trim:5,
   offcutMinEdgeMm:50,offcutMinAreaCm2:20,materialMode:'manual',objective:'cost',useRemnantStock:false,
   parts:[{...base,id:'QA-P',label:'QA-PARCA',material:'ORTAK-TEST',l:260,w:160,qty:1}],
   stocks:[{...base,id:'LOCAL-'+role,l:600,w:400,qty,price:120,priceUnit:'panel',material:'YEREL-TEST'}]});
 },{role,qty});
 const preserved=await page.evaluate(key=>localStorage.getItem(key),LEDGER);
 await page.locator('#bhDrawerHandle').click(wait);
 await page.locator('#bhWorkspaceDrawer [data-bh-view="account"]').click(wait);
 await page.locator('#cloudEmail').fill(role+'@fixture.invalid',wait);
 await page.locator('#cloudPassword').fill('SyntheticFixtureOnly',wait);
 await page.locator('#cloudConnectBtn').click(wait);
 await page.waitForFunction(id=>document.querySelector('#cloudWorkspaceSelect').value===id,workspace.id,wait);
 await page.locator('#cloudOpenBtn').click(wait);
 await page.waitForFunction(()=>window.BeythausCut.isCloudInventory(),null,wait);
 assert.equal(await page.locator('#cloudInviteBtn').isEnabled(),role==='owner');
 await page.locator('#bhBackToPlan').click(wait);
 await page.locator('#mobileRunBtn').click(wait);
 await page.waitForFunction(()=>!document.querySelector('#bhApprove').disabled,null,wait);
 const result=await page.evaluate(()=>{
  const app=window.BeythausCut;return {data:app.normalize(),plan:app.getPlanSnapshot()};
 });
 assert.equal(result.plan.bins[0].stock.version,5);
 assert.equal(result.plan.bins[0].stock.id,stock.id);
 assert(V.verifyPlan(result.data,result.plan).complete);
 return {page,role,qty,preserved,errors};
}
async function confirmation(page,accept){
 const pending=page.waitForEvent('dialog',wait), click=page.locator('#bhApprove').click(wait);
 const prompt=await pending;
 assert.match(prompt.message(),/Fiziksel üretim TAMAMLANDI mı/);
 if(accept)await prompt.accept();else await prompt.dismiss();
 await click;
}
async function main(){
 const browser=await webkit.launch({headless:true});
 try{
  const devices=await Promise.all([openPage(browser,'owner',9),openPage(browser,'member',6)]);
  await confirmation(devices[0].page,false);
  assert.equal(state.attempts.length,0);
  assert.equal(state.stock.qty,1);
  for(const d of devices){
   await d.page.locator('#bhDrawerHandle').click(wait);
   await d.page.locator('#bhWorkspaceDrawer [data-bh-view="inventory"]').click(wait);
   await d.page.locator('#productionExtraCost').fill(String(fees[d.role]),wait);
   await d.page.locator('#productionExtraNote').fill('QA '+d.role,wait);
   await d.page.locator('#bhBackToPlan').click(wait);
  }
  await Promise.all(devices.map(d=>confirmation(d.page,true)));
  for(const d of devices){
   if(failedRefresh&&d.role===state.loser){
    await d.page.waitForFunction(()=>document.querySelector('#toast').textContent.includes('Stokları eşitle'),null,wait);
    assert.equal(await d.page.locator('#bhApprove').isDisabled(),true);
    assert.equal(await d.page.evaluate(()=>window.BeythausCut.getState().stocks[0].qty),1,
     'failed snapshot represented stale counts as current');
    await d.page.locator('#bhDrawerHandle').click(wait);
    await d.page.locator('#bhWorkspaceDrawer [data-bh-view="account"]').click(wait);
    await d.page.locator('#cloudRefreshBtn').click(wait);
    await d.page.waitForFunction(()=>window.BeythausCut.getState().stocks[0]?.qty===0,null,wait);
    await d.page.locator('#bhBackToPlan').click(wait);
   }
   await d.page.waitForFunction(()=>window.BeythausCut.getState().stocks[0]?.qty===0,null,wait);
   await d.page.waitForFunction(()=>document.querySelector('#bhApprove').disabled,null,wait);
   const cloud=await d.page.evaluate(()=>window.BeythausCut.getRemnantDB());
   assert.equal(cloud.batches.length,1);
   assert.equal(cloud.pieces.length,state.pieces.length);
   assert.equal(cloud.fullStocks[0].version,6);
   assert.equal(await d.page.evaluate(key=>localStorage.getItem(key),LEDGER),d.preserved);
   if(d.role===state.loser&&!failedRefresh){
    if(baseline){
     assert.equal(await d.page.locator('#cloudError').textContent(),'','old refresh unexpectedly preserved the conflict');
     console.log('BASELINE: the successful snapshot hid the conflict notification.');
    }else{
     await d.page.waitForFunction(()=>document.querySelector('#toast').textContent.includes('kesim planını yeniden hesapla'), null,wait);
     assert.match(await d.page.locator('#cloudError').textContent(),/Güncel stok yüklendi; kesim planını yeniden hesapla/);
    }
   }
   assert.deepEqual(d.errors,[]);
  }
  for(const submit of state.attempts){
   if(baseline&&submit.role==='owner'){
    assert.equal(submit.extraCost,0);
    assert.equal(submit.extraNote,'');
    console.log('BASELINE: cancelling then entering 12.50 produced a stale 0.00 extra cost.');
   }else{
    assert.equal(submit.extraCost,fees[submit.role],'cancelled production draft retained the previous extra cost');
    assert.equal(submit.extraNote,'QA '+submit.role);
   }
  }
  if(!baseline)assert.equal(state.batches[0].extraCost,fees[state.winner]);
  assert.deepEqual(state.unknown,[]);
  assert.equal(state.attempts.length,2,'refresh silently resubmitted production');
  assert.equal(state.stock.qty,0);
  assert.equal(state.batches.length,1);
  for(const d of devices){
   await d.page.locator('#bhDrawerHandle').click(wait);
   await d.page.locator('#bhWorkspaceDrawer [data-bh-view="account"]').click(wait);
   await d.page.locator('#cloudLeaveBtn').click(wait);
   await d.page.waitForFunction(()=>!window.BeythausCut.isCloudInventory(),null,wait);
   assert.equal(await d.page.evaluate(()=>window.BeythausCut.getState().stocks[0].qty),d.qty);
   assert.equal(await d.page.evaluate(()=>window.BeythausCut.getCostRecords().length),0);
  }
  if(baseline)return;
  fs.mkdirSync(path.dirname(out),{recursive:true});
  fs.writeFileSync(out,JSON.stringify({scope:'two isolated WebKit browser contexts, synthetic API, no live credentials or traffic',
   attempts:2,commits:1,rejectedOutdated:1,stockBefore:1,stockAfter:0,versionBefore:5,versionAfter:6,
   currentInventoryBoth:true,stalePlanRetired:true,recalculateNotice:true,localInventoriesPreserved:true,cancelledDraftUsesNewFee:true,
   newRemnants:state.pieces.length,productionRecords:state.batches.length,initialSnapshotFailureRecovered:state.injectedFailure===true},null,2)+'\n');
  console.log('PASS two-browser shared production: one commit, stale notice + current contents in both, local stock restored.');
 }finally{await browser.close()}
}
main().catch(error=>{console.error(error.stack||error);process.exitCode=1});
