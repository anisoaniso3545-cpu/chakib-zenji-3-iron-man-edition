import {audioSource} from './audio-source.mjs'
// Test the isolated sound module, including the recorder's virtual audio clock.
import {chromium} from 'playwright-core'
import {existsSync, readFileSync, writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {resolve} from 'node:path'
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
  await page.addScriptTag({content:audioSource()})
  // A missing entry silently falls back to Titan. Check the distinct voice
  // profiles as well as each rendered signal and the continuous beam.
  const voices=await page.evaluate(()=>suits)
  assert.equal(voices.length,27)
  assert.equal(new Set(voices.map(v=>JSON.stringify(v))).size,27)
  for(const [channels,hz] of [[1,30],[2,120]]){
    const test=await page.evaluate(async({channels,hz,save})=>{
      const rate=48000,total=18
      let ctx,t=0
      window.AudioContext=class extends OfflineAudioContext {
        constructor(){super(channels,rate*total,rate);ctx=this}
        get currentTime(){return t}
        resume(){return Promise.resolve()}
      }
      const sound=window.audio()
      sound.init(); sound.click()
      const unit=hz/30
      let laserCount=0
      for(let i=0;i<hz*total;i++){
        t=i/hz
        const f=i/unit
        const laser=f>=120&&f<202
        const flying=f>=43&&f<363
        const boost=f>=220&&f<300?Math.min(1,(f-220)/8):0
        const drift=f>=300&&f<=321?.88:0
        const dive=f>330&&f<362?.91:0
        const speed=f<12?0:f<43?7:f<55?22:f<210?0:f<220?30:boost?131:drift?44:dive?91:0
        const playing=f<447||f>=468
        if(f===468){sound.init();sound.click()}
        if(f===483||f===507)sound.toggle()
        if([75,84,93,102].includes(f)){sound.shot(false);sound.impact()}
        if(laser&&f%3===0){sound.shot(true);sound.impact();laserCount++}
        if(f===267)sound.trick()
        if(f===363)sound.impact(true)
        if(f>=377&&f<426){sound.impact();sound.collapse(56)}
        sound.update(flying,speed,boost,playing,{
          laser,drift,dive,turn:Math.sin(t*2)*boost,grounded:!flying,roll:f>267&&f<291?(f-267)/24*Math.PI*2:0
        })
      }
      const buff=await ctx.startRendering()
      const tracks=Array.from({length:channels},(_,i)=>buff.getChannelData(i))
      const mix=new Float32Array(buff.length*channels)
      let peak=0,sum=0,diff=0
      for(let i=0;i<buff.length;i++){
        for(let c=0;c<channels;c++){
          const v=tracks[c][i]
          if(!Number.isFinite(v))throw Error('Non-finite audio at '+i)
          mix[i*channels+c]=v
          peak=Math.max(peak,Math.abs(v));sum+=v*v
        }
        if(channels===2)diff+=(tracks[0][i]-tracks[1][i])**2
      }
      const rms=(a,b)=>{
        const start=Math.floor(a*rate)*channels,end=Math.floor(b*rate)*channels
        let acc=0
        for(let i=start;i<end;i++)acc+=mix[i]**2
        return Math.sqrt(acc/(end-start))
      }
      const parts={idle:rms(.21,.36),step:rms(.4,1.3),launch:rms(1.425,1.89),hover:rms(2.2,2.48),
        pulse:rms(2.5,3.55),laser:rms(4.14,6.69),release:rms(6.75,7.05),fast:rms(7.5,10),drift:rms(10,10.45),
        landing:rms(12.1,12.42),collapse:rms(12.8,14.7),paused:rms(15.15,15.54),muted:rms(16.34,16.88),unmuted:rms(17.3,17.92)}
      let raw=''
      if(save){
        const bytes=new Uint8Array(mix.buffer)
        for(let i=0;i<bytes.length;i+=24576)raw+=btoa(String.fromCharCode(...bytes.subarray(i,i+24576)))
      }
      return {peak,mean:Math.sqrt(sum/mix.length),stereo:Math.sqrt(diff/buff.length),parts,raw,laserCount}
    },{channels,hz,save:!!process.argv[2]})
    const {parts,peak,mean,stereo,raw,laserCount}=test
    console.log({channels,hz,peak,mean,stereo,laserCount,db:Object.fromEntries(Object.entries(parts).map(([k,v])=>[k,Math.round(20*Math.log10(Math.max(v,1e-10)))]))})
    if(raw)writeFileSync(resolve(process.argv[2],'mix'+channels+'.f32'),Buffer.from(raw,'base64'))
    assert(peak<.95&&peak>.35)
    assert(mean>.025&&mean<.26)
    assert(channels===1||stereo>.015)
    assert(parts.paused<1e-4&&parts.muted<1e-4&&parts.unmuted>1e-4)
    assert(parts.laser>parts.hover&&parts.fast>parts.hover)
    assert(parts.launch>parts.step&&parts.collapse>parts.hover)
  }
  // Probe short individual cues on top of the real idle bed, then run a
  // continuous beam, a launch to boost, a climb and a wall traversal.
  const cues=await page.evaluate(async()=>{
    const rate=48000,frames=10*120
    let ctx,t=0
    window.AudioContext=class extends OfflineAudioContext{
      constructor(){super(2,rate*frames/120,rate);ctx=this}
      get currentTime(){return t}
      resume(){return Promise.resolve()}
    }
    const a=window.audio()
    a.init()
    for(let i=0;i<frames;i++){
      t=i/120
      if(i===36)a.prime(0)
      if(i===42||i===156){
        a.shot(false,i===42?0:1,i===42?8:90)
        a.impact()
      }
      const pulse=i>=252&&i<258,long=i>=360&&i<540
      if((pulse||long)&&i%12===0){a.shot(true,0,17);a.impact()}
      const flight=i>=624&&i<948
      const fast=i>=648&&flight
      if(i===1044||i===1046||i===1064)a.impact(false,'breach')
      a.update(flight,fast?121:0,+fast,true,{
        grounded:!flight,laser:pulse||long,altitude:i>=800&&flight?98:2
      })
    }
    const data=await ctx.startRendering()
    const l=data.getChannelData(0),r=data.getChannelData(1)
    function energy(a,b,mode='mix'){
      let sum=0
      const start=Math.round(a*rate),end=Math.round(b*rate)
      for(let i=start;i<end;i++){
        const s=mode==='left'?l[i]:mode==='right'?r[i]:mode==='side'?(l[i]-r[i])*.5:(l[i]+r[i])*.5
        sum+=s*s
      }
      return Math.sqrt(sum/(end-start))
    }
    // Time to the first 2 ms integration window well above the idle bed.
    const latency=start=>{
      for(let i=0;i<75;i++){
        if(energy(start+i*.001,start+(i+2)*.001)>.026)return i
      }
      return 75
    }
    const balance=(t,side,other)=>energy(t,t+.04,side)/energy(t,t+.04,other)
    const windowLevels=Array.from({length:26},(_,j)=>energy(3.2+.045*j,3.245+.045*j))
    return {
      primeMs:latency(.3),pulseMs:latency(1.3),tapMs:latency(2.1),
      leftRatio:balance(.35,'left','right'),rightRatio:balance(1.3,'right','left'),
      shortTail:energy(2.38,2.50),chargedTail:energy(4.73,4.85),
      beamFloor:Math.min(...windowLevels),beamTop:Math.max(...windowLevels),
      launch:energy(5.2,5.4),pressure:energy(5.5,5.8),
      lowSide:energy(6.02,6.65,'side'),skySide:energy(7.1,7.83,'side'),
      breach:energy(8.7,8.94),rest:energy(9.63,9.94)
    }
  })
  console.log('Cues',cues)
  assert(cues.primeMs<18&&cues.pulseMs<18&&cues.tapMs<18,'slow attack')
  assert(cues.leftRatio>1.3&&cues.rightRatio>1.3,'emitter does not track the hand')
  assert(cues.chargedTail>cues.shortTail*1.5,'hold/release contrast missing')
  assert(cues.beamFloor>.034&&cues.beamTop<3*cues.beamFloor,'beam dropout or excessive flutter')
  assert(cues.launch>.044&&cues.pressure>.075)
  assert(cues.lowSide>cues.skySide*1.1,'missing ground pass')
  assert(cues.breach>cues.rest*5)

  // Three pulses per suit at 60 Hz. The final ten play after the original
  // beam, interrupt and resume sequence so the old timing stays fixed.
  const stress=await page.evaluate(async count=>{
    const rate=44100,seconds=count+15
    let ctx,t=0
    window.AudioContext=class extends OfflineAudioContext{
      constructor(){super(2,rate*seconds,rate);ctx=this}
      get currentTime(){return t}
      resume(){return Promise.resolve()}
    }
    const a=window.audio()
    a.suit(0);a.init()
    for(let i=0;i<60*seconds;i++){
      t=i/60
      if(t<15||t>=30){
        const f=i%60
        if(!f)a.suit(Math.floor(t>=30?t-15:t))
        if([3,17,31].includes(f))a.prime(f===17?1:0)
        if([7,21,35].includes(f))a.shot(false,f===21?1:0,32)
      }
      if(t===15)a.suit(0)
      const beam=t>=15&&t<24,tapping=t>=25&&t<26&&i%6<3
      if((beam||tapping)&&i%6===0)a.shot(true,0,40)
      if(t===26||t===28){
        a.shot(false,0,330);a.impact();a.collapse(54)
      }
      if(i===1682||i===1688)a.toggle()
      a.update(false,0,0,i<1562||i>=1568,{laser:beam||tapping})
    }
    const buffer=await ctx.startRendering()
    const channels=[buffer.getChannelData(0),buffer.getChannelData(1)]
    function rms(t,duration,delta=false){
      let sum=0
      const start=Math.round(t*rate),length=Math.round(duration*rate)
      for(const data of channels)for(let i=start;i<start+length;i++){
        const s=delta?data[i]-data[i-1]:data[i]
        sum+=s*s
      }
      return Math.sqrt(sum/(length*2))
    }
    // First-difference energy, relative to RMS, indicates spectral brightness.
    const bright=(t,d)=>rms(t,d,true)/rms(t,d)
    const suits=Array.from({length:count},(_,index)=>{
      const n=index<15?index:index+15
      const first=n+7/60,last=n+35/60
      const attacks=[first,n+21/60,last].map(t=>rms(t+.01,.034))
      return {charge:rms(n+.063,.047),first:attacks[0],last:attacks[2],weakest:Math.min(...attacks),
        tail:rms(last+.1,.083),brightness:bright(first+.01,.063)}
    })
    const levels=Array.from({length:158},(_,i)=>rms(16+i*.05,.05))
    const flux=Array.from({length:59},(_,i)=>bright(18+i*.1,.1))
    let peak=0
    for(const data of channels)for(const v of data)peak=Math.max(peak,Math.abs(v))
    return {
      suits,peak,minHold:Math.min(...levels),maxHold:Math.max(...levels),
      colorRange:Math.max(...flux)/Math.min(...flux),taps:rms(25,.94),
      idle:rms(24.8,.18),resume:rms(26.25,.84),unmute:rms(28.25,.84),
      echo:Math.max(rms(26.15,.095),rms(28.15,.095))
    }
  },voices.length)
  const {suits,...stats}=stress
  assert.equal(suits.length,27)
  console.log('Sustained fire',stats)
  console.log('Suit examples', {specter:suits[6],kestrel:suits[7],atlas:suits[12]})
  assert(stats.peak<.85,'overload during rapid fire')
  assert(suits.every(s=>s.charge>.015&&s.weakest>.055&&s.last/s.first>.58&&s.last/s.first<1.35),'faint charge, dropout or burst imbalance')
  assert(suits[7].brightness>suits[6].brightness*1.3,'Kestrel and Specter have similar high end')
  assert(suits[12].tail>suits[7].tail*1.35,'Atlas lacks its sustained low end')
  assert(stats.minHold>.055&&stats.maxHold<2.1*stats.minHold&&stats.colorRange>1.17,'sustained beam intensity or motion')
  assert(stats.taps>.05&&stats.taps<stats.maxHold*1.5,'rapid beam edges stack up')
  assert(stats.echo<.015,'reflections returned after quick resume')
  assert(stats.idle<.015&&stats.resume<.016&&stats.unmute<.016,'beam or scheduled impact leaked through transport change')
  assert.deepEqual(errors,[])
  console.log('AUDIO OK')
}finally{await browser.close()}
