import {audioSource} from './audio-source.mjs'
// Movement and impact signatures, including the release of unused sources.
// node test/soundscape.mjs [output.f32] [path/to/older/sound.js]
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
    const rate=48000,seconds=36,hz=60
    let ctx,t=0
    const sources=[]
    function follow(n){
      const start=n.start,stop=n.stop
      const item={start:Infinity,end:Infinity}
      n.start=function(...args){item.start=args[0]||0;sources.push(item);return start.apply(n,args)}
      n.stop=function(time){item.end=time;return stop.call(n,time)}
      return n
    }
    window.AudioContext=class extends OfflineAudioContext {
      constructor(){super(2,rate*seconds,rate);ctx=this}
      get currentTime(){return t}
      resume(){return Promise.resolve()}
      createOscillator(){return follow(super.createOscillator())}
      createBufferSource(){return follow(super.createBufferSource())}
    }
    const a=window.audio()
    a.init()
    const moves=['roll','flip','reverse','dash','loop','wall']
    const punches=['punch','cross','kick','uppercut']
    for(let i=0;i<hz*seconds;i++){
      t=i/hz
      if(i===2)a.click()
      if(i===24)a.latch(1)
      if(i===36)a.latch(7)
      if(i===47)a.latch(9)
      const runway=t>=1.15&&t<3.85,flight=t>=3.85&&t<11.85
      const boost=+(t>=4.1&&t<5.68)
      const speed=runway?12:boost?121:flight?t<10.98?40:4:0
      const vertical=t>=11.4&&flight?-28:0
      const flame=t>=24.35&&t<26.2
      const tricks=[363,406,464,518,551,642]
      if(tricks.includes(i))a.trick(moves[tricks.indexOf(i)],i===363?-1:1)
      if(i===688)a.impact(false,'scrape')
      if(i===759)a.trick('backroll')
      if(i===812)a.trick('dodge',-1)
      if(i>=840&&i<984){
        const part=punches[Math.floor((i-840)/36)]
        if(i%36===12)a.combat(part)
        if(i%36===21)a.combat('hit',part)
      }
      if(i===1000||i===1027||i===1056)a.combat('hostile')
      if(i===1008)a.combat('guard')
      if(i===1035)a.combat('hurt')
      if(i===1064)a.combat('parry')
      if(i===1110)a.combat('lift')
      if(i===1157)a.combat('throw')
      if(i===1198)a.impact(false,'water')
      if(i===1250)a.combat('charge')
      if(i===1278)a.combat('chest')
      if(i===1292)a.impact(false,'chest')
      for(let j=0;j<6;j++){
        if(i===1361+j*5)a.combat('salvo',j%2?1:-1)
        if(i===1389+j*5)a.impact(false,'salvo')
      }
      if(i===1590)a.combat('charge')
      if(i===1613)a.combat('sweep')
      if(i===1710)a.impact(true)
      if(i===1790)a.combat('ko')
      if(i===1870)a.trick('clear')
      if(i>=1920&&i<1970){
        if(i%8===0){a.shot(false,i%16===0?0:1,12);a.impact(true);a.collapse(65);a.combat('salvo');a.combat('hurt')}
        if(i%6===0)a.shot(true,0,9)
      }
      const playing=i>=60&&(i<1980||i>=2034)
      a.update(flight,speed,boost,playing,{runway,vertical,grounded:!flight,cover:+(runway||flight&&t<5),
        charge:runway&&t>3.74?(t-3.74)/.11:0,flame,laser:i>=1920&&i<1970,altitude:flight?12:0})
    }
    const buffer=await ctx.startRendering()
    const l=buffer.getChannelData(0),r=buffer.getChannelData(1)
    function count(time){
      return sources.filter(v=>v.start<=time&&v.end>time).length
    }
    function rms(a,b,mode='middle'){
      const start=Math.round(a*rate),end=Math.round(b*rate)
      let sum=0
      for(let i=start;i<end;i++){
        const s=mode==='left'?l[i]:mode==='right'?r[i]:(l[i]+r[i])*.5
        sum+=s*s
      }
      return Math.sqrt(sum/(end-start))
    }
    function bass(a,b){
      const start=Math.round(a*rate),n=Math.round((b-a)*rate)
      let low=0,sum=0
      const signal=new Float64Array(n)
      for(let i=0;i<n;i++){
        const s=(l[i+start]+r[i+start])*(.5-.5*Math.cos(2*Math.PI*i/n))
        sum+=s*s;signal[i]=s
      }
      for(let bin=Math.ceil(20*n/rate);bin<=Math.floor(75*n/rate);bin++){
        let re=0,im=0
        for(let i=0;i<n;i++){
          const theta=i*2*Math.PI*bin/n
          re+=signal[i]*Math.cos(theta);im+=signal[i]*Math.sin(theta)
        }
        low+=re*re+im*im
      }
      return 2*low/(n*sum)
    }
    let peak=0,raw=''
    const pcm=save?new Float32Array(l.length*2):null
    for(let i=0;i<l.length;i++){
      peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]))
      if(save){pcm[2*i]=l[i];pcm[2*i+1]=r[i]}
    }
    if(save){
      const bytes=new Uint8Array(pcm.buffer)
      for(let i=0;i<bytes.length;i+=24576)raw+=btoa(String.fromCharCode(...bytes.subarray(i,i+24576)))
    }
    const levels={
      latch:rms(.38,.93),run:rms(1.42,2),spool:rms(3.43,3.8),lift:rms(3.89,4.3),
      fast:rms(4.66,5.51),slow:rms(11.25,11.44),loop:rms(9.86,10.43),wall:rms(10.73,10.98),
      land:rms(11.86,12.12),roll:rms(12.69,13.3),dodge:rms(13.56,13.86),jab:rms(14.03,14.31),
      kick:rms(15.24,15.56),parry:rms(17.75,18.05),car:rms(18.53,19.65),water:rms(20.13,20.56),
      chest:rms(21.33,21.87),salvo:rms(22.69,23.38),flame:rms(24.55,26.01),sweep:rms(26.99,27.87),
      ko:rms(29.88,30.52),clear:rms(31.19,31.43),stress:rms(32.16,32.79),
    }
    const metrics={peak,levels,ignitionBass:bass(3.91,4.23),boostBass:bass(4.74,5.19),
      startup:count(0),runSources:count(3.8),flightSources:count(5.32),pauseSources:count(33.64),
      idleSources:count(35.85),paused:rms(33.39,33.85),idle:rms(34.85,35.88),
      left:rms(22.69,22.74,'left')/rms(22.69,22.74,'right')}
    return {metrics,raw}
  },!!process.argv[2])
  console.log(metrics)
  if(raw)writeFileSync(process.argv[2],Buffer.from(raw,'base64'))
  assert.deepEqual(errors,[])
  const m=metrics
  assert(m.peak>.38&&m.peak<.79,'peak control')
  assert(m.startup===0&&m.idleSources<=6&&m.pauseSources===0,'leaked background voices')
  assert(m.idle<.016&&m.paused<1e-4,'pause leak')
  assert(m.levels.spool>m.levels.run*1.14,'run-up must build into takeoff')
  assert(m.levels.lift>m.levels.spool&&m.levels.fast>m.levels.slow,'lift or thrust missing')
  assert(m.ignitionBass>.31&&m.boostBass>.29,'lack of low pressure')
  assert(m.left>1.3,'salvo did not start at left shoulder')
  assert(Object.values(m.levels).every(l=>l>.016),'missing cue')
  console.log('SOUNDSCAPE OK')
}finally{await browser.close()}
