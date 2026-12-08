/* Beythaus Cut — guillotine block synthesis and whole-plan rescue.
 * Heuristic only. Builds manufacturable full-edge binary cut blocks,
 * then packs them using the shipped guillotine engine. All candidates
 * MUST pass the independent production cut-tree audit; there is no
 * optimality claim. No fixed maximum input item or stock count.
 */
(function(root){
 'use strict';
 const EPS=1e-6;
 const mixedStrips=root.BeythausMixedStripPatterns;
 const eq=(a,b)=>Math.abs(a-b)<=EPS;
 function randomSeed(value){
  let x=value|0||137;
  return ()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296}
 }
 function orientations(item,trial,rand){
  const grain=root.BeythausMaterialPolicy?.grain(item.grain)||'';
  const square=eq(item.l,item.w);
  const canTurn=!!item.rotate&&(square||!eq(item.l,item.w));
  const rotated=grain==='width'?canTurn:
   grain==='length'?false:canTurn&&(trial>0&&rand()<.35);
  return {leaf:true,piece:item,rotated,
   w:rotated?item.w:item.l,h:rotated?item.l:item.w,
   count:1,firstOrder:item.order||0};
 }
 function joinBlocks(a,b,axis,kerf){
  return {leaf:false,axis,a,b,
   w:axis==='x'?a.w+b.w+kerf:a.w,
   h:axis==='y'?a.h+b.h+kerf:a.h,
   count:a.count+b.count,firstOrder:Math.min(a.firstOrder,b.firstOrder)};
 }
 function build(items,stocks,cfg,trial,deadline){
  const rand=randomSeed(76423+trial*132911),k=cfg.kerf;
  let nodes=items.map(p=>orientations(p,trial,rand));
  const canFit=(w,h)=>stocks.some(s=>s.qty>0&&
   w<=s.l-2*cfg.trim+EPS&&h<=s.w-2*cfg.trim+EPS);
  const dimensions=stocks.filter(s=>s.qty>0).map(s=>({
   w:s.l-2*cfg.trim,h:s.w-2*cfg.trim}));
  let rounds=0,merges=0;
  while(nodes.length>1&&Date.now()<deadline&&rounds++<18){
   const widths=new Map(),heights=new Map();
   for(const node of nodes){
    const w=Math.round(node.w*1e5),h=Math.round(node.h*1e5);
    widths.set(w,(widths.get(w)||0)+1);
    heights.set(h,(heights.get(h)||0)+1)
   }
   const edges=[];
   for(let i=0;i<nodes.length;i++){
    if(i%24===0&&Date.now()>deadline)break;
    const a=nodes[i];
    for(let j=i+1;j<nodes.length;j++){
     const b=nodes[j];
     for(const axis of ['x','y']){
      if(axis==='x'?!eq(a.h,b.h):!eq(a.w,b.w))continue;
      const merged=joinBlocks(a,b,axis,k);
      if(!canFit(merged.w,merged.h))continue;
      const shared=axis==='x'?Math.round(a.h*1e5):Math.round(a.w*1e5);
      const freq=axis==='x'?(heights.get(shared)||2):(widths.get(shared)||2);
      const rootFit=dimensions.some(s=>eq(s.w,merged.w)&&eq(s.h,merged.h));
      const edgeFit=dimensions.some(s=>eq(s.w,merged.w)||eq(s.h,merged.h));
      // Inspect whether the proposed merged block has plausible
      // next-level siblings before committing an ambiguous pairing.
      const nextSibling=nodes.some((other,index)=>index!==i&&index!==j&&
       (eq(other.w,merged.w)||eq(other.h,merged.h)));
      let score=(rootFit?100000:0)+(edgeFit?1200:0)+
       600/Math.max(1,freq-1)+(nextSibling?350:0)+
       Math.log2(merged.count+1)*5;
      score+=(rand()-.5)*(trial===0?0.01:trial%3===0?500:200);
      edges.push({i,j,axis,merged,score})
     }
    }
   }
   if(!edges.length)break;
   edges.sort((a,b)=>b.score-a.score||a.i-b.i||a.j-b.j);
   const used=new Set(),next=[];
   for(const edge of edges){
    if(used.has(edge.i)||used.has(edge.j))continue;
    used.add(edge.i);used.add(edge.j);
    next.push(edge.merged);merges++
   }
   for(let i=0;i<nodes.length;i++)if(!used.has(i))next.push(nodes[i]);
   if(next.length===nodes.length)break;
   nodes=next
  }
  return {nodes,merges,rounds};
 }
 // Candidate search: rebuild full-sheet binary slicing patterns from
 // complementary exact rectangles. This enumerates local 2, 4 and 8
 // piece patterns irrespective of the TOTAL project piece count.
 // The resource limit interrupts pattern discovery, never user input.
 function exactSheetPatterns(items,stocks,cfg,deadline){
  const leaves=items.map((p,i)=>({
   ...orientations(p,0,()=>.5),mask:1n<<BigInt(i),indices:[i]
  }));
  const usable=stocks.map(s=>({
   stock:s,w:s.l-2*cfg.trim,h:s.w-2*cfg.trim
  })).filter(s=>s.stock.qty>0&&s.w>0&&s.h>0);
  if(!usable.length)return [];
  const fit=(w,h)=>usable.some(s=>w<=s.w+EPS&&h<=s.h+EPS);
  const near=(size,side)=>size<=side+EPS&&
   size>=side-Math.max(24,side*.025);
  const atEdge=(w,h)=>usable.some(s=>near(w,s.w)||near(h,s.h));
  const all=[],seen=new Set(),maxCandidates=24000;
  function candidate(a,b,axis){
   if((a.mask&b.mask)!==0n)return;
   if(axis==='x'?!eq(a.h,b.h):!eq(a.w,b.w))return;
   const node=joinBlocks(a,b,axis,cfg.kerf);
   if(!fit(node.w,node.h))return;
   node.mask=a.mask|b.mask;
   node.indices=a.indices.concat(b.indices);
   const key=node.mask.toString(36)+':'+Math.round(node.w*1e5)+
    ':'+Math.round(node.h*1e5);
   if(seen.has(key))return;
   seen.add(key);
   return node
  }
  function completed(node){
   for(let stockIndex=0;stockIndex<usable.length;stockIndex++){
    const ref=usable[stockIndex];
    const dw=ref.w-node.w,dh=ref.h-node.h;
    // A residual outer strip is physically cuttable only when the
    // available gap can accommodate an entire saw kerf.
    const cuttable=v=>v>=-EPS&&(v<=EPS||v+EPS>=cfg.kerf);
    if(near(node.w,ref.w)&&near(node.h,ref.h)&&
       cuttable(dw)&&cuttable(dh))
     all.push({node,stock:ref.stock,stockIndex,mask:node.mask,
      indices:node.indices,count:node.indices.length,
      exact:dw<=EPS&&dh<=EPS,
     standard:dw<=Math.max(24,W*.025)&&dh<=Math.max(24,H*.025),
      slackRatio:Math.max(0,1-(node.w*node.h)/(ref.w*ref.h))})
   }
  }
  const pairs=[];
  for(let i=0;i<leaves.length&&Date.now()<deadline;i++){
   for(let j=i+1;j<leaves.length;j++){
    for(const axis of ['x','y']){
     const p=candidate(leaves[i],leaves[j],axis);
     if(p){pairs.push(p);completed(p)}
    }
   }
  }
  if(Date.now()>=deadline)return all;
  const quads=[];
  // Neighboring sibling blocks share a full side. Only keep quartets
  // that already span a stock width OR stock height. This is a strong,
  // physically meaningful pruning rule, not a false feasibility proof.
  for(let i=0;i<pairs.length&&Date.now()<deadline&&quads.length<maxCandidates;i++){
   for(let j=i+1;j<pairs.length;j++){
    for(const axis of ['x','y']){
     const p=candidate(pairs[i],pairs[j],axis);
     if(!p||!atEdge(p.w,p.h))continue;
     quads.push(p);completed(p);
     if(quads.length>=maxCandidates)break
    }
    if(quads.length>=maxCandidates)break
   }
  }
  if(Date.now()>=deadline)return all;
  for(let i=0;i<quads.length&&Date.now()<deadline&&all.length<maxCandidates;i++){
   for(let j=i+1;j<quads.length;j++){
    for(const axis of ['x','y']){
     const p=candidate(quads[i],quads[j],axis);
     if(p)completed(p);
     if(all.length>=maxCandidates)break
    }
    if(all.length>=maxCandidates)break
   }
  }
  return all
 }
 // Four-level pattern reconstruction supports nested 16-piece blocks.
 // Partial patterns are NEVER treated as an impossibility certificate.
 // Grouping by shared width/height avoids enumerating all shape pairings.
 function deeperSheetPatterns(items,stocks,cfg,deadline,includeShortBranches=false){
  const usable=stocks.filter(s=>s.qty>0).map(s=>({
   stock:s,w:s.l-2*cfg.trim,h:s.w-2*cfg.trim}));
  if(!usable.length)return [];
  const near=(v,target)=>v<=target+EPS&&
   v>=target-Math.max(24,target*.025);
  const canFit=(w,h)=>usable.some(s=>w<=s.w+EPS&&h<=s.h+EPS);
  const atEdge=(w,h)=>usable.some(s=>near(w,s.w)||near(h,s.h));
  const key=v=>Math.round(v*1e5);
  let nodes=items.map((p,i)=>({
   ...orientations(p,0,()=>.5),mask:1n<<BigInt(i),indices:[i]
  }));
  const results=[],globalSeen=new Set(),maxLevel=4;
  function complete(node){
   for(const s of usable){
    const dw=s.w-node.w,dh=s.h-node.h,k=cfg.kerf;
    if(!near(node.w,s.w)||!near(node.h,s.h)||
       dw>EPS&&dw<k-EPS||dh>EPS&&dh<k-EPS)continue;
    const id=node.mask.toString(36)+'/'+s.stock.id;
    if(globalSeen.has(id))continue;
    globalSeen.add(id);
    results.push({node,stock:s.stock,mask:node.mask,indices:node.indices,
     count:node.indices.length,exact:dw<=EPS&&dh<=EPS,
     slackRatio:Math.max(0,1-node.w*node.h/(s.w*s.h))})
   }
  }
  const previous=[];
  for(let layer=1;layer<=maxLevel&&Date.now()<deadline;layer++){
   const next=[],seen=new Set(),maxLevelCandidates=12000;
   const byW=new Map(),byH=new Map();
   const frontier=includeShortBranches?new Set(nodes):null;
   const pool=includeShortBranches?previous.concat(nodes):nodes;
   for(const node of pool){
    const w=key(node.w),h=key(node.h);
    if(!byW.has(w))byW.set(w,[]);
    if(!byH.has(h))byH.set(h,[]);
    byW.get(w).push(node);byH.get(h).push(node)
   }
   function addGroups(groups,axis){
    for(const group of groups.values()){
     if(Date.now()>=deadline||next.length>=maxLevelCandidates)break;
     for(let i=0;i<group.length;i++){
      if(Date.now()>=deadline)break;
      for(let j=i+1;j<group.length;j++){
       const a=group[i],b=group[j];
       if(frontier&&!frontier.has(a)&&!frontier.has(b))continue;
       if(axis==='x'?!eq(a.h,b.h):!eq(a.w,b.w))continue;
       if((a.mask&b.mask)!==0n)continue;
       const node=joinBlocks(a,b,axis,cfg.kerf);
       if(!canFit(node.w,node.h))continue;
       if(layer>=3&&!atEdge(node.w,node.h))continue;
       node.mask=a.mask|b.mask;
       node.indices=a.indices.concat(b.indices);
       const signature=node.mask.toString(36)+':'+key(node.w)+':'+key(node.h);
       if(seen.has(signature))continue;
       seen.add(signature);
       next.push(node);
       complete(node);
       if(next.length>=maxLevelCandidates)break
      }
      if(next.length>=maxLevelCandidates)break
     }
    }
   }
   addGroups(byH,'x');
   if(next.length<maxLevelCandidates)addGroups(byW,'y');
   if(!next.length)break;
   if(includeShortBranches)previous.push(...nodes);
   nodes=next
  }
  return results
 }
 // Explore joins in increasing creation order. A leaf may join a deep subtree.
 // Stop at the search budget; an incomplete pattern list proves nothing.
 function asymmetricCover(items,stocks,cfg,deadline){
  const usable=stocks.filter(s=>s.qty>0).map(stock=>({stock,
   w:stock.l-2*cfg.trim,h:stock.w-2*cfg.trim}));
  const queue=[],seen=new Set(),widths=new Map(),heights=new Map(),patterns=[];
  const sideKey=v=>Math.round(v*1e5);
  const covers=new Set(),maxStates=30000;
  for(let i=0;i<items.length;i++){
   if(queue.length>=maxStates||Date.now()>=deadline)return null;
   const piece=items[i],node=orientations(piece,0,()=>.5);
   if(!root.BeythausMaterialPolicy||root.BeythausMaterialPolicy.grainAllows(piece,null,node.rotated)){
    queue.push({...node,mask:1n<<BigInt(i),indices:[i]});
   }
   if(piece.rotate&&!eq(piece.l,piece.w)&&!piece.grain)
    queue.push({...node,rotated:true,w:piece.w,h:piece.l,mask:1n<<BigInt(i),indices:[i]});
  }
  const close=(gap,size)=>gap>=-EPS&&gap<=Math.max(24,size*.025)&&
   (gap<=EPS||gap>=cfg.kerf-EPS);
  function remember(node){
   for(const ref of usable){
    const dw=ref.w-node.w,dh=ref.h-node.h;
    if(!close(dw,ref.w)||!close(dh,ref.h))continue;
    patterns.push({node,stock:ref.stock,mask:node.mask,indices:node.indices,
     count:node.count,exact:dw<=EPS&&dh<=EPS,slackRatio:1-node.w*node.h/(ref.w*ref.h)});
    for(const i of node.indices)covers.add(i);
   }
  }
  for(const leaf of queue)remember(leaf);
  let lastTried=0;
  for(let i=0;i<queue.length&&queue.length<maxStates&&Date.now()<deadline;i++){
   const a=queue[i];
   for(const [axis,buckets,span] of [['x',heights,a.h],['y',widths,a.w]]){
    const key=sideKey(span),siblings=buckets.get(key)||[];
    for(let j=0;j<siblings.length;j++){
     if((j%64===0&&Date.now()>=deadline)||queue.length>=maxStates)break;
     const b=siblings[j];
     if((a.mask&b.mask)!==0n||!eq(span,axis==='x'?b.h:b.w))continue;
     const node=joinBlocks(a,b,axis,cfg.kerf);
     if(!usable.some(s=>node.w<=s.w+EPS&&node.h<=s.h+EPS))continue;
     node.mask=a.mask|b.mask;
     const id=node.mask.toString(36)+'/'+sideKey(node.w)+'/'+sideKey(node.h);
     if(seen.has(id))continue;
     seen.add(id);node.indices=a.indices.concat(b.indices);queue.push(node);remember(node);
    }
    siblings.push(a);buckets.set(key,siblings);
   }
   if(covers.size===items.length&&patterns.length>=lastTried+8&&Date.now()<deadline){
    const cover=exactPatternCover(patterns,stocks,items,deadline);
    if(cover)return cover;
    lastTried=patterns.length;
   }
  }
  return covers.size===items.length&&Date.now()<deadline?
   exactPatternCover(patterns,stocks,items,deadline):null;
 }
 function makeRootBlock(stock,node,cfg){
  const bin={stock,free:[],cuts:[],placed:[]};
  let rect={x:cfg.trim,y:cfg.trim,
   w:stock.l-2*cfg.trim,h:stock.w-2*cfg.trim};
  function crop(axis,size){
   const vertical=axis==='vertical',dimension=vertical?rect.w:rect.h;
   const gap=dimension-size,k=cfg.kerf;
   if(gap<=EPS)return true;
   if(gap<k-EPS)return false;
   const at=(vertical?rect.x:rect.y)+size+k/2;
   bin.cuts.push({axis,at,source:{...rect},number:bin.cuts.length+1,
    label:'Kenar kesimi',
    x1:vertical?at:rect.x,y1:vertical?rect.y:at,
    x2:vertical?at:rect.x+rect.w,y2:vertical?rect.y+rect.h:at});
   const rem=Math.max(0,gap-k);
   if(rem>EPS)bin.free.push(vertical?
    {x:rect.x+size+k,y:rect.y,w:rem,h:rect.h}:
    {x:rect.x,y:rect.y+size+k,w:rect.w,h:rem});
   rect=vertical?{...rect,w:size}:{...rect,h:size};
   return true
  }
  if(!crop('vertical',node.w)||!crop('horizontal',node.h))return null;
  bin.placed.push({_block:node,x:rect.x,y:rect.y,w:node.w,h:node.h});
  return bin
 }
 function selectPatterns(patterns,stocks,items,trial){
  if(!patterns.length)return [];
  const rand=randomSeed(9027+trial*317);
  const frequency=new Uint32Array(items.length);
  for(const p of patterns)for(const i of p.indices)frequency[i]++;
  const ranked=patterns.map(p=>({
   ...p,priority:(p.exact?1000000:0)-p.slackRatio*50000+
    p.count*1000+
    p.indices.reduce((sum,i)=>sum+1/Math.max(1,frequency[i]),0)*250+
    rand()*(trial===0?1:240)
  })).sort((a,b)=>b.priority-a.priority);
  const quantities=new Map(),used=new Set(),chosen=[];
  for(const p of ranked){
   if((quantities.get(p.stock.id)||0)>=p.stock.qty)continue;
   if(p.indices.some(i=>used.has(i)))continue;
   chosen.push(p);quantities.set(p.stock.id,(quantities.get(p.stock.id)||0)+1);
   for(const i of p.indices)used.add(i)
  }
  return chosen
 }
 // Find a complete disjoint cover of the input by whole-sheet cut
 // patterns. MRV branching limits search to patterns that cover the most
 // constrained remaining piece; budget exhaustion is UNKNOWN, not failure.
 function exactPatternCover(patterns,stocks,items,deadline){
  if(!patterns.length)return null;
  const sorted=patterns.slice().sort((a,b)=>
   Number(b.exact)-Number(a.exact)||b.count-a.count||
   a.slackRatio-b.slackRatio);
  const byPart=Array.from({length:items.length},()=>[]);
  for(const p of sorted)for(const i of p.indices)byPart[i].push(p);
  if(byPart.some(options=>!options.length))return null;
  const usedStock=new Map(),allMask=(1n<<BigInt(items.length))-1n;
  let nodes=0;
  function search(mask,chosen){
   if(mask===allMask)return chosen.slice();
   if(++nodes>80000||nodes%64===0&&Date.now()>=deadline)return null;
   let choices=null;
   for(let i=0;i<items.length;i++){
    if((mask&(1n<<BigInt(i)))!==0n)continue;
    const allowed=byPart[i].filter(p=>
     (p.mask&mask)===0n&&(usedStock.get(p.stock.id)||0)<p.stock.qty);
    if(!allowed.length)return null;
    if(!choices||allowed.length<choices.length)choices=allowed;
    if(choices.length===1)break
   }
   for(const p of choices){
    usedStock.set(p.stock.id,(usedStock.get(p.stock.id)||0)+1);
    chosen.push(p);
    const result=search(mask|p.mask,chosen);
    if(result)return result;
    chosen.pop();
    usedStock.set(p.stock.id,usedStock.get(p.stock.id)-1);
    if(Date.now()>=deadline)break
   }
   return null
  }
  return search(0n,[])
 }
 function tryWholePatterns(items,stocks,cfg,trial,deadline,packAttempt,binCost,auditCutPlan,baseline,compare){
  let best=baseline,bestFound=0,patternCount=0;
  function consider(chosen,variant){
   if(!chosen?.length)return;
   const used=new Set(),counts=new Map(),premade=[];
   for(const c of chosen){
    for(const index of c.indices)used.add(index);
    counts.set(c.stock.id,(counts.get(c.stock.id)||0)+1);
    const bin=makeRootBlock(c.stock,c.node,cfg);
    if(!bin)return;
    premade.push(bin)
   }
   const rest=items.filter((_,i)=>!used.has(i));
   const left=stocks.map(s=>({...s,qty:s.qty-(counts.get(s.id)||0)}))
    .filter(s=>s.qty>0);
   const remaining=rest.length?packAttempt(rest,left,cfg,variant*3+trial):
    {bins:[],unplaced:[]};
   const raw={bins:[...premade,...remaining.bins],
    unplaced:remaining.unplaced};
   const candidate=expand(raw,items,cfg);
   if(!candidate)return;
   candidate.stockArea=candidate.bins.reduce((sum,b)=>sum+b.stock.l*b.stock.w,0);
   candidate.unknownCostBins=candidate.bins.filter(b=>binCost(b.stock,cfg)===null).length;
   candidate.cost=candidate.unknownCostBins?null:
    candidate.bins.reduce((sum,b)=>sum+binCost(b.stock,cfg),0);
   if(compare(candidate,best,cfg.objective)>=0)return;
   const audit=auditCutPlan(candidate,{parts:items,stocks,
    kerf:cfg.kerf,trim:cfg.trim});
   if(!audit.ok)return;
   best=candidate;bestFound=chosen.length
  }
  function evaluate(patterns,attemptCover=false){
   patternCount+=patterns.length;
   if(!patterns.length)return;
   for(let variant=0;variant<5&&Date.now()<deadline;variant++){
    consider(selectPatterns(patterns,stocks,items,variant+trial),variant);
    if(!best.unplaced.length)break
   }
   if(attemptCover&&best.unplaced.length&&Date.now()<deadline){
    const cover=exactPatternCover(patterns,stocks,items,deadline);
    if(cover)consider(cover,0)
   }
  }
  evaluate(exactSheetPatterns(items,stocks,cfg,deadline));
  // Deep trees or damaged edge stock need 16-part and near-full sheets.
  const deep=best.unplaced.length&&Date.now()<deadline?
   deeperSheetPatterns(items,stocks,cfg,deadline):[];
  evaluate(deep,true);
  // Retain disjoint whole sheets and reconstruct only the unresolved
  // neighborhood. A short branch can meet a deeper sibling on a full edge.
  if(best.unplaced.length&&Date.now()<deadline){
   const chosen=selectPatterns(deep,stocks,items,0);
   const covered=new Set(chosen.flatMap(p=>p.indices));
   const indices=items.map((_,i)=>i).filter(i=>!covered.has(i));
   const remaining=indices.map(i=>items[i]);
   const available=stocks.map(s=>({...s,qty:s.qty-
    chosen.filter(p=>p.stock.id===s.id).length})).filter(s=>s.qty>0);
   const local=deeperSheetPatterns(remaining,available,cfg,deadline,true);
   patternCount+=local.length;
   const cover=exactPatternCover(local,available,remaining,deadline);
   if(cover){
    const restored=cover.map(p=>({...p,stock:stocks.find(s=>s.id===p.stock.id),
     indices:p.indices.map(i=>indices[i])}));
    consider(chosen.concat(restored),0)
   }
  }
  if(best.unplaced.length&&Date.now()<deadline){
   const cover=asymmetricCover(items,stocks,cfg,deadline);
   if(cover)consider(cover,0);
  }
  return {candidate:best===baseline?null:best,
   found:bestFound,patterns:patternCount}
 }
 function flatten(tree,output){
  if(tree.leaf){output.push(tree.piece);return}
  flatten(tree.a,output);flatten(tree.b,output)
 }
 function expand(raw,items,cfg){
  const bins=[],unplaced=[];
  function cut(bin,rect,axis,split,label){
   const vertical=axis==='x',at=(vertical?rect.x:rect.y)+split+cfg.kerf/2;
   const c={axis:vertical?'vertical':'horizontal',at,
    source:{...rect},label,number:bin.cuts.length+1,
    x1:vertical?at:rect.x,y1:vertical?rect.y:at,
    x2:vertical?at:rect.x+rect.w,y2:vertical?rect.y+rect.h:at};
   bin.cuts.push(c);
   return vertical?
    [{x:rect.x,y:rect.y,w:split,h:rect.h},
     {x:rect.x+split+cfg.kerf,y:rect.y,w:rect.w-split-cfg.kerf,h:rect.h}]:
    [{x:rect.x,y:rect.y,w:rect.w,h:split},
     {x:rect.x,y:rect.y+split+cfg.kerf,w:rect.w,h:rect.h-split-cfg.kerf}]
  }
  function emit(bin,node,rect){
   if(node.leaf){
    bin.placed.push({...node.piece,x:rect.x,y:rect.y,
     w:node.w,h:node.h,rotated:node.rotated});
    return
   }
   const [left,right]=cut(bin,rect,node.axis,
    node.axis==='x'?node.a.w:node.a.h,
    node.a.leaf?node.a.piece.label:'Kesim bloğu');
   emit(bin,node.a,left);emit(bin,node.b,right)
  }
  for(const original of raw.bins){
   const bin={...original,placed:[],cuts:original.cuts.slice()};
   for(const p of original.placed){
    if(!p._block){bin.placed.push(p);continue}
    emit(bin,p._block,{x:p.x,y:p.y,w:p.w,h:p.h})
   }
   bins.push(bin)
  }
  for(const p of raw.unplaced){
   if(!p._block){unplaced.push(p);continue}
   flatten(p._block,unplaced)
  }
  const actualParts=items.length-unplaced.length;
  return {...raw,bins,unplaced,placedCount:actualParts,
   partArea:bins.reduce((sum,b)=>sum+
    b.placed.reduce((s,p)=>s+p.w*p.h,0),0)}
 }

 // Quantity-aware, stock-sized bottom-up pattern repair. Search runs over
 // SHAPES (not planted piece IDs), then instantiates each leaf from live demand.
 // This shares repeated shapes across boards without an N-based user limit.
 // Local pattern depth/state/time caps imply UNKNOWN, never infeasibility.
 // Find one complete multiset of already constructed physical patterns.
 // A budget miss has no infeasibility or optimality meaning.
 function boundedPatternSelection(patterns,classes,stocks,deadline){
  if(!patterns.length||patterns.length>700||classes.length>72||
     classes.reduce((n,c)=>n+c.pieces.length,0)>180)return null;
  const ids=new Map(stocks.map((s,i)=>[s.id,i])),byClass=classes.map(()=>[]);
  const remaining=classes.map(c=>c.pieces.length),qty=stocks.map(s=>s.qty),path=[];
  const records=patterns.map(p=>{
   const counts=new Map();
   for(const j of p.slots)counts.set(j,(counts.get(j)||0)+1);
   return {p,stock:ids.get(p.stock.id),counts:[...counts]};
  }).sort((a,b)=>b.p.occupancy-a.p.occupancy||b.p.count-a.p.count);
  for(const r of records)for(const [j] of r.counts)byClass[j].push(r);
  const dead=new Set();
  let nodes=0,checks=0,stopped=false;
  function visit(left){
   if(!left)return true;
   if(++nodes>3500||path.length>=48||Date.now()>=deadline){stopped=true;return false}
   const signature=remaining.join(',')+'|'+qty.join(',');
   if(dead.has(signature))return false;
   let choices=null;
   for(let i=0;i<remaining.length;i++){
    if(!remaining[i])continue;
    const eligible=[];
    for(const r of byClass[i]){
     if(++checks>220000||checks%128===0&&Date.now()>=deadline){stopped=true;return false}
     if(qty[r.stock]>0&&r.counts.every(([j,n])=>remaining[j]>=n))eligible.push(r);
     if(choices&&eligible.length>=choices.length)break;
    }
    if(!eligible.length){dead.add(signature);return false}
    if(!choices||eligible.length<choices.length)choices=eligible;
   }
   for(const r of choices||[]){
    qty[r.stock]--;for(const [j,n] of r.counts)remaining[j]-=n;path.push(r.p);
    if(visit(left-r.p.count))return true;
    path.pop();qty[r.stock]++;for(const [j,n] of r.counts)remaining[j]+=n;
    if(stopped)return false;
   }
   dead.add(signature);return false;
  }
  return visit(remaining.reduce((sum,n)=>sum+n,0))?path:null;
 }

 function stockShapeCover(items,stocks,cfg,deadline,binCost,auditCutPlan,compare,baseline){
  if(Date.now()>=deadline||!items.length)return null;
  const classes=[],lookup=new Map();
  const classKey=p=>JSON.stringify([p.l,p.w,p.t,p.material,p.grain||'',
   !!p.rotate,p.category||'']);
  for(const p of items){
   const key=classKey(p);
   let c=lookup.get(key);
   if(!c){c={index:classes.length,pieces:[],sample:p};lookup.set(key,c);classes.push(c)}
   c.pieces.push(p);
  }
  const key=v=>Math.round(v*1e5);
  const patterns=[];
  const demand=items.reduce((a,p)=>a+p.l*p.w,0);
  const capacity=stocks.reduce((a,s)=>a+Math.max(0,s.qty)*
   Math.max(0,s.l-2*cfg.trim)*Math.max(0,s.w-2*cfg.trim),0);
  // Keep the wider candidate shortlist for near-saturated stock only.
  // These remain actual full-edge crops, independently audited below.
  const dense=capacity>0&&demand>=capacity*.9;
  const cropFraction=dense?.05:.025;
  let checks=0;
  for(const stock of stocks){
   if(Date.now()>=deadline)break;
   if(!Number.isSafeInteger(stock.qty)||stock.qty<=0)continue;
   const W=stock.l-2*cfg.trim,H=stock.w-2*cfg.trim;
   if(!(W>0&&H>0))continue;
   const levels=[[]],leafs=[];
   for(const c of classes){
    const p=c.sample;
    if(p.material!==stock.material||
       p.t!==null&&(stock.t===null||Math.abs(stock.t-p.t)>EPS))continue;
    for(const rotated of p.rotate?[false,true]:[false]){
     if(rotated&&eq(p.l,p.w))continue;
     if(root.BeythausMaterialPolicy&&
        !root.BeythausMaterialPolicy.grainAllows(p,stock,rotated))continue;
     const w=rotated?p.w:p.l,h=rotated?p.l:p.w;
     if(w>W+EPS||h>H+EPS)continue;
     leafs.push({leaf:true,piece:p,shape:c.index,rotated,w,h,
      slots:[c.index],count:1,firstOrder:p.order||0})
    }
   }
   if(!leafs.length)continue;
   levels[1]=leafs;
   const found=[];
   const remember=node=>{
    const dw=W-node.w,dh=H-node.h,k=cfg.kerf;
    if(dw< -EPS||dh< -EPS||
       dw>Math.max(24,W*cropFraction)||dh>Math.max(24,H*cropFraction)||
       dw>EPS&&dw<k-EPS||dh>EPS&&dh<k-EPS)return;
    found.push({node,stock,slots:node.slots,count:node.count,
     exact:dw<=EPS&&dh<=EPS,
     standard:dw<=Math.max(24,W*.025)&&dh<=Math.max(24,H*.025),
     occupancy:node.slots.reduce((s,i)=>s+
      classes[i].sample.l*classes[i].sample.w,0)/(W*H)})
   };
   for(const node of leafs)remember(node);
   const minArea=Math.min(...leafs.map(l=>l.w*l.h));
   // Deep physical patterns pay off only for large, highly repeated
   // demand. Reuse the existing state/time budgets, never infer infeasibility.
   const depthCap=items.length>=96&&classes.length<=24&&
    items.length>=4*classes.length?10:8;
   const maxDepth=Math.min(depthCap,Math.floor(W*H/minArea));
   let stopped=false;
   for(let n=2;n<=maxDepth&&!stopped&&Date.now()<deadline;n++){
    const next=[],seen=new Set(),cap=9000;
    for(let leftCount=1;leftCount<=Math.floor(n/2)&&!stopped;leftCount++){
     const A=levels[leftCount]||[],B=levels[n-leftCount]||[];
     if(!A.length||!B.length)continue;
     // Index equal cross-spans; only complementary full-edge joins matter.
     for(const axis of ['x','y']){
      const buckets=new Map(),dimension=axis==='x'?'h':'w';
      for(const b of B){
       const k=key(b[dimension]),list=buckets.get(k)||[];
       list.push(b);buckets.set(k,list)
      }
      for(const a of A){
       const list=buckets.get(key(a[dimension]))||[];
       for(const b of list){
        if(++checks%512===0&&Date.now()>=deadline){stopped=true;break}
        if(checks>180000||next.length>=cap){stopped=true;break}
        if(!eq(a[dimension],b[dimension]))continue;
        const w=axis==='x'?a.w+b.w+cfg.kerf:a.w;
        const h=axis==='y'?a.h+b.h+cfg.kerf:a.h;
        if(w>W+EPS||h>H+EPS)continue;
        const slots=a.slots.concat(b.slots).sort((i,j)=>i-j);
        let valid=true,run=0,prev=-1;
        for(const i of slots){
         run=i===prev?run+1:1;prev=i;
         if(run>classes[i].pieces.length){valid=false;break}
        }
        if(!valid)continue;
        const signature=slots.join(',')+'|'+key(w)+'|'+key(h);
        if(seen.has(signature))continue;
        seen.add(signature);
        const node={leaf:false,axis,a,b,w,h,slots,
         count:n,firstOrder:Math.min(a.firstOrder,b.firstOrder)};
        next.push(node);remember(node);
       }
       if(stopped)break
      }
      if(stopped)break
     }
    }
    levels[n]=next;
    // A six-leaf tree can join two three-leaf blocks with NO four-leaf
    // intermediary. Missing one cardinality cannot stop larger joins.
    if(!next.length)continue;
    // A complete full-stock pattern need not be expanded to larger local
    // subsets. Other stock types still receive independent pattern search.
    if(found.some(p=>p.exact&&p.count===n))break;
   }
   patterns.push(...found);
  }
  if(!patterns.length)return null;
  // Only a complete disjoint multiset of input pieces may displace baseline.
  // Try several deterministic policies for ties between stock dimensions.
  function patternBin(pattern,available){
   const instantiate=node=>node.leaf?{...node,piece:available[node.shape].pop()}:
    {...node,a:instantiate(node.a),b:instantiate(node.b)};
   return makeRootBlock(pattern.stock,instantiate(pattern.node),cfg);
  }
  function selectedCandidate(bins){
   const candidate=expand({bins,unplaced:[]},items,cfg);
   candidate.stockArea=candidate.bins.reduce((s,b)=>s+b.stock.l*b.stock.w,0);
   candidate.unknownCostBins=candidate.bins.filter(b=>binCost(b.stock,cfg)===null).length;
   candidate.cost=candidate.unknownCostBins?null:candidate.bins.reduce((s,b)=>s+binCost(b.stock,cfg),0);
   if(candidate.placedCount!==items.length||compare(candidate,baseline,cfg.objective)>=0)return null;
   return auditCutPlan(candidate,{parts:items,stocks,kerf:cfg.kerf,trim:cfg.trim}).ok?candidate:null;
  }
  function chooseGreedy(catalog,variant){
   const available=classes.map(c=>c.pieces.slice().reverse());
   const usage=new Map(),bins=[];
   let remaining=items.length;
   while(remaining&&Date.now()<deadline){
    let best=null,score=-Infinity;
    for(const p of catalog){
     if((usage.get(p.stock.id)||0)>=p.stock.qty)continue;
     const counts=new Map();
     for(const i of p.slots)counts.set(i,(counts.get(i)||0)+1);
     if([...counts].some(([i,n])=>n>available[i].length))continue;
     const unit=binCost(p.stock,cfg);
     const scarcity=[...counts].reduce((s,[i,n])=>
      s+n/Math.max(1,available[i].length),0);
     const bonus=variant===0?p.count*.002:variant===1?
      scarcity*.001:-p.stock.order*.00001;
     const rank=p.occupancy+(p.exact?.1:0)+bonus-
      (cfg.objective==='economic'&&unit!==null?unit*1e-11:0);
     if(rank>score+EPS){best=p;score=rank}
    }
    if(!best)break;
    const bin=patternBin(best,available);
    if(!bin)break;
    bins.push(bin);
    usage.set(best.stock.id,(usage.get(best.stock.id)||0)+1);
    remaining-=best.count
   }
   return remaining?null:selectedCandidate(bins);
  }
  // Try the previous catalog first. The wider shortlist may never replace
  // a physical completion the existing policies already found.
  const standard=dense?patterns.filter(p=>p.standard):patterns;
  const catalogs=standard.length<patterns.length?[standard,patterns]:[standard];
  for(const catalog of catalogs)for(const variant of [0,1,2]){
   if(!catalog.length||Date.now()>=deadline)break;
   const candidate=chooseGreedy(catalog,variant);
   if(candidate)return candidate;
  }
  if(dense&&Date.now()<deadline){
   const selected=boundedPatternSelection(patterns,classes,stocks,deadline);
   if(selected){
    const available=classes.map(c=>c.pieces.slice().reverse());
    const bins=selected.map(p=>patternBin(p,available));
    if(bins.every(Boolean))return selectedCandidate(bins);
   }
  }
  return null
 }

 function createRepair({packAttempt,auditCutPlan,compare,binCost}={}){
  if(typeof packAttempt!=='function'||typeof auditCutPlan!=='function'||
    typeof compare!=='function'||typeof binCost!=='function')
   throw Error('Block repair dependencies missing.');
  function repair(items,stocks,cfg,baseline,{timeBudgetMs=650,maxAttempts=18}={}){
   const started=Date.now(),deadline=started+timeBudgetMs;
   const info={status:'no-improvement',trials:0,candidates:0,
    mergedPieces:0,rescued:0,elapsedMs:0,proof:false};
   let best=baseline;
   if(!items.length||!stocks.length||!baseline.unplaced.length||
      cfg.mode!=='guillotine')return {solution:baseline,info};
   // First seek a complete manufacturable plan on heterogeneous stock.
   // This is a candidate, not an exact oracle. Independently audit before
   // it can displace the previous production plan.
   if(mixedStrips&&Date.now()<deadline){
    const attempt=mixedStrips.construct(items,stocks,cfg,{
     timeBudgetMs:Math.min(180,deadline-Date.now())});
    info.stripStatus=attempt.status;
    info.stripPlaced=attempt.plan?.placedCount||0;
    if(attempt.plan&&compare(attempt.plan,best,cfg.objective)<0){
     const checked=auditCutPlan(attempt.plan,{
      parts:items,stocks,trim:cfg.trim,kerf:cfg.kerf});
     if(checked.ok){best=attempt.plan;info.status='improved'}
    }
   }
   if(!best.unplaced.length){
    info.status='improved';info.rescued=baseline.unplaced.length;
    info.elapsedMs=Date.now()-started;
    return {solution:best,info}
   }
   if(Date.now()<deadline){
    const shaped=stockShapeCover(items,stocks,cfg,
     Math.min(deadline,started+Math.round(timeBudgetMs*.65)),
     binCost,auditCutPlan,compare,best);
    if(shaped){best=shaped;info.status='improved';info.rescued=baseline.unplaced.length;
     info.shapePatternCover=true;info.elapsedMs=Date.now()-started;
     return {solution:best,info}}
   }
   const patternDeadline=Math.min(deadline,started+Math.round(timeBudgetMs*.85));
   const reconstructed=tryWholePatterns(items,stocks,cfg,0,patternDeadline,
    packAttempt,binCost,auditCutPlan,best,compare);
   info.patternCandidates=reconstructed.patterns;
   info.fullBlocks=reconstructed.found;
   if(reconstructed.candidate)best=reconstructed.candidate;
   if(!best.unplaced.length){
    info.status='improved';info.rescued=baseline.unplaced.length;
    info.elapsedMs=Date.now()-started;
    return {solution:best,info}
   }
   for(let tr=0;tr<maxAttempts&&Date.now()<deadline;tr++){
    const constructed=build(items,stocks,cfg,tr,deadline);
    info.trials++;
    const reduced=constructed.nodes;
    if(!constructed.merges)continue;
    info.mergedPieces=Math.max(info.mergedPieces,items.length-reduced.length);
    const blockItems=reduced.map((node,index)=>({
     id:'beythaus-block-'+tr+'-'+index,l:node.w,w:node.h,
     t:items[0].t,material:items[0].material,
     category:items[0].category,
     rotate:false,grain:'length',order:node.firstOrder,
     label:'Kesim bloğu',_block:node
    }));
    // Keep stock evaluation and kerf splitting delegated to the existing
    // audited production packing engine rather than duplicating it.
    for(let attempt=0;attempt<4&&Date.now()<deadline;attempt++){
     info.candidates++;
     const raw=packAttempt(blockItems,stocks,cfg,tr*7+attempt);
     const candidate=expand(raw,items,cfg);
     if(!candidate||compare(candidate,best,cfg.objective)>=0)continue;
     const audited=auditCutPlan(candidate,{
      parts:items,stocks,kerf:cfg.kerf,trim:cfg.trim
     });
     if(!audited.ok)continue;
     best=candidate;
     info.status='improved';
     if(!best.unplaced.length)break
    }
    if(!best.unplaced.length)break
   }
   info.rescued=Math.max(0,baseline.unplaced.length-best.unplaced.length);
   info.elapsedMs=Date.now()-started;
   if(info.rescued)info.status='improved';
   else if(info.trials===maxAttempts)info.status='completed';
   else if(Date.now()>=deadline&&!info.rescued)info.status='time-limit';
   return {solution:best,info}
  }
  return Object.freeze({repair});
 }
 const api=Object.freeze({version:1,createRepair});
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 root.BeythausGuillotineBlockRepair=api;
})(typeof self!=='undefined'?self:typeof window!=='undefined'?window:globalThis);
