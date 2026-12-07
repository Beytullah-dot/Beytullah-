'use strict';
// Synthetic make-to-order workloads. Geometry is defined in integer micrometres
// independently of the production optimizer. Only normalized demand and stock
// enter the Worker; construction order and cut trees remain in the test driver.
const { rng, mkPart, mkStock, mkData } = require('../../commercial-stage0/vendor/lib.js');
const manifest = Object.freeze([
  [461207, 'development', 'single', 20, 3.2, 10, 'repeat'],
  [461211, 'development', 'single', 23, 4, 5, 'varied'],
  [461233, 'development', 'manual', 22, 3, 5, 'varied'],
  [461269, 'development', 'manual', 25, 4, 10, 'repeat'],
  [461297, 'development', 'auto',   24, 3.2, 5, 'varied'],
  [461299, 'development', 'auto',   21, 3, 10, 'repeat'],
  [762013, 'holdout', 'single', 24, 3, 10, 'varied'],
  [762019, 'holdout', 'single', 21, 3.2, 5, 'repeat'],
  [762031, 'holdout', 'manual', 23, 4, 10, 'varied'],
  [762043, 'holdout', 'manual', 20, 3.2, 5, 'repeat'],
  [762049, 'holdout', 'auto',   25, 3, 10, 'repeat'],
  [762053, 'holdout', 'auto',   22, 4, 5, 'varied'],
].map(Object.freeze));
const geometry = [[2800, 2100], [3660, 1830]];
const materials = ['panel|body18', 'panel|front18', 'panel|back8'];
const mm = r => ({ x:r.x/1000, y:r.y/1000, w:r.w/1000, h:r.h/1000 });

function fixture([seed, split, mode, boards, kerf, trim, repetition, leafProfile]) {
  const random = rng(seed);
  const parts = [], stocks = [], bins = [], rows = new Map();
  const k = Math.round(1000 * kerf), t = 1000 * trim;
  const groups = mode === 'single' ? 1 : 3;
  for (let j = 0; j < boards; j++) {
    const g = j % groups, shape = Math.floor(j / groups) % 2;
    const key = g + ':' + shape;
    let s = rows.get(key);
    if (!s) {
      s = mkStock(stocks.length, ...geometry[shape], 0, (g === 2 ? 1050 : 1570 + 180*g) + 365*shape,
        { material:materials[g], t:g === 2 ? 8 : 18 });
      rows.set(key,s);
      stocks.push(s);
    }
    s.qty++;
    const recipe = rng(seed + 183*g + 37*shape + (repetition === 'varied' ? 101*j : 0));
    const bin = { stock:s, cuts:[], placed:[], free:[] };
    const cut = (r, vertical, first) => {
      const at = (vertical ? r.x : r.y) + first + k/2;
      bin.cuts.push({ axis:vertical ? 'vertical' : 'horizontal', source:mm(r), at:at/1000, number:bin.cuts.length+1,
        x1:(vertical ? at : r.x)/1000, y1:(vertical ? r.y : at)/1000,
        x2:(vertical ? at : r.x + r.w)/1000, y2:(vertical ? r.y + r.h : at)/1000 });
      return vertical ? [{...r,w:first}, {...r,x:r.x+first+k,w:r.w-first-k}]
        : [{...r,h:first}, {...r,y:r.y+first+k,h:r.h-first-k}];
    };
    function tree(r, leaves, depth, branch) {
      if (leaves === 1) {
        // Rotate only width-direction leaves, fixed-length leaves cannot rotate.
        const dir = recipe.pick(['length','length','width','','']);
        const rotated = dir === 'width', {w,h} = mm(r);
        const p = mkPart(parts.length, rotated ? h : w, rotated ? w : h,
          { t:s.t, material:s.material, grain:dir, rotate:dir !== 'length' });
        parts.push(p);
        bin.placed.push({...p,...mm(r),rotated});
        return;
      }
      // Alternate stripes and branching across descendants, retaining a positive
      // fraction of the available axis in each child rather than micro-slivers.
      const vertical = (depth + branch + shape + g + seed) % 2 === 0;
      const dimension = vertical ? r.w : r.h;
      const left = recipe.int(Math.max(1, Math.floor(leaves / 3)), Math.min(leaves - 1, Math.ceil(2*leaves / 3)));
      const ideal = left / leaves;
      const first = Math.round((dimension-k) * (ideal + (recipe.int(-6,6)/100)) / 1000)*1000;
      const [a,b] = cut(r,vertical,first);
      tree(a,left,depth+1,branch);
      tree(b,leaves-left,depth+1,branch+1);
    }
    const root = {x:t,y:t,w:s.l*1000-2*t,h:s.w*1000-2*t};
    // A retained usable strip on some sheets supplies a measurable tie-break.
    const strip = !leafProfile && recipe.int(0,2) === 0;
    let face = root;
    if (strip) {
      const [a,b] = cut(root,true,root.w-k-recipe.int(60,120)*1000);
      face = a;
      bin.free.push(mm(b));
    }
    const leaves=leafProfile === 'deep' ? 9+shape : leafProfile === 'control' ? 6+shape : recipe.int(5,10);
    tree(face,leaves,0,0);
    bins.push(bin);
  }
  // One optional limited lower-priced small row per group, plus a low-price
  // decoy omitted by the same authorized-stock boundary used by the UI.
  for (let g = 0; g < groups; g++) {
    stocks.push(mkStock(stocks.length, 1470+70*g, 980+60*g, 1, 345+50*g,
      {material:materials[g], t:g === 2 ? 8 : 18}));
  }
  const excluded = mkStock(9000, 3660, 1830, 30, 1, {material:materials[0],t:18});
  // Mix rows without mixing copies of different requested parts.
  for (let i=parts.length-1;i>0;i--) {
    const j=random.int(0,i);
    [parts[i],parts[j]]=[parts[j],parts[i]];
  }
  // Reissue IDs and orders from the shuffled demand, not the planted sheets.
  // Geometrically identical requested rows can carry a quantity, as in the UI.
  const identities = new Map(), demandRows = new Map();
  for(let i=0;i<parts.length;i++){
    const p=parts[i], old=p.id;
    const shape=[p.l,p.w,p.t,p.grain,p.rotate,mode==='auto'?'__AUTO__':p.material].join('/');
    if(!demandRows.has(shape))demandRows.set(shape,demandRows.size);
    Object.assign(p,{id:'p'+i,order:demandRows.get(shape),origin:'row'+demandRows.get(shape),label:'Part '+(i+1)});
    identities.set(old,p);
  }
  for(const bin of bins)bin.placed=bin.placed.map(p=>{
    const {id,order,origin,label}=identities.get(p.id);
    return {...p,id,order,origin,label};
  });
  const typed = mkData(parts, stocks, kerf, trim);
  // Worker inputs match normalized auto inputs; authorized stock subset is
  // filtered before entry. The witness's assigned decorations are test-only.
  const data = mode === 'auto'
    ? {...typed,parts:typed.parts.map(p=>({...p,material:'__AUTO__'}))}
    : typed;
  return { seed, split, mode, boards, repetition, typed, data, excluded, witness:{bins,unplaced:[],placedCount:parts.length,partArea:parts.reduce((n,p)=>n+p.l*p.w,0),stockArea:bins.reduce((n,b)=>n+b.stock.l*b.stock.w,0)} };
}

module.exports = { manifest, fixture };
