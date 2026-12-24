import {chromium} from 'playwright-core'
import {newGamePage} from './game-page.mjs'
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
const out=resolve(process.argv[2]||'test/v19/frames')
mkdirSync(out,{recursive:true})
const executablePath=[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p))
const browser=await chromium.launch({headless:true,executablePath,args:['--enable-webgl','--disable-background-timer-throttling']})
const page=await newGamePage(browser,{viewport:{width:1920,height:1080}})
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
try{
  for(const name of (process.argv[3]?[process.argv[3]]:['baseline','candidate'])){
    await page.goto(pathToFileURL(resolve(name==='baseline'?'test/v19/baseline.html':'test/diagnostics.html')).href+'#capture')
    await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:45000})
    const frames=await page.evaluate(()=>{
      const p=pilot,v=p.view,c=v.camera,body=p.hero.root
      const result={}
      const save=key=>result[key]=v.renderer.domElement.toDataURL('image/jpeg',.965).split(',')[1]
      const showroom=v.showcase
      v.showcase=()=>{}
      for(let i=0;i<48;i++)p.step(1/60)
      v.showcase=showroom
      c.clearViewOffset()
      const shot=(eye,to,fov)=>{c.position.set(...eye);c.fov=fov;c.lookAt(...to);c.updateProjectionMatrix();c.updateMatrixWorld()}
      shot([.49,1.695,1.81],[0,1.686,0],28)
      v.showcase(p.bay.scene);save('titan-close')
      shot([-.99,1.28,3.55],[0,1.053,0],37)
      v.showcase(p.bay.scene);save('titan-full')
      p.play()
      const render=v.render
      v.render=()=>{}
      const target=p.pos.clone()
      function city(key,eye,to,fov) {
        p.pos.set(...eye);p.vel.setScalar(0);p.setFly(true);p.look(-.31,-.13)
        for(let i=0;i<21;i++)p.step(1/60)
        shot(eye,to,fov)
        body.visible=false;v.shadow();render(p.state().time,target.set(...to));save(key)
      }
      city('astoria-close',[22.5,2.29,292.4],[29.21,3.73,280],50)
      city('cart',[16.65,1.79,291.81],[21.23,1.77,284.65],32)
      city('entrance',[16.09,2.62,296.43],[27.73,3.24,282.7],40)
      city('terrace',[61.5,2.26,290.41],[68.2,2.02,282.04],36)
      city('bus',[3.23,1.93,246],[11.3,1.89,239.09],36)
      city('overhead',[13,55,285],[36,40,258],45)
      return result
    })
    for(const [key,data] of Object.entries(frames))writeFileSync(join(out,name+'-'+key+'.jpg'),Buffer.from(data,'base64'))
    assert.deepEqual(errors,[])
    console.log(name,Object.keys(frames))
  }
} finally {await browser.close()}
