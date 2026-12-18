'use strict';
const $=id=>document.getElementById(id),{points,places,modes}=Macau;
const icons=['culture','bag','cup','game'],tags=['人文','商业','生活','娱乐'],rideIcons=['walk','bus','rail','taxi','bus'];
const ic=k=>'<svg class="ic" aria-hidden="true"><use href="#ic-'+k+'"/></svg>';
const time=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
const minutes=s=>s.split(':').reduce((a,n)=>60*a+Number(n),0);

const names=p=>p.tags.map(x=>tags[x]).join(' · ');
const code=i=>points[i].code;
const isAdv=()=>mode==='advanced';
let mode='basic',must=new Set([0,16]),cfg,result,kind='paid',generation=0,worker=null,timer,toastTimer;

$('choices').innerHTML=places.map(p=>'<button type="button" title="'+p.code+' · '+p.title+'｜'+names(p)+'" aria-label="'+p.code+' '+p.title+' '+names(p)+'" data-pick="'+p.id+'">'+p.code+ic('check')+'</button>').join('');
$('sliders').innerHTML=tags.map((tag,i)=>'<label class="weight c'+i+'">'+ic(icons[i])+'<span>'+tag+'</span><input type="range" min="0" max="100" step="1" value="'+[80,40,60,70][i]+'" id="w'+i+'"><output id="o'+i+'" for="w'+i+'"></output></label>').join('');
function flash(msg){
  $('toast').textContent=msg;$('toast').classList.add('on');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('on'),2400);
}
function sync(){
 for(let j=0;j<4;j++){
   const w=$('w'+j);w.style.setProperty('--fill',w.value+'%');$('o'+j).textContent=w.value;
 }
 $('basic').setAttribute('aria-pressed',!isAdv());$('advanced').setAttribute('aria-pressed',isAdv());
 document.body.dataset.mode=mode;
 for(const e of document.querySelectorAll('.must,.pref,#timing'))e.hidden=!isAdv();
 const target=isAdv()?$('timing'):$('basic-time');
 if($('timepair').parentElement!==target){
   if(isAdv())target.insertBefore($('timepair'),$('walkLabel'));else target.appendChild($('timepair'));
 }
 $('prefhint').textContent='权重越高越优先';
 $('mcount').textContent='已选 '+must.size+' 个';$('clear').disabled=!must.size;
 document.querySelectorAll('[data-pick]').forEach(b=>b.setAttribute('aria-pressed',must.has(+b.dataset.pick)));
 $('duration').textContent=($('from').value||'--:--')+' – '+($('to').value||'--:--');

 $('walkLabel').hidden=!isAdv();$('walk').disabled=!isAdv();

 $('less').disabled=+$('people').value<=1;$('more').disabled=+$('people').value>=50;
}
function read(){
 const a={mode,start:+$('enter').value,end:+$('exit').value,people:+$('people').value,budget:+$('budget').value,must:isAdv()?[...must]:[],weights:isAdv()?tags.map((_,i)=>+$('w'+i).value):[],from:minutes($('from').value),to:minutes($('to').value),walk:isAdv()?+$('walk').value:1440};
 const err=!$('people').validity.valid?'人数请填写 1 至 50 的整数。':!$('budget').validity.valid?'全团预算应在 0 到 999999 澳门元之间，最多两位小数。':!$('from').value||!$('to').value||a.from>=a.to?'请在同一天内安排出发时间和较晚的抵达时间。':isAdv()&&!$('walk').validity.valid?'步行上限请填写 0 至 1440 之间的整数分钟。':'';
 $('invalid').textContent=err;$('invalid').hidden=!err;
 return err?null:a;
}
function schedule(delay=165,manual=false){
 sync();
 clearTimeout(timer);if(worker){worker.terminate();worker=null}
 const id=++generation,newcfg=read();
 $('export').disabled=true;$('result').classList.remove('updating');
 if(!newcfg){$('basic-stats').replaceChildren();$('plan').querySelector('span').textContent='生成行程';$('summary').setAttribute('aria-busy','false');result=null;cfg=null;draw(null);$('summary').innerHTML='<div class="busy">请先修正行程设置中的输入。</div>';return}
 cfg=newcfg;result=null;
 $('result').classList.add('updating');$('plan').querySelector('span').textContent='正在计算…';
 $('summary').setAttribute('aria-busy','true');
 draw(null);$('basic-stats').classList.add('waiting');
 timer=setTimeout(()=>{
   let done=false;
   function receive(data){
     if(id!==generation||done)return;
     done=true;
     if(worker){worker.terminate();worker=null}
     result=data;kind=data.paid?'paid':data.free?'free':'most';
     $('result').classList.remove('updating');$('plan').querySelector('span').textContent='生成行程';$('summary').setAttribute('aria-busy','false');
     show();
     if(manual){
       if(matchMedia('(max-width:760px)').matches)(isAdv()?$('map'):$('basic-stats')).scrollIntoView({behavior:'smooth',block:'start'});
       else flash(data.most?'已根据当前条件生成行程':data.partial?'搜索达到上限，暂未找到可行路线':'当前条件下没有可行路线');
     }
   }
   function local(){
     if(id!==generation||done)return;
     try{receive(Macau.solve(newcfg))}catch(e){$('summary').setAttribute('aria-busy','false');$('basic-stats').replaceChildren();$('summary').innerHTML='<div class="busy">计算未完成，请重置行程设置后重试。</div>';$('result').classList.remove('updating');$('plan').querySelector('span').textContent='重新生成';console.error(e)}
   }
   try{
     if(!window.Worker||location.protocol==='file:'){local();return}
     worker=new Worker('planner.js');worker.onmessage=e=>receive(e.data);worker.onerror=e=>{e.preventDefault();local()};worker.postMessage(newcfg);
   }catch{local()}
 },delay);
}
function toggle(j){if(must.has(j))must.delete(j);else must.add(j);schedule(40)}
$('form').addEventListener('submit',e=>{e.preventDefault();schedule(0,true)});
$('form').addEventListener('input',()=>schedule());
$('choices').onclick=e=>{const b=e.target.closest('[data-pick]');if(b)toggle(+b.dataset.pick)};
['basic','advanced'].forEach(k=>$(k).onclick=()=>{if(mode!==k){mode=k;schedule(0)}});
$('more').onclick=()=>{$('people').value=Math.min(50,Math.max(1,Math.floor(+$('people').value)+1));schedule(50)};
$('less').onclick=()=>{$('people').value=Math.max(1,Math.min(50,Math.ceil(+$('people').value)-1));schedule(50)};
$('swap').onclick=()=>{const prev=$('enter').value;$('enter').value=$('exit').value;$('exit').value=prev;schedule(0)};
$('reset').onclick=()=>{HTMLFormElement.prototype.reset.call($('form'));mode='basic';must=new Set([0,16]);$('timing').open=false;zoom(1);schedule(0);flash('已恢复默认设置')};
$('clear').onclick=()=>{must.clear();schedule(0)};
function draw(route){
 let parts='',markup='',used=new Set(),onlyMeal=new Set();
 if(route){
    for(const e of route.events){
      if(e.kind==='visit')used.add(e.at);
      if(e.kind==='lunch'||e.kind==='dinner')onlyMeal.add(e.at);
      if(e.kind!=='ride')continue;
      const a=points[e.origin],b=points[e.at],dx=b.x-a.x,dy=b.y-a.y;
      const len=Math.hypot(dx,dy);
      let best=Infinity,x,y;
      // Curve long hops around other markers, keeping short links straight.
      for(const offset of [0,24,-24,50,-50,82,-82,120,-120]){
        const qx=(a.x+b.x)/2-dy*offset/len,qy=(a.y+b.y)/2+dx*offset/len;
        let loss=Math.abs(offset);
        for(const v of points){
          if(v===a||v===b)continue;
          const t=((v.x-a.x)*dx+(v.y-a.y)*dy)/(len*len);
          if(t<=0||t>=1)continue;
          const d=Math.hypot(a.x+dx*t-2*(1-t)*t*offset*dy/len-v.x,a.y+dy*t+2*(1-t)*t*offset*dx/len-v.y);
          loss+=Math.max(0,29-d)*18;
        }
        if(loss<best){x=qx;y=qy;best=loss}
      }
      const mx=(a.x+2*x+b.x)/4,my=(a.y+2*y+b.y)/4;
      const line='M'+a.x+' '+a.y+' Q'+x+' '+y+' '+b.x+' '+b.y;
      parts+='<g class="tripline"><path d="'+line+'" stroke="white" stroke-width="8"/><path d="'+line+'" stroke="#07887b" stroke-width="4.6" '+(e.mode===0?'stroke-dasharray="6 6"':'')+'/><path d="M-6-5L1 0l-7 5" transform="translate('+mx+' '+my+') rotate('+Math.atan2(dy,dx)*180/Math.PI+')" stroke="#fff" stroke-width="6"/><path d="M-6-5L1 0l-7 5" transform="translate('+mx+' '+my+') rotate('+Math.atan2(dy,dx)*180/Math.PI+')" stroke="#087f73" stroke-width="3.8"/></g>';
    }
 }
 $('lines').innerHTML=parts;
 places.forEach(p=>{
   const i=p.id,sel=isAdv()&&must.has(i),hit=used.has(i)||onlyMeal.has(i),lab=sel?'必去':hit?'已规划':'可选';
   markup+='<g class="pin '+(sel?'req':hit?'hit':'')+'" transform="translate('+p.x+' '+p.y+')" data-spot="'+i+'" role="button" tabindex="0" aria-label="查看'+p.code+' '+p.title+'，'+lab+'"><title>'+p.code+' · '+p.title+' / '+names(p)+'</title><circle r="27" fill="transparent"/><circle class="plate" r="20"/><text y="7">'+p.code+'</text></g>';
 });
 [20,21].forEach(i=>{
  const p=points[i],a=+$('enter').value===i,b=+$('exit').value===i,cap=a&&b?'起终':a?'起':b?'终':'',w=cap.length===2?132:cap?116:96;
  markup+='<g transform="translate('+(i===21?71:p.x)+' '+p.y+')" class="port"><rect x="'+(-w/2)+'" y="-20" width="'+w+'" height="40" rx="11" fill="'+(cap?'#173e4b':'#667b82')+'"/>'+(cap?'<rect x="'+(-w/2+5)+'" y="-15" rx="7" width="'+(w-88)+'" height="30" fill="'+(a?'#098e80':'#f27b47')+'"/><text x="-39" y="6" font-size="15">'+cap+'</text>':'')+'<text x="'+((w-89)/2)+'" y="6.5" font-size="16.5">'+p.title+'</text></g>';
 });
 $('marks').innerHTML=markup;
}
let scale=1,tx=0,ty=0,drag;
function zoom(z){
 scale=Math.max(1,Math.min(z,2.8));
 const rect=$('map').getBoundingClientRect();
 tx=Math.min((scale-1)*rect.width/2,Math.max(-(scale-1)*rect.width/2,tx));
 ty=Math.min((scale-1)*rect.height/2,Math.max(-(scale-1)*rect.height/2,ty));
 if(scale===1)tx=ty=0;
 $('mapinner').style.transform='translate('+tx+'px,'+ty+'px) scale('+scale+')';$('map').classList.toggle('zooming',scale>1);
 document.querySelector('[data-zoom=in]').disabled=scale>=2.8;document.querySelector('[data-zoom=out]').disabled=scale<=1;
}
document.querySelectorAll('[data-zoom]').forEach(b=>b.onclick=()=>zoom(b.dataset.zoom==='fit'?1:scale+(b.dataset.zoom==='in'?0.45:-0.45)));
$('mapinner').onpointerdown=e=>{if(scale===1||e.target.closest('.pin'))return;drag={x:e.clientX-tx,y:e.clientY-ty};$('mapinner').setPointerCapture(e.pointerId)};
$('mapinner').onpointermove=e=>{if(!drag)return;tx=e.clientX-drag.x;ty=e.clientY-drag.y;zoom(scale)};
$('mapinner').onlostpointercapture=()=>drag=null;
window.addEventListener('resize',()=>zoom(scale));
$('marks').onclick=e=>{const p=e.target.closest('[data-spot]');if(p)openPlace(+p.dataset.spot)};
$('marks').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.target.closest('[data-spot]')?.dispatchEvent(new MouseEvent('click',{bubbles:true}))}};
function desc(e){
 if(e.kind==='ride')return modes[e.mode]+(e.transfer?'（换乘 1 次）':'')+' · '+(e.end-e.start)+' 分钟';
 if(e.kind==='lunch')return '午餐与午休';
 if(e.kind==='dinner')return '晚餐';
 if(e.kind==='wait')return '等候';
 return '游览 '+code(e.at);
}
function timeline(r){
 let list='<div class="event terminal"><time>'+time(cfg.from)+'</time><b>起</b><strong>'+code(cfg.start)+'</strong><small>出发</small></div>';
 for(const e of r.events){
   const p=points[e.at];
   if(e.kind==='ride')list+='<div class="leg"><span>'+ic(rideIcons[e.mode])+desc(e)+'</span><small>'+(e.cost?e.cost+' MOP':'免费')+'</small></div>';
   else if(e.kind==='visit')list+='<div class="event stop"><time>'+time(e.start)+'</time><b class="'+(isAdv()&&must.has(e.at)?'req':'')+'">'+p.code+'</b><div><strong>'+p.title+'</strong><small>'+names(p)+'</small></div><span>'+p.dur+' 分钟</span></div>';
   else list+='<div class="event meal"><time>'+time(e.start)+'</time><b>'+ic(e.kind==='wait'?'clock':'cup')+'</b><div>'+p.code+' · '+desc(e)+'</div><span>'+(e.end-e.start)+' 分钟</span></div>';
 }
 return list+'<div class="event terminal"><time>'+time(r.arrive)+'</time><b>终</b><strong>'+code(cfg.end)+'</strong><small>抵达</small></div>';
}
function show(){
 $('basic-stats').replaceChildren();$('basic-stats').classList.remove('waiting');const r=result[kind];draw(r);$('export').disabled=!r;
 if(!r){
   let why=isAdv()?'可尝试减少必去景点，放宽步行上限或延长行程。':'请尝试增加预算或延长出行时间。';
   if(isAdv()&&(cfg.from>765||cfg.to<1095))why='进阶版需要在 11:30–14:00 完成 75 分钟餐休，在 17:30–20:00 完成 45 分钟晚餐。请调整出行时间。';
   else if(cfg.must.some(i=>Math.max(places[i].open,cfg.from)+places[i].dur>Math.min(cfg.to,places[i].close)))why='有必去景点的开放时段与行程不匹配。请从景点图鉴核对开放时间。';
   else if(cfg.must.reduce((s,i)=>s+places[i].dur,0)+(isAdv()?120:0)>cfg.to-cfg.from)why='仅游览和餐休时长就已超出可用时间，请减少必去景点或延长行程。';
   else if(cfg.start!==cfg.end&&cfg.budget<Math.min(cfg.people*6,Math.ceil(cfg.people/4)*21))why='模拟路网中两地之间需要付费交通，当前全团预算不足。可增加预算或调整口岸。';
   if(result.partial)why='已达到本次搜索上限，暂未找到可行方案。请试着缩短时段或调整设置后重试。';
   $('summary').innerHTML='<div class="empty">'+ic('route')+'<h2>'+(result.partial?'暂未找到行程':'没有满足全部条件的行程')+'</h2><p>'+why+'</p><button class="outlined" id="fix">调整设置</button></div>';
   $('fix').onclick=()=>$('form').scrollIntoView({behavior:'smooth'});return;
 }
 const switches=[['paid',isAdv()?'偏好优先':result.partial?'按 N/C 选':'最高 N/C'],['most',result.partial?'多景点':'景点最多'],['free','免费路线']].filter(([k])=>result[k]).map(([k,n])=>'<button data-view="'+k+'" aria-pressed="'+(k===kind)+'">'+n+'</button>').join('');
 const duration=r.arrive-cfg.from;
 const stats=[['pin','游览景点',r.count,'个'],['wallet','交通总费',r.cost,'MOP'],['clock','行程时长',Math.floor(duration/60)+'<small>时</small>'+String(duration%60).padStart(2,'0'),'分'],['chart','N/C',r.cost?(r.count/r.cost).toFixed(3):'—','']];
 const numbers='<div class="metrics">'+stats.map(([i,label,v,u])=>'<div><span>'+ic(i)+label+'</span><b>'+v+(u?'<small>'+u+'</small>':'')+'</b></div>').join('')+'</div>';
 const note=result.partial?'已达搜索上限，展示当前可行方案，未证明最优。':!r.cost?'本路线全程免费，N/C 无定义。':kind==='most'?'优先游览更多景点，数量相同时选费用更低的行程。':isAdv()?'偏好加权后为 '+(r.value/r.cost).toFixed(3)+'，N/C 仍按实际景点数计算。':'N/C 为每澳门元可游览的景点数。';
 const info='<div class="statnote">'+ic('info')+'<span>'+note+'</span></div>';
 if(!isAdv())$('basic-stats').innerHTML='<section class="panel totals"><h2>行程概览</h2>'+numbers+info+'</section>';
 $('summary').innerHTML='<div class="headline top"><h2>行程方案</h2><button id="copy" class="subtle">'+ic('copy')+'复制行程</button></div><div class="tabs">'+switches+'</div>'+(isAdv()?numbers+info:'')+'<div class="headline routehead"><h3>详细行程</h3><small>步行 '+r.walk+' 分钟</small></div><div class="timeline" tabindex="0" aria-label="详细行程，可滚动查看">'+timeline(r)+'</div>';
 $('copy').onclick=copyTrip;
 document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{if(!result)return;kind=b.dataset.view;show()});
}

function dialog(title,body){
 $('dialogtitle').textContent=title;$('content').innerHTML=body;if(!$('dialog').open)$('dialog').showModal();$('dialog').scrollTop=0;
}
$('shut').onclick=()=>$('dialog').close();
$('dialog').onclick=e=>{let rect=$('dialog').getBoundingClientRect();if(e.target===$('dialog')&&(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom))$('dialog').close()};
function placeCard(p){
 return '<div class="place"><b>'+p.code+'</b><div><strong>'+p.title+'</strong><span>'+names(p)+'</span><small>'+time(p.open)+'–'+time(p.close)+' · 游览 '+p.dur+' 分钟</small></div>'+(isAdv()?'<button data-add="'+p.id+'" aria-pressed="'+must.has(p.id)+'">'+(must.has(p.id)?'已选中':'+ 必去')+'</button>':'')+'</div>';
}
function openPlace(id){
 const p=places[id];dialog('景点 '+p.code,placeCard(p)+'<p>'+Macau.groups[p.zone]+' · '+(p.tags.includes(2)?'可安排用餐与休息':'仅安排游览')+(p.rail?' · 有轻轨接驳':'')+(p.shuttle>=0?' · 发财车接驳'+code(p.shuttle):'')+'</p><button class="outlined" id="all">查看全部景点</button>');$('all').onclick=catalog;
}
$('content').onclick=e=>{
 const b=e.target.closest('[data-add]');if(!b||!isAdv())return;
 const j=+b.dataset.add;toggle(j);b.textContent=must.has(j)?'已选中':'+ 必去';b.setAttribute('aria-pressed',must.has(j));
};
function catalog(){
 const caption='20 个模拟景点，澳门半岛 12 个，路氹 8 个。'+(isAdv()?'可在此添加或取消必去景点。':'');
 dialog('景点图鉴','<p>'+caption+'</p>'+Macau.groups.map((title,zone)=>{
   const items=places.filter(p=>p.zone===zone);
   return '<h3>'+title+'<small>'+items.length+' 个</small></h3>'+items.map(placeCard).join('');
 }).join(''));
}
$('catalog').onclick=catalog;
const explain='<h3>四种权重如何生效</h3><p>每种权重可设为 0–100，系统会除以权重总和。全部为 0 时四类等权。多标签景点取所含标签的平均权重，避免标签多就天然占优。例如只有人文权重为 100 时，纯人文景点得 1 分，人文兼生活得 0.5 分。</p><p>进阶版把每个景点的价值设为 1 + 2 × 偏好分，以全程价值之和除以全团交通费排序，仍单独显示实际 N/C。</p>';
$('explain').onclick=()=>dialog('偏好权重',explain);
$('help').onclick=()=>dialog('规划说明','<h3>两个版本</h3><p>基础版只需选择两个口岸、人数、最高交通总预算与出行时段，在开放时间内最大化 N/C。N 是完成游览的不同景点数量，C 是从入口岸到出口岸的全团交通费。进阶版额外考虑必去景点、偏好加权、累计步行和两次餐休。</p>'+explain+'<h3>算法与免费方案</h3><p>结合状态压缩与分支限界，按已游览集合、当前位置和餐休进度保留可行的时间、费用与步行组合。若有免费路线，就单独选出景点最多的一条，交通费为零时不计算比值。每个景点只计一次，用餐和等候不会增加景点数。若计算达到时间或内存上限，系统会标明结果仅为当前可行解。</p><h3>出行规则</h3><p>半岛口岸合并青茂与拱北。进阶版在生活类景点安排午餐和午休（11:30–14:00 内连续 75 分钟）以及晚餐（17:30–20:00 内 45 分钟）。可调整出发和最晚抵达时间。</p><h3>模拟交通</h3><p>步行免费，单段限 30 分钟。公交每人 6 澳门元，模拟一次换乘不加价。轻轨限部分点，每人 6–12 元。打车每车按 4 人估算，首 1.6 公里 21 元，其后每 220 米加 2 元，不足向上取整。发财车限半岛口岸与 D、L 以及横琴口岸与 P、R 双向往返，免费且已计候车时间。分段费用为全团合计。</p><p>本站采用抽象位置和预设时长，未接入实际地图、实时票价或班次。图中实线代表乘车，虚线代表步行。点击地图上的字母可查看景点详情。</p>');
function textTrip(){
 if(!result)return '';
 const r=result[kind],title={paid:isAdv()?'偏好优先':'最高 N/C',most:'景点最多',free:'免费路线'}[kind];
 return ['澳门漫游 · 一日游行程（模拟）', (isAdv()?'进阶版':'基础版')+' · '+(result.partial?'当前可行方案':title)+' · '+cfg.people+' 人',code(cfg.start)+' → '+code(cfg.end)+' ｜ '+time(cfg.from)+'–'+time(r.arrive),'全团交通预算 '+cfg.budget+' MOP ｜ 交通费 '+r.cost+' MOP ｜ 步行 '+r.walk+' 分钟',...(isAdv()?['必去景点 '+(cfg.must.map(code).join('、')||'无')+' ｜ '+tags.map((s,i)=>s+cfg.weights[i]).join(' ')]:[]),'景点数 '+r.count+' ｜ N/C '+(r.cost?(r.count/r.cost).toFixed(4):'无定义（免费）'),'',...r.events.map(e=>time(e.start)+'–'+time(e.end)+'  '+(e.kind==='ride'?code(e.origin)+' → '+code(e.at)+'  '+desc(e)+'  '+e.cost+' MOP':e.kind==='visit'?desc(e)+' · '+points[e.at].title:code(e.at)+' · '+desc(e))),time(r.arrive)+'  抵达'+code(cfg.end),'','模拟路线仅供算法演示，费用不含餐饮与门票。'].join('\r\n');
}
async function copyTrip(){
 const text=textTrip();if(!text)return;
 try{await navigator.clipboard.writeText(text);flash('行程已复制')}catch{dialog('复制行程','<textarea readonly rows="14" aria-label="行程文本"></textarea>');const t=$('content').querySelector('textarea');t.value=text;t.select()}
}
$('export').onclick=()=>{const val=textTrip();if(!val)return;const link=document.createElement('a');link.href=URL.createObjectURL(new Blob(['\uFEFF',val],{type:'text/plain;charset=utf-8'}));link.download='澳门漫游-'+(isAdv()?'进阶版':'基础版')+'行程.txt';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)};
zoom(1);schedule(0);
