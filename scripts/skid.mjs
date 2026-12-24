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

 await step(26)
 await page.locator('#start').click()
 const data=await page.evaluate(()=>{
    const p=pilot,v=p.view,c=v.camera,k=p.keys,images={},frames=[],hero=p.hero
    const down=code=>dispatchEvent(new KeyboardEvent('keydown',{code}))
    const up=code=>dispatchEvent(new KeyboardEvent('keyup',{code}))
    const shot=n=>images[n]=document.querySelector('#game').toDataURL('image/jpeg',.952).split(',')[1]
    const shotAt=(n,at,target,fov)=>{
       c.position.set(...at);c.lookAt(...target);c.fov=fov;c.updateProjectionMatrix();c.updateMatrixWorld()
       v.render(p.state().time,p.pos,.03,0);shot(n)
    }
    p.pos.set(.4,12,376);p.look(0,-.099);p.vel.set(0,0,-28);p.setFly(true);down('KeyW')
    const point=p.pos.clone()
    let touchdown=-1
    for(let i=0;i<94;i++){
      if(i===14)down('KeyC')
      if(i===31){up('KeyW');up('KeyC')}
      if(i===52){down('KeyS');down('KeyL')}
      if(i===54){up('KeyS');up('KeyL')}
      if(i===70)down('Space')
      if(i===86)up('Space')
      p.step(1/30)
      const st=p.state()
      if(st.landed&&touchdown===-1)touchdown=i
      const {x,y,z}=p.pos
      const local=o=>o.getWorldPosition(point).sub(p.pos).toArray().map(x=>+x.toFixed(3))
      frames.push({i,boot:hero.feet.map(local),head:local(hero.head),pos:st.position,speed:st.speed,slide:st.glidePose,phase:st.combat.phase,act:st.combat.action,air:st.flying})
      if([18,25,27,28,29,30,31,32,34,36,39,42,45,49,53,55,57,59,61,63,65,67,69,71,73,75,77,79,81,84,88].includes(i)){
         shot('view'+i)
         const a=i<52?.56:1.324
         shotAt('side'+i,[x+3.46*Math.sin(a),y+1.27,z+3.46*Math.cos(a)],[x,y+.964,z],41)
      }
    }
    return {images,frames,touchdown}
 })
 for(const [name,img] of Object.entries(data.images))writeFileSync(out+'/'+name+'.jpg',Buffer.from(img,'base64'))
 writeFileSync(out+'/skid.json',JSON.stringify(data.frames))
 const t=data.frames
 console.log('Touchdown',data.touchdown,'slide',Math.max(...t.map(o=>o.slide)),'backroll',t.filter(f=>f.act==='backroll').length,'distance',t[79].pos[2]-t[51].pos[2],'uptake',t[88].pos[1])
 assert.equal(data.touchdown,31)
 assert(t[35].slide>.95&&t[35].boot.every(v=>Math.abs(v[1])<.009))
 const roll=t.filter(f=>f.act==='backroll')
 assert.equal(roll.length,27)
 assert(roll.every(o=>!o.air&&o.boot.every(v=>v[1]>-.022)&&o.head[1]>.22))
 assert(t[67].head[1]<t[67].boot[0][1]&&t[79].pos[2]-t[51].pos[2]>6)
 assert(t[88].air&&t[88].pos[1]>3)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
