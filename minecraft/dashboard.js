'use strict'
if(location.protocol==='http:') location.replace('https://touou.org/minecraft/')
// Clear the previous dashboard's persistent activity cache on upgrade.
try{localStorage.removeItem('mc.stats')}catch{}
const $=s=>document.querySelector(s)
const el=(tag,txt,cls)=>{const a=document.createElement(tag);if(txt!=null)a.textContent=txt;if(cls)a.className=cls;return a}
let data,sort='play',direction=-1,selected,failed=false,busy=false
const time=()=>Math.floor(Date.now()/1000)
const short=s=>Math.floor(s/3600)+'h '+String(Math.floor(s/60)%60).padStart(2,'0')+'m'
const exact=s=>short(s)+' '+Math.floor(s%60)+'s'
const date=(s,full=false)=>new Date(s*1000).toLocaleString(undefined,{month:'short',day:'numeric',year:full?'numeric':undefined,hour:'2-digit',minute:'2-digit'})
const stale=()=>data.start && time()-data.updated>165
const active=p=>Boolean(data.start&&!stale()&&p.since)
function avatar(name){
 const a=el('canvas',null,'avatar');a.width=a.height=8;a.setAttribute('aria-hidden','true')
 const c=a.getContext('2d')
 const pixels=data.players.find(p=>p.name===name)?.head
 if(typeof pixels==='string' && /^[a-f0-9]{384}$/.test(pixels)){
  for(let i=0;i<64;i++){
   c.fillStyle='#'+pixels.slice(i*6,i*6+6)
   c.fillRect(i%8,Math.floor(i/8),1,1)
  }
  return a
 }
 // Keep a local placeholder if a skin is missing or still being refreshed.
 let h=0;for(let ch of name)h=(h*31+ch.charCodeAt(0))>>>0
 const pal=['#','hsl('+h%360+' 32% 26%)','hsl('+h%360+' 41% 43%)',['#efbe99','#edb693','#d79871','#af7656'][h%4],'#fffbef','hsl('+(h+126)%360+' 58% 40%)','#945844','#241a2d']
 const lines=['11122211','12111221',['11213111','11111311','13311111'][h%3],'13333331','14533541','33366333','13333331','22111122']
 lines.forEach((s,y)=>[...s].forEach((v,x)=>{c.fillStyle=pal[v];c.fillRect(x,y,1,1)}));return a
}
function current(p){
 const extra=active(p)?Math.max(0,time()-p.seen):0
 return {...p,play:p.play+extra,streak:p.streak+extra,best:Math.max(p.best,p.streak+extra),seen:active(p)?time():p.seen}
}
function profile(name){
 const raw=data.players.find(p=>p.name===name);if(!raw)return
 selected=name;const p=current(raw),h=el('h2'),list=el('dl')
 h.append(avatar(name),name)
 for(const [key,val] of [['Playtime',exact(p.play)],['Joins',p.joins],['Deaths',p.deaths],['Current streak',exact(p.streak)],['Best streak',exact(p.best)],active(p)?['Online for',exact(time()-p.since)]:['Last seen',date(p.seen,true)]]){
  list.append(el('dt',key),el('dd',val))
 }
 const bars=el('div',null,'history')
 const sessions=[]
 let start=null
 for(const e of data.events){
  if(e.kind==='join'&&e.name===name) start=e.at
  if(start!==null&&((e.name===name&&e.kind==='leave')||e.kind==='stop'||e.kind==='start')){
   if(e.kind!=='start')sessions.push([start,e.at])
   start=null
  }
 }
 if(start!==null&&active(p))sessions.push([start,time()])
 daysChart(bars,(a,b)=>sessions.reduce((sum,[s,t])=>sum+Math.max(0,Math.min(t,b)-Math.max(s,a)),0),true)
 $('#profile').replaceChildren(h,list,el('p','Recorded playtime · 7 days','hint'),bars,el('p','Recent activity','hint'))
 activity($('#profile'),data.events.filter(e=>e.name===name).slice(-4))
 if(!$('dialog').open)$('dialog').showModal()
}
$('#close').onclick=()=>$('dialog').close()
$('dialog').onclose=()=>{selected=null}
$('dialog').onclick=e=>{if(e.target===$('dialog')&&!e.target.matches(':hover'))e.target.close()}
function activity(target,events){
 if(!events.length)target.append(el('p','No recorded events yet.','hint'))
 for(const e of events.slice().reverse()){
  const line=el('div',null,'event')
  const labels={start:'Server started',stop:'Server stopped · '+short(+e.detail),death:e.detail,join:e.name+' joined',leave:e.name+' left'}
  line.append(el('i',({join:'+',leave:'−',death:'†'})[e.kind]||'✦'),el('span',labels[e.kind]),el('time',date(e.at)));target.append(line)
 }
}
// Fetch the log independently of the seven-day charts. Keep existing rows on refresh.
const endpoint='https://mc-api.touou.org/minecraft'
const log=$('#events')
let view
function events(reset=false){
 const kind=$('#filter').value
 if(reset||!view||view.kind!==kind){
  view={kind,latest:0,oldest:null,revision:-1,more:true,loading:false}
  log.replaceChildren()
  log.scrollTop=0
 }
 if(!view.loading&&view.revision!==data.revision)loadPage(view,view.oldest!==null)
}
async function loadPage(v,newer=false){
 if(v!==view||v.loading||(!newer&&!v.more))return
 v.loading=true
 const revision=data.revision
 const params=new URLSearchParams({history:'1',kind:v.kind})
 if(newer)params.set('after',v.latest)
 else if(v.oldest!==null)params.set('before',v.oldest)
 try{
  const res=await fetch(endpoint+'?'+params,{signal:AbortSignal.timeout(9000),credentials:'omit'})
  if(!res.ok)throw Error()
  const page=await res.json()
  if(v!==view)return
  const rows=page.events
  log.querySelector('.retry')?.remove()
  if(rows.length){
   log.querySelector('.hint')?.remove()
   const fragment=document.createDocumentFragment()
   activity(fragment,newer?rows:rows.slice().reverse())
   if(newer){
    const height=log.scrollHeight,top=log.scrollTop
    log.prepend(fragment)
    if(top>0)log.scrollTop=top+log.scrollHeight-height
    v.latest=rows.at(-1).id
   }else{
    log.append(fragment)
    if(v.oldest===null)v.latest=rows[0].id
    v.oldest=rows.at(-1).id
   }
  }else if(!log.childElementCount)log.append(el('p','No recorded events yet.','hint'))
  if(!newer)v.more=page.more
  if(v.oldest===null||!params.has('before'))v.revision=revision
  v.loading=false
  if(newer&&page.more)return loadPage(v,true)
  if(data.revision!==v.revision)return events()
  if(v.more&&log.scrollHeight-log.scrollTop-log.clientHeight<130)return loadPage(v)
 }catch{
  v.loading=false
  if(v!==view)return
  log.querySelector('.retry')?.remove()
  const retry=el('button','Load events again','retry')
  retry.onclick=()=>loadPage(v,newer)
  log.append(retry)
 }
}
log.addEventListener('scroll',()=>{
 if(view?.more&&!log.querySelector('.retry')&&log.scrollHeight-log.scrollTop-log.clientHeight<130)loadPage(view)
},{passive:true})
$('#filter').onchange=()=>{if(data)events(true)}

function chart(){
 const target=$('#chart');target.replaceChildren()
 daysChart(target,(a,b)=>data.events.filter(e=>e.kind==='join'&&e.at>=a&&e.at<b).length,false)
}
function daysChart(target,value,play){
 const days=Array.from({length:7},(_,i)=>{const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-6+i);const next=new Date(d);next.setDate(d.getDate()+1);return {d,n:value(d.getTime()/1000,next.getTime()/1000)}})
 const max=Math.max(1,...days.map(d=>d.n))
 for(const {d,n} of days){
  const day=el('div',null,'day'),bar=el('div');bar.style.height=n/max*100+'px'
  day.title=d.toLocaleDateString()+' · '+(play?exact(n):n+' joins');day.append(play?(n/3600).toFixed(1)+'h':String(n),bar,d.toLocaleDateString('en',{weekday:'short'}));target.append(day)
 }
}
const buttons=document.querySelectorAll('[data-sort]')
buttons.forEach(b=>b.onclick=()=>{
 const key=b.dataset.sort
 direction=key===sort?-direction:key==='name'?1:-1;sort=key
 if(data)render()
})
function render(){
 const list=data.players.map(current)
 const online=list.filter(active).sort((a,b)=>a.name.localeCompare(b.name))
 const status=$('#state')
 status.textContent=stale()?'Status unknown':data.start?'Online':'Offline'
 status.classList.toggle('active',!!data.start&&!stale())
 $('#version').textContent='Java '+data.version
 $('#uptime').textContent=data.start&&!stale()?'Up '+short(time()-data.start):''
 $('#sync').textContent=failed?'Saved data':'Updated '+date(data.updated)
 $('#notice').hidden=!failed&&!stale()
 $('#notice').textContent=failed?'Connection lost. Showing the last saved statistics.':"The server hasn’t checked in recently. Live times are paused."
 $('#online').replaceChildren(...online.map(p=>{const b=el('button',p.name+' · '+short(time()-p.since));b.onclick=()=>profile(p.name);return b}))
 $('#count').replaceChildren(stale()?'—':String(online.length),el('em',' / '+data.capacity))
 const total=k=>list.reduce((s,p)=>s+p[k],0)
 $('#play').textContent=short(total('play'));$('#joins').textContent=total('joins');$('#deaths').textContent=total('deaths')
 const ranks=new Map([...list].sort((a,b)=>b.play-a.play||a.name.localeCompare(b.name)).map((p,i)=>[p.name,i+1]))
 list.sort((a,b)=>direction*(sort==='name'?a.name.localeCompare(b.name):a[sort]-b[sort])||a.name.localeCompare(b.name))
 buttons.forEach(b=>{if(sort===b.dataset.sort)b.parentElement.setAttribute('aria-sort',direction===1?'ascending':'descending');else b.parentElement.removeAttribute('aria-sort')})
 const body=$('tbody'),focus=document.activeElement?.dataset.player
 body.replaceChildren()
 for(const p of list){
  const row=el('tr'),cell=el('td'),b=el('button',null,'who'+(active(p)?' active':''))
  b.append(avatar(p.name),p.name);b.dataset.player=p.name;cell.append(b)
  row.onclick=()=>profile(p.name)
  row.append(el('td',ranks.get(p.name)),cell,...[short(p.play),p.joins,p.deaths,short(p.streak),short(p.best),active(p)?'Online':date(p.seen)].map(v=>el('td',v)))
  body.append(row);if(focus===p.name)b.focus({preventScroll:true})
 }
 if(selected)profile(selected)
 events();chart()
}
async function load(){
 if(busy||document.hidden)return
 busy=true;$('#refresh').disabled=true
 try{
  const res=await fetch(endpoint+(data?'?revision='+data.revision:''),{signal:AbortSignal.timeout(9000),credentials:'omit'})
  if(!res.ok)throw Error()
  const next=await res.json()
  if(data&&next.revision===data.revision&&!next.events)next.events=data.events
  if(!Array.isArray(next.players)||!Array.isArray(next.events))throw Error()
  data=next;failed=false
 }catch{failed=true}
 finally{busy=false;$('#refresh').disabled=false}
 if(data)render()
 else{$('#notice').hidden=false;$('#notice').textContent='Statistics are temporarily unavailable. Use the refresh button to try again.';$('#sync').textContent='Unavailable';$('#state').textContent='Unknown'}
}
$('#refresh').onclick=load;document.addEventListener('visibilitychange',load)
setInterval(load,30000);load()
