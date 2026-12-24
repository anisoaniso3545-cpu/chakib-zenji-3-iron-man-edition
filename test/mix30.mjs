import {newGamePage} from './game-page.mjs'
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
  const page=await newGamePage(browser)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.addScriptTag({content:audioSource(process.argv[3])})
  // A missing entry silently falls back to Titan. Check the distinct voice
  // profiles as well as each rendered signal and the continuous beam.
  const voices=await page.evaluate(()=>suits)
  assert(voices.length>=25)
  assert.equal(new Set(voices.map(v=>JSON.stringify(v))).size,voices.length)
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
        if([73,82,91,100].includes(f))sound.prime(f%2)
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
  assert.deepEqual(errors,[])
}finally{await browser.close()}
