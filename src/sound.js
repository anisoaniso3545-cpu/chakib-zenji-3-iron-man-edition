import {sampler} from './audio24/sampler.js'

// The offline replay clock and live Web Audio schedule the same recordings.
// Order follows suits.js. The charge peaks within the 51 ms palm lift. The
// second coil interval, vent rate (Hz) and pitch bend in a burst are independent
// of the flight motor. Heavy suits sag under load, lighter ones spool up.
function voice(pitch,shape,peakMs,body,air,interval,ventHz,bend){
  return {pitch,shape,rise:peakMs/1000,body,air,interval,ventHz,bend}
}
const suits=[
  voice(1,    'arc',  38,1,   1,   1.33,.61, .042), // Titan
  voice(1.18, 'blade',26,.76, 1.12,1.50,.95, .094), // Vector
  voice(.80,  'iron', 46,1.18,.79, 1.20,.43,-.083), // Bastion
  voice(.93,  'blade',29,.86, 1.04,1.41,.84, .062), // Vesper
  voice(1.11, 'glass',41,1.09,.87, 1.60,.53,-.032), // Nacre
  voice(.86,  'glass',47,1.13,.73, 1.25,.36,-.055), // Fathom
  voice(1.25, 'glass',32,.74, .59, 1.19,.41, .033), // Specter
  voice(1.32, 'blade',22,.68, 1.07,1.34,1.2, .081), // Kestrel
  voice(.71,  'iron', 42,1.21,1.08,1.42,.51,-.115), // Forge
  voice(1.38, 'glass',45,1.04,.94, 1.50,.32, .052), // Aurora
  voice(.99,  'blade',21,.79, .95, 1.26,1.3,-.068), // Ronin
  voice(1.28, 'arc',  28,.88, 1.14,1.61,1.1, .123), // Pulsar
  voice(.66,  'iron', 48,1.27,.70, 1.13,.29,-.092), // Atlas
  voice(1.15, 'glass',34,.82, 1.17,1.41,.76, .073), // Squall
  voice(.84,  'arc',  24,.92, 1.11,1.51,1.5, .142), // Flux
  voice(1.34, 'blade',23,.71, 1.15,1.56,1.4, .103), // Stratos
  voice(.76,  'iron', 44,1.22,.84, 1.16,.39,-.106), // Onyx
  voice(1.23, 'glass',33,.92, 1.03,1.68,.67, .064), // Helios
  voice(.89,  'arc',  35,.85, 1.25,1.49,.48, .052), // Manta
  voice(.64,  'iron', 49,1.31, .75,1.14,.28,-.091), // Citadel
  voice(1.41, 'blade',19,.67, 1.21,1.72,1.4, .115), // Comet
  voice(.94,  'iron', 36,1.15,.84, 1.32,.56,-.012), // Warden
  voice(1.31, 'glass',27,.74, .94, 1.88,.84, .075), // Prism
  voice(.79,  'arc',  43,1.08,1.13,1.26,.91,-.071), // Halcyon
  voice(1.07, 'blade',25,.88, .69, 1.59,.42, .017), // Eclipse
  voice(1.13, 'glass',32,.84,1.08,1.64,.73,.079),
  voice(.73, 'iron',43,1.26,.83,1.24,.39,-.1)
]

export function audio(){
  const cache=new Map()
  function prepare(){
    if(typeof MOTOR_WORKER!=='string'||typeof Worker==='undefined'||cache.size)return
    const url=URL.createObjectURL(new Blob([MOTOR_WORKER],{type:'text/javascript'}))
    try{
      const worker=new Worker(url)
      worker.onmessage=({data:{key,data}})=>{
        if(cache.has(key)||typeof AudioBuffer==='undefined')return
        const b=new AudioBuffer({length:data.length,sampleRate:32000,numberOfChannels:1})
        b.copyToChannel(data,0);cache.set(key,b)
      }
      worker.onerror=e=>{e.preventDefault();worker.terminate()}
    }catch{}finally{URL.revokeObjectURL(url)}
  }
  let ctx, scene, world, ui, noise, steel, jetWave, arcWave, reflections, shapes
  let bed,cue,flightBed,flightCue,ambientBed,ambientCue
  let suitNo=0,focusEnd=-1,shotTake=0
  // Input levels are linear gain. The independent mute switch never
  // overwrites a slider, even when settings load before the first gesture.
  const mix={master:1,ambience:1,flight:1,effects:1,ui:1}
  const buses={},transients={}
  let muted=false
  function focus(t,len){focusEnd=Math.max(focusEnd,t+len)}
  let enabled=true, active=false, last=null, beam=false, beamSince=0
  let lastLaser=-10, lastShot=-10, lastHit=-10, lastShock=-10, lastCollapse=-10
  let lastClick=-10, lastTurn=-10, lastTick=-10, stepTime=-10, nextBoost=-10
  let palm=-1,lastPrime=-10,lastLift=-10,lastBreach=-10,lastRattle=-10
  let shotRange=18,beamRange=18,tone=suits[0],burst=0,lastEdge=-10
  let side=1, foot=-1, seed=910346
  let lastGrazed=-1,lastSplash=-1,lastHostile=-1,lastContact=-1,lastSalvo=-1,salvo=0
  let nextCull=0,runClock=0,lastSkid=-1,stepVoice=0
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n))
  const lastValue=new WeakMap()
  const voices={}
  const taps=[],scheduled=[]
  function suit(index){suitNo=Number.isInteger(index)&&suits[index]?index:0;tone=suits[suitNo]}
  function smooth(param,v,t,tau,quantum=0){
    const was=lastValue.get(param)
    if(was===v||v!==0&&Math.abs(was-v)<quantum)return
    param.setTargetAtTime(v,t,tau)
    lastValue.set(param,v)
  }
  function gain(vol=1){
    const g=ctx.createGain();g.gain.value=vol;return g
  }
  function level(group){
    if(group==='master'&&muted)return 0
    return group==='ui'?.59*mix.ui:mix[group]
  }
  function syncMix(){
    const was=enabled
    enabled=!muted&&mix.master>0
    if(!ctx)return
    const t=ctx.currentTime
    for(const group in mix)smooth(buses[group].gain,level(group),t,.009)
    if(was&&!enabled)silence(t)
  }
  function setMix(changes){
    for(const group in mix){
      const value=changes?.[group]
      if(Number.isFinite(value))mix[group]=clamp(value)
    }
    syncMix()
  }
  function setMuted(value){
    muted=!!value
    syncMix()
  }
  function batch(group){
    if(!transients[group]){
      transients[group]=gain()
      transients[group].connect(buses[group])
    }
    return transients[group]
  }
  function pan(x){
    const p=ctx.createStereoPanner()
    p.pan.value=clamp(x,-1,1)
    return p
  }
  function filter(type,f,q=.7){
    const n=ctx.createBiquadFilter();n.type=type;n.frequency.value=f;n.Q.value=q;return n
  }
  function wave(tones){
    return ctx.createPeriodicWave(new Float32Array(tones.length+1),Float32Array.from([0,...tones]))
  }
  function oscillator(type,f){
    const n=ctx.createOscillator()
    if(typeof type==='string')n.type=type
    else n.setPeriodicWave(type)
    n.frequency.value=f
    return n
  }
  function staticSource(loop=false){
    const n=ctx.createBufferSource();n.buffer=noise;n.loop=loop;return n
  }
  function init(){
    if(ctx){if(ctx.state==='suspended')ctx.resume()?.catch?.(()=>{});return}
    const Audio=window.AudioContext||window.webkitAudioContext
    if(!Audio)return
    try{ctx=new Audio({latencyHint:'interactive'})}catch{return}
    // Mix game buses before the dry/wet split. Muting a category will
    // also silence its reflection send. UI bypasses the gameplay pause gate.
    world=gain(0);scene=gain(.81)
    for(const group in mix){
      const node=buses[group]=gain(level(group))
      lastValue.set(node.gain,level(group))
      if(group!=='master'&&group!=='ui')node.connect(scene)
    }
    ui=buses.ui
    const hp=filter('highpass',29,.58)
    const compressor=ctx.createDynamicsCompressor()
    compressor.threshold.value=-16;compressor.knee.value=9;compressor.ratio.value=3.6
    compressor.attack.value=.006;compressor.release.value=.16
    const limiter=ctx.createWaveShaper()
    limiter.curve=Float32Array.from({length:4097},(_,i)=>.90*Math.tanh((i/2048-1)*1.24))
    limiter.oversample='2x'
    scene.connect(world);world.connect(hp);ui.connect(hp)
    const presence=filter('peaking',3240,.84),airBand=filter('highshelf',5720,.7)
    presence.gain.value=-4.6;airBand.gain.value=-3.3
    hp.connect(presence).connect(airBand).connect(compressor).connect(limiter).connect(gain(.72)).connect(buses.master).connect(ctx.destination)
    // Reflections from the two street walls. Low frequencies stay centered.
    const early=filter('highpass',185)
    reflections=gain(1)
    scene.connect(early);reflections.connect(world)
    for(const [seconds,volume,x,hz] of [[.048,.13,-.78,6200],[.083,.113,.72,4700],[.151,.08,-.32,2900],[.219,.049,.46,1700]]){
      const delay=ctx.createDelay(.3);delay.delayTime.value=seconds
      const tap=gain(volume)
      taps.push({seconds,volume,level:tap.gain})
      early.connect(delay).connect(filter('lowpass',hz)).connect(tap).connect(pan(x)).connect(reflections)
    }
    noise=ctx.createBuffer(1,Math.floor(3.21*ctx.sampleRate),ctx.sampleRate)
    const samples=noise.getChannelData(0)
    for(let i=0;i<samples.length;i++)samples[i]=rand()*2-1
    // A hard contact excites a spread of damped, inharmonic modes. Render
    // them once into a short mono impulse. Pitch and contact depth vary on
    // playback, so even the fast suit assembly uses one source per clink.
    steel=ctx.createBuffer(1,Math.floor(.238*ctx.sampleRate),ctx.sampleRate)
    const ring=steel.getChannelData(0)
    for(const [hz,level,life] of [[298,.244,.041],[522,.23,.033],[886,.171,.051],[939,.108,.042],
      [1642,.13,.025],[2657,.11,.046],[2831,.078,.035],[4556,.165,.025],[6428,.065,.014],[8153,.094,.008]]){
      const theta=2*Math.PI*hz/ctx.sampleRate
      let x=Math.sin(theta),prev=0,velocity=level
      const decay=Math.exp(-1/(life*ctx.sampleRate)),r=2*Math.cos(theta)
      for(let i=0;i<ring.length;i++){
        ring[i]+=velocity*x
        const next=x*r-prev;prev=x;x=next;velocity*=decay
      }
    }
    jetWave=wave([1,.32,.08,.23,.087,.032,.118,.023,0,.03,.046,.017])
    arcWave=wave([1,.46,.18,.11,.25,.135,.03,.02,.1,.041])
    shapes={
      arc:arcWave,
      iron:wave([1,.74,.38,.28,.13,.04,.32,.09,.19,.15,.07]),
      blade:wave([1,.04,.53,.06,.27,0,.14,.02,.11,.03,.09]),
      glass:wave([1,.06,.03,.18,.01,.03,0,.056])
    }
    const mixer=sampler(ctx,scene,voices,scheduled,smooth,gain,pan,ui,cache)
    // One decoder/cache for all three categories. Avoid allocating muted
    // transients and let muted loop sources reach the normal idle timeout.
    const oneShot=group=>(t,name,vol,rate,x,d,at,out)=>{
      if(out||mix[group])mixer.play(t,name,vol,rate,x,d,at,out??batch(group))
    }
    const loop=group=>(key,name,t,rate,vol,x,tau,offset)=>{
      mixer.bed(key,name,t,rate,mix[group]?vol:0,x,tau,offset,buses[group])
    }
    bed=loop('effects');cue=oneShot('effects')
    flightBed=loop('flight');flightCue=oneShot('flight')
    ambientBed=loop('ambience');ambientCue=oneShot('ambience')
    if(ctx.state==='suspended')ctx.resume()?.catch?.(()=>{})
  }
  function sleep(v,t){
    if(!v.src)return
    smooth(v.vol,0,t,.007)
    v.src.stop(t+.075)
    v.src=v.pitch=v.vol=v.pan=null
  }
  // Release unused looping voices after their fades. Keep phase through
  // brief pauses in a beam or a bank, and never disconnect queued audio
  // from an OfflineAudioContext before it has actually rendered.
  function silence(t){
    retire(t)
    for(const key in voices)sleep(voices[key],t)
    beam=false;last=null;previousStep=-1;burst=0;beamRange=shotRange=18
    lastEdge=lastLaser=lastPrime=lastShot=lastTick=lastLift=lastBreach=lastRattle=nextBoost=-10
    lastCollapse=lastHit=lastShock=stepTime=lastTurn=-10
    focusEnd=lastGrazed=lastSplash=lastHostile=lastContact=lastSalvo=lastSkid=-1
    runClock=stepVoice=salvo=shotTake=0
  }
  function curve(param,t,f,points){
    param.setValueAtTime(f,t)
    for(let i=0;i<points.length;i+=2)param.exponentialRampToValueAtTime(points[i+1],t+points[i])
  }
  // Fade the current batch once. A quick resume must not replay delayed impacts
  // or cooling vents from a previous run. Sources expire on the audio clock.
  function retire(t){
    for(const group in transients){
      transients[group]?.gain.setTargetAtTime(0,t,.006)
      transients[group]=null
    }
    // A muted gain does not cancel the cloud of late fragments from a
    // collapse. Stop both running and future one-shots on the same clock.
    for(const {src,end} of scheduled)if(end>t+.03)src.stop(t+.03)
    scheduled.length=0
    // Drop audio already queued in the delay lines. Each tap reopens as
    // soon as the old sound has passed through it, even on a short pause.
    for(const {seconds,volume,level} of taps){
      level.cancelScheduledValues(t)
      level.setTargetAtTime(0,t,.006)
      level.setTargetAtTime(volume,t+seconds+.042,.009)
    }
  }
  function strike(t,kind,hz,glide,volume,attack,length,x=0,q=.7,out){
    if(!enabled||(!out&&!mix.effects))return
    out??=batch('effects')
    const air=kind==='bandpass'||kind==='lowpass'||kind==='highpass'
    const source=air?staticSource():oscillator(kind,hz)
    const n=air?filter(kind,hz,q):source
    if(air)source.connect(n)
    const v=gain()
    curve(n.frequency,t,hz,glide)
    const a=v.gain
    a.setValueAtTime(0,t);a.linearRampToValueAtTime(volume,t+attack)
    a.exponentialRampToValueAtTime(volume*.14,t+attack+(length-attack)*.49)
    a.exponentialRampToValueAtTime(.00002,t+length)
    const travel=Array.isArray(x)
    const position=pan(travel?x[0]:x)
    if(travel){
      position.pan.setValueAtTime(x[0],t)
      position.pan.setTargetAtTime(x[1],t+.009,x[2])
    }
    n.connect(v).connect(position).connect(out)
    if(air)source.start(t,rand()*Math.max(0,noise.duration-length-.02))
    else source.start(t)
    const end=t+length+.005
    source.stop(end)
    if(out!==ui)scheduled.push({src:source,end})
  }
  function click(){
    if(!ctx||!enabled||!mix.ui)return
    const t=ctx.currentTime
    if(t-lastClick<.045)return
    lastClick=t
    strike(t,'bandpass',5100,[.022,1400],.17,.001,.038,.03,.92,ui)
    strike(t,'sine',744,[.008,980],.098,.003,.085,-.04,.7,ui)
    strike(t+.023,'sine',1480,[],.037,.002,.083,.15,.7,ui)
  }
  // A pair of short inharmonic plate resonances, plus the mechanical
  // attack. Shift the modal frequencies a little with each contact.
  function plate(t,x,weight,k=1,out){
    if(!enabled||(!out&&!mix.effects))return
    out??=batch('effects')
    const src=ctx.createBufferSource(),rate=k*(.948+.104*rand())
    src.buffer=steel;src.playbackRate.value=rate
    src.connect(gain(.61*weight)).connect(pan(x)).connect(out)
    src.start(t)
    const end=t+steel.duration/rate+.002
    src.stop(end)
    if(out!==ui)scheduled.push({src,end})
    strike(t+.004,'bandpass',5400*k,[.019,1470*k,.054,620*k],weight*.51,.002,.091,x,1.81,out)
  }
  function latch(n){
    if(!ctx||!enabled||!mix.ui)return
    const t=ctx.currentTime
    const x=n>6?0:(n%2?-.4:.4)
    cue(t,n===0?'servo':n===9?'lock':'catch',n===0?.22:.18,.91+.041*n,x,n===0?.46:.19,0,ui)
    if(n===0||n===9){
      if(n){
        plate(t,-.12,.8,1.18,ui)
        strike(t+.016,'sine',158,[.11,63,.29,39],.27,.004,.33,0,.7,ui)
      }else strike(t,'bandpass',411,[.101,1509,.296,448],.58,.021,.39,[-.6,.6,.11],1.29,ui)
      strike(t,'sine',n?655:318,[.14,n?1180:172,.38,n?1460:103],.038,.039,.41,.13,.8,ui)
      strike(t,'bandpass',n?1410:3200,[.28,n?3780:848],.24,.076,.32,-.17,1.3,ui)
      return
    }
    const hz=[0,125,179,156,253,118,180,126,262][n]
    strike(t,'bandpass',1120+hz,[.071,384],.27,.002,.091,x,.92,ui)
    strike(t,'sine',hz*1.63,[.027,hz*.62],.154,.002,.114,x,.68,ui)
    strike(t+.022,'highpass',3070,[.046,5700],.075,.001,.052,-x,.76,ui)
    plate(t+.018,x,.46,hz/199,ui)
    if(n===7)strike(t,'sine',148,[.15,536,.31,818],.043,.11,.364,0,.7,ui)
  }
  function fireJet(t,full){
    const k=Math.sqrt(tone.pitch)
    if(!full||t-lastLift>.44){
      if(!full)lastLift=t
      flightCue(t,'ignition',.91,k,0)
      flightCue(t,'rise',.155,.87*k,-.23,.84,.063)
      flightCue(t+.025,'puff',.69,k,.15,.46)
      flightCue(t+.055,'jetPop',.39,k,[-.5,.4,.136])
      flightCue(t+.042,'sub',.94,.97,0,.69)
      flightCue(t+.074,'pressure',.81,.93,0,.545,.37)
      if(suitNo===18)flightCue(t,'servo',.29,.87,[.5,-.4,.15])
    }
    if(full){
      flightCue(t,'pass',.31,1.04*k,[-.56,.54,.145],.92)
      flightCue(t+.019,'tear',.65,1.33,[.53,-.42,.16])
      flightCue(t+.039,'pressure',.53,.975,0,.51,1.2)
      if(suitNo===20)flightCue(t,'lock',.46,1.32,-.28)
    }
  }
  function release(t,intensity){
    flightCue(t,'vent',.21*intensity,1.31*Math.sqrt(tone.pitch),.25,.62)
    flightCue(t+.02,'rush',.38*intensity,1.29,[.32,-.47,.113])
    if(suitNo===18)flightCue(t+.092,'servo',.21,.83,-.27,.28,.189)
  }
  function footfall(t,power,landing=false,impact=0){
    foot=-foot
    const x=foot*.17
    const mass=Math.sqrt(tone.body),k=(.912+rand()*.16+foot*.041)/mass
    cue(t,'clutch',power*.24,k,x)
    cue(t,'body',power*.31*mass,k,x,.16)
    cue(t+.009,'crush',power*.27,k*1.17,-x,.145)
    if(landing){
      cue(t,'shock',.58+.28*impact,.94,x,.67)
      cue(t+.023,'impact',.42+.2*impact,.92,-x,.68)
      cue(t+.064,'catch',.4,.79,x)
      cue(t+.076,'servo',.24,.81,-x,.44)
    }else if(++stepVoice%3===0)cue(t+.038,'servo',.092,k*1.52,-x,.114,.146)
  }
  function prime(hand){
    if(!ctx||!enabled)return
    const t=ctx.currentTime
    if(t-lastPrime<.055)return
    lastPrime=t
    const x=hand===1?.59:-.59
    const k=(.87+.13*tone.pitch)*(.84+.16*.038/tone.rise)
    // The coil is already spinning up during the 51 ms palm animation.
    cue(t,'induction',.41,k*(.94+.08*rand()),x)
    cue(t,'coil',.29,k*1.65,x,.113,.309)
    cue(t,'servo',.19,k*1.16,x*.82,.063,.003)
    focus(t,.16)
  }
  function shot(laser=false,hand,distance){
    if(!ctx||!enabled)return
    const t=ctx.currentTime
    shotRange=Number.isFinite(distance)?clamp(distance,0,680):18
    if(laser){lastLaser=t;beamRange=shotRange;return}
    if(t-lastShot<.048)return
    const chain=clamp(1-(t-lastShot-.24)/.22)
    burst=clamp((burst+.32)*chain)
    lastShot=t
    palm=hand==null?-palm:hand===1?1:-1
    const {pitch,shape,body,air,bend}=tone
    const x=palm*.59,k=Math.sqrt(pitch)*(.982+rand()*.035)*(1+burst*bend*.51)
    const power=1-.19*burst
    const edge=k*(.57+.43*air)
    const span=1-1/(1+shotRange/36)
    const path=[x*1.12,-.08*palm,.028+.057*span]
    focus(t,.175)
    // All range-dependent travel starts after the initial palm transient.
    // Round-robin takes with a stable attack level avoid a single repeated click.
    cue(t,'recoil',.76*power,k,x*.7)
    cue(t,'snap'+(shotTake++%3),.18*power*air,edge,x,.158*body,.019)
    cue(t,'pulse',.32*power,k*(.61+.43*air),x*.92,.214*body,.012)
    cue(t+.006,'body',.55*power*body,.92*k,x*.71,.23)
    cue(t+.012,'spark',.22*air*power,edge*1.16,x,.117,.012)
    cue(t+.034,'blast',(.15+.24*span)*power,k*1.23,path,(.11+.223*span)*body,.09)
    cue(t+.041,'pressure',(.26+.27*span)*body*body*power,.99,0,(.119+.19*span)*body,.633)
    cue(t+.018,'coilOff',.42*power,1.45*edge,x,.23*body,.038)
    if(shape==='arc')cue(t+.023,'jetPop',.33*power,1.56*k,x*.71,.284,.063)
    if(shape==='iron')cue(t+.037,'crush',.63,.84*k,x,.29)
    else if(shape==='blade')cue(t+.009,'hiss',.38*air,1.27*edge,x,.078)
    else if(shape==='glass')cue(t+.032,'coilOff',.29*k,1.05*k,-x,.175,.064)
  }
  function beamEdge(t,on){
    const k=Math.sqrt(tone.pitch),retrigger=clamp((t-lastEdge)/.15)
    lastEdge=t
    if(on){
      beamSince=t;burst=0
      const power=.23+.77*retrigger
      cue(t,'snap1',.39*power,k,.4,.16,.026)
      cue(t+.007,'charge',.42*power,k*1.3,-.48,.22,.21)
      cue(t,'pulse',.5*power,k,-.19,.25,.016)
    }else{
      const charged=clamp((t-beamSince)/.83)
      cue(t,'coilOff',.21*retrigger+.19*charged,k,.36,.13+.37*charged)
      cue(t,'hiss',.12*retrigger+.17*charged,.93*k,-.31,.11+.23*charged)
      if(charged>.24){
        cue(t+.055,'vent',.27*charged,k*1.21,[.45,-.41,.148],.43)
        cue(t+.051,'nozzle',.38*charged,.91,-.21,.336,.313)
      }
    }
    beam=on
  }
  function impact(big=false,kind=''){
    if(!ctx||!enabled)return
    const t=ctx.currentTime
    if(kind==='water'){
      if(t-lastSplash<.16)return
      lastSplash=t
      strike(t,'sine',132,[.056,65,.4,43],big?.31:.183,.021,.47)
      for(const x of [-.67,.67]){
        strike(t,'lowpass',450,[.126,2300,.623,560],big?1.26:.85,.059,.92,x)
        strike(t+.079+rand()*.072,'bandpass',2800,[.407,4500,.72,1840],big?.64:.44,.16,1.06,[x*.63,x*1.35,.2],.93)
      }
      return
    }
    if(kind==='scrape'){
      if(t-lastGrazed<.147)return
      lastGrazed=t
      const x=last?.bank||rand()*.9-.45,k=.82+rand()*.33
      cue(t,'plate',.5,k,x)
      cue(t+.013,'crush',.36,.86*k,-x)
      strike(t,'lowpass',1660,[.079,418],.74,.005,.194,x)
      strike(t+.008,'bandpass',6240*k,[.052,2630*k,.148,4010*k],.238,.012,.248,[x,-x,.096],1.35)
      return
    }
    if(kind==='breach'){
      // An entry and an exit can happen within a few physics steps.
      // Gate the heavy crack independently of the trailing shards.
      if(t-lastBreach<.087)return
      const first=t-lastBreach>.295
      lastBreach=lastHit=t
      if(first){
        cue(t,'break',.44,.95,0,.47)
        strike(t,'lowpass',3510,[.043,962,.216,181],1.18,.002,.387)
        strike(t,'sine',172,[.048,74,.205,41],.31,.003,.349)
      }
      for(const s of [-1,1]){
        const d=t+rand()*.026
        strike(d,'bandpass',2910+rand()*2660,[.052,1700,.127,558],.49,.002,.24,s*.78,1.56)
        strike(d+.018,'lowpass',1570,[.119,282],.82,.017,.32,s*.76)
        const f=2110+rand()*2890
        strike(d+.042,'sine',f,[.062,f*.85],.025,.001,.1,s*.92)
      }
      return
    }
    if(kind==='salvo'||kind==='chest'||kind==='sweep'){
      if(t-lastContact<(kind==='salvo'?.058:.178))return
      lastContact=t
      const x=rand()*1.08-.54,k=kind==='chest'?1.1:kind==='sweep'?.46:.7
      cue(t,'impact',k,.91+rand()*.22,x,.39+.32*k,.032)
      cue(t+.042,'kick',k*.56,.75+rand()*.27,-x,.56)
      if(kind==='chest')cue(t+.028,'break',.44,.94,-x,.71)
      return
    }
    if(big){
      if(t-lastShock<.15)return
      lastShock=lastHit=t
      focus(t,.254)
      cue(t,'impact',.97,.843+rand()*.19,-.17,1.03,.026)
      cue(t+.012,'shock',.68,.874,.24,1.19)
      cue(t+.044,'sub',.85,1.03,0,1.1)
      cue(t+.069,'break',.47,.79+rand()*.21,.19,1.13)
      return
    }
    const hot=beam||t-lastLaser<.125
    if(t-lastHit<(hot?.191:.093)||t-lastShock<.18||t-lastCollapse<.32)return
    lastHit=t
    const x=rand()*.72-.36
    const shot=t-lastShot<.05
    const range=hot||shot?shotRange:0
    const near=1/(1+range/92)
    const power=(hot?.32:shot?.72:.82)*(.24+.76*near)
    const h=t+(shot?.026:.012)+Math.min(.198,range/343)
    cue(h,'shock',power,.93+rand()*.34,x,.42)
    cue(h+.009,'plate',.46*power*near,1+rand()*.27,-x,.221)
    if(hot&&t-lastRattle>.33){
      lastRattle=t
      cue(h+.033,'spark',power*.61,.77+rand()*.51,[x,-x,.07],.156)
    }
  }
  function collapse(size=24){
    if(!ctx||!enabled)return
    const t=ctx.currentTime
    if(t-lastCollapse<.57)return
    lastCollapse=t
    const k=clamp(size/44,.54,1)
    strike(t,'lowpass',1080,[.39,511,1.5,125],1.35*k,.087,2.6,-.39)
    strike(t+.044,'bandpass',146,[.59,74],2.08*k,.16,2.18,.34,.83)
    strike(t+.04,jetWave,64,[.65,32],.28*k,.076,1.64)
    strike(t+.175,'sine',71,[.48,43,.9,53,1.7,30],.26*k,.23,1.97)
    strike(t+.18,arcWave,211,[.43,172,.83,94],.059*k,.18,1.27,.42)
    cue(t+.091,'break',.35*k,.66+rand()*.22,-.18,.92)
    for(let i=0;i<6;i++){
      const s=t+rand()*1.34
      strike(s,'bandpass',630+rand()*4380,[.16,190+rand()*530],(.19+rand()*.34)*k,.003,.2+rand()*.34,rand()*1.76-.88,1.3)
    }
  }
  function trick(kind='roll',direction=0){
    if(!ctx||!enabled)return
    const t=ctx.currentTime
    if(kind==='clear'){
      for(const [i,f] of [387,580,772].entries())strike(t+i*.068,shapes.glass,f,[],.067,.006,.235,i*.25-.25)
      return
    }
    const scrape=kind==='wall',roll=kind==='backroll',dodge=kind==='dodge'
    if(!scrape&&t-lastTurn<(dodge?.085:.181))return
    lastTurn=t
    const x=(direction?Math.sign(direction):(side=-side))*.78
    if(roll||dodge){
      cue(t,'whoosh',.5,.87,[-x,x,.115])
      cue(t+.025,'servo',.17,1.3,-x,.19)
      if(roll){
        cue(t+.22,'crush',.61,.91,-x)
        cue(t+.489,'body',.42,1.03,x,.2)
      }
      return
    }
    const loop=kind==='loop',dash=kind==='dash'||kind==='intercept',dive=kind==='dive'
    const d=loop?1.31:kind==='flip'?.77:kind==='reverse'?.685:dash?.287:scrape?.424:dive?.74:.54
    const k=Math.sqrt(tone.pitch)*(.93+rand()*.14),panArc=[-x,x,d*.208]
    if(scrape||dash||kind==='spring'){
      if(scrape)impact(false,'scrape')
      flightCue(t,'crush',.42,k,-x,.23)
      flightCue(t+.035,'sub',.7,1.18,0,.411)
    }
    if(loop||dive||kind==='roll')flightCue(t,'pass',dive?.32:.39,k*(dive?.76:loop?.84:1.29),panArc,d+.109,.099)
    else if(dash||kind==='flip')flightCue(t,'jetPop',.47,dash?1.66:k,panArc,d,.07)
    else flightCue(t,'vent',.29,1.48*k,panArc,d,.123)
    flightCue(t+.04,'whoosh',.39,dash?1.2:.81,[x,-x,d*.236],d)
    flightCue(t+.058,'tear',.47,loop?.97:1.55,panArc,d+.17,.219)
    if(loop||kind==='reverse'){
      flightCue(t+d*.49,'rush',.38,k,[x,-x,.13])
      flightCue(t+d*.69,'puff',.49,.78*k,-x)
    }
  }
  function combat(kind,part=''){
    if(!ctx||!enabled)return
    const t=ctx.currentTime,x=(side=-side)*.46
    const k=Math.sqrt(tone.pitch)*(.965+rand()*.07)
    if(kind==='cascade'){
      cue(t,'clutch',.41,.95+rand()*.16,.33)
      cue(t,'snap1',.18,1.08+rand()*.13,.28,.086,.02)
      cue(t,'body',.28,1.34,.19,.132)
    }else if(kind==='orb'){
      cue(t,'catch',.18,.88,-x,.135)
      cue(t+.018,'recoil',.76,.69,x)
      cue(t+.046,'pass',.37,1.36,[x,0,.24],.49)
    }else if(kind==='field'){
      cue(t,'coil',.47,.85,[-.5,0,.17])
      cue(t,'arc',.49,.91,.36,.594,.13)
      cue(t+.088,'servo',.24,.82,-.19,.281)
    }else if(kind==='absorb'){
      cue(t,'spark',.48,.88,x)
      cue(t,'shock',.44,1.44,-x,.268)
    }else if(kind==='link'){
      cue(t,'catch',.4,1.38,-.24)
      cue(t+.022,'charge',.41,1.48,[-.22,.44,.121],.266,.072)
    }else if(kind==='unlink'){
      cue(t,'lock',.36,1.39,.19,.175,.133)
    }else if(kind==='hostile'){
      if(t-lastHostile<.084)return
      lastHostile=t
      cue(t,'snap2',.36,.71+rand()*.15,x,.19,.014)
      cue(t+.02,'kick',.31,1.26,[x,0,.07],.3)
    }else if(kind==='lift'){
      cue(t,'catch',.63,.69,.32)
      cue(t,'servo',.36,.87,[-.39,.33,.23])
      cue(t+.079,'jetPop',.39,k,.16)
      cue(t+.42,'crush',.47,.82,-.35)
    }else if(kind==='charge'){
      focus(t,.41)
      cue(t,'coil',.53,1.14,[.36,-.19,.184])
      cue(t+.007,'charge',.37,1.056,-.28)
      cue(t+.068,'servo',.18,1.33,.39,.244)
    }else if(kind==='chest'){
      focus(t,.4)
      cue(t,'reactor',.94,k,0)
      cue(t,'pulse',.45,.75*k,0,.606,.012)
      cue(t,'impact',.77,.861,0,.74,.032)
      cue(t+.024,'blast',.58,.92*k,[.53,-.42,.185])
      cue(t+.09,'jetPop',.45,.84,-.36)
      cue(t+.03,'pressure',.75,.91,0,.71)
    }else if(kind==='sweep'){
      focus(t,.97)
      cue(t,'blast',.47,.92*k,.26)
      for(let j=0;j<4;j++){
        const pan=j%2?.76:-.76,at=t+.234*j
        cue(at,'whoosh',.52,.88,[pan,-pan,.096])
        cue(at,'fry',.31,.86+j*.115,[-pan,pan,.121],.31)
        cue(at+.03,'pulse',.39,k*(.887+.061*j),-pan,.24)
      }
    }else if(kind==='salvo'){
      if(t-lastSalvo>.28)salvo=0
      lastSalvo=t
      const i=salvo++,dir=part===1||part===-1?part:i%2?1:-1
      const path=[dir*.84,dir*.14,.072],speed=(.91+.058*(i%3)+rand()*.076)*k
      focus(t,.16)
      if(!i)cue(t,'lock',.46,1.43,dir*.66,.23,.015)
      cue(t,'puff',.55,1.18*speed,path,.363)
      cue(t,'snap'+(i%3),.217,1.04*speed,path,.142,.032)
      cue(t+.029,'pass',.19,1.44*speed,path,.45,.123)
      if(!(i%2))cue(t+.045,'tear',.35,1.76*speed,[dir*.79,-dir*.31,.156],.64,.177)
    }else if(kind==='guard'||kind==='parry'){
      const perfect=kind==='parry'
      cue(t,'plate',.55,.95*k,x)
      cue(t,'crush',.65,1.18,-x*.4,.216)
      if(perfect){
        cue(t+.016,'catch',.62,1.16,-x)
        cue(t+.052,'coilOff',.31,k,[-x,x,.103])
      }
    }else if(kind==='ko'){
      cue(t,'vent',.54,.8,.26)
      cue(t+.343,'crush',.61,.64,-.33)
      cue(t+.404,'shock',.69,.98,.12)
    }else if(kind==='hurt'||kind==='hit'){
      const struck=kind==='hurt',heavy=part==='uppercut'||part==='kick'
      const rate=(.93+.148*rand())*(heavy?.73:1)
      focus(t,.189)
      cue(t,'clutch',.26,rate*.83,-x)
      cue(t,'body',.68,rate,x*.53,.32)
      cue(t+.007,'plate',struck?.65:.42,rate,-x,.22)
      cue(t+.012,'crush',heavy||suitNo===19?.68:.39,.91*rate,x*.46,.26)
      if(heavy||struck||suitNo===19)cue(t+.031,'shock',.46,.86,-x,.41)
    }else{
      const jab=kind==='punch',cross=kind==='cross',throwing=kind==='throw',up=kind==='uppercut'
      const dir=jab?-.71:cross?.76:up?.33:x*1.52,level=jab?.79:cross?.91:1.04
      const peak=jab?.071:cross?.103:throwing?.148:up?.164:.141
      cue(t,'whoosh',.54*level,k*(jab?1.19:cross?.96:.78),[dir,-dir,peak*.71],peak+.141)
      cue(t+.019,'servo',suitNo===19?.29:.14,k*1.15,-dir,peak+.03,.129)
      if(throwing)cue(t+.078,'catch',.51,.91,dir)
    }
  }
  let previousStep=-1
  let railTime=0,railSide=1
  function update(flying,speed,boost,playing,op={}){
    if(op.suit!=null)suit(op.suit)
    if(!ctx)return
    const t=ctx.currentTime
    if(active!==playing){
      active=playing
      smooth(world.gain,playing?1:0,t,.009)
      if(!playing){
        silence(t)
        return
      }
    }
    if(!playing||!enabled)return
    if(t>=nextCull){
      nextCull=t+.38
      let live=0
      for(const voice of scheduled)if(voice.end>t)scheduled[live++]=voice
      scheduled.length=live
      for(const key in voices){const v=voices[key];if(v.src&&t-v.last>1.17)sleep(v,t)}
    }
    const laser=op.laser??(t-lastLaser<.128)
    const ground=op.grounded??!flying
    const action=op.action||'idle',flame=op.flame?1:0
    const vertical=clamp(op.vertical||0,-120,120),cover=clamp(op.cover||0)
    const dt=clamp(t-lastTick,0,.1)
    if(dt<.012&&laser===beam&&last&&flying===last.flying&&ground===last.ground&&last.action===action&&last.flame===flame)return
    lastTick=t
    if(laser!==beam)beamEdge(t,laser)
    const pace=clamp(speed/121),fast=clamp(boost),air=flying?1:0
    const slide=clamp(op.drift||0),dive=clamp(op.dive||0)
    const bank=clamp((op.turn||0)*.75+.48*Math.sin(op.roll||0),-1,1)
    const throttle=clamp(.15+.45*pace+.39*fast+.24*slide+.31*dive)
    const previous=last||{flying,ground,boost:fast,speed,slide,dive,vertical,action:'idle',flame:0}
    const pitch=tone.pitch
    const spill=op.spill||0
    ambientBed('rapids','slip',t,.83,.31*spill,.38,.35,.31)
    ambientBed('falls','rumble',t,.79,.42*spill,-.43,.39,.17)
    if(suitNo===25&&previous.flying!==flying){
      flightCue(t,'servo',.29,flying?.86:1.04,[-.5,.51,.28],.59)
      flightCue(t+.065,'whoosh',.32,flying?.78:1.13,[.6,-.65,.21],.52)
    }
    if(action!==previous.action){
      if(action==='block')cue(t,'catch',.4,.91,-.14)
      if(action==='airdrop')cue(t,'pass',.45,1.37,[-.62,.65,.116],.51)
      if(action==='shock'||action==='fracture'){
        const d=action==='shock'?.275:.537
        cue(t,'coil',.36,.511/d,[.59,-.57,d*.33],d)
        cue(t,'servo',.24,.91,-.44,d)
      }
    }
    const runway=!!op.runway&&ground&&speed>3.1
    runClock=runway?runClock+dt:0
    const spool=ground?Math.max(clamp((runClock-.37)/2.07),clamp(op.charge||0)):0
    const k=Math.sqrt(pitch)
    flightBed('spool','spin',t,(.53+spool*.81)*k,.34*spool,-.31,.04)
    flightBed('preheat','turbine',t,(.49+spool*.54)*k,.29*spool,.34,.047,.45)
    if(ground&&previous.speed>6&&speed<previous.speed-.79&&t-lastSkid>.39){
      lastSkid=t
      cue(t,'hiss',.24,.96,[-.44,.43,.115],.24)
    }
    if(flying&&previous.flying&&speed<previous.speed-1.42&&previous.speed>49&&t-lastSkid>.472){
      lastSkid=t
      const weight=clamp(previous.speed/110,.36,1)
      flightCue(t,'puff',.47*weight,.86,bank,.31)
      flightCue(t+.018,'servo',.167*weight,k,-bank,.29)
    }
    if(flying&&!previous.flying)fireJet(t,false)
    if(flying&&fast>.16&&previous.boost<=.16&&t>=nextBoost){fireJet(t,true);nextBoost=t+.45}
    if((fast<.28&&previous.boost>=.28)||(!flying&&previous.flying))release(t,.87)
    if(slide>.23&&previous.slide<=.23)trick('drift',bank)
    if(dive>.4&&previous.dive<=.4)trick('dive',bank)
    if(ground&&!previous.ground){footfall(t,1.08,true,clamp(-previous.vertical/34));stepTime=t+.16}
    const leg=Number.isFinite(op.stride)?(op.stride<.5?0:1):-1
    const stepped=leg<0?t>=stepTime:leg!==previousStep&&t>=stepTime-.045
    previousStep=leg
    if(ground&&speed>1.3&&stepped&&runClock<1.38&&action!=='backroll'&&action!=='dodge'){
      footfall(t,.36+.34*clamp(speed/11))
      stepTime=t+(leg>=0?.12:1/(2.66+clamp(speed,0,13)*.216))
    }
    if(ground&&speed<.64)stepTime=t
    last={flying,ground,boost:fast,speed,slide,dive,action,flame,vertical,bank}
    if(flame!==previous.flame){
      if(flame){
        cue(t,'burst',.6,k,[-.44,.52,.085])
        cue(t+.065,'flare',.26,.94,.33,.68)
        cue(t+.017,'puff',.57,.91,0)
      }else cue(t,'hiss',.27,.95,-.39)
    }
    const flutter=.49+.21*Math.sin(t*21)+.16*Math.sin(t*13.9)+.145*Math.cos(t*33)
    bed('torch','fire',t,.874+.087*flutter,flame*(.49+.15*flutter),-.31,.042)
    bed('burn','fire',t,1.103-.11*flutter,flame*(.32-.09*flutter),.41,.054,.54)
    bed('flameBase','pressure',t,.79+.18*flutter,.37*flame,0,.052,.28)
    if(op.ride==='coaster'&&speed>1&&t>=railTime){
      const roll=clamp(speed/30)
      ambientCue(t,'servo',.082+roll*.06,.65+roll*.45,.45*railSide,.104)
      ambientCue(t+.025,'catch',.054,.76+roll*.29,-.38*railSide,.068)
      railTime=t+Math.max(.09,1.95/speed);railSide=-railSide
    }
    const low=1-clamp((op.altitude||0)/52)
    smooth(reflections.gain,.23+.91*low+cover*.91,t,.125,.006)
    // Keep airflow attached to actual velocity through coasting, braking and dives.
    // Thrust follows input. Manta retracts its engine bed before losing airspeed.
    // Silent effects should not cause the other buses to pump.
    const duck=1-.41*mix.effects*(beam||flame?1:clamp((focusEnd-t)/.125))
    const sail=op.glide??(suitNo===18&&pace>.44&&fast<.29)
    // On extended freefall let the wind carry speed. Bring the induction
    // layer back with climb and acceleration, independently of camera tilt.
    const fall=clamp((-vertical-11)/47)*(1-fast)
    const pull=clamp(vertical/42+.42*slide+.31*Math.abs(bank))
    const thrust=air*duck*(sail?.41:1)*(1-.66*fall)*(1+.16*pull)*(dive>.4?.62:1)
    const gust=clamp(pace+.16*slide+.31*dive+clamp(-vertical/60)*.28)*duck
    // On the pier use the sampled mechanical bed and stereo air at the
    // pace of the seat. No suit ignition or footsteps while a passenger.
    const spinRide=op.ride==='swings'||op.ride==='orbit',spinLoad=spinRide?clamp(speed/13):0
    const roll=bank*.32
    const wave=.5+.3*Math.sin(t*2.17)+.18*Math.cos(t*3.13)
    const load=.34+.46*throttle+.16*fast+.08*slide
    flightBed('hull','pressureHull',t,.83+.17*pace+.064*pull,thrust*fast*.39,0,.12)
    flightBed('motor','compressor',t,k*(.71+.56*throttle+.025*wave+.19*pull-.11*fall),thrust*(.119+.135*load),.04,.158)
    flightBed('cart','turbine',t,k*(.54+.53*throttle+.022*wave+.09*pull),thrust*(.084+.089*load),-.24+roll,.117)
    flightBed('nozzle','nozzle',t,k*(.72+.57*throttle),thrust*(.123+.086*fast),.21+roll,.072)
    flightBed('impeller','impeller',t,k*(.45+.53*throttle),thrust*(.028+.044*fast+.02*slide),-.26+roll,.12)
    flightBed('boost','pressure',t,.76+.18*throttle+.04*wave,thrust*(.064+.36*fast+.1*slide),0,.072)
    flightBed('comet','turbine',t,1.14+.25*fast,.186*fast*thrust*+(suitNo===20),.41+roll,.061,.32)
    ambientBed('roundMotor','rumble',t,.64+.26*spinLoad,spinRide?.045+.113*spinLoad:0,-.17,.16)
    ambientBed('airL','slip',t,.62+.61*pace+.08*bank,duck*.016+.136*spinLoad+.23*gust*(1-.18*bank),-.72+roll*.41,.087,.167)
    ambientBed('airR','slip',t,.73+.56*pace-.06*bank,.119*spinLoad+.22*gust*(1+.18*bank),.78+roll*.42,.071,.73)
    const proximity=air*gust*(.075+.27*low+.09*cover)
    ambientBed('leftWall','rumble',t,.89+.51*pace+.16*wave,proximity*(1-.21*bank),-.92+roll*.18,.078,.31)
    ambientBed('rightWall','rumble',t,1.21+.53*pace-.26*wave,proximity*(1+.21*bank),.92+roll*.18,.083,.76)
    // A held beam is continuous across hit tests. Stereo feedback opens at a
    // nearby surface. Heat moves the arc from the low body to a brighter edge.
    const elapsed=t-beamSince,level=beam?1:0
    const near=1/(1+(t-lastLaser<.18?beamRange:680)/40)
    const width=.18+.69*near
    const heat=clamp(elapsed/.8)
    const cycle=.5+.5*Math.sin(elapsed*6.28*tone.ventHz+.7*Math.sin(elapsed*3.22))
    const grain=.5+.5*Math.sin(32*elapsed)
    bed('flux','current',t,k*(.9+.08*heat+.09*cycle),level*(.29-.13*heat),.04,.077)
    bed('beamBody','arc',t,k*(1.07+.19*heat+.065*cycle),level*(.14+.047*grain),-.19*width,.029,.22)
    bed('beamLow','pressure',t,.887+.11*cycle,level*(.34+.084*grain),0,.039,.41)
    bed('beamL','fry',t,k*(.77+.33*cycle+.08*grain),level*(.082+.077*cycle)*tone.air,-width,.027,.29)
    bed('beamR','spin',t,k*(1.04+.33*heat+.16*cycle),level*(.112+.04*grain)*Math.sqrt(tone.interval/1.36),width,.031,.68)
    bed('echo','nozzle',t,k*(1.17+.59*near+.076*grain),level*.32,(cycle-.5)*width,.037,.27)
  }
  function toggle(){
    setMuted(!muted)
    return !muted
  }
  return {init,prepare,suit,update,impact,prime,shot,click,latch,toggle,trick,collapse,combat,
    getMix:()=>({...mix}),setMix,setMuted,get muted(){return muted}}
}
