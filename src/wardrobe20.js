import {BufferAttribute,BufferGeometry,Mesh} from 'three'
import {model19} from './assets19.js'

// The GLB contains the starboard half of each rigid fitting, in pivot space.
// Weld all material slots into one draw per joint, including the port side.
const cache=new Map()
function assemble(groups,rgb){
  let vertices=0,indices=0
  for(const [parts] of groups)for(const p of parts){
    vertices+=p.geometry.attributes.position.count
    indices+=p.geometry.index.count
  }
  const pos=new Float32Array(3*vertices),normal=new Float32Array(3*vertices),color=new Float32Array(3*vertices)
  const index=vertices>65535?new Uint32Array(indices):new Uint16Array(indices)
  let v=0,i=0
  const cuts=[0]
  for(const [group,sign] of groups){
    for(const {geometry,material} of group){
      const attrs=geometry.attributes,n=attrs.position.count,src=geometry.index.array
      const paint=rgb[Number(material)]
      pos.set(attrs.position.array,v*3)
      normal.set(attrs.normal.array,v*3)
      for(let j=v*3;j<(v+n)*3;j+=3){
        pos[j]*=sign
        normal[j]*=sign
        paint.toArray(color,j)
      }
      for(let k=0;k<src.length;k+=3){
        index[i++]=v+src[k]
        index[i++]=v+src[k+(sign>0?1:2)]
        index[i++]=v+src[k+(sign>0?2:1)]
      }
      v+=n
    }
    cuts.push(i)
  }
  const geo=new BufferGeometry()
  geo.setAttribute('position',new BufferAttribute(pos,3))
  geo.setAttribute('normal',new BufferAttribute(normal,3))
  geo.setAttribute('color',new BufferAttribute(color,3))
  geo.setIndex(new BufferAttribute(index,1))
  geo.computeBoundingSphere()
  return {geo,cuts}
}
function fitting(fixed,panels,rgb){
  const {geo,cuts}=assemble([[fixed,1],[fixed,-1],[panels,1],[panels,-1]],rgb)
  // Three extra moving sections only during the hangar sequence. The subsets
  // reuse the same attributes and index without changing shared draw ranges.
  function subset(start,end){
    const view=new BufferGeometry()
    for(const [name,attribute] of Object.entries(geo.attributes))view.setAttribute(name,attribute)
    view.setIndex(geo.index)
    view.setDrawRange(start,end-start)
    view.boundingSphere=geo.boundingSphere
    return view
  }
  return {geo,fixed:subset(0,cuts[2]),mask:subset(cuts[2],cuts[4]),chest:[subset(cuts[2],cuts[3]),subset(cuts[3],cuts[4])]}
}

function moduleFor(joint,geometry,mat,parent){
  const mesh=new Mesh(geometry.geo,mat)
  mesh.name=mat.name
  mesh.userData.armorFitting=joint
  mesh.castShadow=true
  const head=joint==='head',panels=[]
  function driver(_mesh,_side,_pose,state){
    if(!head){
      const shell=parent.children.find(n=>n.material?.name!==mat.name&&n.geometry?.attributes.plateIndex)
      if(shell)mesh.scale.copy(shell.scale)
    }
    const t=state?.assembly
    if(!(t>0&&t<(head?2.065:1.465))){
      if(mesh.geometry!==geometry.geo){
        mesh.geometry=geometry.geo
        mesh.remove(...panels)
      }
      return
    }
    if(!panels.length){
      for(const group of head?[geometry.mask]:geometry.chest){
        const part=new Mesh(group,mat)
        part.name=mesh.name
        part.castShadow=true
        panels.push(part)
      }
    }
    if(mesh.geometry===geometry.geo){
      mesh.geometry=geometry.fixed
      mesh.add(...panels)
    }
    // Same carriage and latch as the original mask / left and right chest.
    const start=head?1.57:.96,end=head?1.98:1.38
    const a=Math.min(1,t/.38),u=Math.max(0,Math.min(1,(t-start)/(end-start)))
    const k=a*a*(3-2*a)*(1-u*u*(2.25-1.25*u))+.024*Math.sin(Math.max(0,(t-end)/.085)*Math.PI)
    if(head){
      const theta=.93*k,s=Math.sin(theta),c=Math.cos(theta)
      panels[0].rotation.x=theta
      panels[0].position.set(0,.146*(1-c)-.068*s+.069*k,-.068*(1-c)-.146*s-.043*k-.096*k*(1-k))
    }else{
      for(let j=0;j<2;j++){
        const s=j?-1:1
        panels[j].position.set(.26*s*k,.019*k,-.26*k)
        panels[j].rotation.set(.17*k,-.45*s*k,-.24*s*k,'YXZ')
      }
    }
  }
  return {mesh,parent,driver}
}

export function wardrobe20(index,bones,{modules,rgb,mat}){
  if(index<1)return false
  if(!cache.has(index)){
    const parts=model19('wardrobe')
    const source=index===25?9:index===26?12:index
    const get=key=>parts.filter(p=>p.name===source+'_'+key)
    const joints=[['head',get('head'),get('mask')],['spine',get('spine'),get('chest')]]
    if(joints.some(([,fixed,panels])=>!fixed.length||!panels.length))return false
    cache.set(index,joints.map(([joint,fixed,panels])=>[joint,fitting(fixed,panels,rgb)]))
  }
  for(const [joint,geometry] of cache.get(index)){
    modules.push(moduleFor(joint,geometry,mat,bones[joint]))
  }
  if(index<25)equipment23(index,bones,modules,rgb,mat)
  return true
}


// Separate Blender meshes are already centered on the axis of each bearing.
// Copy each rigid half just once into one draw per moving part. The hangar
// flattens transforms directly into vertices, including handedness, so bake
// mirrored winding and normals rather than setting a negative object scale.
const equipment=new Map()
const schedules=[
  [['MantaHub','spine'],['MantaSpar','spine'],['MantaAileron','spine'],['MantaFlap','spine']],
  [['CitadelRam','elbow'],['CitadelGuard','wrist'],['CitadelKnuckle','knuckles']],
  [['CometBaffle','knee'],['CometTurbine','knee'],['CometHeel','boot']]
]
const clip=x=>Math.min(1,Math.max(0,x))
function ease(x){
  const t=clip(x)
  return t*t*(3-2*t)
}
function equipment23(suit,bones,modules,rgb,mat){
  const schedule=schedules[suit-18]
  if(!schedule)return
  const glb=model19('rig23')
  if(!glb.length)return
  for(const limb of bones.limbs)for(const [j,[name,joint]] of schedule.entries()){
    const s=limb.s,tag=name+s
    if(!equipment.has(tag)){
      const parts=glb.filter(p=>p.name===name)
      if(!parts.length)continue
      equipment.set(tag,assemble([[parts,s]],rgb).geo)
    }
    const parent=joint==='spine'?bones.spine:limb[joint]
    const mesh=new Mesh(equipment.get(tag),mat)
    mesh.name=mat.name
    mesh.userData.attachment23=name
    mesh.castShadow=true
    const wing=suit===18,arm=suit===19
    const end=wing ? 1.11 : arm ? .98 : .48,span=wing||arm ? .4 : .45
    const rest=[-1.304,-1.36,-1.426][j-1]
    function driver(_mesh,_side,k,state){
      const t=state.assembly||0
      const lift=ease(t/.38)*(1-ease((t-end+span)/span))
      mesh.position.set(0,0,0)
      mesh.rotation.set(0,0,0,'YXZ')
      if(wing){
        // Three vanes share a spindle. The outer one opens first. A bank
        // changes their angle of attack, high speed sweeps them aft.
        mesh.position.set(.139*s,.428,.291)
        if(j){
          const i=j-1
          const preview=state.statue?0:state.showcase?.22+.14*(state.inspection||0):0
          const glide=clip(k.glide)
          const flying=.63*ease((glide-.024*i)/.34)+.37*ease((glide-.32)/.5)
          const a=state.showcase||state.statue?preview:flying
          const opening=a*(1-.38*k.hit)
          const steer=s*(clip(.5+.5*(state.bank||0))*2-1)
          const turn=opening*(.026*Math.sin(k.t*2.52-i*.44)+.068*steer)
          const angle=rest+(1.46-i*.2)*opening-(.24+i*.052)*k.boost*opening+.11*k.brake*opening
          // Rake folded tips behind the heels during long strides.
          const step=(1-a)*.49*clip(state.run||state.kneel||0)
          mesh.rotation.set((.25*k.brake+.08*steer)*opening-step,-s*.033*opening,s*(angle+turn),'YXZ')
        }
        mesh.position.x+=s*.12*lift
        mesh.position.y+=.08*lift
        mesh.position.z+=.28*lift
      }else if(arm){
        mesh.position.set(.14*s*lift,-.04*lift,.16*lift)
        if(j===0)mesh.position.y-=.016*k.hit
        else if(j===1)mesh.position.z+=.008*k.hit
      }else{
        mesh.position.set(.07*s*lift,-.12*lift,.19*lift)
        if(j===1){
          mesh.position.y-=.021*k.boost
          mesh.position.z+=.008*k.boost
        }
      }
    }
    modules.push({mesh,parent,driver,s})
  }
}
