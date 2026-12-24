import {audioSource} from './audio-source.mjs'
// Distance cues for the two hand emitters, independent of impacts.
// node test/stereo.mjs [output.f32] [path/to/older/sound.js]
import {chromium} from 'playwright-core'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
const browser=await chromium.launch({headless:true,executablePath:[
  process.env.STEEL_BROWSER,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
].find(p=>p&&existsSync(p))})
const errors=[]
try{
  const page=await browser.newPage()
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.addScriptTag({content:audioSource(process.argv[3])})
  const {metrics,raw}=await page.evaluate(async save=>{
    const rate=48000
    async function render(distance,show=false,suit=0,hz=60){
      let ctx,t=0
      const seconds=show?8:4
      window.AudioContext=class extends OfflineAudioContext{
        constructor(){super(2,rate*seconds,rate);ctx=this}
        get currentTime(){return t}
        resume(){return Promise.resolve()}
      }
      const s=window.audio()
      s.init();s.suit(suit)
      for(let f=0;f<hz*seconds;f++){
        t=f/hz
        const frame=t*60
        const beam=show?(frame>=160&&frame<396):(frame>=90&&frame<192)
        const d=show?(t<.9?6:t<3.6?142:t<4.7?8:t<5.7?180:21):distance
        const sequence=show?[12,57,90,104,118,132]:[12,57]
        const hand=sequence.indexOf(frame)
        if(hand>=0)s.prime(hand%2)
        const shot=sequence.indexOf(frame-4)
        if(shot>=0){s.shot(false,shot%2,d);if(show)s.impact()}
        if(beam && f%Math.round(hz/10)===0){s.shot(true,0,d);if(show)s.impact()}
        s.update(false,0,0,true,{laser:beam,grounded:true})
      }
      const out=await ctx.startRendering()
      return [out.getChannelData(0),out.getChannelData(1)]
    }
    const rms=(pair,start,end,mode='mix')=>{
      let sq=0,n=0
      for(let i=Math.round(rate*start);i<Math.round(rate*end);i++){
        const l=pair[0][i],r=pair[1][i]
        const value=mode==='left'?l:mode==='right'?r:mode==='side'?(l-r)*.5:(l+r)*.5
        sq+=value*value;n++
      }
      return Math.sqrt(sq/n)
    }
    const delta=(a,b)=>a.map((v,j)=>v.map((n,i)=>n-b[j][i]))
    const near=await render(6),far=await render(180),diff=delta(near,far)
    const phase=(start,end)=>{
      const level=rms(near,start,end)
      return {level,side:rms(near,start,end,'side'),far:rms(far,start,end),farSide:rms(far,start,end,'side'),difference:rms(diff,start,end)/level}
    }
    const metrics={
      pickup:phase(.215,.262),launch:phase(.269,.29),pass:phase(.315,.43),
      tail:phase(.45,.623),hold:phase(1.885,3.155),release:phase(3.21,3.49),
      left:rms(near,.27,.306,'left')/rms(near,.27,.306,'right'),
      right:rms(near,1.02,1.056,'right')/rms(near,1.02,1.056,'left'),
    }
    const tracks=await render(2,true)
    let peak=0,raw=''
    const pcm=new Float32Array(tracks[0].length*2)
    for(let i=0;i<pcm.length;i++){
      const n=tracks[i%2][i>>1];pcm[i]=n
      peak=Math.max(peak,Math.abs(n))
    }
    metrics.peak=peak
    if(save){
      const bytes=new Uint8Array(pcm.buffer)
      for(let i=0;i<bytes.length;i+=24576)raw+=btoa(String.fromCharCode(...bytes.subarray(i,i+24576)))
    }
    return {metrics,raw}
  },!!process.argv[2])
  console.log(metrics)
  if(raw)writeFileSync(process.argv[2],Buffer.from(raw,'base64'))
  assert.deepEqual(errors,[])
  assert(metrics.peak>.2&&metrics.peak<.88)
  assert(metrics.left>1.3&&metrics.right>1.3)
  assert(metrics.pickup.difference<.001&&metrics.launch.difference<.035,'range altered palm precharge or onset')
  assert(metrics.pass.difference>.12&&metrics.hold.difference>.12,'missing distance cues')
  assert(metrics.hold.side>metrics.hold.farSide*1.25,'beam does not widen near the target')
  assert(metrics.tail.far>metrics.tail.level*1.1,'missing long-range trail')
  assert(Math.abs(metrics.hold.level/metrics.hold.far-1)<.18,'distance causes excessive loudness change')
  console.log('STEREO OK')
}finally{await browser.close()}
