import {chromium} from 'playwright-core'
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
const browser=await chromium.launch({headless:true,executablePath:[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(x=>x&&existsSync(x)),args:['--enable-webgl','--enable-unsafe-swiftshader']})
const out='test/v17'
mkdirSync(out,{recursive:true})
const page=await browser.newPage({viewport:{width:1440,height:864}})
const errors=[]
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
const shot=async n=>page.screenshot({path:out+'/'+n+'.jpg',quality:94})
const press=k=>page.keyboard.press(k)
try{
 await page.goto(pathToFileURL(resolve('test/diagnostics.html')).href+'#capture')
 await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:12000})
 const step=n=>page.evaluate(n=>{for(let i=0;i<n;i++)pilot.step(1/30);return pilot.state()},n)
 const sceneShot=async(n,name)=>{
   const data=await page.evaluate(n=>{for(let i=0;i<n;i++)pilot.step(1/30);return document.querySelector('#game').toDataURL('image/jpeg',.94).split(',')[1]},n)
   writeFileSync(out+'/'+name+'.jpg',Buffer.from(data,'base64'))
 }
 await step(23);await shot('hangar')
 await press('g');await step(42);await shot('gallery')
 const pick=await page.evaluate(()=>Array.from({length:25},(_,i)=>{const p=pilot.bay.screen(i,pilot.view.camera);return {...p,i,hit:pilot.bay.pick(p.x,p.y,pilot.view.camera)}}))
 console.log('picks',pick.map(p=>p.hit));assert(pick.every(p=>p.i===p.hit))
 const chosen=pick[12];await page.mouse.click(chosen.x,chosen.y)
 let s=await step(38);await shot('atlas');assert.equal(s.suit,12)
 assert(await page.locator('#equipArmor').isVisible())
 for(let i=0;i<pick.length;i++)assert.equal((await stepAfterNext()).suit,(13+i)%pick.length)
 async function stepAfterNext(){await press('ArrowRight');return await step(2)}
 await press('1');await press('Enter');await step(31)
 await page.locator('#patrol').click()
 s=await step(8);console.log('First patrol',s.combat.patrol);await shot('patrol')
 assert(s.combat.patrol.alive>=2&&s.combat.hp===100)
 await press('Tab');await page.keyboard.down('j')
 const states=[]
 for(let i=0;i<45;i++){
   s=await step(1);const a=s.combat.action
   if(states.at(-1)!==a)states.push(a)
   if(i===5||i===15||i===34)await shot('striking'+i)
 }
 await page.keyboard.up('j');console.log('combo',states,s.combat.patrol)
 assert(states.includes('punch')&&states.includes('cross')&&states.includes('kick'))
 assert(s.combat.patrol.kills>0||s.combat.patrol.enemies.some(e=>e.hp<72))
 // Isolate guard timing from other attackers, who can strike from behind.
 await press('r')
 await page.evaluate(()=>pilot.actions.incidents.area(pilot.pos,28,600,null,'slam'))
 await step(37)
 await page.keyboard.down('k');await step(2)
 await page.evaluate(()=>pilot.actions.hurt(22,pilot.pos.clone().set(0,0,1)));s=await step(1)
 await shot('parry');assert.equal(s.combat.action,'parry');assert.equal(s.combat.hp,100)
 await page.keyboard.up('k');await step(15);await press('l')
 s=await step(5);assert.equal(s.combat.action,'dodge');await shot('dodge')
 await step(14)
 await page.evaluate(()=>pilot.actions.hurt(200));s=await step(25);await shot('ko')
 assert.equal(s.combat.hp,0);await page.locator('#retry').click()
 s=await step(4);assert(s.combat.hp===100&&s.combat.patrol.wave===1)
 await page.mouse.down();await step(26);await page.mouse.up();s=await step(2)
 console.log('Pulse',s.combat.patrol)
 assert(s.combat.patrol.kills||s.combat.patrol.enemies.some(e=>e.hp<72))
 await press('r');await step(11);await press('Tab')
 await page.keyboard.down('3');s=await step(30);await page.keyboard.up('3')
 assert(s.combat.flame>=5)
 assert(s.combat.patrol.kills||s.combat.patrol.enemies.some(e=>e.hp<72))
 await press('p');await page.locator('#hangar').click();await step(2)
 assert.equal((await step(1)).combat.patrol.active,false)
 await page.locator('#start').click()
 const street=()=>page.evaluate(()=>{pilot.play(false,true,false,true);pilot.look(-.575,.16)})
 for(const [key,name,n] of [['1','chest',16],['2','salvo',20],['3','flame',16]]){
   await street();await step(9)
   await page.keyboard.down(key);s=await step(n);await shot(name)
   await page.keyboard.up(key);await step(31)
   s=await step(8);console.log(name,s.combat[name],s.hitCount)
   assert(s.combat[name]>0)
   if(name!=='flame')assert(s.hitCount>0)
 }
 await street();await step(15);await press('t');s=await step(24);await shot('carry')
 assert(s.combat.carrying);await press('t');s=await step(9);await shot('throw')
 assert(s.combat.launched||s.hitCount>0)
 s=await step(56);assert(!s.combat.launched&&s.hitCount>0)
 await street()
 await page.evaluate(()=>{pilot.setFly(true);pilot.pos.set(220,20,0);pilot.look(.14,0)})
 await step(10);await press('z');s=await step(10);await shot('z')
 s=await step(21);assert(Math.abs(s.yaw-.14-Math.PI)<.02)
 await press('p');await shot('pause');await page.locator('#help').click();await shot('help')
 assert.deepEqual(errors,[])
 console.log('PATROL OK')
}finally{await browser.close()}
