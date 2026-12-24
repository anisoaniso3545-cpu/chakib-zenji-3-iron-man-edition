// Standalone model inspection. Does not read or replace a game build.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
const base=fileURLToPath(new URL('../',import.meta.url))
const out=base+'test/v17/fleet/'
mkdirSync(out,{recursive:true})
const contents=`
import * as T from 'three'
import {roadModel,helicopter} from './src/fleet.js'
import {makeView} from './src/view.js'
async function main(){
  const view=await makeView(document.getElementById('game'))
  const {scene,renderer,camera}=view
  for(const child of [...scene.children])if(!child.isLight)scene.remove(child)
  renderer.setSize(1440,940)
  renderer.shadowMap.enabled=false
  scene.fog=null
  scene.background=new T.Color(0x536070)
  const fill=new T.DirectionalLight(0xffebce,1.4)
  fill.position.set(6,5,4)
  scene.add(fill)
  const floor=new T.Mesh(new T.PlaneGeometry(200,200).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:0x48566a,roughness:.43}))
  scene.add(floor)
  const cv=document.createElement('canvas');cv.width=cv.height=128
  const ctx=cv.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64)
  g.addColorStop(0,'rgba(0,0,0,.94)');g.addColorStop(.51,'rgba(0,0,0,.74)');g.addColorStop(1,'rgba(0,0,0,0)')
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
  const shadow=new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:new T.CanvasTexture(cv),transparent:true}))
  scene.add(shadow)
  let previous=null
  window.drawModel=(kind,angle,fine=true)=>{
    if(previous)scene.remove(previous)
    const car=kind==='atlas'||kind==='sable'
    const root=car?new T.Group():helicopter(kind).root
    if(car){
      const carBody=roadModel(kind,fine)
      const mats={
        paint:new T.MeshStandardMaterial({color:kind==='sable'?0x008e99:0xf9801b,roughness:.27,metalness:.27}),
        trim:new T.MeshStandardMaterial({roughness:.38,metalness:.23,vertexColors:true}),
        glass:new T.MeshStandardMaterial({roughness:.11,metalness:.23,envMapIntensity:1.55,vertexColors:true}),
        lamps:new T.MeshBasicMaterial({vertexColors:true})
      }
      for(const [part,geo] of Object.entries(carBody)){
        const mesh=new T.Mesh(geo,mats[part]??mats.trim)
        root.add(mesh)
        if(part==='wheels'){
          const rear=mesh.clone()
          rear.position.z=2.88
          root.add(rear)
        }
      }
    }else{
      root.getObjectByName('Main rotor').rotation.y=.24
      root.getObjectByName('Tail rotor').rotation.x=.64
    }
    const floorY=car?-.003:kind==='rescue'?-1.679:-1.477
    floor.position.y=floorY
    shadow.position.y=floorY+.002
    shadow.scale.set(car?3.7:5,1,car?7.2:8)
    previous=root
    scene.add(root)
    const r=car?8.3:22.3,offset=car?0:-1.33
    camera.position.set(Math.sin(angle)*r,car?3:4,Math.cos(angle)*r+offset)
    camera.fov=car?25:26
    camera.lookAt(0,car?.784:.241,offset)
    camera.updateProjectionMatrix()
    renderer.render(scene,camera)
    return renderer.info.render.triangles
  }
}
main()
`
const script=await build({stdin:{contents,resolveDir:base},bundle:true,format:'iife',platform:'browser',target:'es2022',write:false,minify:true})
const pageFile=out+'garage.html'
writeFileSync(pageFile,'<!doctype html><meta charset="UTF-8"><style>body{margin:0}</style><canvas id="game"></canvas><script id="sky" type="text/plain">data:image/jpeg;base64,'+readFileSync(base+'src/textures/clouds.jpg').toString('base64')+'</script><script>'+script.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'</script>')
const browser=await chromium.launch({headless:true,executablePath:[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p)),args:['--enable-webgl','--enable-unsafe-swiftshader']})
const issues=[]
try{
  const page=await newGamePage(browser,{viewport:{width:1440,height:940}})
  page.on('console',m=>{if(m.type()==='error')issues.push(m.text())})
  page.on('pageerror',e=>issues.push(e.message))
  await page.goto(pathToFileURL(pageFile).href)
  await page.waitForFunction(()=>typeof drawModel==='function',null,{timeout:16000})
  for(const kind of ['atlas','sable','rescue','skyline'])for(const [name,angle] of [['front',.82],['rear',-2.29],['profile',1.567]]){
    const triangles=await page.evaluate(opts=>drawModel(...opts),[kind,angle])
    await page.screenshot({path:out+kind+'-'+name+'.jpg',quality:94})
    console.log(kind,name,triangles)
  }
  assert.deepEqual(issues,[])
}finally{
  await browser.close()
  if(issues.length)console.log(issues.map(e=>e.slice(0,550)))
}
