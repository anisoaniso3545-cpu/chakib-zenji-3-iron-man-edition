import {chromium} from 'playwright-core'
import {existsSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
const browser=await chromium.launch({headless:true,executablePath:[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(x=>x&&existsSync(x)),args:['--enable-webgl','--enable-unsafe-swiftshader']})
const out='test/v17/'
mkdirSync(out,{recursive:true})
const errors=[]
try{
 const page=await browser.newPage({viewport:{width:1600,height:900}})
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(pathToFileURL(resolve('test/diagnostics.html')).href+'#capture')
 await page.waitForFunction(()=>window.pilot!==undefined)
 const tag=process.argv[2]||'conduit'
 await page.evaluate(()=>{for(let i=0;i<20;i++)pilot.step(1/30)})
 await page.locator('#start').click();await page.keyboard.press('i')
 const data=await page.evaluate(()=>{
   const p=pilot,v=p.view,c=v.camera,images={},f=[]
   for(let j=0;j<20;j++)p.step(1/30)
   const pos=n=>n.getWorldPosition(p.pos.clone()).project(c)
   p.keys.add('ShiftLeft');p.keys.add('KeyW')
   for(let i=0;i<145;i++){
     p.step(1/30)
     const [a,b]=p.hero.limbs,s=p.state()
     const head=pos(p.hero.head),hip=pos(p.hero.hip),left=pos(p.hero.palms[0]),right=pos(p.hero.palms[1])
     const leg=a.boot.getWorldPosition(p.pos.clone()).z-b.boot.getWorldPosition(p.pos.clone()).z
     const walls=p.blocks.ray(c.position,p.pos.clone().set(0,1,0),38)
     f.push({i,z:p.pos.z,hip:270*(1-hip.y),head:270*(1-head.y),width:(right.x-left.x)*480,
       leg,inside:Boolean(walls),cameraZ:c.position.z,visible:p.hero.root.visible,
       adapt:v.scene.userData.sunAdapt,speed:s.speed,fly:s.flying,hit:s.hitCount})
     if([25,42,52,68,76,80,81,82,84,86,87,89,92,95,98,101,106,108,111,114,117,119,120,121,122,123,128,134,144].includes(i)){
       images[i]=document.querySelector('#game').toDataURL('image/jpeg',.952).split(',')[1]
     }
   }
   return {images,f}
 })
 for(const [i,s] of Object.entries(data.images))writeFileSync(out+tag+'-'+i+'.jpg',Buffer.from(s,'base64'))
 const f=data.f
 writeFileSync(out+tag+'.json',JSON.stringify(f))
 const lift=f.find(q=>q.fly),exit=f.find(q=>!q.inside)
 const jump=(k,start,end)=>Math.max(...f.slice(start,end).map((q,i)=>Math.abs(q[k]-f[start+i-1][k])))
 console.log({lift:lift.i,exit:exit?.i,jump:jump('hip',78,100),crown:jump('head',78,100),minWidth:Math.min(...f.slice(84,123).map(q=>q.width)),maxExposure:Math.max(...f.map(q=>q.adapt)),hits:f.at(-1).hit})
 assert.deepEqual(errors,[])
 assert(f.every(q=>q.visible&&q.hit===0))
 assert(jump('hip',78,100)<21&&jump('head',78,100)<26,'Launch moved too far in one frame')
 assert(f[87].width>153&&f[87].width<230&&f[101].width<f[87].width*.7&&f[122].width>f[101].width*1.17,'Missing arm sequence')
 assert(lift.i>=79&&lift.i<=83)
 assert(f.slice(42,81).every(q=>q.leg>0))
 assert(f.slice(84,117).every(q=>q.inside))
 assert(exit.i>=118&&exit.i<=126)
 assert(Math.max(...f.map(q=>q.adapt))>.56&&f.at(-1).adapt<.15)
 console.log('CONDUIT OK')
}finally{await browser.close()}
