'use strict';
// All time windows, prices and geometry below are illustrative.
const Macau=(()=>{
 const groups=['澳门半岛','氹仔','填海','路环'];
 const data=[
 // x, y, tags, visit minutes, opening, closing, name, rail, shuttle
 [189,101,[0],55,510,1010,'历史遗迹'],
 [279,97,[1,2],55,540,1220,'老城商街'],
 [122,151,[0,2],60,480,1110,'葡式街区'],
 [217,159,[3,1],75,630,1290,'观光塔',1,20],
 [324,153,[0,3],65,600,1080,'海滨展馆',1],
 [98,216,[2],55,450,930,'早市茶楼'],
 [177,221,[0],70,540,1020,'艺术博物馆'],
 [263,213,[1,0],60,660,1200,'文创商圈'],
 [351,223,[3],75,840,1320,'剧场'],
 [144,280,[2,1],55,600,1290,'美食街'],
 [225,304,[0,2],65,480,1110,'滨海公园',1],
 [308,282,[3,1],70,780,1320,'夜景广场',1,20],
 [151,425,[0,2],55,480,1110,'花园村落'],
 [235,408,[1,2,0],70,570,1230,'市集街区'],
 [317,435,[0],60,540,1080,'旧宅展馆',1],
 [159,523,[1,3],65,600,1320,'综合商城',1,21],
 [248,505,[3],75,660,1300,'主题乐园',1],
 [330,541,[2,3],55,660,1290,'滨水餐区',1,21],
 [178,635,[0,2],65,480,1160,'渔村老街'],
 [287,649,[3,2],65,510,1140,'海滩公园'],
 [232,43,[],0,0,1440,'半岛口岸'],
 [65,552,[],0,0,1440,'横琴口岸',1]
 ];
 const points=data.map(([x,y,tags,dur,open,close,title,rail=0,shuttle=-1],id)=>{
   const zone=id<12||id===20?0:id<15?1:id<18||id===21?2:3;
   return {id,x,y,tags,dur,open,close,title,rail,shuttle,zone,code:id<20?String.fromCharCode(65+id):title};
 });
 const places=points.slice(0,20),ports=points.slice(20);
 const modes=['步行','公交','轻轨','打车','发财车'];
 function options(i,j,p){
  if(i===j)return [{mode:0,min:0,walk:0,cost:0}];
  const s=points[i],d=points[j],cross=(s.zone===0)!==(d.zone===0);
  const km=Math.hypot(s.x-d.x,s.y-d.y)*.0135+(cross?1.7:0);
  const ceil5=v=>5*Math.ceil(v/5),walk=ceil5(km*60/4.5),roads=[];
  if(!cross&&walk<=30)roads.push({mode:0,min:walk,walk,cost:0});
  if(km>1.1){
    const transfer=cross?km>6.7:km>3.5;
    roads.push({mode:1,min:ceil5(10+km*3+(transfer?15:0)),walk:transfer?10:5,cost:6*p,transfer});
    if(s.rail&&d.rail)roads.push({mode:2,min:ceil5(7+km*1.9),walk:5,cost:p*(km<2?6:km<4?8:12)});
    roads.push({mode:3,min:ceil5(4+km*2.4),walk:0,cost:Math.ceil(p/4)*(21+2*Math.ceil(Math.max(0,km*1000-1600)/220))});
  }
  if(s.shuttle===j||d.shuttle===i)roads.push({mode:4,min:ceil5(22+km*3),walk:5,cost:0});
  return roads;
 }
 function solve(cfg){
  const adv=cfg.mode==='advanced', {from,to,start,end,budget,people}=cfg;
  const maxWalk=adv?cfg.walk??120:Infinity;
  const required=adv?(cfg.must||[]).reduce((m,i)=>m|1<<i,0):0;
  const weights=adv?cfg.weights||[]:[];
  const total=weights.reduce((s,x)=>s+x,0),den=6*(total||4);
  const score=places.map(p=>adv?p.tags.reduce((s,j)=>s+(total?weights[j]:1),0)*6/p.tags.length:0);
  const value=score.map(s=>den+2*s);
  const roads=points.map(a=>points.map(b=>options(a.id,b.id,people).sort((a,b)=>a.cost-b.cost||a.min-b.min)));
  const n=places.length;
  const meals=adv?2:0, rest=adv?[120,45,0]:[0];
  const finishBy=adv?[765,1155,to]:[to];
  const minLeg=roads.map(row=>row.map(list=>Math.min(...list.map(e=>e.min))));
  const minFare=roads.map(row=>row.map(list=>Math.min(...list.map(e=>e.cost))));
  const leastPositive=Math.min(...roads.flat(2).filter(q=>q.cost>0).map(q=>q.cost));
  for(const d of [minLeg,minFare])for(let k=0;k<n;k++)for(let i=0;i<n+2;i++)for(let j=0;j<n+2;j++)
    d[i][j]=Math.min(d[i][j],d[i][k]+d[k][j]);
  // A future stop cannot finish after its closing time, even with a very late exit.
  const lastService=Math.max(...places.map(p=>Math.min(p.close,to-minLeg[p.id][end])));

  const incoming=places.map((p,j)=>Math.min(...points.filter(q=>q.id!==j).map(q=>minLeg[q.id][j])));
  const size=places.map((p,j)=>p.dur+incoming[j]),order=places.map(p=>p.id).sort((a,b)=>size[a]-size[b]);
  const ranked=order.slice().sort((a,b)=>value[b]*size[a]-value[a]*size[b]);
  const mustDur=places.reduce((s,p)=>s+((required>>p.id)&1)*p.dur,0);
  const life=places.filter(p=>p.tags.includes(2)).map(p=>p.id);
  const choices=points.map(p=>order.slice().sort((a,b)=>{
    const priority=j=>minLeg[p.id][j]+(minFare[p.id][j]?13:0)+places[j].close*.013+
      places[j].dur*.4+Math.hypot(p.x-points[j].x,p.y-points[j].y)*.035-((required>>j)&1)*7-score[j]*20/den;
    return priority(a)-priority(b);
  }));
  // Exact dominance within a visit set, location and meal phase. An earlier state may wait.
  const seen=new Map(),states=[];
  let paid=null,free=null,most=null;
  let probes=0,partial=false;
  const startTick=Date.now();

  const deadlines=places.map((p,j)=>Math.min(to-minLeg[j][end],p.close));

  const early=places.map(p=>p.id).sort((a,b)=>deadlines[a]-deadlines[b]);
  const jobs=new Int16Array(n);
  // Earliest-deadline relaxation, dropping the longest service when a deadline is missed.
  function deadlineBound(t,possible,loc){
    let length=0,finish=t;
    for(const j of early)if((possible>>j)&1){
      const duration=j===loc?places[j].dur:size[j];
      jobs[length++]=duration;finish+=duration;
      if(finish>deadlines[j]){
        let k=0;
        for(let a=1;a<length;a++)if(jobs[k]<jobs[a])k=a;
        finish-=jobs[k];jobs[k]=jobs[--length];
      }
    }
    return length;
  }
  function commit(state,leg,count,worth,mask){
    const cost=state.cost+leg.cost,time=state.time+leg.min,walk=state.walk+leg.walk;
    if(cost>budget||time>to||walk>maxWalk)return;
    const isMost=!most||count>most.count||(count===most.count&&cost<most.cost);
    const match=cost?paid:free;
    const cmp=match?(cost?worth*match.cost-match.worth*cost:count-match.count):1;
    const wins=cmp>0||cmp===0&&(count>match.count||count===match.count&&
     (worth>match.worth||worth===match.worth&&(walk<match.walk||walk===match.walk&&time<match.time)));
    if(!wins&&!isMost)return;
    const answer={count,worth,cost,time,walk,mask,leg,steps:states.slice()};
    if(isMost)most=answer;
    if(wins){if(cost)paid=answer;else free=answer}
  }
  function search(s,mask,phase,count,worth,pending){
    // Guard resources on unusually broad inputs; interrupted searches are always labelled.
    if(partial)return;
    if((++probes & 8191)===0 && (Date.now()-startTick>3800 || seen.size>230000)){partial=true;return}
    const loc=s.at,t=s.time,c=s.cost,w=s.walk;
    if(t>finishBy[phase]||t+rest[phase]+pending+minLeg[loc][end]>to||c+minFare[loc][end]>budget)return;
    if(!pending&&count&&phase===meals){
      for(const r of roads[loc][end])commit(s,r,count,worth,mask);
    }
    // An optimistic completion can ignore ordering, but not service time or the minimum incoming leg.
    let available=0,room=lastService-t-rest[phase],add=0,upper=count,money=c+minFare[loc][end];
    let baseWorth=worth;
    for(let j=0;j<n;j++){
      if(mask&(1<<j))continue;
      const p=places[j],arrival=Math.max(t+minLeg[loc][j],p.open);
      const possible=arrival+p.dur<=deadlines[j]&&c+minFare[loc][j]+minFare[j][end]<=budget;
      if(required&(1<<j)){
        if(!possible)return;
        money=Math.max(money,c+minFare[loc][j]+minFare[j][end]);
        room-=p.dur+(loc===j?0:incoming[j]);upper++;baseWorth+=value[j];
      }else if(possible){
        if(j===loc)add=incoming[j];
        available|=1<<j;
      }
    }
    room+=add;
    if(room<0)return;
    let roomCount=room;
    for(const j of order)if(available&(1<<j)){
      if(size[j]>roomCount)break;
      roomCount-=size[j];upper++;
    }
    if(upper<=count && phase===meals)return;
    if(most&&upper>=most.count&&upper>=8&&upper<=most.count+2){
      upper=Math.min(upper,count+deadlineBound(t,available|(required&~mask),loc));
    }
    const floor=Math.max(money,leastPositive);
    const more=!most||upper>most.count||upper===most.count&&money<most.cost;
    const zero=money===0&&(!free||upper>=free.count);
    let positive=floor<=budget;
    if(positive&&paid){
      let v=adv?baseWorth:upper*den;
      if(adv)for(const j of ranked)if(available&(1<<j)){
        if(size[j]>room){v+=Math.ceil(value[j]*room/size[j]);break}
        v+=value[j];room-=size[j];
      }
      positive=v*paid.cost>=paid.worth*floor;
    }
    if(!more&&!zero&&!positive)return;
    const key=((mask*3+phase)*22+loc)*2+(c>0?1:0);
    let bucket=seen.get(key);
    if(bucket){
      for(let k=bucket.length-1;k>=0;k--){
        const a=bucket[k];
        if(a.time<=t&&a.cost<=c&&(!adv||a.walk<=w))return;
        if(a.time>=t&&a.cost>=c&&(!adv||a.walk>=w)){bucket[k]=bucket[bucket.length-1];bucket.pop()}
      }
    }else{bucket=[];seen.set(key,bucket)}
    bucket.push(s);
    const nextCap=more&&(!most||upper>most.count)?budget:Math.min(budget,Math.max(more?most.cost-1:0,positive?(paid&&!adv?Math.floor(upper*paid.cost/paid.count):budget):0));
    function extend(j,meal){
      const p=places[j],pp=meal?phase+1:phase;
      const dur=meal?(phase?45:75):p.dur;
      const open=meal?Math.max(p.open,phase?1050:690):p.open;
      const due=meal?Math.min(p.close,phase?1200:840):p.close;
      const still=pending-(!meal&&(required&(1<<j))?dur:0);
      const deadline=Math.min(due,finishBy[pp],to-rest[pp]-still-minLeg[j][end]);
      if(Math.max(open,t+minLeg[loc][j])+dur>deadline)return;
      for(const r of roads[loc][j]){
        const cost=c+r.cost,walk=w+r.walk;
        if(cost+minFare[j][end]>nextCap||walk>maxWalk)continue;
        const begin=Math.max(open,t+r.min),time=begin+dur;
        if(time>deadline)continue;
        const el={time,cost,walk,at:j,begin,kind:meal?(phase?'dinner':'lunch'):'visit',r};
        states.push(el);
        if(meal)search(el,mask,pp,count,worth,still);
        else search(el,mask|1<<j,pp,count+1,worth+value[j],still);
        states.pop();
      }
    }
    const dueNow=phase<meals&&t>=(phase?985:640);
    if(dueNow)for(const j of life)extend(j,true);
    for(const j of choices[loc])if(!(mask&(1<<j))&&(available|required)&(1<<j))extend(j,false);
    if(!dueNow&&phase<meals)for(const j of life)extend(j,true);
  }
  search({time:from,cost:0,walk:0,at:start},0,0,0,0,mustDur);
  function itinerary(a){
    if(!a)return null;
    const events=[];let prev=start,clock=from;
    function travel(r,at){
      if(r.min)events.push({kind:'ride',at,start:clock,end:clock+r.min,cost:r.cost,walk:r.walk,mode:r.mode,origin:prev,transfer:!!r.transfer});
      clock+=r.min;prev=at;
    }
    for(const e of a.steps){
      travel(e.r,e.at);
      if(clock<e.begin)events.push({kind:'wait',start:clock,end:e.begin,at:e.at,cost:0,walk:0});
      events.push({kind:e.kind,at:e.at,start:e.begin,end:e.time,cost:0,walk:0});
      clock=e.time;
    }
    travel(a.leg,end);
    return {events,count:a.count,mask:a.mask,cost:a.cost,walk:a.walk,arrive:a.time,transfers:events.filter(e=>e.transfer).length,affinity:(a.worth/den-a.count)/2,value:a.worth/den};
  }
  return {partial,paid:itinerary(paid),free:itinerary(free),most:itinerary(most)};
 }
 return {points,places,ports,solve,modes,options,groups};
})();
if(typeof module!=='undefined')module.exports=Macau;
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope)self.onmessage=e=>self.postMessage(Macau.solve(e.data));

