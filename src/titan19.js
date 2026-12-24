import {BufferAttribute,BufferGeometry,DataTexture,RepeatWrapping,LinearFilter,LinearMipmapLinearFilter} from 'three'
import {finish19} from './titan19-map.js'
import {model19} from './assets19.js'
import {makeAssembly} from './assembly.js'

let grain
export function finishTexture(){
  if(!grain){
    const rgba=Uint8Array.from(atob(finish19),c=>c.charCodeAt(0))
    grain=new DataTexture(rgba,64,64)
    grain.name='Titan / rolled metal and enamel'
    grain.wrapS=grain.wrapT=RepeatWrapping
    grain.generateMipmaps=true
    grain.magFilter=LinearFilter
    grain.minFilter=LinearMipmapLinearFilter
    grain.needsUpdate=true
  }
  return grain
}

// One indexed draw per existing pivot. The exported positive-X modules are
// reflected exactly once, including normals and winding. Never scale the bones.
function batch(joint,modules,original,stages) {
  const count=modules.reduce((n,m)=>n+m.geometry.attributes.position.count,0)
  const length=modules.reduce((n,m)=>n+m.geometry.index.count,0)
  const position=new Float32Array(count*3),normal=new Float32Array(count*3)
  const finish=new Uint8Array(count),zone=new Uint8Array(count)
  const index=count>65535 ? new Uint32Array(length) : new Uint16Array(length)
  let v=0,i=0
  const limits=[0,0,0]
  for(const {geometry,track,side,mirror,slot,tier} of modules) {
    const source=geometry.attributes,n=source.position.count
    if(geometry===original) {
      finish.set(source.plateIndex.array,v)
      zone.set(source.zone.array,v)
    } else {
      stages.push({name:track,side,index:i})
      finish.fill(slot,v,v+n)
      zone.fill(track==='chest'?1:joint.finishZone||0,v,v+n)
    }
    position.set(source.position.array,v*3)
    normal.set(source.normal.array,v*3)
    if(mirror)for(let k=v*3;k<(v+n)*3;k+=3) {
      position[k]*=-1
      normal[k]*=-1
    }
    const a=geometry.index.array
    for(let k=0;k<a.length;k+=3) {
      index[i++]=a[k]+v
      index[i++]=a[k+(mirror?2:1)]+v
      index[i++]=a[k+(mirror?1:2)]+v
    }
    v+=n
    for(let k=tier;k<=2;k++)limits[k]=i
  }
  const geo=new BufferGeometry()
  geo.setAttribute('position',new BufferAttribute(position,3))
  geo.setAttribute('normal',new BufferAttribute(normal,3))
  geo.setAttribute('plateIndex',new BufferAttribute(finish,1))
  geo.setAttribute('zone',new BufferAttribute(zone,1))
  geo.setIndex(new BufferAttribute(index,1))
  geo.computeBoundingSphere()
  return {geo,limits}
}

// Every suit locks to the same Titan faceplate, limb pivots and joint mesh.
// A suit swap changes its finish and fitted modules only. Keep the same GPU
// buffers and assembly timeline even after an interrupted switch.
export function fitTitan(rig,shutters,sections,armor,detailParts=[]) {
  const base=model19('titan')
  const shell=bindShell(rig,shutters,sections,armor,base.length?base.concat(detailParts):base)
  if(!shell)return null
  shell.select(2)
  return shell
}

function bindShell(rig,shutters,sections,armor,parts) {
  if(!parts.length)return null
  armor.finishMap.value=finishTexture()
  const replacement=[],timeline=sections.slice()
  const has=(key)=>parts.some(p=>p.name.startsWith(key+'__'))
  const fullChest=parts.some(p=>p.name.startsWith('spine__core__'))
  const fullHands=has('distal')
  function mount(name,joint,sign=0,extend=false) {
    const mesh=joint.children.find(m=>m.isMesh&&m.material===rig.plateMaterial)
    const original=mesh.geometry
    const base=sections.find(s=>s.mesh===mesh)
    const stages=extend&&base?base.stages.slice():[]
    const modules=extend?[{geometry:original,tier:0}]:[]
    for(const {name:key,geometry,material} of parts) {
      const [id,track,detail]=key.split('__')
      const collar=name==='spine'&&(id==='collarLeft'||id==='collarRight')
      if(id!==name&&!collar)continue
      const slot=Number(material)
      if(!Number.isInteger(slot)||slot<0||slot>=12)throw Error('Titan material '+material)
      const tier=detail==='1'?2:detail==='2'||extend?1:0
      for(const side of !collar&&(name==='spine'||name==='hip')?[-1,1]:[sign]){
        modules.push({geometry,tier,track,slot,side:track==='fixed'||track==='core'?0:side,mirror:side<0})
      }
    }
    if(!modules.length)throw Error('Missing Titan joint '+name)
    modules.sort((a,b)=>a.tier-b.tier)
    const {geo,limits}=batch(joint,modules,original,stages)
    // The hangar bakes distant suits with mergeGeometries, which ignores
    // drawRange. Give that pass a short index and shared vertex attributes.
    let far=geo
    if(limits[0]<limits[2]){
      if(extend)far=original
      else {
        far=new BufferGeometry()
        for(const [key,a] of Object.entries(geo.attributes))far.setAttribute(key,a)
        far.setIndex(new BufferAttribute(geo.index.array.subarray(0,limits[0]),1))
      }
    }
    if(base)timeline[timeline.indexOf(base)]={mesh,stages}
    replacement.push({mesh,geo,original,limits,far})
  }
  mount('head',rig.head)
  mount('spine',rig.spine,0,!fullChest)
  if(has('hip'))mount('hip',rig.hip)
  for(const limb of rig.limbs) {
    for(const key of ['arm','guard','elbow','wrist','knuckles','tips','distal','thumb','thumbTip','thigh','knee','boot']) {
      if(has(key))mount(key,limb[key],limb.s,key==='knuckles'&&!fullHands)
    }
  }
  for(const {s,hatch,scoop} of shutters){
    mount('hatch',hatch,s)
    mount('scoop',scoop,s)
  }
  const shell=rig.spine.children.find(m=>m.isMesh&&m.material===rig.plateMaterial)
  const classic=makeAssembly(sections,armor)
  const titan=makeAssembly(timeline,armor)
  let active=classic,level=-1
  function select(next) {
    if(next===level)return
    active.close()
    active=next<0?classic:titan
    level=next
    armor.detail.value=next>0?1:0
    for(const {mesh,geo,original,limits,far} of replacement){
      mesh.geometry=next<0?original:next===0?far:geo
      if(next>0)geo.setDrawRange(0,limits[next])
    }
  }
  return {
    select,
    lod(state){
      select(state.statue?0:state.showcase||state.assembly>=0?2:1)
    },
    assembly:{
      update(t){
        const built=active.count
        active.update(t)
        // The first classic assembly after leaving Titan creates its own
        // panels after pose(). Give them this frame's suit proportions too.
        if(!built&&active.count)for(const m of rig.spine.children){
          if(m.isMesh&&m.material===rig.plateMaterial&&m.name.startsWith('Dock '))m.scale.copy(shell.scale)
        }
      },
      close(){active.close()},
      get active(){return active.active},
      get count(){return active.count}
    }
  }
}

