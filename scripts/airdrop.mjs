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
 const cases=await page.evaluate(()=>{
   const results=[]
   const p=pilot,shots={}
   const tap=code=>{for(const t of ['keydown','keyup'])dispatchEvent(new KeyboardEvent(t,{code}))}
   for (const [suit,fps] of [[0,30],[1,60],[2,20],[13,30]]){
      if(p.state().mode!=='home'){p.pause();p.menu()}
      p.setSuit(suit);p.play(false,true,false,true)
      const advance=()=>p.step(1/fps)
      const wait=time=>{for(let i=0;i<Math.round(time*fps);i++)advance()}
      const snapshot=n=>{if(suit===0)shots['airdrop'+n]=document.querySelector('#game').toDataURL('image/jpeg',.94).split(',')[1]}
      wait(.25);tap('KeyT');wait(.85)
      if(!p.city.cargo)throw Error('Missing target')
      p.keys.add('Space');wait(.84);p.keys.delete('Space');wait(.38)
      const initial=p.state()
      if(!initial.flying||!initial.combat.carrying)throw Error('Failed to take off')
      const y=p.pos.y,origin=p.pos.clone()
      const grip=Math.max(...p.hero.palms.map(o=>o.getWorldPosition(p.pos.clone()).y))
      const gap=p.city.cargo.y-.55-grip
      const car=p.city.cargo
      let minY=y,minGap=999,release=-1,flight=0,hit=0,hidden=0
      snapshot(0);tap('KeyE')
      for(let i=1;i<=2*fps;i++){
        advance()
        const s=p.state()
        if([4,8,11,13,15,18,21,24,27,34].includes(i))snapshot(i)
        if(!p.hero.root.visible)hidden++
        minY=Math.min(minY,p.pos.y)
        if(release<0&&s.combat.launched)release=i/fps
        if(s.combat.launched){
          flight++
          minGap=Math.min(minGap,Math.hypot(car.x-p.pos.x,car.z-p.pos.z))
        }
        if(release>0&&!p.city.cargo&&!hit)hit=i/fps
      }
      const last=p.state()
      results.push({suit,fps,y,gap,release,hit,minY,minGap,flight,hidden,flying:last.flying,holding:last.combat.carrying||last.combat.launched,end:last.combat.action})
   }
   return {results,shots}
 })
 for(const [name,bytes] of Object.entries(cases.shots))writeFileSync(out+'/'+name+'.jpg',Buffer.from(bytes,'base64'))
 console.table(cases.results)
 for(const s of cases.results){
   assert(s.y>3&&s.minY>s.y-1&&s.flying&&!s.holding&&!s.hidden)
   assert(s.release>.42&&s.release<.49&&s.hit>s.release&&s.end==='idle')
   assert(s.flight>=3&&s.minGap>1.3&&Math.abs(s.gap)<.12)
 }
 assert.deepEqual(errors,[])
 console.log('AIR DROP OK')
}finally{await browser.close()}
