
'use strict';
const K='tp1';
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const p2=n=>String(n).padStart(2,'0');
function ymd(d){return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())}
function pd(s){const a=s.split('-').map(Number);return new Date(a[0],a[1]-1,a[2])}
function add(s,n){const d=pd(s);d.setDate(d.getDate()+n);return ymd(d)}
function diff(a,b){return Math.round((pd(a)-pd(b))/864e5)}
function today(){return ymd(new Date())}
function fmt(d){return pd(d).toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short'})}
const DEF=()=>({start:null,plan:null,set:{maint:0,steps:8000,bw:0,time:'07:00',key:''},log:{},hab:{},food:{},foods:[],chk:{},meas:{},rep:[]});
function load(){try{const s=JSON.parse(localStorage.getItem(K));if(s){const d=DEF();return Object.assign(d,s,{set:Object.assign(d.set,s.set||{})})}}catch(e){}return DEF()}
let S=load();
function save(){try{localStorage.setItem(K,JSON.stringify(S))}catch(e){alert('Storage is full. Make a backup, then delete some photos.')}}
let tab='today',vd=today(),fRes=[],fSel=null,fMsg='',fq='',T=null;
const LOG=d=>(S.log[d]=S.log[d]||{});
const HAB=d=>(S.hab[d]=S.hab[d]||{});

function info(date){
 if(!S.plan||!S.start)return null;
 const i=diff(date,S.start);if(i<0||i>=S.plan.weeks*7)return null;
 const w=Math.floor(i/7)+1;
 return{i:i,w:w,rw:Math.max(1,w-S.rep.filter(r=>r<=w).length),dow:pd(date).getDay()};
}
function sess(date){
 const f=info(date);if(!f)return[];
 return(S.plan.schedule[f.dow]||[]).map(id=>{
  const s=S.plan.sessions[id];if(!s)return null;
  if(s.type==='lift'){
   const dl=(S.plan.deload||[]).includes(f.w);
   const ex=s.ex.filter(e=>!(dl&&e.j)).map(e=>Object.assign({},e,{s:(dl&&!e.p)?Math.ceil(e.s/2):e.s}));
   return{id:id,t:s.title,type:'lift',ex:ex,dl:dl};
  }
  if(s.type==='run')return{id:id,t:s.title,type:'run',run:(S.plan.runs[f.rw]||{})[s.run],rw:f.rw};
  return{id:id,t:s.title,type:'rest',note:s.note};
 }).filter(Boolean);
}
function status(date){
 if(!info(date))return'';
 const ss=sess(date).filter(s=>s.type!=='rest');
 if(!ss.length)return'rest';
 const L=S.log[date]||{};let tot=0,dn=0;
 ss.forEach(s=>{
  if(s.type==='lift')s.ex.forEach(e=>{tot++;if(L[e.n]&&L[e.n].d)dn++});
  else{tot++;if(L['run:'+s.id]&&L['run:'+s.id].d)dn++}
 });
 if(dn===tot)return'done';
 if(date>=today())return dn?'partial':'future';
 return dn?'partial':'skipped';
}
function last(name,date){
 const ds=Object.keys(S.log).filter(d=>d<date&&S.log[d][name]&&(S.log[d][name].s||[]).some(x=>x&&(x.w||x.r))).sort();
 const d=ds.pop();return d?{d:d,s:S.log[d][name].s}:null;
}
function hit(e,arr){return !!(e.hi&&e.hi>e.lo&&arr&&arr.filter(x=>x&&+x.r>=e.hi).length>=e.s)}

function exHTML(date,e,dl){
 const L=(S.log[date]||{})[e.n]||{};const lt=last(e.n,date);
 const pres=e.s+' × '+e.lo+(e.hi&&e.hi!==e.lo?'–'+e.hi:'')+(e.u||'')+(e.side?'/'+e.side:'');
 const ru=e.u==='s'?'sec':e.u==='m'?'m':'reps';
 let rows='';
 for(let k=0;k<e.s;k++){
  const c=(L.s||[])[k]||{};const l=(lt&&lt.s[k])||{};
  rows+='<div class="set"><span class="small">'+(k+1)+'</span>'+
  '<input type="number" inputmode="decimal" placeholder="'+esc(l.w||'weight')+'" value="'+esc(c.w==null?'':c.w)+'" data-a="set" data-n="'+esc(e.n)+'" data-k="'+k+'" data-f="w">'+
  '<input type="number" inputmode="numeric" placeholder="'+esc(l.r||ru)+'" value="'+esc(c.r==null?'':c.r)+'" data-a="set" data-n="'+esc(e.n)+'" data-k="'+k+'" data-f="r"></div>';
 }
 const ltxt=lt?'Last time ('+fmt(lt.d)+'): '+lt.s.filter(x=>x&&(x.w||x.r)).map(x=>(x.w||'?')+' × '+(x.r||'?')).join(', '):'No previous log';
 const up=!dl&&(hit(e,L.s)||(lt&&hit(e,lt.s)))?'<div class="up">⬆ Top of the range on every set. Increase the weight.</div>':'';
 return'<div class="ex'+(e.p?' p':'')+(e.j?' j':'')+'"><label class="t"><input type="checkbox" data-a="tick" data-n="'+esc(e.n)+'" '+(L.d?'checked':'')+'>'+
 (e.p?'[P] ':'')+(e.j?'★ ':'')+esc(e.n)+'<span class="badge">'+pres+'</span></label><div class="small">'+esc(ltxt)+'</div>'+up+rows+'</div>';
}
function runHTML(s,date){
 const r=s.run;const L=(S.log[date]||{})['run:'+s.id]||{};
 if(!r)return'<div class="card"><h3>'+esc(s.t)+'</h3><p class="small">No run defined for this week.</p></div>';
 const mins=Math.round(r.segs.reduce((a,x)=>a+x[1],0)/60);
 return'<div class="card"><h3>'+esc(s.t)+' <span class="badge">run week '+s.rw+'</span></h3><p>'+esc(r.sum)+'</p>'+
 (r.segs.length?'<p class="small">About '+mins+' min including walks.</p><button data-a="timer" data-id="'+s.id+'">▶ Start interval timer</button>':'')+
 (r.test?'<input placeholder="Mile time (mm:ss)" value="'+esc(L.t||'')+'" data-a="runt" data-id="'+s.id+'">':'')+
 '<label class="row"><input type="checkbox" data-a="rundone" data-id="'+s.id+'" '+(L.d?'checked':'')+'> Run done</label>'+
 '<button class="sm" data-a="repeat">Repeat this run week next week</button></div>';
}
function habits(d){
 const H=S.hab[d]||{};
 const L=[['w','Weigh in'],['f','Log food'],['p','Protein + fiber'],['t','Train or walk'],['s','Steps goal ('+S.set.steps+')']];
 return'<div class="card"><h3>Daily habits</h3>'+L.map(x=>'<label class="row"><input type="checkbox" data-a="hab" data-k="'+x[0]+'" '+(H[x[0]]?'checked':'')+'>'+x[1]+'</label>').join('')+
 '<div class="two"><input type="number" inputmode="decimal" placeholder="Weight (lb)" value="'+esc(H.wt==null?'':H.wt)+'" data-a="habv" data-ch="1" data-k="wt"><input type="number" inputmode="numeric" placeholder="Steps" value="'+esc(H.st==null?'':H.st)+'" data-a="habv" data-ch="1" data-k="st"></div></div>';
}
function weekStart(d){return add(d,-((pd(d).getDay()+6)%7))}
function checkin(d){
 const ws=weekStart(d);const C=S.chk[ws]||{};let h=0;
 for(let i=0;i<7;i++){const H=S.hab[add(ws,i)]||{};h+='wfpts'.split('').filter(k=>H[k]).length}
 return'<div class="card"><h3>Weekly check-in</h3><p>Habits hit this week: <b>'+h+' / 35</b></p>'+
 '<div class="small">What made good days easy?</div><textarea rows="3" data-a="chk" data-ws="'+ws+'" data-k="easy">'+esc(C.easy||'')+'</textarea>'+
 '<div class="small">One thing to improve</div><textarea rows="2" data-a="chk" data-ws="'+ws+'" data-k="imp">'+esc(C.imp||'')+'</textarea></div>';
}
function vToday(){
 if(!S.plan)return'<div class="card"><h2>Welcome</h2><p>Import your plan file to begin.</p><button data-a="tab" data-t="more">Open More</button></div>';
 if(!S.start)return'<div class="card"><h2>Pick your start</h2><p>Choose a Monday.</p><input type="date" data-a="start" data-ch="1"></div>';
 const f=info(vd);
 let h='<div class="nav"><button data-a="day" data-n="-1">◀</button><b>'+fmt(vd)+'</b><button data-a="day" data-n="1">▶</button></div>';
 if(vd!==today())h+='<button class="sm" data-a="goto">Back to today</button>';
 if(!f)return h+'<div class="card">'+(vd<S.start?'Your plan starts '+fmt(S.start)+'.':'Your plan is complete.')+'</div>'+habits(vd);
 const st=status(vd);
 h+='<p class="small">Week '+f.w+' of '+S.plan.weeks+(st?' · '+st:'')+'</p>';
 sess(vd).forEach(s=>{
  if(s.type==='lift'){
   h+='<div class="card"><h3>'+esc(s.t)+'</h3>'+(s.dl?'<p class="up">Lighter week: half the sets, a little lighter weight, no jumps.</p>':'')+s.ex.map(e=>exHTML(vd,e,s.dl)).join('')+'</div>';
  }else if(s.type==='run')h+=runHTML(s,vd);
  else h+='<div class="card"><h3>'+esc(s.t)+'</h3><p>'+esc(s.note||'')+'</p></div>';
 });
 h+=habits(vd);
 if(pd(vd).getDay()===0)h+=checkin(vd);
 return h;
}
function vCal(){
 if(!S.plan||!S.start)return'<div class="card">Set up your plan and start date first.</div>';
 let h='<div class="card"><h3>Calendar</h3><div class="cal"><span></span>'+'MTWTFSS'.split('').map(x=>'<i>'+x+'</i>').join('');
 for(let w=0;w<S.plan.weeks;w++){
  h+='<b>W'+(w+1)+'</b>';
  for(let i=0;i<7;i++){const d=add(S.start,w*7+i);h+='<button class="c '+status(d)+(d===today()?' now':'')+'" data-a="open" data-d="'+d+'">'+pd(d).getDate()+'</button>'}
 }
 return h+'</div><p class="small"><span class="sw" style="background:#2f7d4f"></span>Done<span class="sw" style="background:#a16207"></span>Partial<span class="sw" style="background:#9b2c2c"></span>Skipped</p></div>';
}
function latestW(){const ds=Object.keys(S.hab).filter(d=>S.hab[d].wt).sort();return ds.length?+S.hab[ds.pop()].wt:(+S.set.bw||0)}
function tot(d){return(S.food[d]||[]).reduce((a,x)=>({k:a.k+x.k,p:a.p+x.p,f:a.f+x.f}),{k:0,p:0,f:0})}
function avg7(){let n=0;const a={k:0,p:0,f:0};for(let i=0;i<7;i++){const d=add(today(),-i);if((S.food[d]||[]).length){const t=tot(d);a.k+=t.k;a.p+=t.p;a.f+=t.f;n++}}return n?{n:n,k:a.k/n,p:a.p/n,f:a.f/n}:null}
const r0=x=>Math.round(x);
function bar(v,g){return'<div class="bar"><div style="width:'+Math.min(100,g?v/g*100:0)+'%"></div></div>'}
function vFood(){
 const t=tot(vd),bw=latestW(),pg=0.8*bw,m=+S.set.maint||0,a=avg7();
 let h='<div class="nav"><button data-a="day" data-n="-1">◀</button><b>'+fmt(vd)+'</b><button data-a="day" data-n="1">▶</button></div>';
 h+='<div class="card"><h3>Goals</h3>'+
 '<div>Calories: <b>'+r0(t.k)+'</b> '+(m?'(target '+(m-500)+'–'+(m-300)+')':'(set maintenance in More)')+'</div>'+bar(t.k,m?m-300:0)+
 '<div>Protein: <b>'+r0(t.p)+' g</b> / '+(pg?r0(pg)+' g':'enter body weight')+'</div>'+bar(t.p,pg)+
 '<div>Fiber: <b>'+r0(t.f)+' g</b> / 30 g</div>'+bar(t.f,30)+
 (a?'<p class="small">7-day average ('+a.n+' day'+(a.n>1?'s':'')+' logged): '+r0(a.k)+' kcal · '+r0(a.p)+' g protein · '+r0(a.f)+' g fiber</p>':'<p class="small">No food logged in the last 7 days.</p>')+'</div>';
 h+='<div class="card"><h3>Eaten</h3>'+((S.food[vd]||[]).map((x,i)=>'<div class="row" style="display:flex;justify-content:space-between;padding:4px 0"><span>'+esc(x.n)+'<br><span class="small">'+x.g+' g · '+r0(x.k)+' kcal · P '+x.p.toFixed(1)+' · F '+x.f.toFixed(1)+'</span></span><button class="sm red" data-a="fdel" data-i="'+i+'">✕</button></div>').join('')||'<p class="small">Nothing yet.</p>')+'</div>';
 h+='<div class="card"><h3>Add food</h3><input id="fq" placeholder="Search food or brand" value="'+esc(fq)+'" data-a="fq">'+
 '<button data-a="fs" data-src="usda">USDA</button><button data-a="fs" data-src="off">Open Food Facts</button><button data-a="scan">Scan barcode</button><button class="sm" data-a="fs" data-src="mine">My foods</button>'+
 '<p class="small">'+esc(fMsg)+'</p>'+
 fRes.map((x,i)=>'<button class="res" data-a="fpick" data-i="'+i+'">'+esc(x.n)+'<br><span class="small">'+x.src+' · per 100 g: '+r0(x.k)+' kcal · P '+x.p.toFixed(1)+' · F '+x.f.toFixed(1)+'</span></button>').join('');
 if(fSel)h+='<div class="card"><b>'+esc(fSel.n)+'</b><input id="fg" type="number" inputmode="decimal" placeholder="Grams eaten"><button data-a="fadd">Add</button></div>';
 h+='</div><div class="card"><h3>Custom food (per 100 g)</h3><input id="cn" placeholder="Name"><div class="two"><input id="ck" type="number" inputmode="decimal" placeholder="kcal"><input id="cp" type="number" inputmode="decimal" placeholder="protein g"></div><input id="cf" type="number" inputmode="decimal" placeholder="fiber g"><button data-a="fcustom">Save custom food</button></div>';
 return h;
}
async function usda(q){
 const r=await fetch('https://api.nal.usda.gov/fdc/v1/foods/search?pageSize=20&query='+encodeURIComponent(q)+'&api_key='+encodeURIComponent(S.set.key||'DEMO_KEY'));
 if(!r.ok)throw new Error('usda '+r.status);
 const j=await r.json();
 return(j.foods||[]).map(x=>{const g=id=>{const n=(x.foodNutrients||[]).find(y=>y.nutrientId===id);return n?+n.value:0};
  return{n:x.description+(x.brandOwner?' – '+x.brandOwner:''),k:g(1008)||g(2047)||g(2048),p:g(1003),f:g(1079),src:'USDA'}});
}
function offMap(p){const n=p.nutriments||{};return{n:(p.product_name||'Unnamed')+(p.brands?' – '+p.brands:''),k:+n['energy-kcal_100g']||0,p:+n.proteins_100g||0,f:+n.fiber_100g||0,src:'Open Food Facts'}}
async function off(q){
 const r=await fetch('https://world.openfoodfacts.org/cgi/search.pl?search_simple=1&action=process&json=1&page_size=20&fields=product_name,brands,nutriments&search_terms='+encodeURIComponent(q));
 if(!r.ok)throw new Error('off');
 const j=await r.json();return(j.products||[]).filter(p=>p.product_name).map(offMap);
}
async function barcode(c){
 fMsg='Looking up '+c+'…';render();
 try{const r=await fetch('https://world.openfoodfacts.org/api/v2/product/'+encodeURIComponent(c)+'.json?fields=product_name,brands,nutriments');const j=await r.json();
  if(j.status===1){fRes=[offMap(j.product)];fMsg='';}else{fRes=[];fMsg='Barcode not found. Add it as a custom food.'}
 }catch(e){fMsg='Lookup failed. Are you online?'}
 tab='food';render();
}
async function scan(){
 if(!('BarcodeDetector' in window)){const c=prompt('Camera scanning is not supported in this browser. Type the barcode number:');if(c)barcode(c.trim());return}
 const sc=$('#sc');sc.hidden=false;sc.innerHTML='<video id="v" playsinline muted></video><p><button data-a="scanx">Cancel</button></p>';
 try{
  const st=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}});
  const v=$('#v');v.srcObject=st;await v.play();
  const det=new BarcodeDetector({formats:['ean_13','ean_8','upc_a','upc_e']});
  window._scan={st:st,stop:false};
  const loop=async()=>{
   if(window._scan.stop)return;
   try{const b=await det.detect(v);if(b.length){scanStop();barcode(b[0].rawValue);return}}catch(e){}
   setTimeout(loop,300);
  };loop();
 }catch(e){scanStop();alert('Camera not available. Type the barcode instead.');const c=prompt('Barcode number:');if(c)barcode(c.trim())}
}
function scanStop(){if(window._scan){window._scan.stop=true;window._scan.st.getTracks().forEach(t=>t.stop());window._scan=null}$('#sc').hidden=true;$('#sc').innerHTML=''}
const CPS=[['start','Before starting'],['w5','Week 5'],['w10','Week 10']];
const MF=[['waist','Waist'],['hips','Hips'],['chest','Chest'],['thigh','Thigh'],['arm','Arm'],['mile','Mile time (mm:ss)']];
function vProg(){
 if(!S.plan||!S.start)return'<div class="card">Set up your plan and start date first.</div>';
 let h='<div class="card"><h3>Weekly weight average</h3><table><tr><th>Week</th><th>Avg (lb)</th><th>Weigh-ins</th></tr>';
 for(let w=0;w<S.plan.weeks;w++){const v=[];for(let i=0;i<7;i++){const x=(S.hab[add(S.start,w*7+i)]||{}).wt;if(x)v.push(+x)}
  h+='<tr><td>W'+(w+1)+'</td><td>'+(v.length?(v.reduce((a,b)=>a+b,0)/v.length).toFixed(1):'–')+'</td><td>'+v.length+'</td></tr>'}
 h+='</table></div>';
 const tests=[];Object.keys(S.log).sort().forEach(d=>Object.keys(S.log[d]).forEach(k=>{if(k.indexOf('run:')===0&&S.log[d][k].t)tests.push(fmt(d)+': '+esc(S.log[d][k].t))}));
 h+='<div class="card"><h3>Mile tests</h3>'+(tests.length?tests.map(x=>'<div>'+x+'</div>').join(''):'<p class="small">None recorded yet.</p>')+'</div>';
 CPS.forEach(c=>{const M=S.meas[c[0]]||{};
  h+='<div class="card"><h3>'+c[1]+'</h3><div class="two">'+MF.map(f=>'<input placeholder="'+f[1]+'" value="'+esc(M[f[0]]||'')+'" data-a="meas" data-cp="'+c[0]+'" data-f="'+f[0]+'">').join('')+'</div>'+
  (M.ph||[]).map((p,i)=>'<img class="ph" src="'+p+'" data-a="phdel" data-cp="'+c[0]+'" data-i="'+i+'">').join('')+
  '<p class="small">Tap a photo to delete it.</p><label class="btn">Add photos<input type="file" accept="image/*" multiple hidden data-a="photo" data-ch="1" data-cp="'+c[0]+'"></label></div>'});
 h+=checkin(today());
 return h;
}
function vMore(){
 const s=S.set;
 return'<div class="card"><h3>Plan</h3><p class="small">'+(S.plan?'Plan loaded.':'No plan loaded.')+'</p><label class="btn">Import plan file<input type="file" accept=".json,application/json" hidden data-a="impplan" data-ch="1"></label></div>'+
 '<div class="card"><h3>Settings</h3><div class="small">Start date (Monday)</div><input type="date" value="'+esc(S.start||'')+'" data-a="start" data-ch="1">'+
 '<div class="small">Maintenance calories</div><input type="number" inputmode="numeric" value="'+esc(s.maint||'')+'" data-a="cfg" data-k="maint">'+
 '<div class="small">Body weight (lb), used until you weigh in</div><input type="number" inputmode="decimal" value="'+esc(s.bw||'')+'" data-a="cfg" data-k="bw">'+
 '<div class="small">Daily steps goal</div><input type="number" inputmode="numeric" value="'+esc(s.steps)+'" data-a="cfg" data-k="steps">'+
 '<div class="small">Reminder time</div><input type="time" value="'+esc(s.time)+'" data-a="cfg" data-k="time">'+
 '<div class="small">USDA API key (optional; blank uses the shared demo key)</div><input value="'+esc(s.key)+'" data-a="cfg" data-k="key"></div>'+
 '<div class="card"><h3>Reminders</h3><p class="small">Creates a calendar file with a daily reminder for every day of the plan.</p><button data-a="ics">Create .ics file</button></div>'+
 '<div class="card"><h3>Backup</h3><button data-a="backup">Back up everything</button><label class="btn">Restore backup<input type="file" accept=".json,application/json" hidden data-a="restore" data-ch="1"></label></div>'+
 '<div class="card"><h3>Danger zone</h3><button class="red" data-a="reset">Erase all data on this phone</button></div>';
}
function render(){
 const y=scrollY;
 $('#main').innerHTML=({today:vToday,cal:vCal,food:vFood,prog:vProg,more:vMore})[tab]();
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.t===tab));
 scrollTo(0,y);
}
async function out(name,type,text){
 const f=new File([text],name,{type:type});
 if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f],title:name});return}catch(e){if(e.name==='AbortError')return}}
 const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=name;document.body.appendChild(a);a.click();a.remove();
}
function makeIcs(){
 const hm=(S.set.time||'07:00').split(':');
 const stamp=new Date().toISOString().replace(/[-:]|\.\d+/g,'');
 const o=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//local//train//EN','CALSCALE:GREGORIAN'];
 for(let i=0;i<S.plan.weeks*7;i++){
  const d=add(S.start,i);const title=sess(d).map(s=>s.t).join(' + ').replace(/[,;]/g,' ')||'Training';
  o.push('BEGIN:VEVENT','UID:tp-'+d+'@local','DTSTAMP:'+stamp,'DTSTART:'+d.replace(/-/g,'')+'T'+hm[0]+hm[1]+'00','DURATION:PT15M','SUMMARY:'+title,
  'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+title,'TRIGGER:PT0M','END:VALARM','END:VEVENT');
 }
 o.push('END:VCALENDAR');return o.join('\r\n');
}
function readFile(f){return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsText(f)})}
function shrink(f){return new Promise(res=>{const r=new FileReader();r.onload=()=>{const im=new Image();im.onload=()=>{const m=720,k=Math.min(1,m/Math.max(im.width,im.height));const c=document.createElement('canvas');c.width=im.width*k;c.height=im.height*k;c.getContext('2d').drawImage(im,0,0,c.width,c.height);res(c.toDataURL('image/jpeg',0.6))};im.src=r.result};r.readAsDataURL(f)})}

/* audio + timer */
let AC=null;
function beep(freq,dur,delay){if(!AC)return;const o=AC.createOscillator(),g=AC.createGain();o.frequency.value=freq;o.type='sine';g.gain.value=0.5;o.connect(g);g.connect(AC.destination);const t=AC.currentTime+(delay||0);o.start(t);o.stop(t+dur)}
function cue(kind){
 if(kind==='jog'){beep(880,.18,0);beep(880,.18,.28);beep(1100,.3,.56)}
 else if(kind==='walk'){beep(520,.6,0)}
 else if(kind==='tick'){beep(660,.1,0)}
 else{beep(880,.2,0);beep(1100,.2,.3);beep(1320,.5,.6)}
 if(navigator.vibrate)navigator.vibrate(kind==='tick'?60:300);
}
function startTimer(segs,id){
 AC=AC||new (window.AudioContext||window.webkitAudioContext)();
 if(AC.state==='suspended')AC.resume();
 T={segs:segs,t0:Date.now(),paused:null,idx:-1,lc:-1,id:id,date:vd};
 if(navigator.wakeLock)navigator.wakeLock.request('screen').then(w=>{T.wl=w}).catch(()=>{});
 $('#tm').hidden=false;T.iv=setInterval(tick,250);tick();
}
function el(){return T.paused!=null?T.paused:Date.now()-T.t0}
function mmss(s){s=Math.max(0,Math.ceil(s));return Math.floor(s/60)+':'+p2(s%60)}
function tick(){
 if(!T)return;
 const e=el()/1000;let acc=0,idx=-1,end=0;
 for(let i=0;i<T.segs.length;i++){acc+=T.segs[i][1];if(e<acc){idx=i;end=acc;break}}
 const total=T.segs.reduce((a,x)=>a+x[1],0);
 if(idx===-1){
  clearInterval(T.iv);cue('end');if(T.wl)T.wl.release().catch(()=>{});
  LOG(T.date)['run:'+T.id]=Object.assign(LOG(T.date)['run:'+T.id]||{},{d:true});save();
  $('#tm').innerHTML='<div class="lab">Done 🎉</div><p>Run marked as done.</p><button data-a="tstop">Close</button>';T.fin=true;return;
 }
 if(idx!==T.idx){T.idx=idx;T.lc=-1;const n=T.segs[idx][0];cue(/jog/i.test(n)?'jog':'walk')}
 const rem=end-e;const rc=Math.ceil(rem);
 if(rc<=3&&rc>=1&&rc!==T.lc&&idx<T.segs.length-1){T.lc=rc;cue('tick')}
 const nx=T.segs[idx+1];
 $('#tm').innerHTML='<div class="small">Elapsed '+mmss(e)+' / '+mmss(total)+'</div><div class="lab">'+esc(T.segs[idx][0])+'</div><div class="big">'+mmss(rem)+'</div>'+
 '<div class="small">'+(nx?'Next: '+esc(nx[0])+' ('+mmss(nx[1])+')':'Last segment')+'</div><p><button data-a="tpause">'+(T.paused!=null?'Resume':'Pause')+'</button><button class="red" data-a="tstop">Stop</button></p><p class="small">Keep the screen on. Sound may stop if the phone locks.</p>';
}
function tstop(){if(T){clearInterval(T.iv);if(T.wl)T.wl.release().catch(()=>{})}T=null;$('#tm').hidden=true;$('#tm').innerHTML='';render()}

async function act(t){
 const a=t.dataset.a,D=t.dataset;
 switch(a){
 case'tab':tab=D.t;render();break;
 case'day':vd=add(vd,+D.n);render();break;
 case'goto':vd=today();render();break;
 case'open':vd=D.d;tab='today';render();break;
 case'start':if(!t.value)return;if(pd(t.value).getDay()!==1){alert('Please choose a Monday.');t.value='';return}S.start=t.value;save();render();break;
 case'tick':{const x=LOG(vd);x[D.n]=x[D.n]||{};x[D.n].d=!x[D.n].d;save();render();break}
 case'set':{const x=LOG(vd);x[D.n]=x[D.n]||{};x[D.n].s=x[D.n].s||[];for(let i=0;i<=+D.k;i++)x[D.n].s[i]=x[D.n].s[i]||{};x[D.n].s[D.k][D.f]=t.value;save();break}
 case'hab':{const H=HAB(vd);H[D.k]=!H[D.k];save();render();break}
 case'habv':{const H=HAB(vd);H[D.k]=t.value;if(D.k==='wt'&&t.value)H.w=true;if(D.k==='st'&&+t.value>=+S.set.steps)H.s=true;save();if(D.k)render();break}
 case'runt':{const x=LOG(vd),k='run:'+D.id;x[k]=x[k]||{};x[k].t=t.value;save();break}
 case'rundone':{const x=LOG(vd),k='run:'+D.id;x[k]=x[k]||{};x[k].d=!x[k].d;save();render();break}
 case'timer':{const s=sess(vd).find(z=>z.id===D.id);if(s&&s.run)startTimer(s.run.segs,s.id);break}
 case'tpause':if(T){if(T.paused!=null){T.t0=Date.now()-T.paused;T.paused=null}else T.paused=el();tick()}break;
 case'tstop':tstop();break;
 case'repeat':{const f=info(vd);if(!f)return;if(f.w>=S.plan.weeks){alert('This is the last week, so there is no later week to shift.');return}if(confirm('Next week will repeat this week\'s run. Later run weeks move back by one week.')){S.rep.push(f.w+1);save();render()}break}
 case'chk':{S.chk[D.ws]=S.chk[D.ws]||{};S.chk[D.ws][D.k]=t.value;save();break}
 case'cfg':S.set[D.k]=t.type==='number'?(+t.value):t.value;save();break;
 case'fq':fq=t.value;break;
 case'fs':{
  const q=($('#fq')||{}).value||fq;fq=q;
  const mine=S.foods.filter(x=>!q||x.n.toLowerCase().includes(q.toLowerCase())).map(x=>Object.assign({src:'Mine'},x));
  if(D.src==='mine'){fRes=mine;fMsg=mine.length?'':'No saved foods yet.';render();break}
  if(!q){fMsg='Type something to search.';render();break}
  fMsg='Searching…';fRes=mine;render();
  try{const r=D.src==='usda'?await usda(q):await off(q);fRes=mine.concat(r);fMsg=r.length?'':'No results.'}catch(e){fMsg='Search failed. Are you online?'}
  render();break}
 case'fpick':fSel=fRes[+D.i];render();break;
 case'fadd':{const g=+($('#fg')||{}).value;if(!g||!fSel)return;
  (S.food[vd]=S.food[vd]||[]).push({n:fSel.n,g:g,k:fSel.k*g/100,p:fSel.p*g/100,f:fSel.f*g/100});
  if(!S.foods.some(x=>x.n===fSel.n))S.foods.push({n:fSel.n,k:fSel.k,p:fSel.p,f:fSel.f});
  fSel=null;save();render();break}
 case'fdel':S.food[vd].splice(+D.i,1);save();render();break;
 case'fcustom':{const n=$('#cn').value.trim();if(!n){alert('Enter a name');return}
  const x={n:n,k:+$('#ck').value||0,p:+$('#cp').value||0,f:+$('#cf').value||0};
  S.foods=S.foods.filter(y=>y.n!==n);S.foods.push(x);save();fSel=Object.assign({src:'Mine'},x);fRes=[fSel];render();break}
 case'scan':scan();break;
 case'scanx':scanStop();break;
 case'meas':{S.meas[D.cp]=S.meas[D.cp]||{};S.meas[D.cp][D.f]=t.value;save();break}
 case'photo':{const M=(S.meas[D.cp]=S.meas[D.cp]||{});M.ph=M.ph||[];for(const f of t.files)M.ph.push(await shrink(f));save();render();break}
 case'phdel':if(confirm('Delete this photo?')){S.meas[D.cp].ph.splice(+D.i,1);save();render()}break;
 case'ics':if(!S.plan||!S.start){alert('Import the plan and choose a start date first.');return}out('reminders.ics','text/calendar',makeIcs());break;
 case'backup':out('backup-'+today()+'.json','application/json',JSON.stringify(S));break;
 case'impplan':{try{const p=JSON.parse(await readFile(t.files[0]));if(!p.sessions||!p.schedule||!p.runs)throw 0;S.plan=p;save();alert('Plan imported.');render()}catch(e){alert('That file is not a valid plan file.')}break}
 case'restore':{try{const p=JSON.parse(await readFile(t.files[0]));if(!('log' in p))throw 0;if(!confirm('Replace everything on this phone with this backup?'))return;const d=DEF();S=Object.assign(d,p,{set:Object.assign(d.set,p.set||{})});save();alert('Backup restored.');render()}catch(e){alert('That file is not a valid backup.')}break}
 case'reset':if(confirm('Erase everything on this phone?')&&confirm('Really erase? Make a backup first if unsure.')){localStorage.removeItem(K);S=DEF();render()}break;
 }
}
document.addEventListener('click',e=>{
 const t=e.target.closest('[data-a]');if(!t)return;
 if(t.tagName==='INPUT'&&t.type!=='checkbox')return;
 if(t.tagName==='TEXTAREA'||t.tagName==='LABEL')return;
 act(t);
});
document.addEventListener('input',e=>{const t=e.target;if(!t.dataset||!t.dataset.a||t.dataset.ch||t.type==='checkbox')return;act(t)});
document.addEventListener('change',e=>{const t=e.target;if(t.dataset&&t.dataset.ch)act(t)});
render();
