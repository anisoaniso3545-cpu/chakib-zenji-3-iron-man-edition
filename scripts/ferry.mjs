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

 await step(24)
 await page.locator('#start').click()
 const data=await page.evaluate(()=>{
    const p=pilot,v=p.view,c=v.camera,images={}
    const draw=n=>images[n]=document.querySelector('#game').toDataURL('image/jpeg',.946).split(',')[1]
    const dummy=p.pos.clone(),aim=dummy.clone()
    const shotAt=(n,at,target,fov)=>{
       p.hero.root.visible=false
       c.position.set(...at);c.lookAt(...target);c.fov=fov;c.updateProjectionMatrix();c.updateMatrixWorld()
       v.render(p.state().time,p.pos,.03,0);draw(n)
    }
    p.pos.set(144,-2.8,-7);p.look(Math.PI/2,-.067);p.setFly(true);p.vel.setScalar(0)
    p.port.reset()
    p.keys.add('KeyW')
    const record=[]
    for(let i=0;i<118;i++){
      p.step(1/30)
      if([10,32,55,72,86,110].includes(i)){
        draw('river'+i);record.push([i,p.state().position,p.port.stats.spray,p.state().speed])
      }
    }
    p.keys.clear()
    p.pos.set(99,5,4);p.look(0,0);p.vel.setScalar(0);p.port.reset()
    const hp=[]
    for(let i=0;i<4;i++){
      let a=p.port.stats.fleet[0]
      hp.push(a.hp)
      if(i<3){
        shotAt('boat'+i,[a.x+20,6,a.z+18],[a.x,-2.8,a.z],43)
        const hit=p.trace(dummy.set(a.x,9,a.z),aim.set(0,-1,0),25,.01,true)
        if(!hit?.vessel)throw Error('boat trace '+i+': '+JSON.stringify(hit))
        if(!p.breakAt(hit.point,3.88,aim))throw Error('no damage')
        for(let j=0;j<12;j++)p.step(1/30)
      }else shotAt('boat3',[a.x+18,5,a.z+13],[a.x,-4,a.z],46)
    }
    p.play(false,true)
    return {images,hp,restored:p.port.stats.fleet[0].hp,record}
 })
 for(const [name,img] of Object.entries(data.images))writeFileSync(out+'/'+name+'.jpg',Buffer.from(img,'base64'))
 console.log('Harbor',data.hp,'restored',data.restored,'water pass',data.record)
 assert.deepEqual(errors,[])
 assert.deepEqual(data.hp,[3,2,1,0])
 assert.equal(data.restored,3)
 assert(data.record.every(r=>r[2]>0)&&data.record.at(-1)[1][0]<30&&data.record.at(-1)[3]>30)
}finally{await browser.close()}
