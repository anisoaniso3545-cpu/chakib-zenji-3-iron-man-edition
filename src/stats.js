// Distances are in metres, time in simulation seconds, velocity in m/s.
// Store deltas since the last write, so reloading or pausing never replays
// earlier play. The game owns resets; the statistics survive a rebuilt city.
const storageKey='steel-man.stats.v1'
const counters=['flight','run','time','area','collapses','cars','lights','defeats','incidents']
const records=['speed','altitude','longest']
const empty=()=>({flight:0,run:0,time:0,speed:0,altitude:0,longest:0,area:0,collapses:0,cars:0,lights:0,defeats:0,incidents:0})
const value=n=>Number.isFinite(n)&&n>=0&&n<1e14?n:0
function combine(a,b){
  const out=empty()
  for(const name of counters)out[name]=value(a?.[name])+b[name]
  for(const name of records)out[name]=Math.max(value(a?.[name]),b[name])
  return out
}

export function createStats({pos,vel,city,actions,blocks,enabled=true,storage,click}){
  let store=null
  if(enabled){
    try{store=storage===undefined?globalThis.localStorage:storage}catch{}
  }
  let saved=empty(),pending=empty(),dirty=false,untilWrite=15
  const session=empty(),world=empty()
  let x=pos.x,y=pos.y,z=pos.z,streak=0,untilSample=0

  function load(){
    if(!store)return
    let data
    try{data=store.getItem(storageKey)}catch{store=null;return}
    try{saved=combine(JSON.parse(data),empty())}catch{saved=empty()}
  }
  load()
  function add(name,n){
    if(n>0){session[name]+=n;pending[name]+=n;dirty=true}
  }
  function peak(name,n){
    if(n>session[name]){session[name]=pending[name]=n;dirty=true}
  }
  function track(name,raw,baseline,source=name){
    const current=value(raw)
    if(!baseline)add(name,current>=world[source]?current-world[source]:current)
    world[source]=current
  }
  function sample(baseline=false){
    // Avoid allocating full enemy and wreck snapshots on every render.
    const building=blocks.stats
    const patrol=actions.incidents.active?actions.incidents.stats():null
    track('area',building?.area,baseline)
    track('area',city.bridgeStats?.area,baseline,'deck')
    track('collapses',building?.collapses,baseline)
    track('cars',city.wreckStats.total,baseline)
    track('lights',city.postStats.fallen,baseline)
    track('defeats',patrol?.kills,baseline)
    track('incidents',patrol?.clears,baseline)
    untilSample=.25
  }
  function anchor(){
    if(x!==pos.x||y!==pos.y||z!==pos.z)streak=0
    x=pos.x;y=pos.y;z=pos.z
    sample(true)
  }
  anchor()

  function save(){
    untilWrite=15
    if(!dirty||!store)return
    // Merge the latest browser totals, including other open game tabs.
    load()
    if(!store)return
    const next=combine(saved,pending)
    try{
      store.setItem(storageKey,JSON.stringify(next))
      saved=next;pending=empty();dirty=false
    }catch{store=null}
  }
  function flush(){
    sample()
    save()
  }
  function read(scope='session'){
    sample()
    if(scope==='session')return {...session}
    load()
    return combine(saved,pending)
  }
  function update(dt,flying,landed,transport){
    if(transport){x+=transport.x;y+=transport.y;z+=transport.z}
    const dx=pos.x-x,dy=pos.y-y,dz=pos.z-z
    x=pos.x;y=pos.y;z=pos.z
    if(!(dt>0&&dt<=.25))return
    untilSample-=dt
    if(untilSample<=0)sample()
    if(actions.dead){streak=0;return}
    add('time',dt)
    // Reject discontinuities even if a future respawn forgets to call
    // anchor(). The fastest current dash is 167 m/s. Ignore camera bob,
    // height adjustments at the curb and coasting noise in a steady hover.
    const gap=Math.sqrt(dx*dx+dy*dy+dz*dz)
    if(gap<=dt*220+.2){
      if(flying){
        peak('altitude',Math.max(0,y+5))
        if(gap>dt*.15){
          add('flight',gap)
          streak+=gap
          peak('longest',streak)
          peak('speed',Math.min(vel.length(),gap/dt))
        }
      }else if(landed){
        streak=0
        const ground=Math.sqrt(dx*dx+dz*dz)
        if(ground>dt*.15)add('run',ground)
      }
    }else streak=0
    untilWrite-=dt
    if(untilWrite<=0)save()
  }
  const api={update,anchor,flush,read,get persistent(){return !!store},get open(){return !!panel?.open}}
  const panel=globalThis.document?.getElementById('statistics')
  if(panel){
    bindStats(panel,api,click)
    addEventListener('pagehide',flush)
    document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()})
  }
  return api
}

const whole=new Intl.NumberFormat('en-US',{maximumFractionDigits:0})
const km=new Intl.NumberFormat('en-US',{minimumFractionDigits:3,maximumFractionDigits:3})
function clock(seconds){
  return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,Math.floor(seconds)%60]
    .map(n=>String(n).padStart(2,'0')).join(':')
}
export const milestones=[
  ['First sortie','flight',1500,'1.5 km in flight'],
  ['Street runner','run',500,'500 m on foot'],
  ['High ceiling','altitude',300,'300 m altitude'],
  ['On patrol','incidents',2,'2 incidents resolved'],
  ['Demolition','collapses',3,'3 buildings down']
]
function bindStats(panel,stats,click){
  const by=id=>document.getElementById(id)
  const trigger=by('stats'),total=by('statsTotal'),session=by('statsSession')
  function show(all){
    const data=stats.read(all?'total':'session')
    total.disabled=!stats.persistent
    if(total.disabled&&all)return show(false)
    total.setAttribute('aria-pressed',String(all))
    session.setAttribute('aria-pressed',String(!all))
    by('statsStorage').textContent=stats.persistent?'Saved in this browser':'Session only'
    for(const el of panel.querySelectorAll('[data-metric]')){
      const key=el.dataset.metric,n=data[key]
      el.textContent=key==='time'?clock(n):
        ['flight','run','longest'].includes(key)?km.format(n/1000):
        whole.format(key==='speed'?n*3.6:n)
    }
    const goals=by('milestones')
    if(goals)goals.replaceChildren(...milestones.map(([title,key,limit,hint])=>{
      const row=document.createElement('div'),pct=Math.min(100,Math.floor(data[key]/limit*100))
      row.style.setProperty('--score',pct+'%')
      row.classList.toggle('earned',pct===100)
      row.textContent=title+'  '+pct+'%'
      const note=document.createElement('small')
      note.textContent=hint
      row.append(note)
      return row
    }))
    const distance=data.flight+data.run
    const chart=by('distanceSplit')
    chart.style.setProperty('--air',distance?(data.flight*100/distance)+'%':'0%')
    chart.classList.toggle('empty',!distance)
  }
  trigger.onclick=()=>{
    if(panel.open||!['home','pause'].includes(document.body.dataset.mode))return
    click?.()
    stats.flush()
    show(document.body.dataset.mode==='home'&&stats.persistent)
    panel.showModal()
    panel.scrollTop=0
  }
  total.onclick=()=>show(true)
  session.onclick=()=>show(false)
  by('statsClose').onclick=()=>panel.close()
  panel.addEventListener('click',e=>{
    if(e.target!==panel)return
    const r=panel.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)panel.close()
  })
}
