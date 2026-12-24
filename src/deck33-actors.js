import {polish} from './titanSurface.js'
import * as T from 'three'
import { model19 } from './assets19.js'
import { patrolKit } from './people21.js'

const { sin, cos, abs, max, min } = Math
const geometry = new Map()

// Bake the civilian Blender wardrobe into the same rigid skeleton as the
// guard models. Weights and dye choices are shared across the flight crew.
function uniform(type, variant, chest, head, legs, arms, proxy=false) {
  const pos=[], normal=[], tint=[], ids=[], weights=[], index=[]
  const teal = variant ? 0x117d85 : 0x155177
  const fabric = type==='crew' ? teal : type==='robot' ? 0x434a58 : 0xc13e1d
  const boot=0x172230, trousers=0x344354, stripe=0xffc15c, pale=0xd6e6ec
  function piece(b,g,color,y=0,z=0,x=0) {
    const start=pos.length/3, a=g.attributes
    for(let i=0;i<a.position.count;i++) {
      pos.push(a.position.getX(i)+b.offset.x+x,a.position.getY(i)+b.offset.y+y,a.position.getZ(i)+b.offset.z+z)
      color.toArray(tint,tint.length)
      ids.push(b.slot,0,0,0)
      weights.push(1,0,0,0)
    }
    normal.push(...a.normal.array)
    for(const i of g.index.array) index.push(i+start)
  }
  function box(b,c,w,h,d,y,z=0,x=0) {
    piece(b,new T.BoxGeometry(w,h,d),new T.Color(c),y,z,x)
  }
  const modules=proxy?[]:model19('people21')
  function part(key,b,y,a,b1=boot,c=pale) {
    const name='street__'+key
    for(const m of modules) {
      if(m.name!==name)continue
      const dye={A:a,B:b1,C:c}[m.material[0]]??0xffffff
      piece(b,m.geometry,m.color.clone().multiply(new T.Color(dye)),y)
    }
  }
  if(modules.length) {
    part('coat',chest,-.095,fabric,variant?0xc68a59:0xe9b38c)
    part('wardrobe__118',chest,-.095,pale,stripe)
    part('face',head,.046,variant?0xc68a59:0xe9b38c,boot)
    part('hair__4',head,.046,boot,stripe)
    for(const {thigh,calf,foot} of legs) {
      part('thigh',thigh,-.2,trousers)
      part('calf',calf,-.21,trousers)
      part('shoe',foot,0,boot)
    }
    for(const {arm,elbow,fist,s} of arms) {
      part('sleeve',arm,-.157,fabric)
      part('sleeve',elbow,-.14,fabric)
      part('hand',fist,-.024,boot)
      box(arm,pale,.134,.05,.139,-.18)
      box(head,boot,.053,.102,.103,.057,0,s*.105)
      box(head,stripe,.025,.067,.067,.057,0,s*.13)
      box(chest,pale,.047,.388,.014,.19,-.133,s*.105)
    }
    box(chest,pale,.305,.056,.014,.089,-.135)
  } else {
    // Distant silhouettes double as the fallback for pack-free checks.
    box(chest,fabric,type==='robot'?.53:.385,.56,.27,.15)
    if(type==='crew') {
      box(chest,pale,.305,.056,.014,.089,-.135)
      box(head,stripe,.232,.078,.26,.159)
    }
    if(type==='robot')box(chest,0xff6032,.26,.085,.043,.225,.134)
    box(head,boot,.24,.31,.248,.041)
    box(head,type==='crew'?stripe:0xff5420,.22,.057,.032,.06,.122)
    for(const {thigh,calf,foot} of legs) {
      box(thigh,trousers,.17,.415,.18,-.2)
      box(calf,trousers,.148,.42,.158,-.203)
      box(foot,boot,.15,.13,.255,-.031,.055)
    }
    for(const {arm,elbow,fist} of arms) {
      box(arm,fabric,.146,.32,.16,-.145)
      box(elbow,boot,.13,.3,.14,-.143)
      box(fist,stripe,.105,.1,.132,-.03)
    }
  }
  const g=new T.BufferGeometry()
  for(const [name,data,size] of [['position',pos,3],['normal',normal,3],['color',tint,3],['skinWeight',weights,4]]) {
    g.setAttribute(name,new T.Float32BufferAttribute(data,size))
  }
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4))
  return g.setIndex(index)
}

export function deckActor(type,id) {
  const robot=type==='robot', crew=type==='crew', bones=[]
  const height=robot?1.39:crew?.97:1.04
  function joint(parent,x,y,z) {
    const b=new T.Bone()
    b.position.set(x,y,z)
    b.offset=b.position.clone()
    if(parent){ parent.add(b); b.offset.add(parent.offset) }
    b.slot=bones.length
    bones.push(b)
    return b
  }
  const hips=joint(null,0,.93,0), chest=joint(hips,0,.115,0), head=joint(chest,0,.51,0)
  const legs=[], arms=[]
  for(const s of [-1,1]) {
    const thigh=joint(hips,s*.103,0,0),calf=joint(thigh,0,-.407,0),foot=joint(calf,0,-.419,0)
    legs.push({thigh,calf,foot,s})
    const arm=joint(chest,s*(robot?.27:.235),.357,0),elbow=joint(arm,0,-.31,0),fist=joint(elbow,0,-.291,0)
    arms.push({arm,elbow,fist,s})
  }
  const variant=robot?0:id%2, key=type+variant
  if(!geometry.has(key)) {
    const base=crew?null:patrolKit(robot?'enforcer':'raider',variant,hips,chest,head,legs,arms)
    const far=uniform(type,variant,chest,head,legs,arms,true)
    geometry.set(key,{near:base||(crew?uniform(type,variant,chest,head,legs,arms):far),far})
  }
  const material=robot
    ?polish(new T.MeshPhysicalMaterial({vertexColors:true,metalness:.78,roughness:.27,clearcoat:.32,clearcoatRoughness:.17}),{scale:7,strength:.94})
    :new T.MeshStandardMaterial({vertexColors:true,metalness:.08,roughness:.72})
  const {near,far}=geometry.get(key)
  const body=new T.SkinnedMesh(near,material)
  body.add(hips)
  body.bind(new T.Skeleton(bones))
  body.frustumCulled=false
  body.receiveShadow=true
  body.scale.setScalar(height)
  const root=new T.Group()
  root.name='Meridian · '+type+' '+(id+1)
  root.add(body)
  const p=root.position
  return {type,crew,robot,height,root,p,body,near,far,hips,chest,head,legs,arms,id,phase:id*1.72}
}

export function pose(a,dt,time,panic,cheer) {
  const {robot,crew,body,hips,chest,head,legs,arms}=a
  const blend=1-Math.exp(-11*dt)
  const pace=min(1,a.speed/(robot?2.8:4.7))
  a.gait+=(pace-a.gait)*blend
  a.phase+=a.speed*dt*(robot?2.22:2.86)
  const step=sin(a.phase)*a.gait, breath=sin(time*2.7+a.id)
  const down=min(1,a.collapse*2.6), hit=max(0,a.stun*4)
  const charge=a.charge>0?1-a.charge/.58:0
  const attack=max(0,a.strike*4)
  const brace=crew&&panic?1-a.gait:0
  const greeting=crew&&cheer?.8+.15*breath:0
  const land=max(0,a.brace*3.4)
  a.crouch+=(max(brace,land)-a.crouch)*blend
  const bend=a.crouch*.97+.11+.16*a.gait
  body.rotation.x=-down*1.56
  body.position.y=down*.19
  body.material.emissive.setRGB(hit*.64+charge*.35,hit*.15,hit*.05)
  hips.position.y=.93-.82*(1-cos(bend))-.128*step*step+.006*breath
  hips.rotation.y=.13*step
  chest.rotation.set(.05+.18*a.gait+.53*a.crouch-.45*hit+attack*.18,-step*.29+.47*charge-.45*attack,hit*.12)
  head.rotation.set(-.14*a.gait+.4*a.crouch+.035*breath,-chest.rotation.y*.65,0)
  for(const {s,thigh,calf,foot} of legs) {
    const lift=max(0,s*cos(a.phase))*a.gait
    thigh.rotation.set(-bend-s*step*.59-.5*lift,0,s*.06)
    calf.rotation.x=2*bend+.79*lift
    foot.rotation.x=-thigh.rotation.x-calf.rotation.x+lift*.28
  }
  for(const {s,arm,elbow} of arms) {
    const lead=s===1
    const signal=lead?greeting:0
    arm.rotation.set(s*step*.68-(crew?.04:.29)-a.crouch*.68-(lead?charge*.75+attack*1.45:0)-signal*2.95,
      -s*charge*.18,s*(.16+.2*a.crouch+.54*hit+signal*(.56+.21*sin(time*10))))
    elbow.rotation.x=-.25-a.gait*.58-(crew?0:.62)-a.crouch*1.32+(lead?attack*.78:0)-signal*.35
  }
}

