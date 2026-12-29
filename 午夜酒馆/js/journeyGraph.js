// Three linked route graphs. A mid-act chapter boss remembers which road
// reached it. Only act boundaries reopen the entire next set of entrances.
(() => {
  'use strict';
  const MT=window.MT=window.MT||{};
  const firstWave=[0,2,4,7], lastWave=[0,3,6,8], rests=[0,1,2,1];
  const roadKinds=new Set(['post','patrol','raid','skirmish','rescue','relay','elite','camp','story']);
  const peaceful=k=>k==='camp'||k==='story';
  const unique={rescue:1,relay:2,elite:4,story:8};
  const merchantKinds=new Set(['post','elite','rescue','relay']);
  const nodeId=(i,j)=>'j'+i+'_'+j;
  const makeList=(n,create)=>Array.from({length:n},()=>create());

  function rng(seed){
    let state=seed>>>0;
    return n=>{
      state=(state+0x6D2B79F5)>>>0;
      let v=state;
      v=Math.imul(v^v>>>15,v|1); v^=v+Math.imul(v^v>>>7,v|61);
      return Math.floor(((v^v>>>14)>>>0)*n/4294967296);
    };
  }

  // Enumerate monotone covers of two adjacent columns. The walk may split,
  // merge or step diagonally. Every node is reached and no two edges cross.
  const covers={};
  for(const a of [2,3])for(const b of [2,3]){
    const result=covers[a+':'+b]=[];
    const lane=makeList(a,()=>[]);
    function visit(x,y){
      lane[x].push(y);
      if(x===a-1&&y===b-1){
        // Prefer forks to long parallel corridors.
        const cost=lane.reduce((s,v)=>s+v.length-1,0);
        const copy=lane.map(v=>v.slice());
        for(let k=0;k<=cost*2;k++)result.push(copy);
      }else{
        if(x+1<a&&y+1<b)visit(x+1,y+1);
        if(y+1<b&&lane[x].length<2)visit(x,y+1);
        if(x+1<a&&(x===0||!lane[x-1].includes(y)))visit(x+1,y);
      }
      lane[x].pop();
    }
    visit(0,0);
  }

  const two=[[2,4],[3,3],[4,2]];
  const three=[[3,3,3],[2,3,4],[2,4,3],[3,2,4],[3,4,2],[4,2,3],[4,3,2]];
  function attempt(act,roll){
    const pick=xs=>xs[roll(xs.length)];
    const sizes=pick(act===2?three:two);
    const cols=[], blocks=[];
    const column=(wave,boss,width)=>cols.push({wave,boss,nodes:makeList(width,()=>({
      kind:boss?'boss':'',market:false,edges:[]
    }))});
    for(const [i,size] of sizes.entries()){
      const wave=firstWave[act]+i, start=cols.length;
      for(let j=0;j<size;j++)column(wave,false,roll(3)?3:2);
      column(wave,true,wave===lastWave[act]?1:cols.at(-1).nodes.length);
      blocks.push({wave,start,size});
    }
    for(let i=1;i<cols.length;i++){
      const left=cols[i-1].nodes,right=cols[i].nodes;
      const edges=cols[i].boss?null:pick(covers[left.length+':'+right.length]);
      left.forEach((n,j)=>n.edges=edges?edges[j]:[right.length===1?0:j]);
    }
    let mobile=false;
    for(const {start,size} of blocks){
      // Splitting across an uncrossed cut lets each side visit exactly
      // one merchant, but at different times. A full column also works.
      const cuts=[];
      for(let i=start;i<start+size-1;i++){
        const col=cols[i].nodes;
        for(let j=1;j<col.length;j++){
          if(col[j-1].edges.at(-1)<col[j].edges[0])cuts.push([i,j,col[j].edges[0]]);
        }
      }
      if(cuts.length&&roll(5)){
        mobile=true;
        const [i,j,k]=pick(cuts),flip=!!roll(2);
        cols[i].nodes.forEach((n,x)=>n.market=(x<j)!==flip);
        cols[i+1].nodes.forEach((n,x)=>n.market=(x<k)===flip);
      }else cols[start+roll(size)].nodes.forEach(n=>n.market=true);
    }
    if(!mobile)return null;
    // A route may skip one battle in either outer act, two in the middle.
    // Parallel peaceful rooms on the same row are mutually exclusive.
    const available=blocks.slice();
    const quiet=roll(2)?'camp':'story';
    for(let k=0;k<rests[act];k++){
      const {start,size}=available.splice(roll(available.length),1)[0];
      const candidates=cols.slice(start,start+size).map(c=>c.nodes.filter(n=>!n.market)).filter(v=>v.length);
      const lanes=pick(candidates),kind=k===0?quiet:quiet==='camp'?'story':'camp';
      lanes.splice(roll(lanes.length),1)[0].kind=kind;
      if(lanes.length&&roll(2))pick(lanes).kind=kind==='camp'?'story':'camp';
    }
    // Special rewards are keyed by chapter. Limit each to one opportunity
    // along a route. Every elite and regular outpost has an immediate shop.
    for(const {start,size} of blocks){
      const roads=cols.slice(start,start+size).flatMap(c=>c.nodes);
      // Each band holds ten enemies. The merchant fight reserves one of
      // them, leaving at most nine different enemies for the other lanes.
      const shops=roads.filter(n=>n.market);
      if(roads.filter(n=>!n.market&&!peaceful(n.kind)).length>9)return null;
      if(roll(5))pick(shops).kind='elite';
      const order=roll(2)?['rescue','relay']:['relay','rescue'];
      for(const kind of order){
        const empty=shops.filter(n=>!n.kind);
        if(empty.length>1)pick(empty).kind=kind;
        else if(roll(5)){
          const slots=roads.filter(n=>!n.kind);
          if(slots.length)pick(slots).kind=kind;
        }
      }
      for(const n of shops)if(!n.kind)n.kind='post';
    }
    for(const [i,c] of cols.entries()){
      if(c.nodes.filter(n=>n.kind==='post').length>1)return null;
      let common=['skirmish','patrol','raid'];
      for(const [j,n] of c.nodes.entries())if(!n.kind){
        const prev=i?cols[i-1].nodes.filter(t=>t.edges.includes(j)).map(t=>t.kind):[];
        const fresh=common.filter(k=>!prev.includes(k));
        n.kind=pick(fresh.length?fresh:common);
        common=common.filter(k=>k!==n.kind);
      }
    }
    // When the next exits coincide, a patrol with no income loses to a
    // free room or a paid skirmish. A raid and a skirmish both pay 2.
    // A raid vs a free room still offers a choice between gold and safety.
    for(const [i,c] of cols.entries()){
      const forks=i?cols[i-1].nodes.map(n=>n.edges):[c.nodes.map((_,j)=>j)];
      for(const fork of forks)for(const j of fork){
        const a=c.nodes[j];
        if(a.kind!=='raid'&&a.kind!=='patrol')continue;
        for(const k of fork){
          const b=c.nodes[k];
          if(b.kind!=='skirmish'&&!(a.kind==='patrol'&&peaceful(b.kind)))continue;
          if(a.edges.length===b.edges.length&&a.edges.every((x,m)=>x===b.edges[m]))return null;
        }
      }
    }
    // Verify the extremes over all playable paths, not just the count of
    // rooms drawn on the board. Keep at least one path avoiding elites.
    let states=cols[0].nodes.map(()=>({min:0,max:0,low:0,high:0,run:0,ways:1}));
    for(const c of cols){
      const next=[];
      for(const [j,n] of c.nodes.entries()){
        const s=states[j], skip=Number(peaceful(n.kind)), elite=Number(n.kind==='elite');
        const run=n.edges.length===1?s.run+1:0;
        if(run>4)return null;
        s.min+=skip;s.max+=skip;s.low+=elite;s.high+=elite;
        for(const k of n.edges){
          const t=next[k]??={min:Infinity,max:0,low:Infinity,high:0,run:0,ways:0};
          t.min=Math.min(t.min,s.min);t.max=Math.max(t.max,s.max);
          t.low=Math.min(t.low,s.low);t.high=Math.max(t.high,s.high);
          t.run=Math.max(t.run,run);t.ways+=s.ways;
        }
      }
      if(next.length)states=next;
    }
    const result=states[0];
    if(result.min||result.max!==rests[act]||result.low||result.high<rests[act]||result.ways<6)return null;
    return cols;
  }

  function generate(seed){
    const roll=rng(seed);
    const cols=[{wave:1,boss:false,nodes:[{kind:'post',market:true,edges:[0]}]},
      {wave:1,boss:true,nodes:[{kind:'boss',market:false,edges:[]}]}];
    for(let act=1;act<=3;act++){
      let section=null;
      for(let t=0;!section&&t<100;t++)section=attempt(act,roll);
      // Deterministic bounded fallback for a seed with no suitable candidate.
      if(!section){
        const fallback=rng(0);
        for(let t=0;!section&&t<100;t++)section=attempt(act,fallback);
      }
      cols.at(-1).nodes[0].edges=section[0].nodes.map((_,i)=>i);
      cols.push(...section);
    }
    return cols.map(({wave,boss,nodes},i)=>({
      wave,act:wave<=3?1:wave<=6?2:3,kind:boss?'boss':'road',
      nodes:nodes.map(({kind,market,edges},j)=>({id:nodeId(i,j),kind,market,next:edges.map(k=>nodeId(i+1,k))}))
    }));
  }

  // Check saved route data without regenerating its seed or consuming RNG.
  function valid(steps){
    if(!Array.isArray(steps)||steps.length!==30)return false;
    let wave=1,size=0,states=[{min:0,max:0,shops:0,mask:0}];
    for(let i=0;i<steps.length;i++){
      const step=steps[i],boss=step?.kind==='boss',act=i<10?1:i<22?2:3;
      if(!step||step.wave!==wave||step.act!==act||(!boss&&step.kind!=='road')||
         !Array.isArray(step.nodes)||step.nodes.length!==states.length)return false;
      const end=i===9||i===21||i===29;
      if(end&&(!boss||wave!==lastWave[act]))return false;
      if(boss&&wave===lastWave[act]&&!end)return false;
      const width=step.nodes.length;
      if((wave===1||end)?width!==1:(width<2||width>3))return false;
      if(boss){
        if(wave===1?size!==1:size<2||size>4)return false;
      }else size++;
      let last=-1;
      const future=[];
      for(const [j,n] of step.nodes.entries()){
        const s=states[j];
        if(!s||!n||n.id!==nodeId(i,j)||typeof n.market!=='boolean'||!Array.isArray(n.next)||
           (boss?n.kind!=='boss'||n.market:!roadKinds.has(n.kind))||
           (i===0&&n.kind!=='post')||
           ((n.kind==='post'||n.kind==='elite')&&!n.market)||
           (n.market&&!merchantKinds.has(n.kind)))return false;
        if(n.next.length>(boss&&width===1?3:2)||(n.next.length===0)!==(i===29))return false;
        if(steps[i+1]?.kind==='boss'&&n.next.length!==1)return false;
        if(!boss&&(s.mask&unique[n.kind]))return false;
        const mask=boss?0:s.mask|unique[n.kind];
        const shops=boss?0:s.shops+Number(n.market);
        if(boss&&s.shops!==1)return false;
        const skip=Number(peaceful(n.kind)),min=s.min+skip,max=s.max+skip;
        if(end&&(min!==0||max!==rests[act]))return false;
        let prev=-1;
        for(const id of n.next){
          const k=typeof id==='string'?Number(id.slice(-1)):NaN;
          if(!Number.isInteger(k)||k<last||k<=prev||k>2||id!==nodeId(i+1,k))return false;
          if(steps[i+1]?.kind==='boss'&&steps[i+1].nodes?.length>1&&k!==j)return false;
          if(!future[k])future[k]={min:end?0:min,max:end?0:max,shops,mask};
          else {
            const f=future[k];
            if(shops!==f.shops)return false;
            f.min=Math.min(f.min,min);f.max=Math.max(f.max,max);f.mask|=mask;
          }
          last=prev=k;
        }
      }
      if(boss){wave++;size=0}
      states=future;
    }
    return wave===9;
  }
  MT.JourneyGraph={generate,valid};
})();
