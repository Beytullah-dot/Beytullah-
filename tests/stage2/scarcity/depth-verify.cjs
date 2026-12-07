'use strict';
const assert=require('node:assert/strict'), crypto=require('node:crypto'), fs=require('node:fs');
const {spawnSync}=require('node:child_process'),path=require('node:path');
const G=require('./fixtures.cjs'), R=require('../../commercial-stage0/reference.cjs');
const L=require('../../independent-b1/lib.js');
const manifest=require('./depth-manifest.json');
const checkOnly=process.argv.includes('--check-fixtures');
const rows=[];
for(const {args,digest} of manifest){
  const f=G.fixture(args);
  assert.equal(crypto.createHash('sha256').update(JSON.stringify(f.data)).digest('hex'),digest);
  assert(f.witness.bins.every(b=>args[7]==='deep'?b.placed.length>=9:b.placed.length<=7));
  const ref=R.score(f.typed,f.witness), lb=R.lowerBounds(f.typed);
  const loaded=L.loadEngine(), audit=loaded.engine.auditCutPlan(f.witness,f.typed);
  assert(ref.ok&&ref.complete&&audit.ok&&ref.count===f.boards&&lb.count===ref.count&&lb.cost===ref.cost);
  if(process.env.BEY_EXPECT_OLD_BOUND!=='1'){
    const proof=loaded.window.BeythausOptimalityCertificate;
    // Both input orders yield the same integer cap for a fully tiled sheet.
    const expected={count:ref.count,cost:ref.cost,area:f.witness.stockArea};
    for(const goal of Object.keys(expected))for(const parts of [f.data.parts,f.data.parts.slice().reverse()]){
      const got=proof.kerfExpandedAreaCover(parts,f.data.stocks,f.data.trim,f.data.kerf,
        {objective:goal,priceMode:'panel',maxMs:400});
      assert.equal(got.status,'optimal-relaxation');
      assert(got.lowerBound<=expected[goal]+1e-7,'Fractional kerf bound exceeded a verified exact fit');
      if(f.seed===869003)assert.equal(got.lowerBound,expected[goal]);
    }
    const precise=f.data.parts.map((p,i)=>i?p:{...p,l:p.l+0.00001});
    assert.equal(proof.kerfExpandedAreaCover(precise,f.data.stocks,f.data.trim,f.data.kerf).status,
      'unsupported-precision','Cannot silently round beyond the exact supported grid');
  }
  if(checkOnly)continue;
  for(const goal of ['count','cost']){
    const p=spawnSync(process.execPath,[path.join(__dirname,'run.cjs'),'worker'],{
      input:JSON.stringify({data:f.data,mode:f.mode,goal,prove:true}),encoding:'utf8',timeout:16000});
    assert.equal(p.status,0,p.error?.message??p.stderr);
    const r=JSON.parse(p.stdout);
    assert.equal(r.invalid,0);
    if(r.best!==null){
      assert(r.best>=lb[goal],'Physical plan contradicted the independent floor');
      assert(r.lower==null||r.lower<=lb[goal],'Invalid Worker lower bound');
      if(r.proven)assert.equal(r.lower,r.best,'Contradictory proof');
    }
    rows.push({seed:f.seed,profile:args[7],demand:f.data.parts.length,goal,reference:ref[goal],...r});
  }
}
if(!checkOnly&&process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(rows,null,2)+'\n');
console.log(checkOnly?JSON.stringify({checked:manifest.length}):JSON.stringify(rows,null,2));
