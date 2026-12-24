import {BufferGeometry,Mesh,MathUtils} from 'three'

// start, latch, then displacement and rotation of the open panel, expressed
// in the corresponding joint's local frame. Panels keep their dimensions.
const tracks={
  calf:      [.03,.48,.07,-.12,.19,.27,.25,-.17],
  shin:      [.1,.56,.11,-.11,-.23,-.33,-.23,.11],
  cap:       [.26,.64,.04,-.09,-.22,-.48,.06,0],
  thighBack: [.21,.66,.135,.01,.17,.13,.35,-.19],
  thigh:     [.28,.75,.19,.07,-.21,.04,-.26,-.21],
  waist0:    [.39,.82,.16,-.1,-.18,.19,-.32,-.05],
  waist1:    [.45,.87,.17,-.07,-.2,.18,-.34,-.03],
  waist2:    [.51,.92,.18,-.04,-.22,.16,-.36,0],
  wrist:     [.59,.98,.14,-.04,-.15,-.17,-.48,.17],
  wristBack: [.62,1.03,.15,-.03,.16,.17,.48,.17],
  rear:      [.69,1.11,.12,.08,.28,-.26,.31,-.14],
  shoulder:  [.76,1.22,.264,.17,.064,.34,.32,-.67],
  chest:     [.96,1.38,.26,.019,-.26,.17,-.45,-.24],
  core:      [1.23,1.56,0,-.015,-.24,.03,0,0],
  mask:      [1.57,1.98,0,0,0,0,0,0],
  eyes:      [1.57,1.98,0,0,0,0,0,0]
}
export const assemblyDuration=2.38
export const latches=[.03,.48,.64,.82,1.03,1.22,1.38,1.56,1.98,2.095]
export function makeAssembly(sections,armor){
  const parts=[]
  let active=false
  function build(){
    for(const {mesh,stages} of sections){
      const g=mesh.geometry,lists=new Map()
      function push(id,side,first,last){
        if(first===last)return
        const key=id+side
        if(!lists.has(key))lists.set(key,{id,side,indices:[]})
        const list=lists.get(key).indices
        for(let i=first;i<last;i++)list.push(g.index.array[i])
      }
      push('fixed',0,0,stages[0].index)
      stages.forEach(({name,side,index},i)=>push(name,side,index,stages[i+1]?.index??g.index.count))
      for(const {id,side,indices} of lists.values()){
        const piece=new BufferGeometry()
        // The entire rig continues to use the same GPU vertex buffers.
        for(const [name,attribute] of Object.entries(g.attributes))piece.setAttribute(name,attribute)
        piece.setIndex(indices)
        const panel=new Mesh(piece,mesh.material)
        // Detached plates inherit the scale that motion.pose already wrote
        // earlier in this frame, including the first swap from another suit.
        panel.scale.copy(mesh.scale)
        panel.name='Dock '+id
        panel.visible=false
        mesh.parent.add(panel)
        parts.push({id,side,panel})
      }
    }
  }
  function close(){
    if(!active)return
    active=false
    for(const {mesh} of sections)mesh.visible=true
    for(const {panel} of parts)panel.visible=false
    armor.energy(1)
  }
  function update(t){
    if(!(t>=0&&t<assemblyDuration))return close()
    if(!parts.length)build()
    if(!active){
      for(const {mesh} of sections)mesh.visible=false
      active=true
    }
    const a=MathUtils.smoothstep(t,0,.38)
    const power=MathUtils.smoothstep(t,1.54,1.77)
    armor.energy(1-a+power+2.3*Math.exp(-(((t-2.14)/.058)**2)))
    for(const {id,side:s,panel:p} of parts){
      p.visible=id!=='eyes'||t<.12||t>=2.095
      if(id==='fixed')continue
      const [start,end,x,y,z,rx,ry,rz]=tracks[id]
      const u=MathUtils.clamp((t-start)/(end-start),0,1)
      // Open on short guides before driving each socket home. A tiny
      // rebound gives the locking pins a second contact beat.
      const k=a*(1-u*u*(2.25-1.25*u))+.024*Math.sin(MathUtils.clamp((t-end)/.085,0,1)*Math.PI)
      if(id==='eyes'||id==='mask'){
        // A hinge at the temple carries the visor, not the whole helmet.
        // Pull forward first to clear the nose, then rotate onto the crown.
        const theta=.93*k,sn=Math.sin(theta),cs=Math.cos(theta)
        p.rotation.x=theta
        p.position.set(0,.146*(1-cs)-.068*sn+.069*k,-.068*(1-cs)-.146*sn-.043*k-.096*k*(1-k))
      }else{
        p.position.set(s*x*k,y*k,z*k)
        p.rotation.set(rx*k,ry*s*k,rz*s*k,'YXZ')
      }
    }
  }
  return {update,close,get active(){return active},get count(){return parts.length}}
}
