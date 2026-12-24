import * as T from 'three'
import data from '../models/generated/assets30-data.js'
import animation from '../models/generated/gear32-data.js'

// Smooth subframe reads of the two Blender control curves.
function releaseCurve(cue,phase){
  if(!(phase>0&&phase<1))return 0
  const p=phase*(cue.length-1),i=Math.floor(p)
  return cue[i]+(cue[i+1]-cue[i])*(p-i)
}
function bracer(m,side,k,state){
  const active=state.action==='pulse'&&!!state.hand===(side>0)&&!state.showcase&&!state.statue
  const chord=active?releaseCurve(animation.cues.bracer,state.phase):0
  m.scale.set(side*(1+.11*chord),1-.071*chord,1+.065*chord)
  m.rotation.y=side*.16*chord
}

export function rig30(id,{spine,limbs},{modules,mat,rgb}){
  const models={}
  function attach(name,parent,s,x,y,z,driver){
    let g=models[name]
    if(!g){
      const [position,index,colors]=data[name]
      g=models[name]=new T.BufferGeometry()
      const vertices=[],tints=[]
      const slots={0xb8b6a9:2,0x3c454b:1,0xd08b37:9,0xffe498:7,0xf8faf2:7}
      for(let i=0;i<index.length;i++){
        const j=index[i]*3
        vertices.push(position[j]*.0001,position[j+1]*.0001,position[j+2]*.0001)
        rgb[slots[colors[Math.floor(i/3)]]??3].toArray(tints,i*3)
      }
      g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
      g.setAttribute('color',new T.Float32BufferAttribute(tints,3))
      g.setIndex(Array.from(index.keys()));g.computeVertexNormals();g.computeBoundingSphere()
    }
    const mesh=new T.Mesh(g,mat)
    mesh.position.set(x*s,y,z);mesh.scale.x=s;mesh.name=name;mesh.castShadow=true
    modules.push({mesh,parent,driver,s})
    return mesh
  }
  for(const s of [-1,1]){
    const limb=limbs[+(s>0)]
    const shoulder=attach('shell',limb.arm,s,.03,.008,0)
    shoulder.scale.multiplyScalar(id===25?.74:1.04)
    const cuff=attach('bracer',limb.elbow,s,.083,-.163,0,id===26?bracer:undefined)
    cuff.scale.multiplyScalar(id===25?.68:1)
    if(id===25){
      const pivot=attach('spar',spine,s,.098,.384,.183,(m,side,k,state)=>{
        const lift=state.statue?.16:state.showcase?.32:Math.min(1,k.glide*2.35)
        m.scale.set(side*(.29+lift*.71),.61+.39*lift,.78)
        m.rotation.set(-.42*(1-lift)-.16*lift*k.boost,-side*.22*lift,side*(-1.28+lift*1.41+.043*lift*Math.sin(k.t*4.4)),'YXZ')
      })
      for(let j=0;j<10;j++){
        const f=j/9
        attach('plume'+j%3,pivot,1,.28+.91*f,.18+.12*f,.065+j*.012,(m,side,k,state)=>{
          const open=state.statue?.1:state.showcase?.31:Math.min(1,k.glide*2.35)
          const a=Math.max(0,Math.min(1,open*1.35-f*.31))
          m.scale.set(.18+(.57+.5*f)*a,.59+.38*a,.77)
          m.rotation.z=-.12-a*(1.39-1.08*f+.18*k.boost)+.045*a*Math.sin(k.t*5-f*2)
          m.rotation.x=.1*Math.sin(k.t*4-j*.42)*a
        })
      }
    }
  }
  if(id===26){
    attach('shell',spine,1,.277,.49,.11)
    attach('cascade',spine,1,.277,.645,-.038,(m,s,k,state)=>{
      const {userData:cue}=m
      cue.poseTime=k.t
      const playing=!state.statue&&!state.showcase
      if(!playing)cue.cast=undefined
      const age=cue.cast==null?(state.action==='beam'?k.t%.073:0):k.t-cue.cast
      const glow=playing?releaseCurve(animation.cues.shoulder,age/.073):0
      m.scale.set(1+.071*glow,1+.071*glow,1)
      m.rotation.z=k.rotor+.14*glow
      m.rotation.x=(state.sightPitch||0)*k.hit
      m.position.z=-.038+.04*k.hit
    })
  }
  return modules
}
