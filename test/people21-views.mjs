// Run from the game root with node test/people21-views.mjs
import {chromium} from 'playwright-core'
import {existsSync,mkdirSync,readFileSync as read,writeFileSync as write} from 'node:fs'
import {build} from 'esbuild'
import {resolve,join} from 'node:path'
import {strict as assert} from 'node:assert'
import {pathToFileURL} from 'node:url'
import {embed19} from '../scripts/embed19.mjs'
const folder=resolve('artifacts/v21/people')
mkdirSync(folder,{recursive:true})
const js=await build({stdin:{contents:`
import * as T from 'three'
import {fighter} from '../src/incidents.js'
import {figures} from '../src/pedestrians.js'
import {hangarLights} from '../src/hangar.js'
const scene=new T.Scene(),camera=new T.PerspectiveCamera(26,16/9,.01,100)
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=1.16
renderer.setSize(1920,1080)
document.body.appendChild(renderer.domElement)
scene.environment=hangarLights()
scene.environmentIntensity=.58
scene.background=new T.Color(0x182233)
const key=new T.DirectionalLight(0xffe6ce,3.55)
key.position.set(1,1.3,1)
const rim=new T.DirectionalLight(0x87c9ff,4.2)
rim.position.set(-2,2,-1)
scene.add(key,rim,new T.HemisphereLight(0xe4f6ff,0xa9b8cb,1.18))
const floor=new T.Mesh(new T.PlaneGeometry(200,40),new T.MeshStandardMaterial({color:0x263244}))
floor.rotation.x=-Math.PI*.5
scene.add(floor)
const actors=figures(scene)
const crowd=scene.getObjectByName('Pedestrians')
const fighters=['raider','enforcer','wing','warden'].map((role,i)=>{
 const f=fighter(role,0)
 scene.add(f.root)
 f.root.position.x=(i-1.5)*1.105
 f.root.rotation.y=-.305
 for(const {arm,s,elbow} of f.arms){
   arm.rotation.z=s*.235;arm.rotation.x=.114;elbow.rotation.x=-.48
 }
 return f
})
function street(n=0){
 const coats=[0x244e7a,0xa92c46,0xca6e16,0x354858,0x356c6e,0xbd9b74,0x4f5180,0x32465e]
 const hair=[0x533527,0xb17942,0x211714,0x63351e,0x281814,0x35231f,0x7e6653,0x482819]
 const face=[0xdaa180,0xac6852,0x955e42,0xe7ac82,0x79503b,0xe9b18f,0x75462e,0xc18762]
 const accents=[0x903327,0x28334f,0x364353,0x21635f,0xf19246,0x6b3440,0xae463c,0x8d5fa4]
 actors.begin()
 for(let i=0;i<8;i++){
   const p={style:i,x:.854*(i-3.5),z:0,run:n?1:0,speed:n?4.5:1.6,phase:(n+.31*i)%1,
     coat:coats[i],hair:hair[i],skin:face[i],pants:i%2?0x34445a:0x31313c,width:.926+i*.018,
     shoes:i%2?0x242523:0x8b462f,scale:.98+.03*Math.sin(i),side:1,pace:1.5,flinch:3,impact:0,look:1,turn:0,
     pack:i===2||i===5||i===7,bag:0x292a38,accent:accents[i],glasses:i===3||i===6,yaw:n?1.14:-.245}
   actors.skin(p,.4,()=>0,6)
 }
 actors.end()
}
function render(x,y,d,b){
 const s=d/(2*Math.tan(camera.fov*Math.PI/360))
 camera.position.set(x+s*Math.sin(b),y+.08,s*Math.cos(b))
 camera.lookAt(x,y,0)
 renderer.render(scene,camera)
 return renderer.info.render.triangles
}
window.show=name=>{
 const patrol=name.startsWith('enemy')
 crowd.visible=!patrol
 fighters.forEach(f=>f.root.visible=patrol)
 if(patrol){
   if(name==='enemy-all')return render(0,1.15,2.77,0)
   if(name==='enemy-back')return render(0,1.15,2.77,Math.PI)
   if(name==='enemy-near')return render(-1.102,1.51,1.275,0)
   if(name==='enemy-elite')return render(1.102,1.77,1.365,0)
 }
 street(name==='run'?.53:0)
 if(name==='street')return render(-1.71,.858,2.19,0)
 if(name==='east')return render(1.71,.858,2.19,0)
 if(name==='back')return render(1.71,.87,2.19,Math.PI)
 if(name==='near')return render(1.69,1.45,1.01,0)
 if(name==='portrait')return render(-2.984,1.568,.461,0)
 return render(0,1,4.1,0)
}
`,resolveDir:resolve('test')},plugins:[{name:'assembly',setup(b){
 b.onLoad({filter:/(pedestrians|incidents)\.js$/},args=>({contents:read(args.path,'utf8')+'\nexport {'+(args.path.endsWith('pedestrians.js')?'figures':'fighter')+'}'}))
}}],bundle:true,define:{...embed19(['people21']),DEBUG:'false'},write:false,format:'iife',target:'es2022'})
const file=join(folder,'view.html')
write(file,'<!doctype html><meta charset="utf-8"><style>body{margin:0}</style><script defer src="view.js"></script>')
write(join(folder,'view.js'),js.outputFiles[0].contents)
const browser=await chromium.launch({headless:true,
 executablePath:[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p)),
 args:['--enable-webgl','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080}})
 const issues=[]
 page.on('pageerror',e=>issues.push(e.message))
 page.on('console',m=>{if(m.type()==='error')issues.push(m.text())})
 for(const prior of [true,false]){
   await page.goto(pathToFileURL(file).href+(prior?'?people21=0':''))
   for(const set of ['street','east','near','back','portrait','run','enemy-all','enemy-back','enemy-near','enemy-elite']){
     if(prior&&!['street','east','enemy-all','portrait'].includes(set))continue
     console.log(set,await page.evaluate(name=>window.show(name),set))
     assert.deepEqual(issues,[])
     await page.screenshot({path:join(folder,(prior?'before-':'after-')+set+'.jpg'),quality:96})
   }
 }
 assert.deepEqual(issues,[])
}finally{await browser.close()}
