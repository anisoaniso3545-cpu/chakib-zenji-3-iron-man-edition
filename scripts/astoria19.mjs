// From game root: node test/astoria19.mjs
import {strict as assert} from 'node:assert'
import {Scene,Vector3 as V} from 'three'
import {model19,enabled19} from '../src/assets19.js'
import {createBuildings} from '../src/buildings.js'

assert(enabled19('astoria'),'models/glb/astoria.glb missing, or run Node 22+ from the game root')
const kit=model19('astoria')
assert.equal(kit,model19('astoria'))
const names=new Set(kit.map(p=>p.name))
for(const name of ['Window','Crest','Balcony','Parapet','Crown','Corner','Lobby','Sconce','Portal','Marquee','Post','Awning','Beacon','Loft','Gutter','Stair','Plant','RoofUnit','Rupture']){
  assert(names.has(name),name)
}
const count=(mesh,layer)=>{
  const g=mesh.geometry,uv=g.attributes.skinUVW.array
  let n=0
  for(let i=0;i<g.index.count;i+=3)if(uv[g.index.array[i]*3+2]===layer)n++
  return n
}
const check=m=>{
  const g=m.geometry
  assert(g.index.array.every(v=>v<g.attributes.position.count),m.name+' indexing')
  for(const a of Object.values(g.attributes)){
    assert.equal(a.count,g.attributes.position.count,m.name)
    assert(a.array.every(Number.isFinite),m.name)
  }
}
const scene=new Scene()
scene.userData.ground=()=>0
const blocks=createBuildings(scene,[
  {id:433,x:32,z:248,w:28,d:64,style:1,floors:10,seed:554563628},
  {id:434,x:72,z:248,w:28,d:56,style:2,floors:8,seed:1964421902},
])
const [hotel,lofts]=['Hotel','Lofts'].map(n=>scene.getObjectByName('Astoria • '+n))
const chunks=[hotel,lofts]
const far={position:new V(-500,80,540)},near={position:new V(1,2,310)}
const lod=(m,c)=>{
  m.onBeforeRender(null,scene,c)
  return m.geometry.drawRange.count/3
}
const figures=chunks.map(m=>{
  check(m)
  const nearTris=lod(m,near),farTris=lod(m,far)
  assert(farTris<nearTris*.25)
  assert(m.geometry.drawRange.start===nearTris*3)
  assert.equal(lod(m,near),nearTris)
  assert(m.geometry.drawRange.start===0)
  return {nearTris,farTris,bytes:m.geometry.index.array.byteLength+Object.values(m.geometry.attributes).reduce((a,b)=>a+b.array.byteLength,0)}
})
assert(figures[0].nearTris+figures[1].nearTris<160000)
const pristine=chunks.map(m=>m.geometry.index.array.slice())
const reset=()=>{
  blocks.reset()
  for(let i=0;i<chunks.length;i++){
    assert.deepEqual(chunks[i].geometry.index.array,pristine[i])
    assert.equal(lod(chunks[i],far),figures[i].farTris)
  }
}
const dir=new V(0,0,-1)
const hit=(x,y)=>blocks.ray(new V(x,y,309),dir,45)
const canopy=hit(28,3.8)
assert(canopy.id===433&&Math.abs(canopy.point.z-283.33)<.0001)
assert(blocks.damage(canopy.point,3.8,dir)>0)
const broken=scene.getObjectByName('Fractured masonry 433')
check(broken)
assert(count(broken,12)>0,'adjacent lettering must survive an incomplete marquee breach')
assert(count(broken,-6)>0,'clipped stone must use the source material')
assert.equal(lod(hotel,far),figures[0].nearTris,'remote cut must not resurrect windows')
assert.equal(lod(lofts,far),figures[1].farTris)
reset()
const stairSide=hit(68,18)
assert.equal(stairSide.id,434)
assert(blocks.damage(stairSide.point,3.8,dir)>0)
check(scene.getObjectByName('Fractured masonry 434'))
assert.equal(lod(lofts,far),figures[1].nearTris)
reset()

const impulse=new V(-1,-.2,0).normalize()
assert(blocks.damage(new V(32,12,248),35,impulse)>0)
let carried=0,frames=0,glass=0,metal=0
const seen=new Set()
for(let tick=0;tick<360;tick++){
  blocks.update(1/60)
  scene.traverse(m=>{
    if(seen.has(m))return
    const moving=m.name==='Falling masonry 433',frame=m.name==='Hinged facade 433'
    if(!moving&&!frame)return
    seen.add(m)
    check(m)
    if(moving){carried+=count(m,-6);glass+=count(m,10)}
    else{
      frames++
      const tint=m.geometry.attributes.color.array
      const shade=kit.find(q=>q.material==='Rebar').color.toArray().map(c=>Math.round(c*255))
      for(let j=0;j<tint.length;j+=3)if(tint[j]===shade[0]&&tint[j+1]===shade[1]&&tint[j+2]===shade[2])metal++
    }
  })
}
assert(carried&&glass,'the moving storeys must inherit both the Blender shell and the window atlas')
assert(frames&&metal,'broken sill must keep the torn reinforcement')
reset()
blocks.dispose()
console.log('ASTORIA OK',{parts:names.size,figures,carried,glass,frames,metal})
