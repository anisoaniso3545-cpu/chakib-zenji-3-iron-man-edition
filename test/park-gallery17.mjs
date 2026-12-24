// Standalone visual regression of the shipped game paths, using its real
// renderer, aim trace, breakAt(), terrain and Restore city entry point.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {readFileSync as read, writeFileSync, mkdirSync, existsSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {strict as assert} from 'node:assert'

const out=resolve('test/v17/park')
mkdirSync(out,{recursive:true})
const html=resolve(out,'parks.html')
const src=await build({entryPoints:['src/main.js'],bundle:true,format:'iife',platform:'browser',target:'es2022',write:false,define:{DEBUG:'true'}})
const texture=n=>'data:image/jpeg;base64,'+read('src/textures/'+n+'.jpg').toString('base64')
const font=(name,w)=>'data:font/woff2;base64,'+read('node_modules/@fontsource/'+name+'/files/'+name+'-latin-'+w+'-normal.woff2').toString('base64')
const styles=['src/style.css','src/sl/controls.css','src/cockpit.css'].map(path=>read(path,'utf8')).join('\n').replace('DISPLAY_FONT',font('barlow-condensed',800)).replace('UI_FONT',font('oxanium',600))
writeFileSync(html,read('src/index.html','utf8').replace('<!--WORDMARK-->',()=>read('src/aegis.svg','utf8')).replace('/*STYLE*/',()=>styles)
  .replace('//!GAME',()=>src.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')).replace('SKY_TEXTURE',()=>texture('clouds'))
  .replace('ASPHALT_TEXTURES',()=>JSON.stringify(['Diffuse','nor_gl','Rough'].map(n=>texture('asphalt-'+n)))))
const browser=await chromium.launch({headless:true,
  executablePath:[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p)),
  args:['--enable-webgl','--enable-unsafe-swiftshader']})
try{
  const page=await newGamePage(browser,{viewport:{width:1600,height:960}})
  const errors=[]
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(-440))}})
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  await page.goto(pathToFileURL(html).href+'#capture')
  await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:42000})
  const warm=await page.evaluate(async()=>{
    const p=pilot,v=p.view
    await v.warm(p.hero.root,()=>true)
    const program=v.renderer.properties.get(p.city.divot).currentProgram
    return {enabled:!!v.renderer.extensions.has('KHR_parallel_shader_compile'),id:program?.id??null}
  })
  await page.click('#start')
  const result=await page.evaluate(()=>{
    const p=pilot,{city,land,view:v}=p,c=v.camera
    const site=city.parks.find(a=>a.x===-260&&a.z===248)
    const point=(x,y,z)=>p.pos.clone().set(site.x+site.c*x+site.s*z,y,site.z+site.c*z-site.s*x)
    const down=p.pos.clone().set(0,-1,0),frames={}
    p.pos.copy(point(0,20,19));p.vel.setScalar(0);p.setFly(true);p.look(0,-.7)
    for(let i=0;i<7;i++)p.step(1/30)
    function shot(name,x,y,z,X,Y,Z,fov=57){
      c.position.copy(point(x,y,z));c.lookAt(point(X,Y,Z));c.fov=fov;c.updateProjectionMatrix();c.updateMatrixWorld()
      p.hero.root.visible=false;v.shadow();v.render(p.state().time,c.position,.02,0)
      frames[name]=document.querySelector('#game').toDataURL('image/jpeg',.962).split(',')[1]
      p.hero.root.visible=true
    }
    const overview=n=>shot(n,7,54,49,0,0,0,66)
    overview('overview')
    shot('fountain',8,2,12,-2,2,0)
    shot('basketball',9,2.4,-5.7,18,1,-17)
    shot('cafe',-9,2.3,14,-20,1.9,19)
    shot('pergola',8,2.1,19,21,2.1,21)
    shot('flowers',-2,2.1,-16,-11,2.6,-16)
    const hit=(x,z,r)=>{
      const h=p.trace(point(x,16,z),down,40,0,true)
      return [h.garden||'ground',p.breakAt(h.point,r,down),h.point.y]
    }
    const before=city.parkStats
    p.setFly(false);p.pos.copy(point(0,9,0));p.vel.setScalar(0)
    for(let i=0;i<120;i++)p.motion(1/60)
    const landing={y:p.pos.y,landed:p.state().landed}
    p.setFly(true);p.pos.copy(point(0,20,19));p.vel.setScalar(0)
    const strikes=[hit(0,0,13),hit(17,-18,6),hit(-16,15,4),hit(20,21,5),hit(-18,-21,6)]
    for(let i=0;i<8;i++)p.step(1/30)
    overview('shock')
    const program=v.renderer.properties.get(city.divot).currentProgram?.id??null
    for(let i=0;i<66;i++)city.update(1/30,i/30,land.ground)
    overview('impact')
    shot('rubble',8,4,12,0,-1,0)
    const broken=city.parkStats,depth=land.ground(site.x,site.z)
    p.play(false,true);p.step(.025)
    overview('restored')
    return {frames,before,strikes,broken,depth,restored:city.parkStats,level:land.ground(site.x,site.z),program,landing}
  })
  for(const [name,data] of Object.entries(result.frames))writeFileSync(resolve(out,name+'.jpg'),Buffer.from(data,'base64'))
  delete result.frames
  console.log(result,warm)
  assert(result.landing.landed&&Math.abs(result.landing.y-3.92)<.05)
  if(warm.enabled)assert(warm.id!==null&&warm.id===result.program,'Unexpected terrain shader recompilation')
  assert.deepEqual(errors,[])
  assert(result.strikes[0][0]==='fountain'&&result.strikes[1][0]==='ground')
  assert(result.strikes.every(([,n])=>n>0))
  assert(result.broken.loose>4&&result.broken.trees&&result.broken.broken>18)
  assert(result.depth<-1&&result.level===0)
  assert.deepEqual(result.before,result.restored)
  // Exercise the real bindings too, including the camera-to-palm trace.
  for(const button of ['left','right']){
    const entry=await page.evaluate(button=>{
      const p=pilot
      p.play(false,true)
      p.pos.set(button==='left'?-260.9:-243.9,button==='left'?23:18,button==='left'?269:250)
      p.vel.setScalar(0);p.setFly(true);p.look(0,-.78)
      for(let j=0;j<20;j++)p.step(1/30)
      return p.state().hitCount
    },button)
    await page.mouse.move(800,480)
    await page.mouse.down({button})
    const hit=await page.evaluate(()=>{
      const p=pilot
      for(let j=0;j<6;j++)p.step(1/30)
      let level=0
      for(let x=-246;x<-239;x++)for(let z=225;z<235;z++)level=Math.min(level,p.land.ground(x,z))
      return {hits:p.state().hitCount,stats:p.city.parkStats,level}
    })
    await page.mouse.up({button})
    await page.screenshot({path:resolve(out,button+'.jpg'),quality:92})
    console.log(button,hit)
    assert(hit.hits>entry)
    if(button==='left')assert(hit.stats.broken>0)
    else assert(hit.level<-.1)
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
