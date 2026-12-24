import * as T from 'three'
import {model19,enabled19} from './assets19.js'

// Immutable module-space geometry, shared by every matching car and aircraft.
// One body template per type and distance, one draw per finish, no per-car mesh.
const templates=new Map()
export function vehicles21(){
  return enabled19('vehicles21')
}
export function geometry21(kind,lod=0){
  if(!vehicles21())return null
  const key=kind+'__'+lod
  if(!templates.has(key)){
    const parts={}
    for(const {name,geometry} of model19('vehicles21')){
      if(!name.startsWith(key+'__'))continue
      const part=name.slice(key.length+2)
      if(parts[part])throw Error('Repeated vehicle part '+name)
      geometry.name='Motor pool · '+name
      parts[part]=geometry
    }
    if(!Object.keys(parts).length)return null
    templates.set(key,parts)
  }
  return templates.get(key)
}

// Bodywork receives a tighter coat than the satin bumpers and cast wheels.
// Dark, single-sided glazing only reveals the interior in the closest tier.
export function materials21(paint,glass){
  const enamel=new T.MeshStandardMaterial({roughness:.218,metalness:.384,vertexColors:true,envMapIntensity:1.28})
  const trim=new T.MeshStandardMaterial({roughness:.38,metalness:.31,vertexColors:true})
  const panes=glass?.clone()??new T.MeshStandardMaterial({roughness:.115,metalness:.235,envMapIntensity:1.4})
  panes.vertexColors=true
  if(glass)panes.onBeforeCompile=glass.onBeforeCompile
  const clear=panes.clone()
  clear.onBeforeCompile=panes.onBeforeCompile
  clear.transparent=true
  clear.opacity=.823
  clear.depthWrite=false
  const light=new T.MeshBasicMaterial({vertexColors:true,color:new T.Color(1.47,1.52,1.54)})
  return {paint:enamel,trim,glass:panes,clear,wheels:trim,taxi:trim,lamps:light}
}

// The aircraft model pivots are in helicopter space. Rotor vertices are
// exported in their own spindle space to preserve phasing through a LOD swap.
export function aircraft21(kind,glass){
  const high=geometry21(kind,0)
  if(!high)return null
  const low=geometry21(kind,1)
  const {paint,clear,glass:tinted,lamps}=materials21(null,glass)
  const rescue=kind==='rescue'
  const root=new T.Group()
  root.name=rescue?'Harbor Rescue':'Skyline News'
  const pieces={}
  let distant=false
  function mount(part,name,material){
    const mesh=pieces[part]=new T.Mesh(high[part],material)
    mesh.name=name
    mesh.receiveShadow=part!=='lamps'
    root.add(mesh)
    return mesh
  }
  mount('body','Fuselage',paint)
  mount('glass','Panoramic cockpit',clear)
  mount('lamps','Nav lights',lamps)
  const rotor=mount('rotor','Main rotor',paint),fan=mount('fan','Tail rotor',paint)
  rotor.position.set(0,1.85,.013)
  fan.position.set(.298,rescue?1.364:1.216,rescue?-7.413:-6.37)
  function detail(camera){
    const far=camera?camera.position.distanceToSquared(root.position)>(distant?125:139)**2:false
    if(far===distant)return
    distant=far
    const model=distant?low:high
    for(const k in pieces)pieces[k].geometry=model[k]
    pieces.glass.material=distant?tinted:clear
  }
  // The tinted glass uses a different shader permutation. Hand both
  // finishes to the menu preflight without changing the displayed LOD.
  const preflight=new T.Mesh(low.glass,[tinted,clear])
  preflight.receiveShadow=true
  return {root,rotor,fan,detail,preflight}
}

