// From game root, node test/tower20-shots.mjs [outputDirectory]
import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,mkdirSync,readFileSync as read,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
import {embed19} from '../scripts/embed19.mjs'
import {build} from 'esbuild'

const output=resolve(process.argv[2]||'artifacts/v20/tower')
mkdirSync(output,{recursive:true})
const src=join(output,'tower20-camera.html')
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
  ['entry',[-156,183,231],[-156,196,150],52],
  ['landing',[-156,180,201],[-156,180,150],62],
  ['badge',[-184,201,216],[-156,206.5,160],46],
  ['centre',[-156,179,161],[-156,179,24],67],
  ['outbound',[-156,188,-28],[-156,189,111],54],
  ['across',[-245,217,27],[-156,192,105],54],
  ['city',[-344,154,-117],[-156,135,125],54],
  ['distant',[-485,195,-190],[-156,136,135],40],
  ['skyline',[-26,144,-101],[-156,151,145],58]
]
try{
  await page.goto(pathToFileURL(src).href+'#capture')
  await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:45000})
  const frames=await page.evaluate(views=>{
    const p=pilot,v=p.view,{camera:c,scene,renderer:r}=v,body=p.hero.root
    p.play()
    p.pos.set(-156,181,203);p.vel.setScalar(0);p.setFly(true);p.look(0,0)
    const render=v.render
    v.render=()=>{}
    for(let i=0;i<34;i++)p.step(1/60)
    body.visible=false
    const tower=scene.getObjectByName('AEGIS Tower A')
    return views.map(([key,from,to,fov])=>{
      c.clearViewOffset()
      c.position.set(...from);c.fov=fov
      const target=p.pos.clone().set(...to)
      c.lookAt(target);c.updateProjectionMatrix();c.updateMatrixWorld()
      v.shadow()
      render(p.state().time,target)
      const jpg=r.domElement.toDataURL('image/jpeg',.965).split(',')[1]
      return {key,jpg,triangles:tower.geometry.drawRange.count/3}
    })
  },views)
  for(const {key,jpg} of frames){
    const data=Buffer.from(jpg,'base64')
    assert(data.length>30000,'blank capture '+key)
    writeFileSync(join(output,'tower-'+key+'.jpg'),data)
  }
  writeFileSync(join(output,'shots.json'),JSON.stringify({views,triangles:frames.map(({key,triangles})=>[key,triangles]),errors},null,2))
  assert.deepEqual(errors,[])
  console.log('Tower views OK',frames.length,'triangles',frames[0].triangles)
}finally{await browser.close()}
