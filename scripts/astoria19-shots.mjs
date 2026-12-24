// From game root, node test/astoria19-shots.mjs [outputDirectory]
import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,mkdirSync,readFileSync as read,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {embed19} from '../scripts/embed19.mjs'
import {build} from 'esbuild'

const output=resolve(process.argv[2]||'artifacts/v19/astoria')
mkdirSync(output,{recursive:true})
const src=join(output,'camera.html')
const bundled=await build({entryPoints:['src/main.js'],bundle:true,format:'iife',platform:'browser',target:'es2022',write:false,define:{...embed19(),DEBUG:'true'}})
const asset=name=>'data:image/jpeg;base64,'+read('src/textures/'+name+'.jpg').toString('base64')
const font=(name,w)=>'data:font/woff2;base64,'+read('node_modules/@fontsource/'+name+'/files/'+name+'-latin-'+w+'-normal.woff2').toString('base64')
const styles=['src/style.css','src/sl/controls.css','src/cockpit.css'].map(path=>read(path,'utf8')).join('\n').replace('DISPLAY_FONT',font('barlow-condensed',800)).replace('UI_FONT',font('oxanium',600))
const html=read('src/index.html','utf8').replace('<!--WORDMARK-->',()=>read('src/aegis.svg','utf8')).replace('/*STYLE*/',()=>styles).replace('//!GAME',()=>bundled.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')).replace('SKY_TEXTURE',()=>asset('clouds')).replace('ASPHALT_TEXTURES',()=>JSON.stringify(['Diffuse','nor_gl','Rough'].map(n=>asset('asphalt-'+n))))
writeFileSync(src,html)
const browser=await chromium.launch({headless:true,executablePath:[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(x=>x&&existsSync(x)),args:['--enable-webgl','--enable-unsafe-swiftshader','--disable-background-timer-throttling']})
const page=await newGamePage(browser,{viewport:{width:1440,height:900}})
const errors=[]
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
const views=[
  ['entry',[22,2.1,291.5],[28.3,3.8,280],51],
  ['corner',[4,6,297],[27,10,277],53],
  ['street',[0,2.3,320],[36,17,261],48],
  ['roof',[1,54,299],[36,37,266],49],
  ['lofts',[51,13,298],[69,10,276],50],
  ['flight',[-4,83,304],[32,16,248],48],
]
const result={}
const specs=[
  {name:'hotel',from:[-4,83,304],to:[32,16,248],fov:48,player:[0,26,303],yaw:-.53,pitch:-.13,
   strikes:[0,41,80,105].map(n=>[n,32,12+n*.25,248,n===0?35:18])},
  {name:'crown',from:[-32,250,-126],to:[52,217,-248],fov:63,player:[0,231,-123],yaw:-.39,pitch:-.2,
   strikes:[[0,52,181,-248,43]]},
  {name:'base',from:[-6,47,313],to:[32,17,248],fov:55,player:[0,26,303],yaw:-.53,pitch:-.13,
   strikes:[0,12,24].map((n,i)=>[n,32,20,226+22*i,21])}
]
try{
  for(const label of ['off','on'])for(const spec of specs){
    await page.goto(pathToFileURL(src).href+'?astoria='+(label==='on'?'1':'0')+'&shot='+spec.name+'#capture')
    await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:45000})
    const frames=await page.evaluate(({views,spec})=>{
      const p=pilot,v=p.view,{camera:c,scene,renderer:r}=v,body=p.hero.root
      p.play()
      p.pos.set(...spec.player);p.vel.setScalar(0);p.setFly(true);p.look(spec.yaw,spec.pitch)
      const render=v.render
      v.render=()=>{}
      for(let i=0;i<34;i++)p.step(1/60)
      const list=[]
      const save=([key,from,to,fov])=>{
        c.position.set(...from);c.fov=fov
        const target=p.pos.clone().set(...to)
        c.lookAt(target);c.updateProjectionMatrix();c.updateMatrixWorld()
        body.visible=false
        v.shadow()
        render(p.state().time,target)
        const jpg=r.domElement.toDataURL('image/jpeg',.965).split(',')[1]
        const geom=scene.children.filter(m=>m.name.startsWith('Astoria •')).map(m=>[m.name,m.geometry.drawRange.count/3])
        list.push({key,jpg,geom})
      }
      if(spec.name==='hotel')views.forEach(save)
      const snap=n=>save([(spec.name==='hotel'?'hit':spec.name)+'-'+n,spec.from,spec.to,spec.fov])
      snap(0)
      const pos=p.pos.clone(),aim=pos.clone().set(-1,-.2,0)
      for(let n=0;n<200;n++){
        for(const [tick,x,y,z,radius] of spec.strikes)if(n===tick)p.breakAt(pos.set(x,y,z),radius,aim)
        p.trace(p.pos,aim,450,0,true)
        p.step(1/60)
        if([0,20,41,59,77,95,113,131,152,188].includes(n))snap(n+1)
      }
      return list
    },{views,spec})
    for(const {key,jpg} of frames){
      const data=Buffer.from(jpg,'base64')
      assert(data.length>100000,'blank capture '+key)
      writeFileSync(join(output,label+'-'+key+'.jpg'),data)
    }
    result[label+'-'+spec.name]=frames.map(({key,geom})=>({key,geom}))
    console.log(label,spec.name,frames.length,frames[0].geom)
  }
  writeFileSync(join(output,'shots.json'),JSON.stringify({result,errors},null,2))
  assert.deepEqual(errors,[])
}finally{await browser.close()}
