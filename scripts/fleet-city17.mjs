// Real-world lighting and road motion. Stage a local diagnostic in its own
// folder so inspecting the new fleet never replaces a game or release file.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
const base=fileURLToPath(new URL('../',import.meta.url))
const out=base+'test/v17/fleet/'
mkdirSync(out,{recursive:true})
const pageFile=out+'streets.html'
const game=await build({absWorkingDir:base,entryPoints:['src/main.js'],bundle:true,format:'iife',platform:'browser',target:'es2022',write:false,define:{DEBUG:'true'}})
const read=f=>readFileSync(base+f,'utf8')
const jpg=n=>'data:image/jpeg;base64,'+readFileSync(base+'src/textures/'+n+'.jpg').toString('base64')
const font=(name,w)=>'data:font/woff2;base64,'+readFileSync(base+'node_modules/@fontsource/'+name+'/files/'+name+'-latin-'+w+'-normal.woff2').toString('base64')
const styles=['src/style.css','src/sl/controls.css','src/cockpit.css'].map(read).join('\n').replace('DISPLAY_FONT',font('barlow-condensed',800)).replace('UI_FONT',font('oxanium',600))
writeFileSync(pageFile,read('src/index.html').replace('<!--WORDMARK-->',()=>read('src/aegis.svg')).replace('/*STYLE*/',()=>styles)
  .replace('//!GAME',()=>game.outputFiles[0].text.replaceAll('</script','<\\/script')).replace('SKY_TEXTURE',()=>jpg('clouds'))
  .replace('ASPHALT_TEXTURES',()=>JSON.stringify(['Diffuse','nor_gl','Rough'].map(n=>jpg('asphalt-'+n)))))
const browser=await chromium.launch({headless:true,executablePath:[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p)),args:['--enable-webgl','--enable-unsafe-swiftshader']})
const issues=[]
try{
  const page=await newGamePage(browser,{viewport:{width:1440,height:940}})
  page.on('console',m=>{if(m.type()==='error')issues.push(m.text())})
  page.on('pageerror',e=>issues.push(e.message))
  await page.goto(pathToFileURL(pageFile).href+'#capture')
  await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:25000})
  const {shots,visible,batches}=await page.evaluate(()=>{
    const p=pilot,v=p.view,c=v.camera
    p.play()
    p.step(1/60)
    p.hero.root.visible=false
    const shots={},visible={},batches={}
    function shot(name,x,y,z,X,Y,Z,fov=44){
      c.position.set(x,y,z)
      c.fov=fov
      c.lookAt(X,Y,Z)
      c.updateProjectionMatrix()
      c.updateMatrixWorld()
      p.city.update(.00001,0,p.land.ground)
      v.render(p.state().time,c.position,.02,0)
      shots[name]=document.querySelector('#game').toDataURL('image/jpeg',.952).split(',')[1]
      visible[name]=0
      batches[name]={tris:0,calls:0}
      v.scene.traverse(m=>{
        if(!m.visible||!m.isInstancedMesh||!m.name.match(/^(atlas|sable) /))return
        if(m.name.endsWith('paint'))visible[name]+=m.count
        batches[name].tris+=(m.geometry.index.count/3)*m.count
        batches[name].calls++
      })
    }
    shot('street-sable',-1.42,2.4,359.3,-6.49,.938,354,32)
    shot('street-atlas',.9,2.5,325.7,6.49,.937,330,32)
    shot('river-rescue',-126.8,66,54.2,-142,61.65,44,32)
    shot('avenue-skyline',8.4,112,251.2,0,103,230,30)
    shot('crossing',2,14,322,-3,1,297,57)
    const a=pilot.city.fleetStats.helicopters[0]
    const point=c.position.clone().set(...a.position)
    p.breakAt(point,9,point.clone().set(0,-1,0))
    for(let i=0;i<80;i++){
      p.city.update(1/60,0,p.land.ground)
      p.debris.update(1/60,c)
    }
    const [x,y,z]=pilot.city.fleetStats.helicopters[0].position
    shot('damaged',x+13,y+4,z+12,x,y,z,42)
    for(const car of p.city.fleetStats.vehicles.filter(c=>!c.speed&&c.z>320)){
      const direction=point.clone().set(0,-1,0)
      p.city.damage(point.clone().set(car.x,car.y,car.z+1.732),1.2,direction)
      for(let j=0;j<20;j++){
        p.city.update(1/60,0,p.land.ground)
        p.debris.update(1/60,c)
      }
      shot('wreck-'+car.kind,car.x*.051,2.822,car.z+4.75,car.x,.915,car.z,31)
    }
    return {shots,visible,batches}
  })
  for(const [name,data] of Object.entries(shots))writeFileSync(out+name+'.jpg',Buffer.from(data,'base64'))
  console.log(visible,batches)
  assert(visible['street-atlas']>0&&visible['street-sable']>0)
  assert.deepEqual(issues,[])
}finally{
  await browser.close()
  if(issues.length)console.log(issues.map(e=>e.slice(0,510)))
}
