'use strict';

// Compare closed flag execution against a separately checked out master.
const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '../..');

function audit() {
  const L = require('../independent-b1/lib.js');
  const { family } = require('../independent-b1/gen.js');
  const fixtures = [
    ['narrow-strip', L.mkData([L.mkPart(0,18,5),L.mkPart(1,18,5)], [L.mkStock(0,19,13,2,52)],2,0)],
    ...[981000, 981001, 981002, 981021, 981022, 981023].map(seed => ['generic-'+seed,family('generic',seed)]),
    ['stock-short', L.mkData([L.mkPart(0,20,20),L.mkPart(1,20,20)],[L.mkStock(0,20,20,1,70)],2,0)]
  ];
  const stable = x => JSON.parse(JSON.stringify(x, (k,v) => ['elapsedMs','offcutElapsedMs'].includes(k) ? undefined : v));
  const rows = [];
  for (const [id, fixture] of fixtures) for (const narrow of [false,true]) for (const objective of ['count','area','cost']) {
    const data = {...structuredClone(fixture), enableMultiplicitySolver:false,
      allowNarrowScrapCuts: narrow};
    const { engine } = L.loadEngine();
    const plan = engine.optimize(data,true,false,({count:'minimum',cost:'economic'})[objective] || objective);
    assert(L.verifyPlan(data,plan).ok, 'independent geometry verifier: '+id);
    const audit = engine.auditCutPlan(plan,data);
    const bound = engine.certifyStockCount(plan,data,audit);
    const job = {requestId:1,mode:'guillotine',cutMode:'guillotine',objective,priceMode:'panel',data,
      incumbentBins:plan.bins.map(b=>({stockId:b.stock.id,material:b.stock.material})),
      bounds:bound.details,timeBudgetMs:10000,maxNodes:300000};
    const responses = {};
    for (const type of ['construct','solve','economy']) {
      const w = L.loadWorker(type==='construct'?'constructive-worker.js':'optimization-worker.js');
      w.onmessage({data:{...structuredClone(job),type}});
      assert(w.result, 'missing response: '+id+' '+type);
      responses[type]=w.result;
    }
    rows.push({id,narrow,objective,plan:stable(plan),responses:stable(responses)});
  }
  return rows;
}

if(process.argv[2]==='--snapshot') {
  process.stdout.write(JSON.stringify(audit()));
} else {
  const master = process.argv[2];
  if(!master) throw new Error('Usage: node tests/stage2/master-parity.cjs /path/to/master/docs');
  function load(src) {
    return JSON.parse(execFileSync(process.execPath,[__filename,'--snapshot'],
      {env:{...process.env,BEY_SRC:path.resolve(src)},maxBuffer:20*1024*1024,timeout:120000}));
  }
  const expected=load(master), actual=load(path.join(root,'docs'));
  assert.equal(expected.length,actual.length);
  for(let n=0;n<actual.length;n++) assert.deepEqual(actual[n],expected[n],actual[n].id+' / narrow='+actual[n].narrow+' / '+actual[n].objective);
  console.log(actual.length+' physical plans and '+(actual.length*3)+' legacy Worker replies match master (elapsed clocks excluded).');
}
