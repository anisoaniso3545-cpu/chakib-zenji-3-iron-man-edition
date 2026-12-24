// From the game root: node test/audio32.mjs
// Add --render to also measure the real Web Audio output in headless Chrome.
import {strict as assert} from 'node:assert'
import {audio} from '../src/sound.js'

const defaults={master:1,ambience:1,flight:1,effects:1,ui:1}
const mix={master:.77,ambience:.48,flight:.53,effects:.67,ui:.71}
const sound=audio()
assert.deepEqual(sound.getMix(),defaults)
sound.setMix({effects:-7,master:2,ui:NaN,flight:Infinity,ambience:'',unused:2})
assert.deepEqual(sound.getMix(),{...defaults,effects:0})
sound.setMix(mix)
sound.getMix().ui=.3
assert.deepEqual(sound.getMix(),mix)
sound.setMuted(true)
assert(sound.muted)
assert.equal(sound.toggle(),true)
assert.equal(sound.muted,false)

// Trace all paths, including the four echo sends. Distinct gains identify
// the category controls without exporting any test handles into production.
const sources=[],nodes=[]
const param=()=>({
  value:0,
  setTargetAtTime(v,t,tau){assert(Number.isFinite(v)&&t>=0&&tau>0);this.value=v},
  setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){},cancelScheduledValues(){}
})
function node(){
  const n={outputs:[],connect(next){this.outputs.push(next);return next}}
  nodes.push(n)
  return n
}
let ctx
class Probe {
  constructor(){ctx=this;this.currentTime=0;this.sampleRate=48000;this.destination=node()}
  createGain(){return Object.assign(node(),{gain:param()})}
  createDelay(){return {...node(),delayTime:param()}}
  createStereoPanner(){return {...node(),pan:param()}}
  createBiquadFilter(){return {...node(),gain:param(),frequency:param(),Q:param()}}
  createDynamicsCompressor(){return {...node(),threshold:param(),knee:param(),attack:param(),release:param(),ratio:param()}}
  createWaveShaper(){return node()}
  createPeriodicWave(){return {}}
  createBuffer(ch,n,rate){
    assert.equal(ch,1)
    const samples=new Float32Array(n)
    return {duration:n/rate,getChannelData:()=>samples}
  }
  createBufferSource(){
    return {...node(),playbackRate:param(),start(){sources.push(this)},stop(t){this.stopTime=t}}
  }
  createOscillator(){return {...this.createBufferSource(),frequency:param(),setPeriodicWave(){}}}
}
globalThis.window={AudioContext:Probe}
sound.init()
delete globalThis.window
const byGain=v=>nodes.find(n=>n.gain?.value===v)
const master=byGain(mix.master)
const buses={ambience:byGain(mix.ambience),effects:byGain(mix.effects),flight:byGain(mix.flight),ui:byGain(.59*mix.ui)}
assert(master&&Object.values(buses).every(Boolean))
const capture=fn=>{
  const before=sources.length
  ctx.currentTime+=.25
  fn()
  return sources.slice(before)
}
function routes(source,seen=[]){
  if(source===ctx.destination)return [seen]
  return source.outputs.flatMap(next=>routes(next,[...seen,source]))
}
function check(group,list){
  assert(list.length>0,group+' silent')
  for(const src of list){
    const paths=routes(src)
    assert.equal(paths.length,group==='ui'?1:5)
    for(const path of paths){
      assert(path.includes(master))
      assert.deepEqual(Object.keys(buses).filter(k=>path.includes(buses[k])),[group])
    }
  }
}
check('ui',capture(()=>{sound.click();sound.latch(1)}))
check('ambience',capture(()=>sound.update(false,0,0,true,{spill:1})))
check('ambience',capture(()=>sound.update(false,22,0,true,{grounded:false,ride:'coaster'})))
check('effects',capture(()=>{sound.impact(true);sound.collapse();sound.combat('chest');sound.shot(false)}))
check('flight',capture(()=>sound.trick('loop')))
check('flight',capture(()=>sound.update(true,0,0,true)))
check('effects',capture(()=>sound.update(true,0,0,true,{laser:true,flame:true})))
for(const key of Object.keys(buses)){
  sound.setMix({[key]:0})
  assert.equal(buses[key].gain.value,0)
  for(const other in buses)if(key!==other)assert(buses[other].gain.value>0)
  sound.setMix({[key]:mix[key]})
}
assert.deepEqual(sound.getMix(),mix)
sound.setMix({effects:0,ui:0,flight:0,ambience:0})
assert.equal(capture(()=>{
  sound.click();sound.latch(0);sound.shot(false);sound.collapse();sound.trick('roll')
  sound.update(true,110,1,true,{spill:1})
}).length,0)
sound.setMix(mix)
capture(()=>{sound.collapse();sound.update(true,90,1,true)})
sound.setMuted(true)
assert.equal(master.gain.value,0)
assert(sources.filter(s=>s.loop).every(s=>s.stopTime<=ctx.currentTime+.075))
sound.setMix({master:.35,flight:.2})
assert.equal(master.gain.value,0)
assert.equal(capture(()=>{sound.click();sound.impact();sound.update(true,90,1,true)}).length,0)
assert.equal(sound.toggle(),true)
assert.equal(master.gain.value,.35)
assert.equal(buses.flight.gain.value,.2)
sound.setMix({master:0})
assert.equal(master.gain.value,0)
assert.equal(capture(()=>sound.combat('chest')).length,0)
sound.setMix({master:.52})
assert.equal(master.gain.value,.52)
check('ui',capture(()=>{sound.update(false,0,0,false);sound.click()}))
console.log('Audio paths OK • all categories, reflections, live gain, mute, pause')

if(process.argv.includes('--render')){
  const {existsSync}=await import('node:fs')
  const {chromium}=await import('playwright-core')
  const {newGamePage}=await import('./game-page.mjs')
  const {audioSource}=await import('./audio-source.mjs')
  const executablePath=[process.env.STEEL_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p))
  const browser=await chromium.launch({executablePath,headless:true})
  try{
    const page=await newGamePage(browser)
    await page.addScriptTag({content:audioSource()})
    const rms=await page.evaluate(async()=>{
      // Same busy scene with one bus isolated at a time. Vary master, mute
      // and the live slider without changing the source or its clock.
      const hz=48000,parts=['ambience','flight','effects','ui']
      async function render(only,master=1){
        let t=0,context
        window.AudioContext=class extends OfflineAudioContext {
          constructor(){super(2,hz*4,hz);context=this}
          get currentTime(){return t}
          resume(){return Promise.resolve()}
        }
        const s=window.audio()
        s.setMix(Object.fromEntries(parts.map(k=>[k,+(only===k)])))
        s.setMix({master})
        s.init()
        for(let i=0;i<240;i++){
          t=i/60
          if(i===60)s.setMix({[only]:0})
          if(i===120)s.setMix({[only]:1})
          if(i===180)s.setMuted(true)
          if(i%12===0){s.latch(1);s.shot(false);s.impact()}
          s.update(true,82,.7,true,{laser:true,spill:.7})
        }
        const out=await context.startRendering()
        return [0,1,2,3].map(sec=>{
          let sum=0,count=0
          for(let c=0;c<2;c++){
            const data=out.getChannelData(c)
            for(let i=(sec+.6)*hz|0;i<(sec+.98)*hz;i++){sum+=data[i]**2;count++}
          }
          return Math.sqrt(sum/count)
        })
      }
      const result={}
      for(const key of parts)result[key]=await render(key)
      result.half=await render('flight',.5)
      return result
    })
    for(const [key,[first,quiet,resumed,muted]] of Object.entries(rms)){
      assert(first>.001&&resumed>.001,key+' did not play or recover')
      assert(quiet<1e-5&&muted<1e-5,key+' leaked after muting')
    }
    assert(Math.abs(rms.half[0]/rms.flight[0]-.5)<.001,'master changed the dynamics')
    console.log('Offline mix RMS OK',rms)
  }finally{await browser.close()}
}
