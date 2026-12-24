import { embed19 } from '../scripts/embed19.mjs'
// Run node test/studio21.mjs v21.
import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {build} from 'esbuild'
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {fileURLToPath,pathToFileURL} from 'node:url'
await studio(process.argv[2]||"v21")
async function studio(label){
assert(/^[a-z0-9-]+$/.test(label))
const out=fileURLToPath(new URL('artifacts/v21/studio/',import.meta.url))
mkdirSync(out,{recursive:true})
const js=await build({stdin:{contents:`
import * as T from 'three'
import {createHero} from './src/hero.js'
import {hangarLights} from './src/hangar.js'
const heroScene=new T.Scene(),hero=createHero(heroScene)
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=1.12
renderer.setSize(1800,1200)
document.body.appendChild(renderer.domElement)
const hand=new T.Scene(),hdr=hangarLights()
for(const scene of [heroScene,hand]){
  scene.background=new T.Color(0x101b2a)
  scene.environment=hdr
  scene.environmentIntensity=.66
  const soft=new T.DirectionalLight(0xffeddb,3.8)
  const rim=new T.DirectionalLight(0x9edaff,4.6)
  soft.position.set(.9,1,-1)
  rim.position.set(-1,1,1)
  scene.add(soft,rim,new T.HemisphereLight(0xfffffa,0xb0cbff,1.14))
}
const v=(x,y,z)=>new T.Vector3(x,y,z),cam=new T.PerspectiveCamera(26,1,.004,40)
const cases={
  stand:{showcase:true},
  punch:{action:'punch',phase:.48,grounded:true},
  guard:{action:'block',phase:.64,grounded:true},
  beam:{action:'beam',phase:.65,fire:1,aim:1,grounded:true},
  boost:{fly:1,boost:1,speed:91},
  sprint:{grounded:true,run:1,sprint:1,speed:12.65},
  hover:{fly:1,speed:0},
  barrel:{fly:1,speed:78,boost:.6,roll:2.22,drift:.38},
  flare:{fly:1,speed:14,brakeAge:.29,arrest:1},
  contact:{kneel:1,land:.77,grounded:true},
  dash:{fly:1,speed:93,boost:1,windup:1},
  idle:{grounded:true},
}
function show(mode,suit=0) {
  hero.update(1,{showcase:true,suit})
  for(let f=0;f<42;f++)hero.update(1/60,{time:1+f/60,action:'idle',suit,...cases[mode]})
}
function frame(i,scene,view,at,size){
  const x=i%3*600,y=i<3?600:0
  renderer.setViewport(x,y,600,600)
  renderer.setScissor(x,y,600,600)
  renderer.setScissorTest(true)
  cam.position.copy(view.normalize().multiplyScalar(size/(2*Math.tan(cam.fov*Math.PI/360))).add(at))
  cam.lookAt(at)
  renderer.render(scene,cam)
}
window.test=(set)=>{
  const frames=[]
  const looks=[
    ['stand',[-.7,-.45,1]],['punch',[.8,-.52,-1]],['guard',[-.25,-1,.27]],
    ['beam',[.4,-.17,-1]],['idle',[-1,-.38,.35]],['boost',[.68,-.46,1]]
  ]
  const poses=[
    ['stand',[1,0,-1.7]],['punch',[.36,-.31,-1]],['guard',[.76,.18,-1]],
    ['sprint',[1,0,-.8]],['beam',[.8,.4,-1]],['boost',[0,.45,1]]
  ]
  const variants=[
    ['stand',[-.66,-.4,1],11],['beam',[.32,-.27,-1],12],['stand',[.58,-.34,-1],3],
    ['punch',[-.18,-.83,.57],10],['idle',[1,-.23,-.68],2],['hover',[.5,-.51,1],14]
  ]
  const joins=[
    ['stand',[1,0,0]],['guard',[.64,-.34,-1]],['beam',[.32,-.61,1]],
    ['idle',[-1,-.35,.17]],['boost',[.73,-.51,1]],['punch',[-.7,-.2,-1]]
  ]
  const flight=[
    ['hover',[.6,.05,-1]],['dash',[.35,.8,1]],['boost',[1,.3,-1]],
    ['barrel',[.4,.51,1]],['flare',[-.7,.1,1]],['contact',[.65,.15,-1]]
  ]
  const offset={lower:0,upper:6,last:12}[set]??0
  const portrait=Array.from({length:6},(_,i)=>['stand',[.27,.05,-1],offset+i])
  const group=[0,15,16,17,0,17].map((s,i)=>['stand',[.4,.15,-1],s])
  const whole=['lower','upper','last'].includes(set)
  const trio=Array.from({length:6},(_,i)=>[set==='actions'?(i<3?'beam':'boost'):'stand',set==='back'||set==='actions'&&i>=3?[.48,.2,1]:[.4,.1,-1],15+i%3])
  const knees=[[0,0,-1],[-.44,.05,-1],[1,.04,-.83],[1,.03,.17],[.4,0,1],[.12,.03,-1]].map((v,i)=>[i===5?'contact':'stand',v])
  const selected=set==='legs'?knees:whole?portrait:set==='group'?group:['new','back','actions'].includes(set)?trio:set==='flight'?flight:set==='poses'?poses:set==='variants'?variants:set==='joins'?joins:looks
  selected.forEach(([mode,dir,suit],i)=>{
    show(mode,suit)
    const limb=hero.limbs[set==='joins'&&i>=3?0:1]
    if(set==='legs'){
      frame(i,heroScene,v(...dir),i===5?v(0,.52,-.04):v(0,.57,0),1.27)
    }else if(whole||['group','new','back'].includes(set)){
      const close=!whole&&i<3
      frame(i,heroScene,v(...dir),close?v(0,1.63,0):v(0,1.02,0),close?1.05:2.26)
    }else if(set==='actions'){
      frame(i,heroScene,v(...dir),hero.pivot.getWorldPosition(v()).add(v(0,i<3?.25:.01,i<3?-.04:-.24)),i<3?1.7:2.36)
    }else if(set==='detail'||set==='assembly'){
      const at=v(0,1.67,0)
      const views=[[0,0,-1],[.71,.13,-1],[1,.09,.07],[.54,.34,1],[0,.12,1],[-.65,.21,-1]]
      const sizes=[.53,.61,.58,.77,.94,1.05]
      show('stand')
      if(set==='assembly')hero.update(.016,{time:1,showcase:true,suit:0,assembly:[.4,.75,1.34,1.72,1.94,2.1][i]})
      frame(i,heroScene,set==='assembly'?v(.6,.15,-1):v(...views[i]),set==='assembly'?v(0,1.52,0):at.add(v(0,.15-i*.038,0)),set==='assembly'?1.36:sizes[i])
    }else if(set==='flight'){
      const at=hero.pivot.getWorldPosition(v()).add(v(0,.01,i>0&&i<4?-.24:-.04))
      frame(i,heroScene,v(...dir),at,i===5?1.87:2.59)
    }else if(set==='poses'){
      frame(i,heroScene,v(...dir),hero.pivot.getWorldPosition(v()).add(v(0,.26,-.04)),1.57)
    }else{
      const inv=(set==='joins'?limb.elbow:limb.wrist).matrixWorld.clone().invert()
      const unit=new T.Group()
      limb.elbow.traverseVisible(o=>{
        if(!o.isMesh||o.material!==hero.material)return
        const part=new T.Mesh(o.geometry,o.material)
        part.matrixAutoUpdate=false
        part.matrix.multiplyMatrices(inv,o.matrixWorld)
        unit.add(part)
      })
      hand.add(unit)
      if(set==='joins')frame(i,hand,v(...dir),v(0,-.19,0),.55)
      else frame(i,hand,v(...dir),v(0,-.08,-.012),.265)
      hand.remove(unit)
    }
    frames.push({mode,triangleCount:renderer.info.render.triangles,draws:renderer.info.render.calls})
  })
  return frames
}
`,resolveDir:fileURLToPath(new URL('../',import.meta.url))},bundle:true,define:{...embed19(['titan','wardrobe']),DEBUG:'false'},write:false,format:'iife',target:'es2022'})
const file=out+'studio.html'
writeFileSync(file,'<!doctype html><meta charset="utf-8"><style>body{margin:0}</style><script defer src="studio.js"></script>')
writeFileSync(out+'studio.js',js.outputFiles[0].contents)
const browser=await chromium.launch({headless:true,
  executablePath:[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p)),
  args:['--enable-webgl','--enable-unsafe-swiftshader']})
const issues=[]
try{
  const page=await newGamePage(browser,{viewport:{width:1800,height:1200}})
  page.on('pageerror',e=>issues.push(e.message))
  page.on('console',m=>{if(m.type()==='error')issues.push(m.text())})
  await page.goto(pathToFileURL(file).href+(label==='old'?'?titan=0':''))
  assert.deepEqual(issues,[])
  for(const set of (process.argv.length>3?process.argv.slice(3):['legs','new','back','detail','poses','assembly','flight','group','actions','lower','upper','last'])){
    const frames=await page.evaluate(set=>window.test(set),set)
    if(set==='poses'||set==='flight')writeFileSync(out+label+'-'+set+'.json',JSON.stringify(frames,null,2))
    console.log(set,frames[0],frames.at(-1))
    await page.screenshot({path:out+label+'-'+set+'.jpg',quality:96})
  }
  assert.deepEqual(issues,[])
}finally{
  await browser.close()
}
}
