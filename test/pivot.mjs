// Compare horizontal motion of the same support point across a full second
// of possible reversal frames. Root integration matches the game's 60 Hz
// physics substeps. Sample the production leg solver at the display rate.
import {strict as assert} from 'node:assert'
import {Scene, Vector3} from 'three'
import {createHero} from '../src/hero.js'
import {makeMotion} from '../src/motion.js'

const h=createHero(new Scene()),motion=makeMotion(h)
const nodes=[]
h.root.traverse(o=>{if(o.isMesh||o.isLine||o.isPoints)nodes.push(o)})
// Only transforms are measured here. test/bend.mjs checks the boot mesh.
for(const node of nodes)node.removeFromParent()
function measure(hz,frames,diag=false){
  const dt=1/hz
  const pose=st=>{motion.pose(dt,st,0);h.root.updateMatrixWorld(true)}
  h.root.position.set(0,0,0)
  motion.pose(.01,{showcase:true,time:0,suit:0},0)
  let vx=0,vz=0,sprint=0,slip=0,pairs=0,knee=0
  const history=[]
  for(let n=-frames;n<Math.round(.7*hz);n++){
    for(let left=dt;left>1e-6;left-=1/60){
      const step=Math.min(left,1/60)
      const rate=1-Math.exp(-15*step)
      const speed=diag&&n>=0?12.6*.72/Math.hypot(1,.96):12.6
      vx+=((n<0?(diag?0:-1):1)*speed*.96-vx)*rate
      vz+=((diag?(n<0?-1:1)*speed:0)-vz)*rate
      h.root.position.z+=vz*step
      h.root.position.x+=vx*step
      sprint+=(1-sprint)*(1-Math.exp(-10*step))
    }
    pose({time:n*dt+1,suit:0,run:1,speed:Math.hypot(vx,vz),sprint,grounded:true})
    if(n< -1)continue
    for(const [index,l] of h.limbs.entries()){
      const {on,step,footRoll}=l.lock,tip=footRoll>0?.079:-.166
      const p=new Vector3(0,-.141,tip).applyMatrix4(l.boot.matrixWorld)
      const last=history[index]
      if(on&&last?.on&&step>=last.step&&last.tip===tip){
        slip=Math.max(slip,Math.hypot(p.x-last.p.x,p.z-last.p.z))
        pairs++
      }
      if(last)knee=Math.max(knee,Math.abs(l.knee.rotation.x-last.angle))
      history[index]={on,step,tip,p,angle:l.knee.rotation.x}
    }
  }
  return {slip,pairs,knee}
}
for(const diag of [false,true])for(const [hz,limit,diagonal] of [[30,.052,.025],[60,.018,.03],[120,.013,.026]]){
  const ceiling=diag?diagonal:limit
  const rows=Array.from({length:hz},(_,i)=>measure(hz,Math.round(hz*.6)+i,diag))
  const peak=Math.max(...rows.map(r=>r.slip)),pairs=rows.reduce((s,x)=>s+x.pairs,0)
  const bend=Math.max(...rows.map(r=>r.knee))
  console.log(diag?'DIAGONAL':'LATERAL',hz,'Hz',pairs,'pairs, peak',+(peak*1000).toFixed(2),'mm, knee',+(bend*180/Math.PI).toFixed(1),'deg')
  assert(pairs>=hz&&peak<ceiling)
  assert(bend<=(hz===30?1.05:hz===60?.72:.51),'knee flexion spike on reversal')
}
