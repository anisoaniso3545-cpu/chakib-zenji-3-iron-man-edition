// Run from the game root with node test/gamepad32.mjs. Test the public Gamepad API
// shape including non-contiguous indices, no privileged Chromium hooks.
import {strict as assert} from 'node:assert'
import {gamepad32,padGuide32,padProfile32} from '../src/gamepad32.js'

const win=globalThis.window=new EventTarget()
const doc=globalThis.document=new EventTarget()
globalThis.KeyboardEvent=class extends Event{
 constructor(type,options){super(type,options);this.code=options.code}
}
globalThis.getComputedStyle=()=>({visibility:'visible'})
const observers=new Set()
globalThis.MutationObserver=class {
 constructor(fn){this.fn=fn}
 observe(){observers.add(this)}
 disconnect(){observers.delete(this)}
}
function mutate(){for(const o of observers)o.fn()}
let pads=[],fail=false
Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>{
 if(fail)throw new Error('Permission denied')
 return pads
}})
let scene='home',riding=false,overview=false,dead=false,modal
const ids={},events=[],fire=[],look=[],devices=[],clicks=[],rotation=[]
const config={sensitivity:1,deadzone:.16,enabled:true}
class Element extends EventTarget{
 constructor(id,x=0,y=0){
   super();this.id=id;this.x=x;this.y=y;this.children=[];this.dataset={}
   this.classList={contains:()=>false};this.hidden=false
   if(id)ids[id]=this
 }
 append(){}
 get textContent(){return this.firstChild?.data??''}
 set textContent(data){
   if(this.firstChild)this.firstChild.isConnected=false
   this.firstChild={nodeType:3,data,isConnected:true}
 }
 getClientRects(){return this.hidden?[]:[{}]}
 getBoundingClientRect(){return {x:this.x,y:this.y,width:115,height:28}}
 getAttribute(name){return this[name]}
 closest(){return null}
 querySelectorAll(){return this.children}
 focus(){doc.activeElement=this}
 stepDown(k){this.value=Math.max(this.min,this.value-k)}
 stepUp(k){this.value=Math.min(this.max,this.value+k)}
 click(){clicks.push(this.id);this.onclick?.()}
}
function node(id,text){
 const el=new Element(id)
 el.textContent=text
 return el
}
const launch=node('runway','Hold W and C together.'),lesson=node('lesson','Tap U in open air.'),coach=node('coach','H')
const lift=node('lift','Space'),pier=node('visit','G'),tip=node('tip','Aegis field absorbs up to three attacks in 3.2 s.')
pier.nextElementSibling=node('visit-info','Northstar Pier. Y selects a ride.')
lift.nextElementSibling=node('lift-info','Tap to lift off.')
const control=node('open-help','H')
const hud=new Element('hud')
hud.children=['LMB','RMB','1','2','3','4','5','6','Q','X'].map((s,i)=>node('key'+i,s))
const groups={
 '#reference,#method,#tip,#coach':[coach],
 '#trickList kbd,#coach kbd':[coach],
 '#method,#tip,#coach span':[lesson,launch,tip],
 '#reference kbd':[lift,pier]
}
Object.assign(doc,{
 head:new Element('head'),body:new Element('body'),
 createElement:()=>new Element(),
 getElementById:id=>ids[id],
 querySelector:q=>q==='dialog[open]'?modal:q==='#bottom .equip'?hud:q==='#help kbd'?control:null,
 querySelectorAll:q=>groups[q]||[]
})
const menu=new Element('menu')
menu.children=['start','patrol','course','settingsOpen','gallery','help'].map((id,i)=>new Element(id,0,40*i))
const panel=new Element('settings32')
panel.children=['video','audio','invert','closeSettings'].map((id,i)=>new Element(id,0,40*i))
const gain=ids.audio
Object.assign(gain,{min:0,max:100,step:1,value:35,type:'range'})
let inputs=0,changes=0
gain.addEventListener('input',()=>inputs++)
gain.addEventListener('change',()=>changes++)
for(const id of ['ride','rideChoice','zoom','next','prev','assemble','equipArmor','guide','dismiss','ko','retry'])new Element(id)
ids.ride.hidden=ids.rideChoice.hidden=true
ids.start.onclick=()=>scene='play'
ids.settingsOpen.onclick=()=>{panel.open=true;modal=panel;ids.video.focus()}
ids.closeSettings.onclick=()=>{panel.open=false;modal=null;ids.settingsOpen.focus()}
ids.gallery.onclick=()=>overview=!overview
ids.equipArmor.onclick=()=>{overview=false;ids.start.focus()}
ids.retry.onclick=()=>dead=false
ids.dismiss.onclick=()=>{modal=null;scene='play'}
function key(e){
 const k=e.code
 events.push([k,e.type==='keydown'])
 if(e.type==='keyup')return
 if(k==='KeyP')scene=scene==='pause'?'play':'pause'
 if(k==='Enter')riding=!riding
 if(k==='KeyH'){scene='pause';modal=ids.guide}
}
win.addEventListener('keydown',key)
win.addEventListener('keyup',key)
const pad=gamepad32({
 mode:()=>scene,riding:()=>riding,dead:()=>dead,overview:()=>overview,
 rotate:x=>rotation.push(x),pause:()=>scene='pause',
 aim:(...xy)=>look.push(xy),shoot:(...b)=>fire.push(b),options:()=>config,changed:(...s)=>devices.push(s)
})
const create=(id='Xbox Series Controller',mapping='standard',n=4,m=17,index=2)=>({
 id,index,mapping,buttons:Array.from({length:m},()=>({pressed:false,value:0})),
 axes:Array(n).fill(0),connected:true
})
let device
function connect(p){
 pads=[];tick();device=p;pads[p.index]=p;tick()
}
function hold(...ids){
 device.buttons.forEach((v,i)=>{v.pressed=ids.includes(i);v.value=Number(v.pressed)})
 tick()
}
function tap(...ids){hold(...ids);hold()}
function tick(count=1){while(count--)pad.poll(1/60)}
function check(code){assert(pad.down(code),code+' should be down')}
function raised(code){assert(!pad.down(code),code+' should be up')}
function pair(code){assert.deepEqual(events.slice(-2),[[code,true],[code,false]])}
tick();assert(!pad.active)
connect(create())
assert.equal(pad.label,'Xbox Series')
assert.equal(pad.family,'xbox')
assert(!pad.active)
device.axes=[.11,.07,.07,-.12];tick()
assert(!pad.active)
assert(!look.length)
tap(13)
assert.equal(doc.activeElement,ids.patrol)
assert.equal(lesson.textContent,'Tap LB+LT in open air.')
assert.equal(launch.textContent,'Hold stick ↑ and B together.')
assert.equal(coach.textContent,'View')
assert.equal(control.textContent,'View')
assert.equal(lift.textContent,'A')
assert.equal(pier.textContent,'View+↓')
assert.match(pier.nextElementSibling.textContent,/Press X to select/)
assert.equal(tip.textContent,'Aegis field absorbs up to three attacks in 3.2 s.')
assert.deepEqual(hud.children.map(el=>el.dataset.padLabel),['RT','LT','↑','→','↓','←','LB↑','LB→','LB↓','LB←'])
lesson.textContent='Tap V to flip.'
hud.children[2].textContent='2.1'
mutate()
assert.equal(lesson.textContent,'Tap LB+A to flip.')
assert.equal(pier.textContent,'View+↓')
assert.equal(hud.children[2].dataset.padLabel,undefined)
hud.children[2].textContent='1'
mutate();assert.equal(hud.children[2].dataset.padLabel,'↑')
tap(13);tap(13);tap(0)
assert.equal(modal,panel)
tap(13)
assert.equal(doc.activeElement,gain)
tap(15)
assert(gain.value>35)
assert.equal(inputs,1);assert.equal(changes,1)
hold(14);tick(27);hold();assert(gain.value<35)
// Settings use two columns. Every select must be reachable despite
// horizontal D-pad presses adjusting the value rather than changing focus.
const scale=new Element('scale',0,80),aa=new Element('aa',180,80)
for(const field of [scale,aa]){
 Object.assign(field,{tagName:'SELECT',options:[50,75,100],selectedIndex:1})
 field.addEventListener('input',()=>inputs++)
}
ids.invert.type='checkbox'
ids.invert.onclick=()=>config.enabled=!config.enabled
panel.children.splice(2,0,scale,aa)
tap(13);assert.equal(doc.activeElement,scale)
tap(14);assert.equal(scale.selectedIndex,0)
tap(13);assert.equal(doc.activeElement,aa)
tap(15);assert.equal(aa.selectedIndex,2)
assert(inputs>3)
tap(13);assert.equal(doc.activeElement,ids.invert)
tap(0);assert(!config.enabled)
tap(0);assert(config.enabled)
const tabs=new Element('tabs')
const videoTab=new Element('videoTab'),audioTab=new Element('audioTab')
for(const tab of [videoTab,audioTab]){
 tab.role='tab';tab.parentElement=tabs
 tab.onclick=()=>{for(const t of [videoTab,audioTab])t['aria-selected']=String(t===tab)}
}
videoTab.click();panel.children.unshift(videoTab,audioTab)
tap(5);assert.equal(doc.activeElement,audioTab)
tap(4);assert.equal(doc.activeElement,videoTab)
tap(1);assert.equal(modal,null)
tap(4);tap(5)
assert.deepEqual(clicks.slice(-2),['prev','next'])
tap(2);assert(overview)
tap(15);assert.equal(clicks.at(-1),'next')
tap(0);assert(!overview)
device.axes=[0,0,.92,0];tick()
assert(rotation.at(-1)>0)
device.axes.fill(0)
tap(7);tap(3)
assert.deepEqual(clicks.slice(-2),['zoom','assemble'])

// Starting free flight from the menu must not also trigger lift.
hold(0);tick(10);assert.equal(scene,'play');raised('Space')
hold();hold(0);check('Space');hold();raised('Space')
const actions=['Space','KeyC','KeyJ','KeyK',null,'ShiftLeft',null,null,null,null,'AltLeft','Tab','Digit1','Digit3','Digit4','Digit2']
for(const [i,code] of actions.entries())if(code){
 hold(i);check(code);tick(5);hold();raised(code);pair(code)
}
tap(6);tap(7)
assert.deepEqual(fire,[[2,true],[2,false],[0,true],[0,false]])
const shifted=['KeyV','KeyE','KeyL','KeyT',null,'ShiftLeft','KeyU','KeyB',null,null,'KeyZ','KeyF','Digit5','KeyQ','KeyX','Digit6']
for(const [i,code] of shifted.entries())if(code){
 hold(4,i);check(code)
 hold(i);check(code)
 hold();raised(code);pair(code)
}
assert.equal(fire.length,4,'dropping the modifier must not fire either trigger')
for(const [i,code] of ['KeyI','KeyG','KeyN','KeyO'].entries()){
 tap(8,i+12);pair(code)
 assert(!modal&&scene==='play')
}
tap(8);assert.equal(modal,ids.guide)
tap(1);assert.equal(scene,'play')
ids.ride.hidden=ids.rideChoice.hidden=false
tap(2);pair('KeyY')
tap(3);assert(riding)
const shots=fire.length
hold(6,7);assert.equal(fire.length,shots)
device.axes[2]=.87;tick();assert(look.at(-1)[0]>0)
device.axes.fill(0)
tap(3);assert(!riding)
ids.ride.hidden=ids.rideChoice.hidden=true
dead=true;tick();tap(0);assert(!dead)
device.axes=[.06,-.53,.7,-.7]
tick()
assert.equal(pad.side,0)
assert(pad.forward>0&&pad.forward<.55)
check('KeyW')
const [dx,dy]=look.at(-1)
assert(dx>0&&dy<0)
config.sensitivity=2;config.invertY=true;tick()
assert.deepEqual(look.at(-1),[dx*2,-dy*2])
device.axes=[-.8,0,0,0]
hold(4,0);check('KeyA');check('KeyV')
assert(pad.side<-.5)
assert(events.findLastIndex(([c])=>c==='KeyA')<events.findLastIndex(([c])=>c==='KeyV'))
hold(7)
check('KeyA')
assert.deepEqual(fire.at(-1),[0,true])
hold(7,9);assert.equal(scene,'pause');assert.equal(pad.side,0)
assert.deepEqual(fire.at(-1),[0,false])
raised('KeyA')
device.axes.fill(0)
hold(7);hold(7,9);hold(7)
assert.equal(scene,'play');assert.deepEqual(fire.at(-1),[0,false])
hold();hold(7);assert.deepEqual(fire.at(-1),[0,true])
win.dispatchEvent(new Event('blur'));assert.deepEqual(fire.at(-1),[0,false])
win.dispatchEvent(new Event('focus'));tick()
assert.deepEqual(fire.at(-1),[0,false])
hold();hold(4,14);check('KeyX')
pads=[];tick()
assert.equal(scene,'pause');raised('KeyX')
assert.deepEqual(devices.at(-1),['',''])
assert.equal(doc.body.dataset.input,'keyboard')
assert.equal(lesson.textContent,'Tap V to flip.')
assert.equal(launch.textContent,'Hold W and C together.')
assert.equal(coach.textContent,'H')
assert.equal(control.textContent,'H')
assert.equal(lift.textContent,'Space')
assert.equal(pier.textContent,'G')
assert.equal(pier.nextElementSibling.textContent,'Northstar Pier. Y selects a ride.')
assert.equal(observers.size,0)

// Browser-standard profiles take precedence over a raw HID product ID.
for(const [id,label] of [['054c-0ce6-Wireless Controller','DualSense'],['054c-09cc-Wireless Controller','DualShock 4'],['Xbox 360 Controller','Xbox 360'],['Generic USB Pad','Gamepad']]){
 connect(create(id));scene='play';tick()
 assert.equal(pad.label,label)
 hold(0);check('Space')
 hold(3);check('KeyK');raised('Space')
 hold();device.buttons[7].value=.51;tick()
 assert.deepEqual(fire.at(-1),[0,true])
 device.buttons[7].value=.25;tick()
 assert.deepEqual(fire.at(-1),[0,true])
 device.buttons[7].value=.1;tick()
 assert.deepEqual(fire.at(-1),[0,false])
}
// DirectInput controller mapping, including hats between cardinal angles.
for(const product of ['09cc','05c4','0ce6','0df2']){
 const raw=create('Wireless Controller (Vendor: 054c Product: '+product+')','',10,14)
 raw.axes[9]=3.285714;raw.axes[3]=raw.axes[4]=-1
 connect(raw);scene='play';tick()
 assert.equal(pad.family,'ps')
 hold(1);check('Space');hold(0);check('KeyJ');hold()
 raw.axes[9]=-1;tick();check('Digit1')
 raw.axes[9]=-3/7;tick();check('Digit2');raised('Digit1')
 raw.axes[9]=1/7;tick();check('Digit3')
 raw.axes[9]=5/7;tick();check('Digit4')
 raw.axes[9]=3.285714;tick();raised('Digit4')
 raw.axes[4]=1;tick();assert.deepEqual(fire.at(-1),[0,true])
 raw.axes[4]=-1;tick();assert.deepEqual(fire.at(-1),[0,false])
 raw.axes[5]=.7;tick();assert(look.at(-1)[1]<0)
}
const usb=create('Xbox 360 Controller (Vendor: 045e Product: 028e)','',10,10)
usb.axes[9]=3.285714
connect(usb);scene='play';tick()
assert.equal(padProfile32(usb).layout,'combined')
usb.axes[2]=1;tick();assert.deepEqual(fire.at(-1),[2,true])
usb.axes[2]=-1;tick();assert.deepEqual(fire.at(-1),[0,true])
usb.axes[2]=0;tick();assert.deepEqual(fire.at(-1),[0,false])
tap(7);assert.equal(scene,'pause');tap(7);assert.equal(scene,'play')
const compact=create('Microsoft XInput Controller','',5,14)
connect(compact);scene='play';tick()
hold(10);check('Digit1');hold(13);check('Digit2');hold()
const split=create('Microsoft XInput Controller','',8,10)
connect(split);scene='play';tick()
assert.equal(padProfile32(split).layout,'split')
split.axes[6]=-1;tick();check('Digit4')
split.axes[6]=0;tick();raised('Digit4')
split.axes[5]=.94;tick();assert.deepEqual(fire.at(-1),[0,true])
split.axes[5]=-1;tick();assert.deepEqual(fire.at(-1),[0,false])
assert.equal(padProfile32(create('Xbox Bluetooth','',10,17)).layout,'bluetooth')
const bluetooth=create('Xbox One Controller','',10,15)
bluetooth.axes[9]=3.285714
connect(bluetooth);scene='play';tick()
assert.equal(padProfile32(bluetooth).layout,'bluetooth')
hold(3);check('KeyJ');hold(4);check('KeyK')
hold(6,7);check('ShiftLeft')
hold()
bluetooth.axes[4]=1;tick();assert.deepEqual(fire.at(-1),[0,true])
config.enabled=false;tick();assert.deepEqual(fire.at(-1),[0,false])
config.enabled=true;tick();assert.deepEqual(fire.at(-1),[0,false])
bluetooth.axes[4]=0;tick();hold(3);check('KeyJ')
fail=true;tick();raised('KeyJ');assert.equal(scene,'pause')
fail=false;hold()
const second=create('DualSense','standard',4,17,1)
pads[1]=second;second.buttons[3].pressed=true;tick()
assert.equal(pad.label,'DualSense')
second.buttons[3].pressed=false;tick()
assert.equal(doc.body.dataset.pad,'ps')
assert.equal(lesson.textContent,'Tap L1+× to flip.')
assert.equal(lift.textContent,'×')
assert.equal(hud.children[0].dataset.padLabel,'R2')
win.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyR'}));assert.equal(doc.body.dataset.input,'keyboard')
assert(padGuide32('ps','DualShock 4').some(([code])=>code.includes('Share')))
assert(padGuide32('ps','DualSense').some(([code])=>code.includes('Create')))
assert(padGuide32('xbox').some(([code])=>code.includes('View')))
pad.dispose()
console.log('GAMEPAD OK: standard and raw Sony/Xbox profiles, movement, camera, attack chords, menus, sliders, hangar, park, death, blur, resume and disconnect')

