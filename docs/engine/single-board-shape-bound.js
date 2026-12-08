/* Proof-only lower bound. All physical guillotine trees remain possible in
 * this relaxation: drop waste-only branches and allow arbitrary leaf slack.
 * A surviving two-partition cut still requires one full kerf on its axis.
 * Only a fully exhausted search can exclude a stock shape. */
(function(root){
 'use strict';
 const SCALE=100,MAX_DIM=1e7,floor=Math.floor;
 const valid=v=>Number.isFinite(v)&&v>=0&&v<=MAX_DIM;
 // Pad beyond representation/audit tolerances. Never make a part or a
 // kerf bigger, or a board smaller, even at a floating-point grid boundary.
 const down=v=>Math.max(0,Math.floor(v*SCALE)-1);
 const up=v=>Math.ceil(v*SCALE)+1;
 function assess(parts,stocks,{trim,kerf,maxMs=450,maxWork=2000000,maxStates=4096}={}){
  if(parts.length<2||parts.length>24||stocks.length>16||!valid(trim)||!valid(kerf))
   return 'unknown';
  if(!(maxMs>0))return 'unknown';
  const deadline=Date.now()+maxMs;
  let remaining=maxWork;
  const spend=()=>--remaining>=0&&((remaining&255)!==0||Date.now()<deadline);
  const shapes=new Map();
  for(const s of stocks){
   if(!valid(s.l)||!valid(s.w)||!Number.isSafeInteger(s.qty)||s.qty<0)return 'unknown';
   if(!s.qty||s.l<2*trim||s.w<2*trim)continue;
   const W=up(s.l-2*trim),H=up(s.w-2*trim);
   shapes.set(W+','+H,[W,H]);
  }
  if(!shapes.size)return 'unknown';
  const kinds=new Map();
  for(const p of parts){
   if(!valid(p.l)||!valid(p.w)||!p.l||!p.w)return 'unknown';
   const w=down(p.l),h=down(p.w);
   // Ignore grain (weaken the bound). Rotation forbidden by input remains
   // forbidden. Undefined/non-boolean flags are treated as allowing rotation.
   const turn=p.rotate!==false;
   const key=turn?Math.min(w,h)+','+Math.max(w,h)+',1':w+','+h+',0';
   if(kinds.has(key))kinds.get(key).n++;
   else kinds.set(key,{w,h,turn,n:1});
  }
  let states=1;
  for(const kind of kinds.values()){
   kind.stride=states;
   states*=kind.n+1;
   if(states>maxStates)return 'unknown';
  }
  const K=down(kerf);
  for(const [W,H] of shapes.values()){
   if(Date.now()>=deadline)return 'unknown';
   const dp=new Array(states);
   let stored=0;
   for(let code=1;code<states;code++){
    if(!spend())return 'unknown';
    const present=[];
    let area=0;
    for(const k of kinds.values()){
     const n=floor(code/k.stride)%(k.n+1);
     if(n){present.push([k,n]);area+=n*k.w*k.h}
    }
    // Area rounding above the safe integer range isn't needed for the proof.
    if(Number.isSafeInteger(area)&&Number.isSafeInteger(W*H)&&area>W*H){
     dp[code]=[];continue;
    }
    const best=new Map();
    let truncated=false;
    function add(w,h){
     if(w<=W&&h<=H&&(best.get(w)??Infinity)>h){
      best.set(w,h);if(best.size>2048)truncated=true;
     }
    }
    if(present.length===1&&present[0][1]===1){
     const [{w,h,turn}]=present[0];
     add(w,h);if(turn)add(h,w);
    }else{
     // Enumerate each submultiset coordinate up to this state's demand,
     // avoiding integer subtraction with a borrow and symmetric duplicates.
     const half=floor(code/2);
     function split(i,a){
      if(!spend())return false;
      if(i<present.length){
       const [kind,n]=present[i];
       for(let x=0;x<=n&&a+x*kind.stride<=half;x++){
        if(!split(i+1,a+x*kind.stride))return false;
       }
      }else if(a){
       for(const [w,h] of dp[a])for(const [v,j] of dp[code-a]){
        if(truncated||!spend())return false;
        add(w+K+v,(h>j?h:j));
        add((w>v?w:v),h+K+j);
       }
      }
      return true;
     }
     if(!split(0,0))return 'unknown';
    }
    if(truncated)return 'unknown';
    // Monotone max/add means a dominated extent can never help a parent.
    const skyline=[];
    let low=Infinity;
    for(const pair of [...best].sort((a,b)=>a[0]-b[0])){
     if(pair[1]<low){skyline.push(pair);low=pair[1]}
    }
    stored+=skyline.length;
    if(stored>100000)return 'unknown';
    dp[code]=skyline;
   }
   if(dp[states-1].length)return 'may-fit';
  }
  return Date.now()<deadline?'one-board-impossible':'unknown';
 }

 function strengthen(data,count,cost,config,priceOf,maxMs){
  const canonical=s=>typeof s==='string'&&s.length>0&&s===s.trim().toLocaleLowerCase('tr-TR');
  if(!(maxMs>0)||config.allowMaterialAssignment||count.status!=='gap'||
     count.groups.some(g=>!Number.isSafeInteger(g.lowerBound))||
     [...data.parts,...data.stocks].some(p=>!canonical(p.material)))
   return {count,cost};
  const deadline=Date.now()+Math.min(450,maxMs);
  const countIncumbent=count.incumbent;
  let countBound=0,costBound=0,countGroups=[],costGroups=cost.groups;
  const canPrice=cost.status==='gap'&&Number.isSafeInteger(cost.incumbent)&&
   costGroups.every(g=>Number.isSafeInteger(g.lowerBound)&&g.lowerBound>=0);
  for(const group of count.groups){
   let lower=group.lowerBound,status='not-needed';
   if(lower===1&&group.parts>=2&&group.parts<=24&&Date.now()<deadline){
    const parts=data.parts.filter(p=>p.material===group.key);
    // Include ALL raw same-material stock, even dimensions excluded by
    // an older geometry filter and stock of a different thickness.
    const stocks=data.stocks.filter(s=>s.material===group.key);
    status=assess(parts,stocks,{trim:data.trim,kerf:data.kerf,maxMs:deadline-Date.now()});
    if(status==='one-board-impossible'){
     lower=2;
     if(canPrice){
      const prices=[];
      for(const s of stocks){
       if(s.qty===0||s.l<2*data.trim||s.w<2*data.trim)continue;
       const p=priceOf(s,config);
       if(!Number.isSafeInteger(p)||p<0){prices.length=0;break}
       prices.push(p);if(s.qty>=2)prices.push(p);
      }
      prices.sort((a,b)=>a-b);
      if(prices.length>=2){
       const min=prices[0]+prices[1];
       costGroups=costGroups.map(g=>g.key===group.key&&min>g.lowerBound?
        {...g,lowerBound:min,singleBoardShapeBound:status}:g);
      }
     }
    }
   }
   countBound+=lower;
   countGroups.push({...group,lowerBound:lower,singleBoardShapeBound:status});
  }
  if(countBound>countIncumbent)return {count,cost}; // contradiction: fail open
  const method='single-board-guillotine-shape';
  if(countBound>count.lowerBound){
   const gap=countIncumbent-countBound;
   count={...count,groups:countGroups,lowerBound:countBound,method,
    proven:gap===0,status:gap===0?'optimal':'gap',gap,
    gapPercent:countIncumbent>0?100*gap/countIncumbent:null};
  }
  if(canPrice){
   costBound=costGroups.reduce((sum,g)=>sum+g.lowerBound,0);
   // Keep this upgrade at a strict gap; do not extend monetary equality
   // certification to new floating-point sums.
   if(Number.isSafeInteger(costBound)&&costBound>cost.lowerBound&&costBound<cost.incumbent){
    const gap=cost.incumbent-costBound;
    cost={...cost,groups:costGroups,lowerBound:costBound,method,gap,
     gapPercent:100*gap/cost.incumbent};
   }
  }
  return {count,cost};
 }

 const api=Object.freeze({assess,strengthen});
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 root.BeythausSingleBoardShapeBound=api;
})(typeof self!=='undefined'?self:globalThis);
