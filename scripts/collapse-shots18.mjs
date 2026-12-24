// From project root: node test/collapse-shots18.mjs test/diagnostics.html new
// Recreate baseline separately: node test/collapse-shots18.mjs test/v18/shots/old.html old
import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {strict as assert} from 'node:assert'
const [src='test/diagnostics.html',label='new']=process.argv.slice(2)
assert(/^[a-zA-Z0-9_-]{1,24}$/.test(label))
const out=resolve('test/v18/shots'),folder=join(out,label)
mkdirSync(folder,{recursive:true})
const hash=createHash('sha256').update(readFileSync(src)).digest('hex')
const baseline='ce1deeb25bb975ba0312f22a276e76cb5a14033ed4e0c41e240c456f7b089534'
if(label==='old')assert.equal(hash,baseline)
const specs=[
  {name:'hotel',from:[-4,83,304],to:[32,16,248],fov:48,player:[0,26,303],yaw:-.53,pitch:-.13,
   strikes:[0,41,80,105].map(n=>[n,32,12+n*.25,248,n===0?35:18])},
  {name:'crown',from:[-32,250,-126],to:[52,217,-248],fov:63,player:[0,231,-123],yaw:-.39,pitch:-.2,
   strikes:[[0,52,181,-248,43]]},
  {name:'base',from:[-6,47,313],to:[32,17,248],fov:55,player:[0,26,303],yaw:-.53,pitch:-.13,
   strikes:[0,12,24].map((n,i)=>[n,32,20,226+22*i,21])}
]
const ticks=[0,21,42,60,78,96,114,132,153,189,234,294,720,1800,2400]
const browser=await chromium.launch({headless:true,executablePath:[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(x=>x&&existsSync(x)),args:['--enable-webgl','--enable-unsafe-swiftshader','--disable-background-timer-throttling']})
const page=await newGamePage(browser,{viewport:{width:1440,height:900}})
const errors=[]
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
const sheet=(names,target,labels,cols=3,width=384)=>{
  const panel=width*5/8
  const files=names.flatMap(img=>['-i',img])
  const cells=names.map((_,i)=>'['+i+':v]scale='+width+':'+panel+',setsar=1,format=yuvj420p,drawtext=fontfile=\'C\\:/Windows/Fonts/consolab.ttf\':text='+labels[i]+':fontsize=15:x=8:y=9:box=1:boxborderw=5:boxcolor=black@0.76:fontcolor=white[p'+i+']')
  const layout=names.map((_,i)=>i%cols*(width+2)+'_'+Math.floor(i/cols)*(panel+2))
  const grid=names.map((_,i)=>'[p'+i+']').join('')+'xstack=inputs='+names.length+':layout='+layout.join('|')+':fill=0x11151c'
  execFileSync('ffmpeg',['-v','error','-y',...files,'-filter_complex',[...cells,grid].join(';'),'-frames:v','1','-q:v','3',target],{windowsHide:true})
}
try{
 for(const spec of specs){
   await page.goto(pathToFileURL(resolve(src)).href+'#capture')
   await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:45000})
   const {photos,frames,events,hits}=await page.evaluate(({spec,ticks})=>{
    const p=pilot,v=p.view,{camera:c,scene,renderer:r}=v,body=p.hero.root
    p.play()
    p.pos.set(...spec.player)
    p.vel.setScalar(0);p.setFly(true);p.look(spec.yaw,spec.pitch)
    // Keep game simulation, effects, and the original renderer. Skip GPU work
    // between snapshots and pin the same spectator view on every saved frame.
    const render=v.render
    v.render=()=>{}
    for(let i=0;i<34;i++)p.step(1/60)
    const photos=[],frames=[],events=[],hits=[]
    const pos=p.pos.clone(),aim=pos.clone().set(-1,-.2,0),target=pos.clone().set(...spec.to)
    const onCollapse=scene.userData.onCollapse
    let n=0
    scene.userData.onCollapse=(...args)=>{
      const [a,w,phase]=args
      events.push({n,phase,w,at:a.toArray()})
      onCollapse?.(...args)
    }
    const save=()=>{
      c.position.set(...spec.from)
      c.fov=spec.fov;c.lookAt(target);c.updateProjectionMatrix();c.updateMatrixWorld()
      body.visible=false
      v.shadow()
      render(p.state().time,target)
      photos.push(r.domElement.toDataURL('image/jpeg',.945).split(',')[1])
      const falling=scene.children.filter(m=>m.name.startsWith('Falling masonry')||m.name.startsWith('Rooftop load'))
      const rubble=['Fallen cornices','Shattered aggregate','Column stumps','Crushed frames'].map(k=>scene.getObjectByName(k)?.count??0)
      frames.push({n,seconds:n/60,falling:falling.length,rubble,stats:{...p.blocks.stats}})
    }
    save()
    for(;n<ticks.at(-1);){
      for(const [tick,x,y,z,radius] of spec.strikes)if(n===tick)hits.push(p.breakAt(pos.set(x,y,z),radius,aim))
      p.trace(p.pos,aim,450,0,true)
      p.step(1/60)
      n++
      if(ticks.includes(n))save()
    }
    return {photos,frames,events,hits}
   },{spec,ticks})
   const files=photos.map((pic,i)=>{
      const path=join(folder,spec.name+'-'+String(ticks[i]).padStart(4,'0')+'.jpg')
      writeFileSync(path,Buffer.from(pic,'base64'))
      return path
   })
   const name=spec.name
   writeFileSync(join(folder,name+'.json'),JSON.stringify({hash,spec,ticks,frames,events,hits},null,2))
   console.log(name,hash,hits,frames.map(f=>f.falling),frames.at(-1),events.length)
   const stamp=(k,t)=>k+'  '+(t===0?'BEFORE':(t/60).toFixed(2)+'s')
   sheet(files,join(folder,name+'.jpg'),ticks.map(t=>stamp(label,t)))
   const old=join(out,'old',name+'.json')
   if(label!=='old'&&existsSync(old)){
     const prior=JSON.parse(readFileSync(old,'utf8'))
     assert.equal(prior.hash,baseline)
     assert.deepEqual(prior.spec,spec)
     assert.deepEqual(prior.ticks,ticks)
     const compare=[],labels=[]
     for(const i of [0,2,4,6,8,9,10,12,13,14]){
       for(const key of ['old',label]){
         compare.push(join(out,key,name+'-'+String(ticks[i]).padStart(4,'0')+'.jpg'))
         labels.push(stamp(key,ticks[i]))
       }
     }
     sheet(compare,join(folder,name+'-compare.jpg'),labels,4,368)
   }
   assert(hits[0]>0);assert(frames.at(-1).stats.collapses>0)
   await page.goto('about:blank')
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}

