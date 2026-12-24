import {offshore} from './coast29.js'
import {salvage29} from './salvage29.js'
import {paving} from './paving29.js'
import {streets} from './traffic29.js'
import {walkMap} from './walk28.js'
import {northDistrict} from './north25.js'
import {northTraffic} from './traffic25.js'
import {fitParking,roadContacts} from './traffic23.js'
import {district20} from './district20.js'
import {district32} from './district32.js'
import {street19} from './street19.js'
import * as THREE from 'three'
import {createWrecks} from './wrecks.js'
import {vehicles21} from './vehicles21.js'
import {createFleet,fillTraffic} from './fleet.js'
import {bridgeDemolition} from './bridges.js'
import {parkPlan,parkTree,createGardens} from './parks.js'

// Smooth surfaces through a stack of rounded rectangular sections.
// Each section is [height, half width, back, front, corner radius].
function coachwork(sections, steps=4) {
  const positions=[],indices=[],n=4*(steps+1)
  sections.forEach(([y,w,a,b,r],j)=>{
    for(let k=0;k<4;k++) for(let i=0;i<=steps;i++){
      const t=(k+i/steps)*Math.PI*.5
      positions.push((k===0||k===3?w-r:r-w)+r*Math.cos(t),y,(k<2?b-r:a+r)+r*Math.sin(t))
    }
    if(j)for(let i=0;i<n;i++){
      const a=(j-1)*n+i,b=(j-1)*n+(i+1)%n
      indices.push(a,a+n,b,b,a+n,b+n)
    }
  })
  const last=n*(sections.length-1)
  for(let i=1;i<n-1;i++)indices.push(0,i,i+1,last,last+i+1,last+i)
  const g=new THREE.BufferGeometry()
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
  g.setIndex(indices);g.computeVertexNormals()
  return g
}

// One repeat spans one city block. Markings are baked into the road, so the
// whole street grid takes two draws, even viewed from above the skyline.
function texture(size, paint) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  // Both asphalt canvases are read back for deterministic surface grain.
  const ctx = canvas.getContext('2d',{willReadFrequently:size>=512})
  paint(ctx, size)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  return map
}

function roadTexture(random, bridge = false) {
  const map = texture(bridge ? 512 : 1536, (ctx, n) => {
    const s = bridge ? 18 : 104
    const rect = (x, y, w, h, c) => {
      ctx.fillStyle = c
      ctx.fillRect(x, y, w, h)
    }
    ctx.scale(n / s, n / s)
    rect(0, 0, s, s, '#44474c')
    function street() {
      for (const lane of [-6, -2, 2, 6]) {
        for (const wheel of [-.86, .86]) {
          for (let i = 0; i < 9; i++) {
            rect(lane + wheel - .6 + random() * .65, 0, .65, s, '#080c1410')
          }
        }
      }
      const stop = bridge ? 0 : 10
      for (const side of [-1, 1]) {
        rect(side * .15 - .06, stop, .12, s - 2 * stop, '#eaba64')
        rect(side * 7.65 - .08, stop, .16, s - 2 * stop, '#cac8be')
        for (let y = stop + 1; y < s - stop; y += 6) {
          rect(side * 4 - .085, y, .17, 2.8, '#d1d2cc')
        }
        if (bridge) continue
        for (let y = 21; y < s - 17; y += 24) {
          // storm drains
          rect(side * 8.3 - .36, y, .72, .95, '#27292e')
          for (let k = 1; k <= 5; k++) rect(side * 8.3 - .33, y + .15*k, .66, .036, '#777a7d')
        }
        for (let k = 0; k < 4; k++) rect(side * (8.1 + k * .2) - .12, stop, .24, s - 2*stop, '#12182c2a')
      }
      if (bridge) return
      for (const y of [10.2, s - 13.8]) {
        for (let x = -7.8; x < 8; x += 1.05) rect(x, y, .58, 3.6, '#d4d3c9')
      }
      for (const turn of [0, 1]) {
        ctx.save()
        if (turn) {ctx.translate(0, s); ctx.rotate(Math.PI)}
        rect(.18, s-15.35, 7.5, .38, '#e5e1d5')
        for (const x of [2, 6]) {
          rect(x-.11, s-25, .22, 4, '#d3d0c8')
          ctx.fillStyle = '#d3d0c8'
          ctx.beginPath()
          ctx.moveTo(x, s-19)
          ctx.lineTo(x-.65, s-21.5)
          ctx.lineTo(x+.65, s-21.5)
          ctx.fill()
        }
        ctx.restore()
      }
    }
    if (bridge) {
      ctx.translate(9, 0)
      street()
      ctx.translate(-9, 0)
      rect(0, 0, s, .08, '#242833')
    } else {
      for (let i = 0; i < 4; i++) {
        street()
        ctx.translate(s, 0)
        ctx.rotate(Math.PI * .5)
      }
      rect(9,9,86,86,'#9a9996')
      rect(9.22,9.22,85.56,85.56,'#797b7c')
      for (let x = 0; x < 38; x++) for (let y = 0; y < 38; y++) {
        const g = 145 + Math.floor(random() * 16)
        rect(9.26+x*2.25,9.26+y*2.25,2.215,2.215,'rgb('+ (g+3)+','+ (g+2)+','+g+')')
      }
      for (let i = 0; i < 4; i++) {
        rect(9.8, 9.8, 3.5, .6, '#c09a5c')
        for (let k = 0; k < 28; k++) {
          const x = 1 + random()*6, y = 19 + random()*65
          rect(x, y, .2 + random()*1.3, .2+random()*2.5, '#12152419')
        }
        ctx.translate(s, 0)
        ctx.rotate(Math.PI * .5)
      }
    }
    const pixels = ctx.getImageData(0, 0, n, n)
    for (let i = 0; i < pixels.data.length; i += 4) {
      const f = (random()-.5) * 23
      pixels.data[i] += f; pixels.data[i+1] += f; pixels.data[i+2] += f
    }
    ctx.putImageData(pixels, 0, 0)
  })
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  if (!bridge) map.repeat.set(16,7)
  return map
}

function leafTexture(random) {
  // A translucent edge made from overlapping clusters, with the interior
  // deliberately opaque to retain depth cues between neighbouring trees.
  return texture(256, (c, n) => {
    const clusters = []
    for (let i = 0; i < 115; i++) {
      const a = random()*Math.PI*2, r = Math.sqrt(random())*96
      clusters.push([128 + r*Math.cos(a), 134+r*Math.sin(a)])
    }
    clusters.sort((a,b)=>b[1]-a[1])
    for (const [x,y] of clusters) {
      const value = Math.floor(80+100*(1-y/n)+random()*65)
      c.fillStyle = 'rgb('+value+','+value+','+value+')'
      c.beginPath(); c.arc(x, y, 12+random()*6, 0, 6.29); c.fill()
      for (let j = 0; j < 60; j++) {
        const a = random()*6.29, r = Math.sqrt(random())*24
        c.fillStyle = random()<.43?'#ffffff6c':'#070d1944'
        c.fillRect(x+Math.cos(a)*r,y+Math.sin(a)*r, 1+random()*4, 1+random()*4)
      }
    }
  })
}

// Horizontal broad phase for ray casts. Only a cell's object centres are
// stored. Inflate the segment by the largest half-width in the layer, then
// test actual hulls below. Clamping to the edge cells also keeps thrown
// vehicles outside the map queryable. No per-ray bucket allocation.
function rayGrid(items,traffic=false) {
  const edge=84
  const cell=v=>Math.min(edge-1,Math.max(0,Math.floor(v/32)+edge/2))
  const heads=new Int32Array(edge*edge),next=new Int32Array(items.length)
  const bits=new Uint32Array(Math.ceil(items.length/32)),out=[]
  let dx=0,dz=0,dirty=true
  for(const o of items){
    // Lamp arms and signals extend beyond the post itself. Damaged cars
    // use a separate body-space test with a 3 m broad phase.
    const extra=o.kind==='light'?5.6:traffic?3:0
    dx=Math.max(dx,extra,o.w*.5)
    dz=Math.max(dz,extra,o.d*.5)
  }
  function populate(){
    heads.fill(-1)
    for(let i=0;i<items.length;i++){
      const o=items[i],key=cell(o.z)*edge+cell(o.x)
      next[i]=heads[key]
      heads[key]=i
    }
    dirty=false
  }
  // Carried cars, wrecks and traffic share a lazy rebuild. Most flying
  // frames never cast a ray low enough to require the traffic grid.
  if(!traffic)populate()
  function nearby(origin,dir,range,radius){
    // The old wreck test admits displaced and rotated body panels based
    // on the car centre and range alone. Keep that conservative envelope.
    if(!Number.isFinite(range)||range<0||traffic&&range>256)return items
    const x=origin.x,z=origin.z,w=dx+radius+1e-6,d=dz+radius+1e-6
    const len=traffic?0:dir.x*dir.x+dir.y*dir.y+dir.z*dir.z
    const t=len?range/Math.sqrt(len):0
    const x0=cell(x+(len?Math.min(0,t*dir.x):-range)-w)
    const x1=cell(x+(len?Math.max(0,t*dir.x):range)+w)
    const z0=cell(z+(len?Math.min(0,t*dir.z):-range)-d)
    const z1=cell(z+(len?Math.max(0,t*dir.z):range)+d)
    if((x1-x0+1)*(z1-z0+1)>items.length)return items
    if(dirty)populate()
    let lo=bits.length,hi=-1
    for(let row=z0*edge;row<=z1*edge;row+=edge){
      for(let j=row+x0;j<=row+x1;j++){
        for(let i=heads[j];i>=0;i=next[i]){
          const k=i>>>5
          bits[k]|=1<<(i&31)
          if(k<lo)lo=k
          if(k>hi)hi=k
        }
      }
    }
    // Visit the original order, including equal-distance contacts at
    // ramp seams or overlapping fittings. No per-query sort needed.
    let count=0
    for(let k=lo;k<=hi;k++){
      let m=bits[k]
      if(!m)continue
      bits[k]=0
      while(m){
        out[count++]=items[(k<<5)+31-Math.clz32(m&-m)]
        m&=m-1
      }
    }
    out.length=count
    return out
  }
  return {nearby,invalidate(){dirty=true}}
}

export function createCity(scene) {
  let seed = 0x32bcf21
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const choice = xs => xs[Math.floor(random()*xs.length)]
  // Props have an independent stream so dressing a sidewalk never changes
  // the building footprints or the skyline.
  let detailSeed=6541207
  const decorate=()=> (detailSeed=(Math.imul(detailSeed,22695477)+1)>>>0)/4294967296
  const near=(x,z)=>Math.abs(x)<143&&Math.abs(z-300)<138
  const lots = [], parks = [], objects = [], bridges = [], cars = [], pools = []
  const group = new THREE.Group()
  group.name = 'Harbour district'
  scene.add(group)
  const matrix = new THREE.Matrix4(), quat = new THREE.Quaternion(), euler = new THREE.Euler()
  const pos = new THREE.Vector3(), size = new THREE.Vector3(), up = new THREE.Vector3(0,1,0)
  const color = new THREE.Color()
  const pavement = new THREE.MeshLambertMaterial({map:roadTexture(random)})
  for (const side of [-1,1]) {
    const landGeo = new THREE.PlaneGeometry(1664,side<0?1144:728).rotateX(-Math.PI/2)
    const land = new THREE.Mesh(landGeo, pavement)
    land.position.set(0, 0, side<0?-664:456)
    land.receiveShadow = true
    group.add(land)
  }
  // Static instances share one matrix buffer per shape. Each destroyable
  // object records its own slots, which lets us restore the exact city.
  const solid = new THREE.MeshLambertMaterial()
  const flat = new THREE.MeshBasicMaterial()
  function pool(geo, mat = solid, shadows = false) {
    const item = {geo,mat,shadows,data:[],tint:[]}
    pools.push(item)
    return item
  }
  const unit = new THREE.BoxGeometry(1,1,1)
  const box = pool(unit)
  const frame = pool(unit,solid,true)
  const glow = pool(unit,flat)
  const post=pool(new THREE.CylinderGeometry(.5,.5,1,8))
  const tapered=pool(new THREE.CylinderGeometry(.31,.5,1,7))
  const orb=pool(new THREE.SphereGeometry(.5,9,6))
  const edgeTrim=pool(unit,new THREE.MeshStandardMaterial({roughness:.27,metalness:.65}))
  const light=pool(new THREE.SphereGeometry(.5,9,6),flat)
  function signTexture(draw) {
    const art=texture(256,draw)
    return pool(new THREE.PlaneGeometry(),new THREE.MeshBasicMaterial({map:art,alphaTest:.3}))
  }
  function banner(text,paper,ink) {
    return signTexture((c,n)=>{
      c.fillStyle=paper; c.fillRect(0,0,n,n)
      c.fillStyle=ink;c.font='bold 58px Arial';c.textAlign='center'
      c.save();c.scale(1,3.09);c.fillText(text,n/2,61,n*.88);c.restore()
      c.lineWidth=4;c.strokeStyle=ink;c.strokeRect(4,9,248,238)
    })
  }
  const avenue=banner('8  AVE','#174a46','#e5eddb')
  const crossSt=banner('RIVER  ST','#144334','#e9ede4')
  const oneWay=banner('ONE WAY  ➜','#eceae2','#191f26')
  const leaves = pool(new THREE.PlaneGeometry(),new THREE.MeshLambertMaterial({
    map:leafTexture(random), alphaTest:.52, side:THREE.DoubleSide
  }),true)
  // Curved tufts with irregular edges, rather than intersecting flat sheets
  // that turn black as soon as the viewer passes under the crown.
  const tuft=new THREE.PlaneGeometry(1,1,3,3)
  const tuftPosition=tuft.attributes.position
  for(let i=0;i<tuftPosition.count;i++){
    const u=tuftPosition.getX(i),v=tuftPosition.getY(i)
    tuftPosition.setXYZ(i,u+(decorate()-.5)*.12,v+(decorate()-.5)*.17,.23-.6*(u*u+v*v)+.09*(decorate()-.5))
  }
  const twigs = pool(tuft,new THREE.MeshBasicMaterial({
    side:THREE.DoubleSide,alphaTest:.49,map:texture(256,c=>{
      for(let j=0;j<39;j++) {
        const theta=decorate()*6.28,dist=Math.sqrt(decorate())*83
        const x=128+Math.cos(theta)*dist,y=128+Math.sin(theta)*dist
        for(let i=0;i<95;i++){
          const t=decorate()*6.28,r=Math.sqrt(decorate())*38
          const v=Math.floor(83+decorate()*157-74*(y+r*Math.sin(t)-128)/120)
          c.fillStyle='rgb('+v+','+v+','+Math.max(0,v-11)+')'
          c.beginPath()
          c.ellipse(x+Math.cos(t)*r,y+Math.sin(t)*r,2+decorate()*4,1+decorate()*2,t,0,Math.PI*2)
          c.fill()
        }
      }
    })
  }))
  for(const batch of [twigs,leaves]){
    batch.mat.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
        float fringe = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715))));
        if (gl_FragCoord.w > .14 && 1. / gl_FragCoord.w < 4.65 + 1.9 * fringe) discard;`)
    }
  }
  const shadeTex = texture(96,(ctx,n)=>{
    const grad = ctx.createRadialGradient(48,48,8,48,48,48)
    grad.addColorStop(0, '#091023cb')
    grad.addColorStop(.65, '#060c1a6e')
    grad.addColorStop(1,'#060a1300')
    ctx.fillStyle=grad
    ctx.fillRect(0,0,n,n)
  })
  const shade = pool(new THREE.PlaneGeometry().rotateX(-Math.PI/2),
    new THREE.MeshBasicMaterial({map:shadeTex,transparent:true,depthWrite:false}))
  const bridgeRoad = pool(new THREE.PlaneGeometry().rotateX(-Math.PI/2),
    new THREE.MeshLambertMaterial({map:roadTexture(random,true)}))
  function object(x,y,z,w,h,d,kind) {
    const obj = {x,y,z,w,h,d,kind,dead:false,parts:[],id:-objects.length-1}
    objects.push(obj)
    if (kind==='bridge') bridges.push(obj)
    return obj
  }
  // Moving cars and curb decorations use some of the same meshes. Separate
  // the largest shared pools so a traffic update no longer resends thousands
  // of static railings, lamp parts and storefront props to the GPU.
  function put(type, owner, x,y,z,w,h,d,tint, rot=null) {
    // A collapsing truss updates a narrow range of bridge slots every frame.
    // Keep these ranges separate from lamps, pavement and car bodies.
    if(owner?.kind==='bridge'&&(type===box||type===glow))
      type=type.bridge??(type.bridge=pool(type.geo,type.mat,type.shadows))
    if(owner?.moving&&(type===box||type===edgeTrim||type===orb||type===glow))
      type=type.live??(type.live=pool(type.geo,type.mat,type.shadows))
    const i = type.data.length/16
    matrix.compose(pos.set(x,y,z),rot || quat.identity(),size.set(w,h,d))
    matrix.toArray(type.data,16*i)
    color.set(tint).toArray(type.tint,i*3)
    if (owner) owner.parts.push({type,i})
  }
  const rot = (rx,ry,rz) => quat.setFromEuler(euler.set(rx,ry,rz,'YXZ'))
  function beam(owner,x,y,z,X,Y,Z,diameter,tint,type=box) {
    pos.set(X-x,Y-y,Z-z)
    const length = pos.length()
    const direction = quat.setFromUnitVectors(up,pos.normalize())
    put(type,owner,(x+X)/2,(y+Y)/2,(z+Z)/2,diameter,length,diameter,tint,direction)
  }
  function tree(x,z,h,site) {
    // Keep the original detail stream independent of the garden layout.
    const close=near(x,z)
    if(site){x=site.x;z=site.z;if(site.bloom)h*=.81}
    const w = h*(.55+random()*.27)
    const obj = object(x,h*.5,z,w*.72,h,w*.72,'tree')
    let tint = choice([0x92b056,0x6da153,0x869849,0x729956,0x99ae56,0x85b472,0x649463])
    if(site){obj.garden=true;if(site.bloom)tint=0xf5a7bc}
    const yaw = random()*Math.PI
    if(close){
      const bark=0x5d4937,leafColor=new THREE.Color(tint)
      const leanX=Math.cos(yaw)*.27, leanZ=Math.sin(yaw)*.27
      put(post,obj,x,.12,z,.95,.18,.95,0x342e28)
      put(post,obj,x,.235,z,.69,.08,.69,0x312623)
      beam(obj,x,0,z,x+leanX,h*.61,z+leanZ,h*.042,bark,tapered)
      for(let i=0;i<9;i++){
        const a=yaw+i*2.39996, rad=(.225+.13*decorate())*w
        const dx=rad*Math.cos(a),dz=rad*Math.sin(a)
        const y=h*(.41+(.34*i/8)+decorate()*.105)
        const Y=y+h*.122
        beam(obj,x+leanX*.56,y*.62,z+leanZ*.56,x+dx*.53,y*.93,z+dz*.53,.146,bark,tapered)
        beam(obj,x+dx*.53,y*.93,z+dz*.53,x+dx,Y,z+dz,.088,bark,tapered)
        const size=w*(.45+decorate()*.23)
        const col=leafColor.clone().multiplyScalar(.37+1.29*i/8+.15*decorate())
        put(twigs,obj,x+dx,y+h*.09,z+dz,size,size*.96,size,col,rot(.16+decorate()*.7,a,.2-decorate()*.52))
        put(twigs,obj,x+dx,y+h*.09,z+dz,size,size*.95,size,col,rot(-.49,a+1.57,decorate()*.86))
        put(twigs,obj,x+dx,y+h*.14,z+dz,size,size,size,col,rot(.97+decorate()*.39,a,decorate()*.65))
        // A smaller fringe breaks the otherwise regular outline of the tuft.
        put(twigs,obj,x+dx*1.39,y+h*.083,z+dz*1.39,size*.62,size*.58,size*.55,col,
          rot(decorate()-.5,a+.34,decorate()))
      }
      put(shade,obj,x,.071,z,w*1.35,1,w*1.44,0xffffff)
      return
    }
    if(site){
      const shadeColor=new THREE.Color(tint)
      put(tapered,obj,x,h*.293,z,.37,h*.586,.37,0x513f33)
      for(let j=0;j<5;j++){
        const a=yaw+j*2.39,r=w*(j===4?.07:.215)
        const X=x+Math.cos(a)*r,Z=z+Math.sin(a)*r
        const y=h*(.539+j*.078)
        if(j<4)beam(obj,x,h*.35,z,X,y,Z,.124,0x513f33)
        shadeColor.setHex(tint).multiplyScalar(.58+j*.177)
        put(twigs,obj,X,y,Z,w*.779,w*.64,w*.52,shadeColor,rot(.13+j*.16,a,.16*j))
        put(leaves,obj,X,y,Z,w*.666,w*.58,1,shadeColor,rot(-.62+j*.289,a+1.013,j*.725))
        put(leaves,obj,X,y+h*.041,Z,w*.655,w*.623,1,shadeColor,rot(.75+j*.259,a-.341,j*.132))
      }
      put(shade,obj,x,.042,z,w*1.24,1,w*1.2,0xffffff)
      return
    }
    put(box,obj,x,h*.27,z,.22,h*.54,.23,0x584435)
    for(let i=0;i<2;i++) {
      put(leaves,obj,x,h*.68,z,w,h*.72,1,tint,rot(.21,yaw+i*Math.PI/2,0))
    }
    put(leaves,obj,x,h*.73,z,w,w,1,tint,rot(Math.PI*.5,yaw,0))
    put(shade,obj,x,.075,z,w*1.26,1,w*1.26,0xffffff)
  }
  const signals=[]
  function lamp(x,z,dx,dz,crossing) {
    const obj = object(x,3.6,z,.8,7.2,.8,'light')
    const pole = 0x334049
    const signal=walk=>{
      const s={x:104*Math.round(x/104),z:Math.sign(z)*(92+104*Math.round((Math.abs(z)-92)/104)),horizontal:!!dz,walk,color:new THREE.Color(),parts:[]}
      signals.push(s)
      return lens=>s.parts.push({...obj.parts.at(-1),lens})
    }
    const head=crossing&&signal(false)
    if(near(x,z)){
      put(tapered,obj,x,3.45,z,.208,6.9,.208,pole)
      put(post,obj,x,.472,z,.41,.83,.41,0x24313a)
      put(post,obj,x,.18,z,.54,.25,.54,pole)
      put(post,obj,x,.952,z,.31,.17,.31,pole)
      put(shade,obj,x,.028,z,1.42,1,1.42,0xffffff)
      let a=0,b=6.75
      for(let i=1;i<=8;i++){
        const angle=i*Math.PI/16, r=2.74*(1-Math.cos(angle)), y=6.75+1.42*Math.sin(angle)
        beam(obj,x+dx*a,b,z+dz*a,x+dx*r,y,z+dz*r,.125,pole,post)
        a=r;b=y
      }
      put(orb,obj,x+dx*2.88,8.13,z+dz*2.88,dx?1.12:.45,.263,dz?1.12:.45,0x4e565d)
      put(light,obj,x+dx*2.92,8.051,z+dz*2.92,dx?.94:.37,.18,dz?.94:.37,0xffdfa1)
      if(crossing) {
        const hand=signal(true)
        const reach=Math.abs(x-10.3)<.1&&Math.abs(z-310.3)<.1?2.54:4.74
        const sx=x+dx*reach,sz=z+dz*reach, amber=0xe7a33a
        beam(obj,x,5.75,z,sx,5.75,sz,.114,0x48515a,post)
        beam(obj,x,6.5,z,sx,5.75,sz,.045,0x424a55,post)
        put(box,obj,sx,5.09,sz,.59,1.37,.59,amber)
        put(box,obj,x-Math.sign(x)*.29,2.36,z,.445,.527,.4,0xf2a226)
        for(const s of [-1,1]) {
          put(box,obj,sx+s*dz*.311,5.09,sz+s*dx*.311,dz?.085:.48,1.26,dx?.085:.48,0x15181c)
          for(let k=0;k<3;k++){
            const y=5.51-.409*k
            put(light,obj,sx+s*dz*.358,y,sz+s*dx*.358,dz?.1:.304,.304,dx?.1:.304,0x322c2e)
            head(k)
            put(box,obj,sx+s*dz*.463,y+.171,sz+s*dx*.463,.34,.044,.34,0x171a1f)
          }
          const sy=x<0?-1:1
          // Street names, one-way blades, pedestrian signal and call button.
          for(const [type,cy,yaw,len] of [[crossSt,4.52,0,2.38],[avenue,4.04,Math.PI/2,1.88],[oneWay,3.32,0,1.58]]) {
            const v=Math.sin(yaw),u=Math.cos(yaw)
            put(type,obj,x+v*s*.112,cy,z+u*s*.112,len,.431,1,0xffffff,rot(0,yaw+(s<0?Math.PI:0),0))
          }
          put(box,obj,x-sy*.29,2.36,z+s*.211,.395,.473,.029,0x1b2024)
          put(glow,obj,x-sy*.29,2.375,z+s*.232,.171,.221,.014,0xff4a21)
          hand(0)
        }
        put(post,obj,x,1.31,z,.238,.286,.238,amber)
      }
      return
    }
    put(box,obj,x,3.6,z,.14,7.2,.14,pole)
    put(box,obj,x,.38,z,.37,.76,.37,pole)
    beam(obj,x,6.95,z,x+dx*1.2,7.7,z+dz*1.2,.13,pole)
    beam(obj,x+dx*1.2,7.7,z+dz*1.2,x+dx*2.6,7.7,z+dz*2.6,.13,pole)
    put(glow,obj,x+dx*2.6,7.65,z+dz*2.6,dx?.96:.43,.17,dz?.96:.43,0xffe7ba)
    if (crossing) {
      put(box,obj,x+dx*2.5,5.65,z+dz*2.5,dx?5:.12,.12,dz?5:.12,0xc79936)
      put(box,obj,x+dx*4.8,5,z+dz*4.8,.54,1.36,.54,0x302f28)
      put(glow,obj,x+dx*4.8,5,z+dz*4.8,dx?.26:.57,.25,dz?.26:.57,0x29f298)
      head(-1)
      put(box,obj,x,3.7,z,dx?1.85:.1,.45,dz?1.85:.1,0x236551)
    }
  }
  // Avenues lie on multiples of 104. Each district has its own height
  // envelope. Landmark towers have fixed sites to keep the initial view open.
  function lot(x,z,w,d) {
    const peak = (a,b,r) => Math.exp(-((x-a)**2+(z-b)**2)/(r*r))
    const density = Math.min(1,peak(40,-268,310)+.73*peak(-456,326,260)+.79*peak(430,522,210)+.56*peak(18,335,195))
    let floors = Math.round(4 + random()*6 + density*(7+random()**2*43))
    let style = choice(floors<=12?[2,5,2,4,5,1]:floors<23?[0,1,2,3,4,5]:[0,1,3,0,4])
    if (Math.abs(x)<56 && z>182 && z<295) {
      floors = z>250 ? (x<0?31:26) : (x<0?14:21)
      style = z>250 ? (x<0?4:1) : (x<0?5:0)
    }
    if(x===-156&&z===144){floors=44;style=0}
    lots.push({id:lots.length+1,x,z,w,d,floors,style,seed:Math.floor(random()*2147483646)+1})
  }
  function park(x,z) {
    const plan=parkPlan(x,z,parks.length)
    parks.push(plan)
    for(let i=0;i<28;i++)
      tree(x+choice([-1,1])*(8+random()*26),z+choice([-1,1])*(8+random()*26),6+random()*7,parkTree(plan,i))
  }
  for (const side of [-1,1]) for(let i=-8;i<8;i++) for(let j=0;j<7;j++) {
    const x = i*104+52, z = side*(144+104*j)
    if ((i===-3&&j===1&&side===1) || (Math.abs(x)>120 && random()<.078)) park(x,z)
    else if (side<0 && j===1 && (i===0||i===-2)) {
      lot(x,z,52,56)
      // Preserve the straight-out flight path past the opposite riverbank.
      Object.assign(lots[lots.length-1], i===0 ? {floors:68,style:1}:{floors:34,style:0})
    } else {
      const split = random()
      const gap = () => choice([28,32,32,36])
      if (split<.12 && Math.abs(x)>104) lot(x,z,choice([48,56,64]),choice([52,56,68]))
      else if (split<.32) {
        for(const a of [-20,20]) lot(x+a,z,gap(),choice([48,56,64]))
      } else {
        for (const a of [-20,20]) {
          if (random()<.31) lot(x,z+a,choice([48,56,64]),gap())
          else for(const b of [-20,20]) lot(x+b,z+a,gap(),gap())
        }
      }
    }
    for (const a of [-1,1]) {
      lamp(x+a*41.7,z-a*41.7,a,0,true)
      lamp(x+a*41.7,z,a,0,false)
      lamp(x-a*41.7,z-a*41.7,0,-a,true)
      for (const b of [-1,1]) {
        if (random()>.25) tree(x+a*40,z+b*choice([12,16,27]),6+random()*4)
        if (random()>.31) tree(x+b*choice([12,22,30]),z+a*40,6+random()*4)
      }
    }
  }

  // The river cuts all the way across the island. A promenade runs along
  // each bank. The three crossings share the same structural failure model.
  for (const s of [-1,1]) {
    put(box,null,0,-3,s*82,1664,5.98,20,0x8d8d8a)
    // Clear space underneath the pavement for craters. Close only the
    // seaward edges, so holes under an avenue have visible depth.
    put(box,null,0,-11.2,s<0?-664:456,1664,1.2,s<0?1144:728,0x544a42)
    put(box,null,0,-2.5,s<0?-1235.82:819.82,1664,4.96,.36,0x777270)
    for(const edge of [-1,1])put(box,null,831.82*edge,-2.5,s<0?-664:456,.36,4.96,s<0?1144:728,0x777270)
    put(box,null,0,-.04,s*87.5,1664,.08,9,0x44474c)
    put(box,null,0,-.4,s*72.2,1664,.92,.47,0xbaa585)
    put(box,null,0,-4.7,s*72,1664,1,.4,0x454542)
    for(let x=-820;x<830;x+=8) {
      put(box,null,x,-2.4,s*72,1.05,5.15,1,0x625d58)
      put(box,null,x+.05,.5,s*72,.12,1.1,.12,0x46464a)
      put(box,null,x,1.05,s*72,8,.1,.11,0x40464c)
      if (Math.abs(x-Math.round(x/416)*416)<16) continue
      if ((x+820)%24===0) tree(x,s*79,5+random()*4)
      if ((x+820)%48===0) lamp(x+8,s*76,0,-s,false)
      if ((x+820)%32===0) {
        const b=object(x,.48,s*75,2.4,1,.7,'bench')
        put(box,b,x,.45,s*75,2.4,.2,.68,0x774633)
        put(box,b,x,.69,s*75.3,2.4,.52,.14,0x754530)
        for(const k of [-1,1]) put(box,b,x+k*.87,.22,s*75,.13,.43,.55,0x394049)
      }
    }
  }
  function makeBridge(x) {
    const paint = x===0?0xc04d34:x<0?0x476984:0x468381
    const steel = 0x435162, pale = 0xddd3b9
    const roadHeight = z=>15*Math.min(1, Math.max(0, (188-Math.abs(z))/116))
    for(const side of [-1,1]) {
      for(let i=0;i<30;i++) {
        const a = side*(i<9?i*8:72+(i-9)*116/21)
        const b = side*(i<9?i*8+8:72+(i-8)*116/21)
        const z = (a+b)*.5, h = roadHeight(z), dz = Math.abs(a-b)
        const tilt = -Math.atan((roadHeight(b)-roadHeight(a))/(b-a))
        const len = Math.hypot(b-a,roadHeight(b)-roadHeight(a))
        const span = object(x,h-1,z,20,2,dz,'bridge')
        span.paint=paint
        span.slope = (roadHeight(b)-roadHeight(a))/(b-a)
        put(frame,span,x,h-1.04,z,20,1.91,len+.08,steel,rot(tilt,0,0))
        put(bridgeRoad,span,x,h+.022,z,18,1,len+.055,0xffffff,rot(tilt,0,0))
        for(const sign of [-1,1]) {
          const edge = x+sign*9.42
          put(box,span,x+sign*.16,h+.045,z,.145,.012,len+.025,0xe9aa3e,rot(tilt,0,0))
          put(box,span,x+sign*4,h+.045,z,.18,.012,len*.51,0xe5e4d9,rot(tilt,0,0))
          put(box,span,edge,h+.32,z,1.12,.65,len+.04,pale,rot(tilt,0,0))
          put(box,span,edge,h+1.03,z,.15,.19,len+.03,steel,rot(tilt,0,0))
          put(box,span,edge,h+.61,z,.15,.96,.16,steel)
          put(box,span,edge+sign*.56,h-1.5,z,.22,.55,len+.03,paint,rot(tilt,0,0))
          const face=x+sign*10.05
          put(box,span,face,h-.26,z,.16,.23,len+.04,paint,rot(tilt,0,0))
          for (let k=0;k<3;k++) {
            const u = a+(b-a)*k/3, v = a+(b-a)*(k+1)/3
            beam(span,face,roadHeight(u)-(k%2?.39:1.34),u,face,roadHeight(v)-(k%2?1.34:.39),v,.145,paint)
          }
          put(glow,span,face+sign*.12,h-.23,z,.1,.14,.25,0xffd17e)
          if(i<13 && i%3===0) {
            put(box,span,edge,h+3.3,z,.12,6.6,.12,steel)
            put(glow,span,edge-sign*.46,h+6.6,z,1.12,.18,.31,0xffdea6)
          }
        }
        if (i>=10 && i%4===2 && h>3) {
          for(const sign of [-1,1]) {
            const p=object(x+sign*6,(h-2)/2,z,2.7,h-2,2.7,'bridge')
            p.pier=span
            put(frame,p,p.x,p.y,p.z,p.w,p.h,p.d,0xab9b8d)
          }
        }
      }
    }
    // Twin pylons leave the full avenue clear, even above deck height.
    for (const sign of [-1,1]) {
      const edge = x+sign*10.8
      for (const s of [-1,1]) {
        const z=52*s, tower = object(edge,31,z,3.3,76,4.3,'bridge')
        // Granite footings and open latticework. Breaking a tower takes its
        // cable half with it, leaving no unsupported hanging rods.
        const trim = x===0?0x7d3029:0x293d53
        put(frame,tower,edge,-3.85,z,6,4.7,8,0x615b58)
        put(frame,tower,edge,.55,z,5.6,4.2,7.2,0x96928b)
        put(frame,tower,edge,3.7,z,5,2.6,6.7,0xafaaa0)
        put(frame,tower,edge,5,z,5.45,.6,7.2,0xcac1b0)
        put(box,tower,edge,-3.65,z,6.1,.56,8.1,0x3f4647)
        for(let k=0;k<5;k++) put(box,tower,edge,-1.24+k*.78,z,5.67,.06,7.26,0x746e69)
        // Breaks line up with the horizontal chords of the truss.
        tower.steelAt=tower.parts.length
        tower.outward=sign
        for(const t of [-1,1]) for(const [lo,hi] of [[5.25,26.4],[26.4,46.8],[46.8,67.75]]) {
          const mid=(lo+hi)*.5
          put(frame,tower,edge,mid,z+t*1.93,2.84,hi-lo,.84,paint)
          put(box,tower,edge,mid,z+t*2.38,2.98,hi-lo,.17,trim)
          for(const side of [-1,1]) put(box,tower,edge+side*1.27,mid,z+t*2.5,.32,hi-lo,.26,paint)
        }
        for(let j=0;j<=9;j++) {
          const y = 6+j*6.8
          put(box,tower,edge,y,z,3.17,.64,5.25,paint)
          put(box,tower,edge,y+.36,z,3.24,.095,5.34,trim)
          if (j===9) break
          for (const side of [-1,1]) {
            const bx = edge+side*1.31
            beam(tower,bx,y+.15,z-1.78,bx,y+6.75,z+1.78,.31,paint)
            beam(tower,bx,y+.15,z+1.78,bx,y+6.75,z-1.78,.31,paint)
            put(box,tower,bx,y+3.44,z,.44,.85,.71,trim)
          }
        }
        put(box,tower,edge,67.85,z,3.82,.64,5.58,paint)
        put(box,tower,edge,68.4,z,3.11,.5,4.83,trim)
        put(glow,tower,edge,68.87,z,.65,.54,.65,0xff4427)
        put(glow,tower,edge+sign*1.64,13.55,z,.18,.38,2.43,0xffb04b)
        // Central catenary and diagonal backstays.
        tower.cablesAt=tower.parts.length
        // The backstay bends around the bank anchorage after the tower falls.
        for(let j=0;j<12;j++){
          const a=j/12,b=(j+1)/12
          beam(tower,edge,66-58*a,s*(52+73*a),edge,66-58*b,s*(52+73*b),.48,paint)
        }
        tower.hangersAt=tower.parts.length
        for (let j=0;j<13;j++) {
          const u=j/13, v=(j+1)/13
          const top=23+43*u*u, end=23+43*v*v
          beam(tower,edge,top,z*u,edge,end,z*v,.48,paint,frame)
          beam(tower,edge,top,z*u,x+sign*9.8,15,z*u,.115,steel)
          if(j%2) beam(tower,edge,66-58*u,s*(52+73*u),x+sign*9.8,roadHeight(52+73*u),s*(52+73*u),.13,steel)
        }
      }
    }
  }
  for(const x of [-416,0,416]) makeBridge(x)

  // The hero avenue gets shaped sheet metal, lenses, rubber trims, wheel
  // arches, cast rims and painted markings. Other blocks use lower-detail
  // versions in the same orientation, sharing the same traffic simulation.
  const enamel=new THREE.MeshStandardMaterial({roughness:.27,metalness:.27})
  const glass=new THREE.MeshStandardMaterial({roughness:.11,metalness:.23,envMapIntensity:1.55})
  // The sky environment has no nearby geometry. Add a low-contrast, view
  // dependent city silhouette to the automotive glass without a cubemap pass.
  const streetProbe=texture(768,(c,n)=>{
    const sky=c.createLinearGradient(0,0,0,n)
    sky.addColorStop(0,'#83a0c1')
    sky.addColorStop(.65,'#efcfac')
    sky.addColorStop(1,'#646977')
    c.fillStyle=sky;c.fillRect(0,0,n,n)
    for(let i=0;i<32;i++){
      const top=87+Math.floor(decorate()*294),w=21
      c.fillStyle=decorate()>.5?'#26303b':'#34394b'
      c.fillRect(i*24,top,w,n-top)
      c.fillStyle='#192630';c.fillRect(i*24+18,top,4,n-top)
      for(let y=top+4;y<n;y+=14) {
        c.fillStyle=decorate()>.92?'#e6b287':'#5f7284'
        c.fillRect(i*24+1,y,16,8)
      }
    }
  })
  streetProbe.wrapS=THREE.RepeatWrapping
  glass.onBeforeCompile=shader=>{
    shader.uniforms.streetProbe={value:streetProbe}
    shader.fragmentShader='uniform sampler2D streetProbe;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
        vec3 probeNormal=transformDirectionByInverseViewMatrix(reflect(-normalize(vViewPosition),normal),viewMatrix);
        vec2 carUv=vec2(atan(probeNormal.x,probeNormal.z)*.15915494,.28+probeNormal.y*.86);
        float carFresnel=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        outgoingLight+=texture2D(streetProbe,carUv).rgb*(.077+.18*carFresnel);
        #include <opaque_fragment>`)
  }
  const shells=[
    pool(coachwork([
      [.17,.8,-2.14,2.1,.22],[.24,.92,-2.29,2.23,.23],[.31,.955,-2.34,2.28,.21],
      [.41,.99,-2.35,2.315,.17],[.48,.99,-2.355,2.32,.19],[.51,.97,-2.33,2.3,.16],
      [.74,.973,-2.33,2.26,.14],[.835,.956,-2.325,2.235,.16],
      [.88,.95,-2.295,2.185,.18],[.936,.91,-2.22,1.63,.19],
      [.973,.874,-2.06,1.28,.24],[.98,.85,-1.85,1.12,.25]
    ]),enamel),
    pool(coachwork([
      [.19,.84,-2.18,2.15,.22],[.34,.98,-2.29,2.28,.2],
      [.73,.97,-2.29,2.28,.17],[.93,.89,-2.2,1.61,.21],[.96,.79,-1.82,1.1,.25]
    ],1),solid)
  ]
  const windows=pool(coachwork([
    [.923,.921,-1.88,1.248,.225],[1.002,.898,-1.757,1.144,.188],
    [1.365,.775,-1.133,.551,.137],[1.443,.745,-.988,.403,.148]
  ],3),glass)
  const roof=pool(coachwork([
    [1.397,.765,-1.088,.49,.118],[1.453,.753,-1.021,.43,.126],
    [1.49,.62,-.968,.34,.15],[1.507,.431,-.815,.256,.17]
  ],2),enamel)
  const distantGlass=pool(coachwork([
    [.923,.921,-1.88,1.248,.225],[1.443,.745,-.988,.403,.148]
  ],1),glass)
  const distantRoof=pool(coachwork([
    [1.397,.765,-1.088,.49,.118],[1.488,.692,-.974,.405,.16]
  ],1),enamel)
  const wheel = pool(new THREE.CylinderGeometry(.343,.343,.23,18).rotateZ(Math.PI*.5))
  const rim=signTexture((c,n)=>{
    c.translate(n/2,n/2)
    const disc=(r,fill)=>{c.fillStyle=fill;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fill()}
    disc(128,'#181a1b');disc(123,'#424347');disc(116,'#1c1e22');disc(87,'#e7e5df');disc(82,'#75797f');disc(75,'#1a1d23')
    for(let i=0;i<6;i++) {
      c.rotate(Math.PI/3);c.fillStyle='#babcbf';c.fillRect(12,-10,69,20)
      c.fillStyle='#fafafa';c.fillRect(12,-10,69,4);c.fillStyle='#444950';c.fillRect(12,6,69,4)
    }
    disc(29,'#474e53');disc(24,'#eae6df');disc(14,'#555d61')
  })
  const cabRoof=banner('TAXI','#111417','#ffca45')
  const numberplate=banner('N7  21B','#ffc856','#141516')
  const livery=signTexture(c=>{
    c.fillStyle='#11161a'; c.beginPath(); c.arc(128,128,124,0,Math.PI*2);c.fill()
    c.fillStyle='#ffc135'; c.font='900 188px Arial';c.fillText('T',70,195)
  })
  const mouldings=pool(coachwork([[-.5,.4,-.44,.44,.12],[-.35,.49,-.5,.5,.15],[.3,.5,-.5,.5,.15],[.5,.415,-.41,.41,.13]],2),enamel)
  function sedan(o,alongX,sign,paint,taxi,detailed) {
    const heading=alongX?sign*Math.PI*.5:sign>0?0:Math.PI
    o.heading=heading;o.paint=paint;o.taxi=taxi
    const C=Math.cos(heading),S=Math.sin(heading)
    function part(type,x,y,z,w,h,d,tint,angle=0) {
      put(type,o,o.x+C*x+S*z,y,o.z+C*z-S*x,w,h,d,tint,rot(0,heading+angle,0))
    }
    function strip(x,y,z,X,Y,Z,width,tint){
      beam(o,o.x+C*x+S*z,y,o.z+C*z-S*x,o.x+C*X+S*Z,Y,o.z+C*Z-S*X,width,tint,edgeTrim)
    }
    const dark=0x141920, silver=0xd2d8de
    part(shade,0,.026,0,3.8,1,7.44,0xffffff)
    part(shells[detailed?0:1],0,0,0,1,1,1,paint)
    part(detailed?windows:distantGlass,0,0,0,1,1,1,0x102337)
    part(detailed?roof:distantRoof,0,0,0,1,1,1,paint)
    if(taxi){
      part(box,0,1.61,-.27,.82,.22,.35,0x191b1d)
      for(const s of [-1,1]) {
        part(cabRoof,0,1.61,-.27+s*.18,.812,.211,1,0xffffff,s<0?Math.PI:0)
        part(livery,s*.977,.679,.45,.344,.344,1,0xffffff,s*Math.PI/2)
      }
    }
    for(const s of [-1,1]) {
      for (const z of [-1.454,1.463]) {
        const q=s*Math.PI/2
        if(detailed)part(wheel,s*.884,.345,z,1,1,1,0x15181c)
        part(rim,s*1.004,.345,z,.704,.704,1,0xffffff,q)
        if(!detailed)part(box,s*.88,.251,z,.133,.45,.47,0x15181d)
      }
      part(glow,s*.668,.696,2.291,.461,.145,.05,0xffefd4)
      part(glow,s*.687,.728,-2.339,.47,.151,.039,0xf33321)
      if(!detailed)continue
      // Door frames run with the rake of the windscreen, not straight up.
      strip(s*.914,.946,1.073,s*.724,1.423,.378,.06,paint)
      strip(s*.912,.948,-1.557,s*.725,1.425,-.921,.104,paint)
      strip(s*.91,.963,-.236,s*.78,1.43,-.315,.078,dark)
      strip(s*.93,.938,-1.693,s*.93,.938,1.116,.034,silver)
      strip(s*.91,.944,-1.574,s*.762,1.391,-1.054,.043,dark)
      part(edgeTrim,s*.974,.47,-.034,.035,.038,2.09,0x282b30)
      part(edgeTrim,s*.966,.275,-.016,.043,.045,2.055,silver)
      part(box,s*.974,.712,-.239,.013,.424,.013,0x333333)
      for(const z of [-.987,-.088])part(edgeTrim,s*.978,.797,z,.047,.044,.182,silver)
      part(mouldings,s*1.012,1.026,.849,.279,.122,.163,paint)
      part(edgeTrim,s*.974,.996,.844,.174,.071,.075,dark)
      part(edgeTrim,s*.906,.692,2.269,.058,.176,.039,0xf89b24)
      part(edgeTrim,s*.669,.68,2.262,.505,.207,.065,0x36393f)
      part(edgeTrim,s*.671,.705,2.32,.023,.163,.012,0x706f6b)
      part(edgeTrim,s*.68,.731,-2.318,.51,.21,.073,dark)
      part(edgeTrim,s*.68,.731,-2.366,.031,.176,.012,0x706f6b)
      part(edgeTrim,0,.431,s*2.35,1.628,.038,.03,0x30353b)
      part(numberplate,0,.438,s*2.374,.396,.145,1,0xffffff,s<0?Math.PI:0)
      part(box,s*.486,.324,2.306,.33,.083,.061,dark)
      part(edgeTrim,s*.542,.902,2.006,.018,.011,.285,0x615448)
    }
    part(edgeTrim,0,.679,2.304,.905,.272,.05,dark)
    if(detailed){
      part(edgeTrim,0,.829,2.298,.944,.033,.066,silver)
      part(edgeTrim,0,.539,2.326,.907,.024,.048,silver)
      for(let j=0;j<4;j++)part(edgeTrim,0,.589+.049*j,2.338,.822,.013,.018,0x757880)
      part(orb,0,.68,2.355,.138,.072,.052,0xe1e4e6)
      part(edgeTrim,0,.684,-2.345,.78,.073,.018,0xb4bdc5)
      part(edgeTrim,0,1.118,-1.538,.91,.022,.031,0xbdc3c6)
    }
  }
  function car(x,z,alongX,sign,moving,customPaint,model) {
    const taxi=customPaint===0xffb519 || (!customPaint&&random()<.28)
    const paint=customPaint??(taxi?0xffb519:choice([0x863836,0x374152,0x32536f,0xd9e1e5,0x85888d,0x192330,0xbbc5cc]))
    const height=model==='atlas'?1.8:model==='sable'?1.36:1.6
    const o = object(x,height*.5,z,alongX?4.6:1.94,height,alongX?1.94:4.6,'car')
    o.x0=x; o.z0=z; o.moving=moving; o.speed=sign*10
    cars.push(o)
    if(model||vehicles21()){
      o.height=height;o.model=model;o.turn=0
      o.coach=model??'sedan';o.taxi=taxi&&!model
      o.paint=taxi&&model?model==='atlas'?0xcc5c19:0x007786:paint
      o.heading=alongX?sign*Math.PI*.5:sign>0?0:Math.PI
      put(shade,o,x,.026,z,3.8,1,7.44,0xffffff,rot(0,o.heading,0))
      return
    }
    const detailed = Math.abs(z-300)<128 && (Math.abs(x)<133||moving)
    sedan(o,alongX,sign,paint,taxi,detailed)
  }
  for (const s of [-1,1]) for(let j=0;j<7;j++) {
    const z=s*(92+104*j)
    for(const dir of [-1,1]) {
      for(let i=0;i<10;i++) car(-802+i*161+random()*77,z+dir*2,true,dir,j>0)
      for(let x=-780;x<=780;x+=104) {
        if(random()<.42)car(x+random()*49-24,z+dir*6.45,true,dir,false)
        if(random()<.57)car(x+52+dir*6.42,z+s*(36+random()*30),false,-dir,false)
      }
    }
  }
  // A few detailed stops on the main avenues. Artwork is generated once,
  // shared by all shelters and never fetched over the network.
  const mapBoard = pool(new THREE.PlaneGeometry(),new THREE.MeshBasicMaterial({
    map:texture(384,(c,n)=>{
      c.fillStyle='#e2e0d7'; c.fillRect(0,0,n,n)
      c.fillStyle='#132838'; c.fillRect(0,0,n,84)
      c.font='bold 32px sans-serif'; c.fillStyle='#eeeae1'
      c.fillText('METRO',16,49)
      c.fillStyle='#fd7035'; c.fillRect(290,12,73,60)
      c.fillStyle='#fff';c.fillText('M6',302,53)
      c.fillStyle='#8dbece'; c.fillRect(0,194,n,43)
      for(let j=0;j<3;j++) {
        c.strokeStyle=['#fc8b25','#076488','#ce433a'][j]
        c.lineWidth=11;c.beginPath()
        c.moveTo(56+j*72,112);c.lineTo(56+j*72,154+j*39);c.lineTo(167+j*72,269+j*39);c.lineTo(167+j*72,375)
        c.stroke()
      }
      for(let j=0;j<3;j++)for(let k=0;k<4;k++){
        c.beginPath(); c.arc(56+j*72+37*k,154+j*39+38*k,9,0,6.3)
        c.strokeStyle='#183044';c.lineWidth=4;c.stroke(); c.fillStyle='#fff'; c.fill()
      }
    })
  }))
  const panels=pool(unit,new THREE.MeshLambertMaterial({color:0x7eb6c9,transparent:true,opacity:.32,depthWrite:false}))
  const {shelter,kiosk}=district32({object,pool,put,rot,signTexture,banner,shade,panels,glow,mapBoard})
  function hydrant(x,z) {
    const obj=object(x,.47,z,.56,.94,.56,'hydrant')
    const red=0xbe392b
    if(near(x,z)){
      put(post,obj,x,.47,z,.33,.79,.33,red)
      put(post,obj,x,.15,z,.439,.25,.439,red)
      put(orb,obj,x,.872,z,.361,.324,.361,red)
      for (const y of [.088,.294,.783,.858])
        put(post,obj,x,y,z,.426,.047,.426,red)
      put(post,obj,x,1.049,z,.141,.079,.141,0x443d36)
      for(const s of [-1,1]){
        put(post,obj,x+s*.212,.62,z,.182,.176,.182,red,rot(0,0,Math.PI*.5))
        put(post,obj,x+s*.296,.62,z,.206,.066,.206,0xd39844,rot(0,0,Math.PI*.5))
      }
      put(post,obj,x,.54,z+.144,.25,.187,.25,red,rot(Math.PI*.5,0,0))
      put(post,obj,x,.54,z+.252,.19,.077,.19,0x77352d,rot(Math.PI*.5,0,0))
      put(shade,obj,x,.025,z,1.19,1,1.15,0xffffff)
      return
    }
    put(box,obj,x,.4,z,.32,.78,.32,red)
    put(box,obj,x,.6,z,.59,.22,.23,red)
    put(box,obj,x,.83,z,.42,.11,.42,0xf5bc41)
    put(box,obj,x,.94,z,.17,.12,.17,red)
    put(box,obj,x,.09,z,.49,.16,.49,0x3d4248)
  }
  for(const sign of [-1,1]) {
    for(let i=-4;i<5;i++) for(let j=0;j<7;j++) {
      const x = i*104, z = sign*(144+104*j)
      if(j===0 && i%4===0) continue
      hydrant(x-9.67,z+33)
      if ((i+j)%2===0) shelter(x+11.5,z-6)
    }
  }
  shelter(-11.6,358)
  tree(-11.7,369,8.8)
  tree(11.7,361,7.4)
  tree(-11,344,7.4)
  tree(11.7,319,6.8)
  car(6.49,366,false,-1,false,0xffb519)
  car(-6.49,354,false,1,false,0x008e99,'sable')
  car(-6.49,346,false,1,false,0x30485c)
  car(6.49,330,false,-1,false,0xf9801b,'atlas')
  car(-6.49,318,false,1,false,0xffb519)
  // The main intersection has regular crosstown traffic, with a clear
  // centreline for taking off. Initial lanes feed the intersection grid.
  car(6.34,316.23,false,1,false,0xffb519)
  car(6.54,284,false,1,false,0xb12329,'sable')
  car(-6.47,280,false,1,false,0x243b51,'atlas')
  car(16.6,293.64,true,-1,false,0xffb519)
  car(25.1,293.64,true,-1,false,0xd4e1f3)
  car(27.5,306.52,true,1,false,0xb52525)
  car(-17.7,306.4,true,1,false,0x3c465e)
  for(const s of [-1,1]) {
    const z=300+s*2
    for(let i=-21;i<=21;i++){
      const x=(s>0?-4:14)+i*38
      if(cars.some(c=>c.z===z&&Math.abs(c.x-x)<12))continue
      const variant=Math.abs(i)%5===1?s*i>0?'atlas':'sable':undefined
      car(x,z,true,s,true,i===0?s>0?0xb32620:0xffb519:undefined,variant)
    }
  }
  // Street-level dressing. Each short piece belongs to a damageable local
  // object to keep rims, castings and placards from floating over craters.
  const sewer = pool(new THREE.CircleGeometry(.5,32).rotateX(-Math.PI*.5),
    new THREE.MeshLambertMaterial({color:0x9ca1aa,map:texture(256,c=>{
      c.fillStyle='#414346';c.fillRect(0,0,256,256);c.translate(128,128)
      for(let x=-78;x<79;x+=11)for(let y=-85;y<86;y+=11) {
        if(x*x+y*y>7800)continue
        c.fillStyle='#16171b';c.fillRect(x-4,y-4,9,10)
        c.fillStyle='#616264';c.fillRect(x-4,y-4,9,6)
      }
      for(const r of [90,95,113,122,127]){
        c.strokeStyle=r===95||r===122?'#121412':'#818287'
        c.lineWidth=r===122?6:3;c.beginPath();c.arc(0,0,r,0,6.29);c.stroke()
      }
      c.fillStyle='#303137'; c.fillRect(-77,-15,154,30)
      c.fillStyle='#939495';c.font='bold 22px Arial';c.fillText('CITY SEWER',-68,7)
    })}))
  function bin(x,z) {
    const obj=object(x,.601,z,.79,1.2,.79,'bin')
    put(post,obj,x,.54,z,.64,1.024,.64,0x1d4843)
    put(tapered,obj,x,1.083,z,.725,.173,.725,0x27625b)
    put(post,obj,x,1.171,z,.391,.019,.391,0x0b191b)
    for (const y of [.134,.885,1.001])put(post,obj,x,y,z,.698,.056,.698,0x1b3938)
    for(let i=0;i<10;i++){
      const a=i*.628319; put(box,obj,x+.32*Math.sin(a),.523,z+.32*Math.cos(a),.043,.72,.034,0x32756b)
    }
    put(shade,obj,x,.023,z,1.49,1,1.49,0xffffff)
  }
  for(let i=-1;i<=1;i++)for(let j=1;j<=3;j++) {
    const x=i*104,z=92+j*104
    for(const s of [-1,1]){
      const cap=object(x+3.45*s,.01,z+5.23*s,.85,.042,.85,'access')
      put(sewer,cap,cap.x,.012,cap.z,1.07,1,1.07,0xffffff)
      if(i===0&&j===2&&s===1) {
        const cap2=object(x+1.52,.012,z+18.28,.97,.031,.97,'access')
        put(sewer,cap2,cap2.x,.012,cap2.z,.93,1,.93,0xffffff)
      }
      for(const u of [-1,1]){
        const X=x+9.18*s,Z=z+9.18*u
        for(let k=0;k<14;k++){
          const d=1.56+k*3.06, h=k>=2?.131:.052
          const rgb=k%3?0xa4a09a:0x96948f
          for(const direction of [0,1]){
            const curb=object(X+direction*d*s,h*.5,Z+(1-direction)*d*u,direction?3.04:.346,h,direction?.346:3.04,'curb')
            put(box,curb,curb.x,curb.y,curb.z,curb.w,curb.h,curb.d,rgb)
          }
        }
        if(i===0) {
          bin(x+s*10.47,z+u*12.23)
          if(u===1)hydrant(x+s*9.79,z+u*15.25)
          if((s===1&&u===-1)||(s===-1&&u===1))kiosk(x+s*13.8,z+u*10.56,u)
        }
      }
    }
  }
  for(const [x,z,h] of [[-12.1,312,9.3],[11.3,273,9.8],[-11.8,280,8.5],[39.5,288.6,9.8],[-19.8,287.6,9.1],[-28.8,311.2,8.2],[32.5,311.6,8.8],[60,288,9.2],[11.3,336,9.1],[-12.6,336,8.1]]) tree(x,z,h)
  // Sidewalk bollards with retroreflective bands.
  for(const s of [-1,1]) {
    for(let i=0;i<6;i++) {
      const x=s*(16.2+i*2.48),z=289.84
      const cap=object(x,.524,z,.24,1.06,.24,'bollard')
      put(post,cap,x,.511,z,.173,1.021,.173,0x344351)
      put(orb,cap,x,1.017,z,.175,.132,.175,0x46525b)
      put(post,cap,x,.845,z,.177,.089,.177,0xf5c256)
      put(post,cap,x,.115,z,.251,.225,.251,0x192529)
    }
  }
  street19({pool,put,object,texture,rot,shade,mapBoard,panels})
  district20({pool,put,object,texture,rot,shade})
  const addedCars=fillTraffic(cars,car)
  northTraffic(car)
  fitParking(cars)
  northDistrict({lots,lot,lamp,tree})
  const contact=roadContacts(bridges,ground)
  for(const type of pools) {
    const count=type.data.length/16
    const mesh = new THREE.InstancedMesh(type.geo,type.mat,count)
    mesh.castShadow=type.shadows
    mesh.receiveShadow=type.mat!==flat && type!==shade
    mesh.instanceMatrix.array.set(type.data)
    mesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(type.tint),3)
    type.mesh = mesh
    type.base = new Float32Array(type.data)
    delete type.data
    delete type.tint
    group.add(mesh)
  }
  const movingCars=cars.filter(c=>c.moving)
  const surfaceKit=paving(scene)
  const streetDebris=salvage29(scene,(x,z)=>scene.userData.ground?.(x,z)??ground(x,z))
  // Intact models stay instanced. Only damaged fixtures own an editable index.
  const exposed=new Set()
  // Stages keep both the surviving geometry and the walk / ray proxies.
  const resistance={district:76,news:44,shelter:62,bench:42,hydrant:38,bin:39,bollard:37}
  function fracture(obj,stage){
    obj.fullHeight??=obj.h
    obj.originalY??=obj.y
    const base=obj.originalY-obj.fullHeight*.5
    const fractions=obj.kind==='shelter'?[1,.74,.36,0]:obj.kind==='bench'?[1,.62,.34,0]:[1,.78,.51,0]
    const ceiling=base+obj.fullHeight*fractions[stage]
    obj.h=Math.max(0,ceiling-base)
    obj.y=base+obj.h*.5
    for(const f of obj.hulls||[]){
      if(f.full==null){f.full=f.h;f.bottom=f.y-f.h*.5}
      f.h=Math.max(0,Math.min(f.full,ceiling-f.bottom))
      f.y=f.bottom+f.h*.5;f.dead=f.h===0
    }
    for(const part of obj.parts){
      const {type,i}=part,buffer=type.mesh.instanceMatrix
      if(type===shade&&stage<3)continue
      const y=type.base[i*16+13]
      if(!part.model&&stage<3&&y>0){
        const m=type.base,k=i*16
        const reach=(Math.abs(m[k+1])+Math.abs(m[k+5])+Math.abs(m[k+9]))*.5
        if(y+reach<ceiling)continue
      }
      if(!part.model){
        if(!buffer.array[16*i+15]||(!buffer.array[16*i]&&!buffer.array[16*i+5]))continue
        buffer.array.fill(0,16*i,16*i+15);buffer.needsUpdate=true
        if(type===shade)continue
        const geo=type.geo.clone()
        if(!geo.index)geo.setIndex(Array.from({length:geo.attributes.position.count},(_,i)=>i))
        const mesh=part.model=new THREE.Mesh(geo,type.mat)
        mesh.name=obj.kind;mesh.castShadow=mesh.receiveShadow=true
        mesh.matrixAutoUpdate=false;mesh.matrix.fromArray(type.base,i*16)
        scene.add(mesh);exposed.add(part)
      }
      const m=part.model
      streetDebris.split(m,obj,p=>stage===3||p.y>=ceiling,null,3,stage!==3)
      if(stage===3)m.visible=false
    }
  }
  const streets29=streets(cars,signals,scene.userData)
  const {roadCut,clearRoadCuts}=streets29
  const fleet=createFleet(scene,group,cars,bridges,addedCars,enamel,glass)
  const trafficBatches=new Set(movingCars.flatMap(c=>c.parts.map(p=>p.type)))
  for(const type of trafficBatches)type.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  const props=objects.filter(o=>o.kind!=='bridge' && o.kind!=='car')
  const walks=walkMap(props,cars)
  const furniture=props.flatMap(o=>o.hulls||[])
  const furnitureTop=furniture.reduce((top,b)=>Math.max(top,b.y+b.h*.5),3.6)
  const wrecks=createWrecks(scene,group,{wheel,rim,livery,cabRoof,shade})
  const crossing=bridgeDemolition(scene,group,bridges)
  const gardens=createGardens(scene,group,parks,objects)
  // Geometry is instanced, including the arched neck, signal mast and street
  // signs. Cache the bounds lazily so distant intersections stay inexpensive.
  // Keep the original bridge order. Demolition compacts the live array,
  // while each removed segment remains marked dead until the same reset.
  const trafficGrid=rayGrid(cars,true)
  const furnitureGrid=rayGrid(furniture),propGrid=rayGrid(props.filter(o=>!o.hulls))
  const layers=[rayGrid(bridges.slice()),trafficGrid,furnitureGrid,propGrid]
  const lamps=props.filter(o=>o.kind==='light'),fallingLamps=new Set(),proppedLamps=new Set()
  const transform=new THREE.Matrix4(),hinge=new THREE.Matrix4()
  const lampPoint=new THREE.Vector3(),lampNormal=new THREE.Vector3()
  let postHits=0,fallen=0
  function fixtures(o){
    if(o.fixtures)return o.fixtures
    o.fixtures=[]
    for(const {type,i} of o.parts){
      if(type===shade)continue
      const a=type.base,n=i*16,k=type.geo.type==='PlaneGeometry'?.02:1
      const half=j=>.5*(Math.abs(a[n+j])+Math.abs(a[n+j+4])+k*Math.abs(a[n+j+8]))
      const x=a[n+12],y=a[n+13],z=a[n+14],w=half(0),h=half(1),d=half(2)
      o.fixtures.push(new THREE.Box3(new THREE.Vector3(x-w,y-h,z-d),new THREE.Vector3(x+w,y+h,z+d)))
    }
    return o.fixtures
  }
  function topple(o,source,dir,strength){
    if(o.dead)return
    o.dead=true
    const path=new THREE.Vector3(dir?.x||0,0,dir?.z||0)
    if(strength>=8||path.lengthSq()<.0225)path.set(o.x-source.x,0,o.z-source.z)
    if(path.lengthSq()<.001)path.set(o.id%2?1:-1,0,1)
    path.normalize()
    const axis=new THREE.Vector3().crossVectors(up,path)
    const pivot=.29
    // Sample the length of the shaft, not just its base or light bulb.
    const probes=[]
    for(let i=2;i<=20;i++)probes.push(new THREE.Vector3(0,i*.34-pivot,0))
    for(const {min,max} of fixtures(o)){
      if(max.y<1||min.y<.2)continue
      const x=(path.x>0?max.x:min.x)-o.x,z=(path.z>0?max.z:min.z)-o.z
      probes.push(new THREE.Vector3(x,min.y-pivot,z))
    }
    fallingLamps.add({o,axis,path,pivot,probes,angle:0,velocity:.84+Math.min(1.05,strength*.1),
      bounced:false,hit:null,anchor:new THREE.Vector3(o.x,pivot,o.z)})
    fallen++
  }
  function strikeLamps(p,radius,dir){
    if(p.y>3||p.y< -4)return
    for(const o of lamps){
      if(!o.dead&&Math.hypot(o.x-p.x,o.z-p.z)<radius)
        topple(o,p,dir,Math.max(8,radius))
    }
  }
  const localPost=new THREE.Matrix4(),nearCars=[]
  function moveLamps(dt,surface){
    // Park on the intact roof, without rewriting the instance buffers every
    // frame. Wake up if a follow-up impact moves or crushes this support.
    for(const state of proppedLamps){
      const {car,x,y,z,h}=state.rest
      if(!tossed.has(car)&&car.h===h&&Math.abs(car.x-x)+Math.abs(car.y-y)+Math.abs(car.z-z)<.015)continue
      proppedLamps.delete(state)
      fallingLamps.add(state)
    }
    for(const state of fallingLamps){
      const {o,axis,path,pivot,anchor,probes}=state
      anchor.y=pivot+surface(o.x,o.z)
      const ox=o.x,oz=o.z
      nearCars.length=0
      for(const c of cars){
        if(!c.dead&&c!==cargo&&!tossed.has(c)&&Math.abs(c.x-ox)<12&&Math.abs(c.z-oz)<12)nearCars.push(c)
      }
      // Resolve the first contact along the arc. A supporting car can still
      // settle or move away, so the pole follows it until it meets the road.
      let support=null
      function rests(angle){
        support=null
        const sn=Math.sin(angle),cs=Math.cos(angle)
        for(const tip of probes){
          const q=tip.dot(path),s=tip.y*sn+(cs-1)*q
          const x=ox+tip.x+s*path.x,z=oz+tip.z+s*path.z
          const y=anchor.y+tip.y*cs-q*sn
          if(y>3)continue
          let top=surface(x,z)+.105
          for(const c of nearCars){
            if(Math.abs(x-c.x)>c.w*.5||Math.abs(z-c.z)>c.d*.5)continue
            const roof=c.y+c.h*.5
            if(roof>top){top=roof;support=c}
          }
          if(y<=top){lampPoint.set(x,top,z);return true}
          support=null
        }
        return false
      }
      for(let left=dt;left>1e-6;left-=1/90){
        const h=Math.min(left,1/90)
        state.velocity+=h*2.35*Math.sin(state.angle+.15)
        const next=state.angle+h*state.velocity
        if(state.velocity<0||!rests(next)&&next<Math.PI*.78){state.angle=next;continue}
        let a=state.angle,b=next
        for(let i=0;i<8;i++){
          const mid=(a+b)*.5
          if(rests(mid))b=mid
          else a=mid
        }
        const touching=rests(b)
        state.angle=a
        if(touching&&support&&!state.hit&&state.velocity>.55){
          state.hit=support
          lampNormal.copy(path).setY(-2).normalize()
          if(wrecks.hit(support,lampPoint,2.4,lampNormal))postHits++
        }
        if(!state.bounced&&touching)scene.userData.onPostImpact?.(lampPoint.clone())
        state.bounced=true
        if(state.velocity>.24&&touching)state.velocity*=-.155
        else{
          state.velocity=0
          if(support){
            state.rest={car:support,x:support.x,y:support.y,z:support.z,h:support.h}
            proppedLamps.add(state)
          }
          fallingLamps.delete(state)
          break
        }
      }
      hinge.makeRotationAxis(axis,state.angle).setPosition(anchor)
      transform.makeTranslation(-ox,-pivot,-oz)
      hinge.multiply(transform)
      for(const {type,i} of o.parts){
        if(type===shade)continue
        const attr=type.mesh.instanceMatrix
        if(type===glow||type===light)attr.array.fill(0,i*16,i*16+15)
        else{
          localPost.fromArray(type.base,i*16).premultiply(hinge)
          type.mesh.setMatrixAt(i,localPost)
        }
        attr.needsUpdate=true
      }
    }
  }
  // An intact sedan stays assembled during the first shock wave, then
  // separates on impact. The same impulse can toss a damaged chassis again.
  const tossed=new Set(), localCar=new THREE.Matrix4(), carPose=new THREE.Matrix4()
  const carRot=new THREE.Euler(),relocate=new THREE.Matrix4()
  // A held car remains the same instanced object. It temporarily leaves world
  // collision queries while the player's carry / throw sweep owns its motion.
  let cargo=null
  function grab(origin,forward,visible){
    if(cargo)return false
    let best=Infinity
    for(const c of cars){
      if(c.dead||c.wreck||c.wet||tossed.has(c))continue
      const axis=new THREE.Vector3(c.x,c.y,c.z).sub(origin),distance=axis.length()
      if(distance>24||distance<.2)continue
      axis.normalize()
      const cos=axis.dot(forward),score=distance*.18+(1-cos)*19
      if(cos<.54||score>=best||!visible(origin,axis,distance))continue
      best=score;cargo=c
    }
    if(!cargo)return false
    cargo.toss={vx:0,vy:0,vz:0,spin:0,yaw:0,tilt:0,bounces:0}
    tossed.add(cargo)
    return true
  }
  function positionCargo(p,yaw,roll){
    if(!cargo)return
    cargo.x=p.x;cargo.y=p.y;cargo.z=p.z
    trafficGrid.invalidate()
    cargo.toss.yaw=yaw+(cargo.w>cargo.d?0:Math.PI*.5)
    cargo.toss.tilt=roll
  }
  function releaseCargo(v){
    if(!cargo)return
    Object.assign(cargo.toss,{vx:v.x,vy:v.y,vz:v.z,spin:2.9})
    cargo=null
  }
  function lift(c,point,strength) {
    if(tossed.has(c)||c.dead||c.wet||tossed.size>=36)return false
    const dx=c.x-point.x,dz=c.z-point.z,d=Math.hypot(dx,dz)||1
    const speed=4+strength*9
    const inertia=c.moving&&!c.wreck?Math.abs(c.drive)*.28:0
    c.toss={vx:dx*speed/d+Math.sin(c.heading)*inertia,vz:dz*speed/d+Math.cos(c.heading)*inertia,vy:6+strength*9,
      tilt:c.toss?.tilt??0,spin:((c.id%2)?1:-1)*(2.1+strength*3),yaw:c.toss?.yaw??0,bounces:0}
    if(c.wreck)c.wreck.vx=c.wreck.vy=c.wreck.vz=0
    tossed.add(c)
    return true
  }
  function gust(p,radius) {
    for(const c of cars){
      const d=Math.hypot(c.x-p.x,c.y-p.y,c.z-p.z)
      if(d<radius)lift(c,p,Math.min(1,(1-d/radius)*1.8))
    }
  }
  // A road hole or lost bridge span releases the same physical car. No
  // scripted lane can overwrite its position once it has lost support.
  function unseat(c,vx){
    c.toss={vx,vy:0,vz:0,spin:0,yaw:c.toss?.yaw??0,tilt:c.toss?.tilt??0,bounces:0}
    tossed.add(c)
  }
  function splash(c){
    if(c.wet)return
    c.wet=true;c.pitch=0
    if(c.wreck)c.wreck.fire.extinguished=true
    const p=new THREE.Vector3(c.x,-5.02,c.z)
    scene.userData.onRiverImpact?.(p,4.6,true)
    scene.userData.onBridgeImpact?.(p,4.6,true)
    // Remove the contact shadow before the roof disappears underwater.
    for(const {type,i} of c.parts)if(type===shade){
      type.mesh.instanceMatrix.array.fill(0,16*i,16*i+15)
      type.mesh.instanceMatrix.needsUpdate=true
    }
  }
  const pitchCar=new THREE.Matrix4()
  function drift(dt){
    for(const c of tossed){
      if(c.dead){tossed.delete(c);continue}
      const a=c.toss,base=c.y-c.h*.5
      if(c!==cargo){
        c.x+=dt*a.vx;c.z+=dt*a.vz;a.vy-=22*dt
        if(c.wet)a.vy=-2.9
        c.y+=dt*a.vy
      }
      const floor=contact.support(c.x,c.z,base)
      const y=floor+c.h*.5
      c.pitch=0
      if(c!==cargo&&(c.wet||floor<=-4.9&&ground(c.x,c.z)<0&&c.y<=y)){
        splash(c)
        a.vx*=Math.exp(-dt*8);a.vz*=Math.exp(-dt*8);a.spin*=Math.exp(-dt*4)
        if(c.y<=-8.3){c.dead=true;tossed.delete(c)}
      }else if(c!==cargo&&c.y<=y){
        c.y=y
        const deck=contact.deck(c.x,c.z,base)
        if(deck)c.pitch=-Math.atan(deck.slope)
        if(a.vy< -2.2){
          const crush=!a.bounces&&a.vy< -4.5
          a.bounces++;a.vy*=-.32;a.vx*=.57;a.vz*=.57;a.spin*=.3
          if(crush)wrecks.hit(c,new THREE.Vector3(c.x,floor,c.z),4.5,up)
        }else{
          a.bounces=Math.max(1,a.bounces);a.vy=0
          const drag=Math.exp(-dt*5.2)
          a.vx*=drag;a.vz*=drag;a.spin*=drag
        }
      }
      a.yaw+=dt*a.spin*.079;a.tilt+=dt*a.spin
      if(a.bounces)a.tilt+=(Math.round(a.tilt/Math.PI)*Math.PI-a.tilt)*(1-Math.exp(-dt*9))
      if(!c.wet&&a.bounces&&Math.hypot(a.vx,a.vz)<.08&&Math.abs(a.vy)<.1&&c.y<=y+.01){
        // A gentle drop may reach the slow threshold on its first frame.
        // Settle to an actual axle plane before retiring the integrator.
        a.vx=a.vy=a.vz=a.spin=0
        const level=Math.round(a.tilt/Math.PI)*Math.PI
        if(Math.abs(level-a.tilt)<.002){
          a.tilt=level
          tossed.delete(c)
        }
      }
      if(c.wreck)continue
      carRot.set(c.w>c.d?a.tilt:0,a.yaw,c.w>c.d?0:a.tilt,'YXZ')
      carPose.makeRotationFromEuler(carRot)
      if(c.pitch)carPose.premultiply(pitchCar.makeRotationX(c.pitch))
      carPose.setPosition(c.x,c.y,c.z)
      carPose.multiply(relocate.makeTranslation(-c.x0,-c.h*.5,-c.z0))
      for(const {type,i} of c.parts) {
        if(c.dead||type===shade&&(c.wet||floor<=-4.9&&ground(c.x,c.z)<0)){
          type.mesh.instanceMatrix.array.fill(0,16*i,16*i+15)
        }else{
          localCar.fromArray(type.base,16*i)
          if(type===shade)localCar.setPosition(c.x,floor+.034,c.z)
          else localCar.premultiply(carPose)
          type.mesh.setMatrixAt(i,localCar)
        }
        type.mesh.instanceMatrix.needsUpdate=true
      }
    }
  }
  let elapsed=0,trafficTop=1.8,lastSurface=null,lastRevision=-1
  function update(dt,_time,roadSurface=ground,player,velocity) {
    if(dt<=0)return
    elapsed+=dt
    const unchanged=roadSurface===lastSurface&&roadSurface.revision!=null&&lastRevision===roadSurface.revision
    lastRevision=roadSurface.revision;lastSurface=roadSurface
    contact.setGround(roadSurface)
    crossing.update(dt,roadSurface)
    gardens.update(dt,roadSurface)
    streets29.advance(dt,player)
    surfaceKit(player,roadSurface)
    streetDebris.update(dt)
    for(const c of cars){
      if(c.dead||c.wreck||tossed.has(c))continue
      // Only untouched parking bays are static. A released vehicle may
      // rest on a bridge that can disappear independently of the terrain.
      if(unchanged&&!c.moving&&!c.toss)continue
      const moving=c.moving&&!c.toss
      const x=c.x
      const base=c.y-c.h*.5
      const floor=c.toss?contact.support(x,c.z,base):roadSurface(x,c.z)
      if(base-floor>.28||floor<=-4.9&&ground(c.x,c.z)<0){
        unseat(c,moving?Math.sin(c.heading)*Math.abs(c.drive):0)
        if(moving&&c.toss)c.toss.vz=Math.cos(c.heading)*Math.abs(c.drive)
        continue
      }
      if(!moving&&Math.abs(base-floor)<.001)continue
      c.x=x;c.y=floor+c.h*.5
      if(moving&&c.coach)c.turn=(c.turn+dt*Math.abs(c.drive)/(c.model==='atlas'?.368:.345))%(Math.PI*2)
      for(const {type,i} of c.parts){
        const k=i*16+12
        if(moving){
          const a=type.mesh.instanceMatrix.array,b=type.base,angle=c.heading-Math.sign(c.speed)*Math.PI/2
          const C=Math.cos(angle),S=Math.sin(angle)
          for(let j=k-12;j<k;j+=4){
            a[j]=C*b[j]+S*b[j+2];a[j+2]=C*b[j+2]-S*b[j]
          }
          a[k]=x+C*(b[k]-c.x0)+S*(b[k+2]-c.z0)
          a[k+2]=c.z+C*(b[k+2]-c.z0)-S*(b[k]-c.x0)
        }
        if(c.toss)type.mesh.instanceMatrix.array[k+1]+=floor-base
        else type.mesh.instanceMatrix.array[k+1]=type.base[k+1]+floor
        if(!moving)type.mesh.instanceMatrix.needsUpdate=true
      }
    }
    drift(dt)
    if(fallingLamps.size||proppedLamps.size)moveLamps(dt,roadSurface)
    wrecks.update(dt,contact.support,tossed,splash)
    trafficTop=1.8
    for(const c of cars)if(!c.dead&&c!==cargo)trafficTop=Math.max(trafficTop,c.y+c.h*.5)
    for(const type of trafficBatches)type.mesh.instanceMatrix.needsUpdate=true
    fleet.update(dt,elapsed,roadSurface)
    walks.refresh()
    if(player&&velocity)fleet.separate(player,velocity)
    trafficGrid.invalidate()
  }
  function damage(point,radius,dir) {
    const vehicles=fleet.damage(point,radius)
    if(Math.abs(point.y-31)>38+radius) return vehicles
    let count=vehicles+crossing.damage(point,radius,dir)
    count+=gardens.damage(point,radius)
    for(const obj of objects) {
      if(obj.dead||obj.wet||obj===cargo||obj.kind==='bridge')continue
      if(obj.kind==='light'){
        if(Math.abs(obj.x-point.x)<=radius+5.6&&Math.abs(obj.z-point.z)<=radius+5.6&&
           fixtures(obj).some(b=>b.distanceToPoint(point)<=radius)){
          topple(obj,point,dir,radius)
          count++
        }
        continue
      }
      const dx=Math.max(0,Math.abs(obj.x-point.x)-obj.w/2)
      const dy=Math.max(0,Math.abs(obj.y-point.y)-obj.h/2)
      const dz=Math.max(0,Math.abs(obj.z-point.z)-obj.d/2)
      if(dx*dx+dy*dy+dz*dz>radius*radius)continue
      if(obj.overlaps&&!obj.overlaps(point,radius))continue
      if(obj.kind==='car'){
        const lifted=radius>=8&&lift(obj,point,.77)
        const direct=dx*dx+dy*dy+dz*dz<2.25
        if(((!lifted||direct)&&wrecks.hit(obj,point,radius,dir))||lifted)count++
        continue
      }
      count++
      if(resistance[obj.kind]){
        const load=obj.stress=(obj.stress||0)+radius*radius
        const ratio=load/resistance[obj.kind]
        const stage=ratio>=1?3:ratio>=.58?2:ratio>=.23?1:0
        if(stage>(obj.stage||0)){
          // Large blasts can take a small prop out in one go. Avoid cloning
          // an untouched mesh only to remove it again in that same frame.
          if(stage<3||obj.stage||obj.hulls)fracture(obj,stage)
          obj.stage=stage
        }
        if(stage<3)continue
      }
      obj.dead=true
      if(obj.garden)gardens.fell(obj,point,dir)
      for(const {type,i} of obj.parts) {
        const buffer=type.mesh.instanceMatrix
        buffer.array.fill(0,16*i,16*i+15)
        buffer.needsUpdate=true
      }
    }
    return count
  }
  function reset() {
    elapsed=0;streetDebris.reset()
    for(const part of exposed){
      scene.remove(part.model);part.model.geometry.dispose();delete part.model
    }
    exposed.clear()
    cargo=null;tossed.clear()
    fallingLamps.clear();proppedLamps.clear();postHits=fallen=0
    wrecks.reset()
    crossing.reset()
    gardens.reset()
    bridges.length=0
    for(const o of objects) {
      o.dead=false;o.stress=o.stage=0
      if(o.fullHeight!=null){o.h=o.fullHeight;o.y=o.originalY}
      for(const f of o.hulls||[])if(f.full!=null){
        f.h=f.full;f.y=f.bottom+f.h*.5;f.dead=false
      }
      if(o.kind==='car'){o.x=o.x0;o.z=o.z0;o.drive=o.speed;o.turn=0;o.toss=null;o.wet=false;o.pitch=0;o.h=o.height??1.6;o.y=o.h*.5}
      if(o.kind==='bridge')bridges.push(o)
    }
    contact.setGround(ground);trafficTop=1.8;lastSurface=null
    streets29.reset();fleet.reset();walks.refresh()
    trafficGrid.invalidate()
    for(const {base,mesh} of pools) {
      mesh.instanceMatrix.array.set(base)
      mesh.instanceMatrix.needsUpdate=true
    }
  }
  const bounds=new THREE.Box3(), cast=new THREE.Ray(), hit=new THREE.Vector3()
  function ray(origin,dir,maxDist,radius=0,body=false) {
    const low=Math.min(origin.y,origin.y+dir.y*maxDist)-radius
    const high=Math.max(origin.y,origin.y+dir.y*maxDist)+radius
    const helicopter=fleet.ray(origin,dir,maxDist,radius)
    if(low>Math.max(69,trafficTop)||high< -12) return helicopter
    if(helicopter)maxDist=helicopter.distance
    cast.set(origin,dir)
    let result=crossing.ray(origin,dir,maxDist,radius)??helicopter
    if(low<=8&&high>=0)result=gardens.ray(origin,dir,result?.distance??maxDist,radius)??result
    if(result)maxDist=result.distance
    // Body sweeps include solid props. The camera can pass close to short street furniture.
    for(const layer of layers){
      if(layer===trafficGrid && (low>trafficTop||high< -10.5)) continue
      if(layer===furnitureGrid && (low>furnitureTop||high<0)) continue
      if(layer===propGrid && ((!body&&radius>0)||low>14||high<0)) continue
      for(const o of layer.nearby(origin,dir,maxDist,radius)) {
        if(o.dead||o.wet||o===cargo||o.hulls||o.owner?.dead)continue
        if(body&&layer===propGrid&&(o.h<.32||o.kind==='access'||o.kind==='curb'))continue
        if(o.kind==='light'){
          if(Math.abs(o.x-origin.x)>maxDist+5.6||Math.abs(o.z-origin.z)>maxDist+5.6)continue
          cast.set(origin,dir)
          // Reject whole intersections before allocating their fixture boxes.
          bounds.min.set(o.x-5.6,0,o.z-5.6)
          bounds.max.set(o.x+5.6,8.4,o.z+5.6)
          if(!cast.intersectsBox(bounds.expandByScalar(radius)))continue
          for(const fixture of fixtures(o)){
            const box=bounds.copy(fixture).expandByScalar(radius)
            if(!cast.intersectBox(box,hit))continue
            const distance=hit.distanceTo(origin)
            if(distance>maxDist)continue
            const normal=new THREE.Vector3()
            for(const k of ['x','y','z']){
              if(Math.abs(hit[k]-box.min[k])<1e-5){normal[k]=-1;break}
              if(Math.abs(hit[k]-box.max[k])<1e-5){normal[k]=1;break}
            }
            if(normal.dot(dir)>=0)continue
            maxDist=distance
            result={distance,point:hit.clone(),normal,id:o.id}
          }
          continue
        }
        if(o.wreck){
          if(Math.abs(o.x-origin.x)>maxDist+3+radius||Math.abs(o.z-origin.z)>maxDist+3+radius)continue
          const picked=wrecks.trace(o.wreck,origin,dir,maxDist,radius)
          if(picked){maxDist=picked.distance;result=picked}
          continue
        }
        const trunk=body&&o.kind==='tree'&&low<o.h*.52
        const w=(trunk?.26:o.w/2)+radius, h=o.h/2+radius, d=(trunk?.26:o.d/2)+radius
        if(Math.abs(o.x-origin.x)>maxDist+w||Math.abs(o.z-origin.z)>maxDist+d) continue
        bounds.min.set(o.x-w,o.y-h,o.z-d)
        bounds.max.set(o.x+w,o.y+h,o.z+d)
        // Flatten inclined ramps in the query space. The transformed ray
        // keeps the same time parameter as the original, even across seams.
        const slope=o.slope||0
        cast.origin.y=origin.y-slope*(origin.z-o.z)
        cast.direction.y=dir.y-slope*dir.z
        if(!cast.intersectBox(bounds,hit))continue
        const onDeck=Math.abs(Math.abs(hit.y-o.y)-h)<1e-5
        const verticalSign=Math.sign(hit.y-o.y)
        hit.y+=slope*(hit.z-o.z)
        const distance=hit.distanceTo(origin)
        if(distance>maxDist)continue
        const normal=new THREE.Vector3()
        if(onDeck) normal.set(0,verticalSign,-slope*verticalSign).normalize()
        else if(Math.abs(Math.abs(hit.x-o.x)-w)<1e-5) normal.x=Math.sign(hit.x-o.x)
        else normal.z=Math.sign(hit.z-o.z)
        if(normal.dot(dir)>0)continue
        maxDist=distance
        result={distance,point:hit.clone(),normal,id:o.id}
      }
    }
    return result
  }
  function ground(x,z) {return offshore(x,z)?-5:0}
  return {streets29,lots,bridges,pavement,parks,ground,walks,roadCut,clearRoadCuts,update,ray,damage,reset,gust,
    get bridgeStats(){return crossing.stats()},
    get fleetStats(){return fleet.stats()},
    get trafficStats(){return cars.map(c=>({id:c.id,x:c.x,y:c.y,z:c.z,width:c.w,length:c.d,height:c.h,
      moving:c.moving&&!c.toss&&!c.wreck&&!c.dead,speed:c.moving&&!c.toss&&!c.wreck&&!c.dead?c.drive:0,
      toss:tossed.has(c),wreck:!!c.wreck,held:cargo===c,submerged:!!c.wet,dead:c.dead,
      brake:c.brake,offset:c.offset,route:c.route,alongX:c.w>c.d,heading:c.heading,roll:c.toss?.tilt??0,pitch:c.pitch||0}))},
    get parkStats(){return gardens.stats()},
    strikeLamps,get postStats(){return {fallen,active:fallingLamps.size,propped:proppedLamps.size,postHits}},
    grab,positionCargo,releaseCargo,get cargo(){return cargo},get airborneCars(){return tossed.size},get wreckStats(){return wrecks.stats()}}
}
