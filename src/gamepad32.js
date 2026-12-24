// Read one controller per rendered frame. Never integrate input again for
// physics substeps or let a held button change meaning across a menu boundary.
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v))
const bit=n=>1<<n
const buttons=['Space','KeyC','KeyJ','KeyK',null,'ShiftLeft','beam','pulse',null,'KeyP','AltLeft','Tab','Digit1','Digit3','Digit4','Digit2','KeyW','KeyS','KeyA','KeyD']
const shifted=['KeyV','KeyE','KeyL','KeyT',null,'ShiftLeft','KeyU','KeyB',null,'KeyP','KeyZ','KeyF','Digit5','KeyQ','KeyX','Digit6']
const travel=['KeyI','KeyG','KeyN','KeyO']
const ps=['×','○','□','△','L1','R1','L2','R2','Create','Options','L3','R3']
const xbox=['A','B','X','Y','LB','RB','LT','RT','View','Menu','LS','RS']
const caps=(family,label)=>family==='ps'?(label==='DualShock 4'?ps.map((x,i)=>i===8?'Share':x):ps):xbox

export function padGuide32(family='xbox',label=''){
 const [a,b,x,y,l,r,lt,rt,back,start,ls,rs]=caps(family,label)
 return [
  ['Left / right stick','Move / steer and aim'],
  [a+' / '+b,'Lift off, climb or kick off a wall / descend and land'],
  [r+' / '+ls,'Hold to sprint or boost / hold to drift'],
  ['Forward + '+r,'Launch from the tower runway'],
  [rt+' / '+lt,'Palm fire / twin beams'],
  ['↑  →  ↓  ←','Chest beam / salvo / hold for fire jets / solar sweep'],
  [l+' + ↑  →  ↓  ←','Shield / hold to tether / shock wave / fracture'],
  [x+' / '+y+' / '+rs,'Strike / guard or parry / focus target'],
  [l+' + '+x+' / '+l+' + '+y,'Dodge / lift or throw a car'],
  [l+' + '+b,'Dive slam or drop car'],
  [l+' + '+a,'Flip, steer sideways to corkscrew or pull back on foot to vault'],
  [l+' + '+lt+' / '+l+' + '+rt,'Vertical loop / air dash'],
  [l+' + '+ls+' / '+l+' + '+rs,'Reverse / toggle flight'],
  ['Double flick ← / →','Barrel roll in flight with the left stick'],
  [back+' + ↑ / ↓','Return to tower / visit Northstar Pier'],
  [back+' + ← / →','Lighting / weather'],
  [x+' / '+y+' at rides','Choose the next ride / board or exit'],
  [start+' / '+back,'Pause or resume / flight manual'],
  [a+' / '+b,'Select / back in menus. Use the right stick to scroll.'],
  [l+' / '+r,'Previous / next suit or settings tab'],
  [x+' / '+y+' at home','Hangar / replay assembly. Rotate with the right stick.']
 ]
}

// A browser's "standard" remap already accounts for USB vs Bluetooth.
// Only translate HID order for controllers reporting an empty mapping.
const ds4=[1,2,0,3,4,5,6,7,8,9,10,11]
const xinput=[0,1,2,3,4,5,-1,-1,6,7,8,9]
const xboxBT=[0,1,3,4,6,7,-1,-1,10,11,13,14]
export function padProfile32(p){
 const id=p.id||'',n=p.axes.length,m=p.buttons.length
 const sony=/054c|dualsense|dualshock|playstation|^wireless controller/i.test(id)
 const microsoft=/045e|xbox|xinput|microsoft/i.test(id)
 const family=sony?'ps':microsoft?'xbox':'generic'
 const label=sony?(/0ce6|0df2|DualSense|PS5/i.test(id)?'DualSense':/05c4|09cc|0ba0|DualShock|PS4/i.test(id)?'DualShock 4':'PlayStation'):
   microsoft?(/360/i.test(id)?'Xbox 360':/series/i.test(id)?'Xbox Series':/xbox one/i.test(id)?'Xbox One':'Xbox'):'Gamepad'
 let map=null,rx=2,ry=3,layout='standard'
 if(p.mapping!=='standard'){
   if(sony&&m>=12&&n>=6){layout='sony';map=ds4;ry=5}
   else if(microsoft&&n>=6&&m>=15&&(m<17||n>=9||/bluetooth/i.test(id))){layout='bluetooth';map=xboxBT}
   else if(microsoft&&m>=10&&m<15&&n>=5){
     layout=n>=6&&n<9?'split':'combined';map=xinput;rx=3;ry=4
   }
 }
 return {id,family,label,layout,map,rx,ry}
}
function down(p,i,held=false){
 const b=p.buttons[i]
 return !!b&&(b.pressed||b.value>(held ? .22 : .38))
}
function readButtons(p,profile,prev){
 const {map,layout}=profile,a=p.axes
 let bits=0
 for(let i=0;i<(map?12:16);i++)if(down(p,map?map[i]:i,!!(prev&bit(i))))bits|=bit(i)
 if(!map)return bits
 if(layout==='combined'){
   if(a[2]>.18)bits|=bit(6)
   if(a[2]<-.18)bits|=bit(7)
 }else{
   // Signed trigger axes on raw HID, resting at -1. Ignore the initial
   // unreported state (0) until the first input on the device.
   if(a[layout==='sony'?3:layout==='split'?2:5]>.08)bits|=bit(6)
   if(a[layout==='sony'?4:layout==='split'?5:4]>.08)bits|=bit(7)
 }
 if(a.length>=10){
   // DirectInput POV hat, clockwise N, NE, E ... NW. Neutral is out of range.
   const h=Math.round((a[9]+1)*3.5)
   if(h>=0&&h<8&&Math.abs((a[9]+1)*3.5-h)<.12){
     bits|=[1,9,8,10,2,6,4,5][h]<<12
   }
 }else if(a.length>=8){
   if(a[7]<-.5)bits|=bit(12)
   if(a[7]>.5)bits|=bit(13)
   if(a[6]<-.5)bits|=bit(14)
   if(a[6]>.5)bits|=bit(15)
 }else if(map===xinput&&p.buttons.length>=14){
   for(let i=0;i<4;i++)if(down(p,i+10))bits|=bit(i+12)
 }else if(layout==='sony'&&p.buttons.length>=18){
   for(let i=0;i<4;i++)if(down(p,i+14))bits|=bit(i+12)
 }
 return bits
}

function stick(a,i,j,zone,out,aim){
 const x=a[i]||0,y=a[j]||0,r=Math.sqrt(x*x+y*y)
 if(r<=zone||!Number.isFinite(r)){out.x=out.y=0;return}
 const q=(Math.min(1,r)-zone)/(1-zone)
 const gain=(aim?q*(.34+.66*q):q)/r
 // Snap the left stick close to the cardinal axes so a small amount of
 // lateral drift can't cancel the assisted launch or turn a flip into a roll.
 out.x=!aim&&Math.abs(x)<.16*Math.abs(y)?0:x*gain
 out.y=!aim&&Math.abs(y)<.16*Math.abs(x)?0:y*gain
}
const hudKeys=['LMB','RMB','1','2','3','4','5','6','Q','X']
// The manual recreates its text nodes when a tab, trick or practice state
// changes. Relabel only those nodes, keeping the original keyboard text for
// instant restoration. Never change which trick is selected or pinned.
function manualPrompts(doc,keys,replace,original){
 const [a,b,x,y,l,r,lt,rt,back,start,ls,rs]=keys
 const labels={Space:a,C:b,Shift:r,Alt:ls,LMB:rt,RMB:lt,Tab:rs,H:back,
  W:'stick ↑',S:'stick ↓',A:'stick ←',D:'stick →',U:l+'+'+lt,V:l+'+'+a,Z:l+'+'+ls,
  F:l+'+'+rs,B:l+'+'+rt,J:x,K:y,L:l+'+'+x,E:l+'+'+b,T:l+'+'+y,Q:l+'↓',X:l+'←',
  N:back+'+←',O:back+'+→','W A S D':'Left stick','Mouse / ↑ ↓ ← →':'Right stick',
  'C / Left Ctrl':b,'I / Home':back+'+↑','W + Shift':'↑ + '+r,
  '2 / RMB':'→ / '+lt,'1 / 2':'↑ / →','5':l+'↑','6':l+'→'}
 const dir={A:'←',D:'→',W:'↑',S:'↓'}
 const describe=s=>s.replace(/\b(Shift|Space|Alt|Tab|LMB|RMB|[A-Z])\b/g,k=>labels[k]||k)
   .replace(', the arrows or the mouse',' or use the right stick')
   .replace('the direction keys','the left stick').replace('movement keys','the left stick')
   .replace('both keys','both controls').replace(/double-tap stick ← or stick →/g,'flick the left stick twice to either side')
 const keycap=s=>dir[s]||labels[s]||s.replace(/\b[A-Z]+\b/g,k=>dir[k]||labels[k]||k)
 const overrides={
  'LMB / RMB':[rt+' / '+lt,rt+' fires palm pulses. Hold '+lt+' for twin beams.'],
  '3 / 4':['↓ / ←','Hold ↓ for fire jets or tap ← for Solar sweep. Hold '+r+' to boost while firing.'],
  'Esc / P':[start,'Pause and resume flight. Press '+b+' to close an open panel.'],
  R:[start,'Choose Restore city in the pause menu or press '+a+' to retry a failed patrol.'],
  M:['Audio','Use Mute all in Settings.'],
  F3:['Graphics','Use FPS counter in Settings.'],
  '1 – 9':[l+' / '+r,'Preview the previous or next suit.'],
  Drag:['Right stick','Rotate the suit on the platform. Press '+rt+' to inspect it.'],
  Y:[y,'Replay the suit assembly.']
 }
 return ()=>{
   doc.querySelectorAll('#trickList kbd,#coach kbd').forEach(el=>replace(el,keycap))
   doc.querySelectorAll('#method,#tip,#coach span').forEach(el=>replace(el,describe))
   doc.querySelectorAll('#reference kbd').forEach(el=>{
     const desc=el.nextElementSibling
     if(!desc)return
     const key=original(el)
     const override=key==='G'?(original(desc).startsWith('Northstar')?
       [back+'+↓','Northstar Pier. Press '+x+' to select a ride at the gate and '+y+' to board or exit. Use the right stick to look around.']:
       [x,'Open the hangar to preview suits. Press '+b+' to return to the menu.']):
       key==='← / →'?[key,'Browse suits in the hangar. Press '+a+' to equip.']:overrides[key]
     replace(el,override?()=>override[0]:keycap)
     replace(desc,override?()=>override[1]:describe)
   })
 }
}
function padUI(doc){
 let observer,manual
 const style=doc.createElement('style')
 style.textContent=[
  'body[data-input=gamepad] :is(#menu,dialog,#ko) :focus,body[data-input=gamepad] label:has(input:focus){outline:3px solid #ffca66!important;outline-offset:3px;box-shadow:0 0 0 3px #102535,0 0 21px #ffcd5255!important}',
  'body[data-input=gamepad] .equip span[data-pad-label]{font-size:0}',
  'body[data-input=gamepad] .equip span[data-pad-label]::after{content:attr(data-pad-label);font:700 clamp(9px,.86vw,14px)/1 Type,"Segoe UI Symbol",sans-serif;letter-spacing:0;white-space:nowrap}',
  'body[data-input=gamepad] #hints span{white-space:nowrap}',
  'body[data-input=gamepad] #reference kbd{white-space:normal;overflow-wrap:anywhere}',
  'body[data-input=gamepad] :is(#trickList,#reference,#coach,#help,#ride) kbd,body[data-input=gamepad] #hints span{font-family:Type,"Segoe UI Symbol",sans-serif}'
 ].join('\n')
 doc.head.append(style)
 const equip=doc.querySelector('#bottom .equip')
 const originals=new Map()
 const original=el=>originals.get(el.firstChild)??el.textContent
 function set(el,key){
   const text=el?.firstChild
   if(text?.nodeType!==3)return
   const raw=original(el),value=typeof key==='function'?key(raw):key
   if(text.data===value)return
   originals.set(text,raw)
   text.data=value
 }
 return profile=>{
   observer?.disconnect();manual?.disconnect()
   for(const [node,text] of originals)if(node.isConnected)node.data=text
   originals.clear()
   if(!profile){
     delete doc.body.dataset.pad
     doc.body.dataset.input='keyboard'
     return
   }
   const keys=caps(profile.family,profile.label)
   const [a,,x,y,l,r,lt,rt,back,,,rs]=keys
   doc.body.dataset.input='gamepad'
   doc.body.dataset.pad=profile.family
   const prompts=[a,r,l+'+'+lt,l+'+'+a,back,x,y,l+'+'+x,rs,back]
   doc.querySelectorAll('#hints > div > span').forEach((el,i)=>set(el,prompts[i]))
   for(const [sel,key] of [['#help kbd',back],['#gallery kbd',x],['#equipArmor kbd',a],['#ko kbd',a],['#ride > kbd',y],['#rideChoice kbd',x]])set(doc.querySelector(sel),key)
   if(typeof MutationObserver!=='undefined'){
     const relabel=manualPrompts(doc,keys,set,original)
     const update=()=>{
       for(const node of originals.keys())if(!node.isConnected)originals.delete(node)
       relabel()
     }
     update()
     manual=new MutationObserver(update)
     for(const el of doc.querySelectorAll('#reference,#method,#tip,#coach')){
       manual.observe(el,{childList:true,subtree:true})
     }
   }
   // Keep the original text used by cooldown timers. Only label a ready skill.
   if(equip&&typeof MutationObserver!=='undefined'){
     const labels=[rt,lt,'↑','→','↓','←',l+'↑',l+'→',l+'↓',l+'←']
     const items=[...equip.querySelectorAll('div > span')]
     function refresh(){
       items.forEach((el,i)=>{
         if(el.textContent===hudKeys[i]){
           if(el.dataset.padLabel!==labels[i])el.dataset.padLabel=labels[i]
         }else if(el.dataset.padLabel)delete el.dataset.padLabel
       })
     }
     refresh()
     observer=new MutationObserver(refresh)
     observer.observe(equip,{subtree:true,childList:true,characterData:true})
   }
 }
}

const anchor=el=>el.type==='checkbox'?(el.closest('label')||el):el
function controls(scope){
 if(!scope)return []
 return [...scope.querySelectorAll('button,a[href],input,select,[role=switch],[role=button]')].filter(el=>{
   if(el.disabled||el.closest('[hidden],[inert],[aria-hidden=true]')||el.getAttribute('aria-disabled')==='true')return false
   const box=anchor(el)
   return box.getClientRects().length&&getComputedStyle(box).visibility!=='hidden'
 })
}
function focus(el){
 el?.focus({preventScroll:true})
 if(el)anchor(el).scrollIntoView?.({block:'nearest',inline:'nearest'})
}
function adjust(el,sign){
 if(el.type==='range'){
    const n=(+el.max- +el.min)/(+el.step||1)
    const steps=Math.max(1,Math.round(n/40))
    if(el.step==='any')el.value=Number(el.value)+sign*(+el.max- +el.min)/40
    else sign>0?el.stepUp(steps):el.stepDown(steps)
 }else if(el.tagName==='SELECT'){
    el.selectedIndex=clamp(el.selectedIndex+sign,0,el.options.length-1)
 }else return false
 el.dispatchEvent(new Event('input',{bubbles:true}))
 el.dispatchEvent(new Event('change',{bubbles:true}))
 return true
}
// Directional focus follows the visible layout, including wrapped tool rows
// and off-screen controls in a scrollable settings panel.
function navigate(nodes,current,d,settings){
 if(!current||!nodes.length)return
 const vertical=d===12||d===13,sign=d===12||d===14?-1:1
 if(!vertical&&adjust(current,sign))return
 if(settings){
   // Settings scroll inside a fixed header and footer. Move through fields
   // in document order so both columns are reachable while ←/→ edit values.
   const row=el=>el.closest('.s-tabs,.s-presets,.s-bottom,#s-layout')||el
   const group=row(current)
   if(vertical){
     let i=nodes.indexOf(current)
     for(let k=0;k<nodes.length;k++){
       i=(i+sign+nodes.length)%nodes.length
       const next=row(nodes[i])
       if(next!==group){
         focus(next.querySelector?.('[aria-selected=true],[aria-pressed=true]')||nodes[i])
         return
       }
     }
   }else if(current.type!=='checkbox'){
     const siblings=nodes.filter(el=>row(el)===group)
     focus(siblings[(siblings.indexOf(current)+sign+siblings.length)%siblings.length])
     return
   }
 }
 const axis=vertical?'y':'x',cross=vertical?'x':'y',size=vertical?'height':'width',span=vertical?'width':'height'
 const from=anchor(current).getBoundingClientRect()
 let best,score=Infinity
 for(const el of nodes){
   if(el===current)continue
   const box=anchor(el).getBoundingClientRect()
   const along=sign*(box[axis]-from[axis]+(box[size]-from[size])*.5)
   if(along<=3)continue
   const drift=Math.abs(box[cross]-from[cross]+(box[span]-from[span])*.5)
   const gap=Math.max(0,drift-(box[span]+from[span])*.5)
   const weight=along+drift*.36+gap*2
   if(weight<score){score=weight;best=el}
 }
 // Ensure even controls without a clear geometric neighbour are reachable.
 if(!best&&vertical)best=nodes[(nodes.indexOf(current)+sign+nodes.length)%nodes.length]
 focus(best)
}
function scroll(scope,amount){
 const el=[...scope.querySelectorAll('#reference,.sheet,section,div'),scope].find(e=>
   e.scrollHeight>e.clientHeight+1&&/auto|scroll/.test(getComputedStyle(e).overflowY))
 if(el)el.scrollTop+=amount
}
function panelInput(doc,key,rotate,ctx,pressed,held,dt,right,repeat){
 const by=id=>doc.getElementById(id)
 const modal=typeof ctx==='object'
 const scope=modal?ctx:by(ctx==='ko'?'ko':'menu')
 const hit=i=>pressed&bit(i)
 const click=id=>by(id)?.click()
 if(modal){
   if(hit(1)||hit(9)||(ctx.id==='guide'&&hit(8))){
     const close=by(({settings32:'closeSettings',guide:'dismiss',statistics:'statsClose'})[ctx.id])
     if(close)close.click()
     else if(ctx.dispatchEvent(new Event('cancel',{cancelable:true})))ctx.close()
     return
   }
   if(right.y)scroll(scope,right.y*dt*860)
   if(hit(4)||hit(5)){
     const tabs=controls(scope).filter(el=>el.getAttribute('role')==='tab'&&el.parentElement.id!=='trickList')
     if(tabs.length){
       const i=tabs.findIndex(el=>el.getAttribute('aria-selected')==='true')
       const selected=tabs[(i+tabs.length+(hit(5)?1:-1))%tabs.length]
       selected.click();focus(selected)
     }
     return
   }
 }else{
   if(hit(9)||ctx==='pause'&&hit(1)){if(ctx!=='home')key('KeyP');else click('start');return}
   if(ctx==='ko'){if(hit(0))click('retry');else if(hit(1))key('KeyP');return}
   if(hit(8)){click('help');return}
   if(ctx==='home'||ctx==='overview'){
     if(right.x)rotate(right.x*dt*3.4)
     if(hit(2)||ctx==='overview'&&hit(1)){click('gallery');return}
     if(hit(3)){click('assemble');return}
     if(hit(7)||ctx==='home'&&hit(1)&&doc.body.classList.contains('inspecting')){click('zoom');return}
     if(hit(4)||hit(5)){click(hit(5)?'next':'prev');return}
     if(ctx==='overview'&&hit(0)){click('equipArmor');return}
   }
 }
 const horizontal=Math.abs(repeat.x)>Math.abs(repeat.y)
 const dir=held&bit(12)?12:held&bit(13)?13:held&bit(14)?14:held&bit(15)?15:
   Math.max(Math.abs(repeat.x),Math.abs(repeat.y))<.45?0:horizontal?(repeat.x<0?14:15):(repeat.y<0?12:13)
 let step=dir!==0&&dir!==repeat.dir
 if(step)repeat.wait=.34
 else if(dir&&(repeat.wait-=dt)<=0){step=true;repeat.wait=.102}
 repeat.dir=dir
 if(!step&&!hit(0)&&!repeat.init)return
 repeat.init=false
 if(ctx==='overview'){
   if(step)click(dir===12||dir===14?'prev':'next')
   if(doc.activeElement!==by('equipArmor'))focus(by('equipArmor'))
   return
 }
 const list=controls(scope)
 const current=list.includes(doc.activeElement)?doc.activeElement:
   (!modal&&list.includes(by('start'))?by('start'):list[0])
 if(!current)return
 if(doc.activeElement!==current)focus(current)
 if(step)navigate(list,current,dir,scope.id==='settings32')
 else if(hit(0))current.click()
}

export function gamepad32({
 mode,riding=()=>false,dead=()=>false,overview=()=>false,
 pause=()=>{},rotate=()=>{},aim=()=>{},shoot=()=>{},options=()=>({}),changed=()=>{}
}){
 const doc=document,by=id=>doc.getElementById(id)
 const paint=padUI(doc),hardware=new Set(),held=new Set(),actions=Array(20).fill(null)
 const left={x:0,y:0},right={x:0,y:0},repeat={init:true,dir:0,x:0,y:0,wait:0}
 const listeners=new AbortController()
 const opts={capture:true,signal:listeners.signal}
 const on=(name,fn)=>window.addEventListener(name,fn,opts)
 let profile=null,current=-1,last=0,mask=0,active=false,sleep=false,wake=false,gateStick=false
 let virtual=false,backTap=false,ctx=null,side=0,forward=0
 function context(){
   const screen=mode()
   if(screen==='play')return dead()?'ko':riding()?'ride':'play'
   return doc.querySelector('dialog[open]')||(screen==='home'&&overview()?'overview':screen)
 }
 function keyboard(){
   if(!active)return
   active=false;paint(null)
 }
 on('keydown',e=>{if(!virtual){hardware.add(e.code);keyboard()}})
 on('keyup',e=>{if(!virtual)hardware.delete(e.code)})
 on('pointerdown',keyboard)
 function dispatch(code,press){
   if(code==='beam'||code==='pulse'){shoot(code==='beam'?2:0,press);return}
   if(press)held.add(code)
   else held.delete(code)
   if(hardware.has(code))return
   virtual=true
   try{window.dispatchEvent(new KeyboardEvent(press?'keydown':'keyup',{code,bubbles:true,cancelable:true}))}
   finally{virtual=false}
 }
 function tap(code){dispatch(code,true);dispatch(code,false)}
 function stop(i){
   if(actions[i])dispatch(actions[i],false)
   actions[i]=null
 }
 function clear(){
   side=forward=0
   repeat.dir=0;repeat.init=true;backTap=false
   for(let i=0;i<actions.length;i++)stop(i)
 }
 function lose(){
   const shouldPause=(active||held.size||actions[6]||actions[7])&&mode()==='play'
   clear();keyboard()
   profile=null;current=-1;ctx=null;last=mask=0;gateStick=false
   changed('','')
   if(shouldPause)pause()
 }
 on('gamepaddisconnected',e=>{if(current===e.gamepad?.index)lose()})
 function blur(){sleep=true;hardware.clear();clear()}
 function focusWindow(){sleep=false;wake=true}
 on('blur',e=>{if(e.target===window)blur()})
 on('focus',e=>{if(e.target===window)focusWindow()})
 doc.addEventListener('visibilitychange',()=>doc.hidden?blur():focusWindow(),{signal:listeners.signal})

 function game(bits,press,dt,config){
   const hit=i=>press&bit(i)
   const shift=bits&bit(4)
   if(hit(9)){tap('KeyP');return}
   if(ctx==='ride'){
     if(hit(0)||hit(1)||hit(3)){tap('Enter');return}
   }else{
     if(hit(8))backTap=true
     if((last&bit(8))&&!(bits&bit(8))&&backTap){tap('KeyH');return}
     if(bits&bit(8)){
       for(let i=12;i<16;i++)if(hit(i)){
         backTap=false;tap(travel[i-12]);clear();mask|=bits;return
       }
     }
     side=left.x;forward=-left.y
     // Emit movement edges first for double-flick rolls and same-frame
     // directional tricks. Bind a chord until release, even if LB lifts first.
     for(let k=0;k<20;k++){
       const i=(k+16)%20
       if(!hit(i))continue
       let code=shift&&i<16?shifted[i]:buttons[i]
       if(!shift&&i===3&&by('ride')?.hidden===false)code='Enter'
       if(!shift&&i===2&&by('rideChoice')?.hidden===false)code='KeyY'
       if(!code)continue
       actions[i]=code
       dispatch(code,true)
       if(code==='Enter'||context()!==ctx)return
     }
   }
   if(right.x||right.y){
     const speed=dt*1350*clamp(+config.sensitivity||1,.2,3)
     aim(right.x*speed,right.y*speed*(config.invertY?-1:1))
   }
 }

 function poll(seconds){
   if(sleep||doc.hidden)return
   let list
   try{list=navigator.getGamepads?.()}catch{ /* Embedding policy can block access. */ }
   if(!list){if(profile)lose();return}
   let p=list[current]
   if(profile&&(!p||p.connected===false||p.id!==profile.id)){lose();return}
   // Ignore holes, stale device slots and non-pad XR devices. A second
   // controller can take over when the first is idle.
   for(let i=0;i<list.length;i++){
     if(current===i)continue
     const other=list[i]
     if(!other||other.connected===false||other.mapping==='xr-standard'||other.buttons.length<4)continue
     if(p&&(last||left.x||left.y||right.x||right.y||!other.buttons.some(b=>b?.pressed)))continue
     if(profile)clear()
     p=other;profile=padProfile32(p);current=i;last=mask=0
     changed(profile.label,profile.family)
     if(active)paint(profile)
     break
   }
   if(!p||!profile)return
   const config=options()||{}
   // Let a player who just disabled controller input undo that toggle
   // or finish navigating the dialog before suspending the controller.
   if(config.enabled===false&&!(active&&ctx?.id==='settings32'&&ctx.open)){
     if(active||last){clear();keyboard();last=0}
     wake=true
     return
   }
   const dt=clamp(seconds||0,0,.066)
   const zone=clamp(Number.isFinite(config.deadzone)?config.deadzone:.16,.04,.48)
   stick(p.axes,0,1,zone,left,false)
   stick(p.axes,profile.rx,profile.ry,zone,right,true)
   let bits=readButtons(p,profile,last)
   if(-left.y>(last&bit(16) ? .21 : .32))bits|=bit(16)
   if(left.y>(last&bit(17) ? .21 : .32))bits|=bit(17)
   if(-left.x>(last&bit(18) ? .28 : .41))bits|=bit(18)
   if(left.x>(last&bit(19) ? .28 : .41))bits|=bit(19)
   if(wake){
     wake=false;mask=bits;gateStick=true;last=0
   }
   const screen=context()
   if(ctx!==screen){
     clear()
     ctx=screen;mask|=last;last=0
     gateStick=gateStick||!!(mask&0xf0000)
   }
   if(gateStick){
     if(!(left.x||left.y))gateStick=false
     else{left.x=left.y=0;bits&=0xffff}
   }
   mask&=bits;bits&=~mask
   const press=bits&~last,released=last&~bits
   if(released)for(let i=0;i<20;i++)if(released&bit(i))stop(i)
   if(!active&&(press||left.x||left.y||right.x||right.y)){
     active=true;paint(profile);repeat.init=true
   }
   if(ctx==='play'||ctx==='ride')game(bits,press,dt,config)
   else if(active&&ctx!=='boot'){
     repeat.x=left.x;repeat.y=left.y
     panelInput(doc,tap,rotate,ctx,press,bits,dt,right,repeat)
   }
   last=bits
   if(context()!==ctx){
     clear();mask|=bits;last=0;gateStick=!!(left.x||left.y)
   }
 }
 return {
   poll,down:code=>held.has(code),get side(){return side},get forward(){return forward},
   get active(){return active},get label(){return profile?.label||''},get family(){return profile?.family||''},
   dispose(){listeners.abort();clear();keyboard()}
 }
}

