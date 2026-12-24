import {renderMotor} from './motors30.js'
import bank from './bank31.json' with {type:'json'}

// Mono 32 kHz IMA ADPCM, high nibble first, initial predictor and index 0.
// Each clip is decoded once on demand. No fetch, timers or codec promises
// can move a transient past the visual event or the offline render clock.
const steps=[7,8,9,10,11,12,13,14,16,17,19,21,23,25,28,31,34,37,41,45,50,55,60,66,73,80,88,97,107,118,130,143,157,173,190,209,230,253,279,307,337,371,408,449,494,544,598,658,724,796,876,963,1060,1166,1282,1411,1552,1707,1878,2066,2272,2499,2749,3024,3327,3660,4026,4428,4871,5358,5894,6484,7132,7845,8630,9493,10442,11487,12635,13899,15289,16818,18500,20350,22385,24623,27086,29794,32767]
const delta=[-1,-1,-1,-1,2,4,6,8]
export function decode(ctx,name,source=bank){
  const packed=atob(source[name])
  const buf=ctx.createBuffer(1,packed.length*2,32000),y=buf.getChannelData(0)
  let predictor=0,index=0
  for(let i=0;i<y.length;i++){
    const code=(packed.charCodeAt(i>>1)>>(i%2?0:4))&15
    const step=steps[index]
    let inc=step>>3
    if(code&4)inc+=step
    if(code&2)inc+=step>>1
    if(code&1)inc+=step>>2
    predictor=Math.max(-32768,Math.min(32767,predictor+(code&8?-inc:inc)))
    index=Math.max(0,Math.min(88,index+delta[code&7]))
    y[i]=predictor/32768
  }
  return buf
}

export function sampler(ctx,scene,voices,scheduled,smooth,gain,pan,ui,clips=new Map()){
  function clip(name){
    if(!clips.has(name))clips.set(name,bank[name]?decode(ctx,name):renderMotor(ctx,name))
    return clips.get(name)
  }
  function play(t,name,level,rate=1,x=0,limit=Infinity,offset=0,out=scene){
    if(level<.0002)return
    const src=ctx.createBufferSource(),buf=clip(name)
    src.buffer=buf
    src.playbackRate.value=rate
    const span=Math.min(limit,(buf.duration-offset)/rate)
    if(span<.003)return
    const end=t+span
    const g=gain(0),sweep=Array.isArray(x),p=pan(sweep?x[0]:x)
    if(sweep)p.pan.setTargetAtTime(x[1],t+.006,x[2])
    if(out!==ui)scheduled.push({src,end})
    g.gain.setValueAtTime(0,t)
    g.gain.linearRampToValueAtTime(level,t+.0015)
    g.gain.setValueAtTime(level,end-Math.min(span*.41,.16))
    g.gain.linearRampToValueAtTime(0,end)
    src.connect(g).connect(p).connect(out)
    src.start(t,offset)
    src.stop(end)
  }
  // The graph for a bed survives brief throttle changes. "sleep" in sound.js
  // stops its source after the fade, including when play is paused or muted.
  function bed(key,name,t,rate,level,x=0,tau=.065,offset=0,out=scene){
    const v=voices[key]??(voices[key]={})
    if(level<.0002){
      if(v.src)smooth(v.vol,0,t,tau)
      return
    }
    if(!v.src){
      const src=ctx.createBufferSource(),g=gain(0),p=pan(x)
      src.buffer=clip(name)
      src.loop=true
      src.playbackRate.value=rate
      src.connect(g).connect(p).connect(out)
      src.start(t,src.buffer.duration*offset)
      v.src=src;v.pitch=src.playbackRate;v.vol=g.gain;v.pan=p.pan
    }
    v.last=t
    smooth(v.pitch,rate,t,tau*1.12,.0016)
    smooth(v.vol,level,t,tau,.0006)
    smooth(v.pan,x,t,.043,.007)
  }
  return {play,bed}
}
