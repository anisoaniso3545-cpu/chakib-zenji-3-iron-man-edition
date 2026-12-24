// Short Doppler tails and slow, seamless pressure modulation under the CC0 stems.
// Bake each layer once, at 32 kHz, so volleys do not grow the live oscillator graph.
const TAU=Math.PI*2
export function renderMotor(ctx,key){
  const seconds={induction:.144,recoil:.43,ignition:1.04,reactor:1.36,compressor:4,pressureHull:4,current:2.5,clutch:.31}[key]
  const buf=ctx.createBuffer(1,Math.round(32000*seconds),32000)
  const data=buf.getChannelData(0),sin=Math.sin,exp=Math.exp
  let phase=0,seed=15473,lp=0,lo=0
  for(let i=0;i<data.length;i++){
    const t=i/32000,u=t/seconds,a=TAU*u
    const noise=((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1)
    lp+=.15*(noise-lp);lo+=.032*(noise-lo)
    const attack=1-exp(-t*310),tail=Math.min(1,(1-u)*7)
    let y
    if(key==='pressureHull'){
      // Cross-beating low compressor modes. Integer cycles keep the wrap clean.
      phase=198*a+1.9*sin(a*4)+.43*sin(a*11)
      y=(.22+.042*sin(a*7))*sin(phase)+.12*sin(213*a+2*sin(3*a))+.057*sin(389*a+.8*sin(9*a))
    }else if(key==='compressor'){
      // Integral revolutions in four seconds, including the stator harmonics.
      phase=291*a+1.9*sin(a)+.43*sin(5*a)
      y=(.56+.04*sin(3*a)+.06*sin(7*a))*(.33*sin(phase)+.12*sin(2*phase+.86*sin(11*a))
        +.079*sin(phase*5+1.9*sin(17*a))+.046*sin(1237*a+4*sin(2*a)))+.12*sin(297*a+.5*sin(a))
    }else if(key==='current'){
      phase=318*a+1.3*sin(6*a)
      y=(.28*sin(phase)+.14*sin(509*a+.8*sin(9*a))+.06*sin(phase*4+sin(18*a)))*(.69+.13*sin(11*a)+.06*sin(47*a))
    }else{
      const ignition=key==='ignition',induction=key==='induction',core=key==='reactor'
      const hz=induction?273+587*(1-exp(-22*t)):ignition?63+217*(1-exp(-5*t)):
        core?54+313*exp(-6*t):key==='clutch'?125+80*exp(-28*t):96+591*exp(-19*t)
      phase+=hz*TAU/32000
      if(induction)y=(.31*sin(phase)+.12*sin(phase*1.516)+.16*lp)*exp(-t*14)*Math.min(1,t*29)
      else if(ignition)y=.23*sin(phase+.3*sin(42*t))*exp(-t*3)+
        .32*sin(TAU*(46*t-3*exp(-t*27)))*exp(-t*6)+(.45*lp+.78*lo)*exp(-t*2.7)
      else if(key==='clutch')y=(.23*sin(phase)+.09*sin(phase*2.63)+.33*lp)*exp(-t*19)
      else y=(.22*sin(phase+.13*sin(phase*1.37))+.095*sin(1.38*phase)+.053*sin(phase*2.81)+.44*lp)*exp(-t*(core?4.7:14))
        +(.37*sin(TAU*((core?48:71)*t-2.2*exp(-t*45)))+.7*lo)*exp(-t*(core?4.1:12))
      y*=attack*tail
    }
    data[i]=y
  }
  return buf
}
