import {strict as assert} from 'node:assert'
import {Scene,Color,Vector3 as V} from 'three'
import {createBuildings} from '../src/buildings.js'

// Inspect the actual packed mesh. The seam faces, glass and chips all use
// the same batch, including when a second hit removes the pane entirely.
const scene=new Scene(),lot={id:433,x:32,z:248,w:32,d:64,style:1,floors:10}
const world=createBuildings(scene,[lot])
const glint=new Color(0xbde9ef),slate=new Color(0x18272c),cement=new Color(0xac9f8c)
const same=(c,shade)=>Math.abs(c.r-shade.r)+Math.abs(c.g-shade.g)+Math.abs(c.b-shade.b)<.00001
const shell=()=>scene.getObjectByName('Fractured masonry '+lot.id)
const component=(a,index,axis)=>a.array[3*index+axis]
let facets=0,splits=0,maxTriangles=0
for(const side of [0,2])for(const direction of [-1,1]){
  const normal=new V().setComponent(side,direction),dir=normal.clone().negate()
  const radius=side===0?lot.w/2:lot.d/2
  const origin=new V(lot.x,17.4,lot.z).addScaledVector(normal,radius+6)
  origin.setComponent(2-side,origin.getComponent(2-side)-.7)
  const at=origin.getComponent(side)-direction*6
  const strike=()=>{
    const hit=world.ray(origin,dir,12)
    assert.equal(hit.id,lot.id)
    assert(world.damage(hit.point,3.8,dir))
    assert.equal(world.ray(origin,dir,7,.35),null)
    assert.equal(scene.children.filter(m=>m.name===shell().name).length,1)
    return shell().geometry
  }
  const geo=strike(),a=geo.attributes
  const color=new Color()
  let ice=0,shadow=0,cut=0
  for(let i=0;i<a.position.count;i++){
    color.fromBufferAttribute(a.color,i)
    const along=(component(a.position,i,side)-at)*direction
    if(same(color,glint)||same(color,slate)){
      // Glass is 35 mm out from the wall. Cracks lie 8 mm above that,
      // behind the external frames and inside this particular pane.
      assert(Math.abs(along-.043)<.0001)
      const vertical=a.position.getY(i)%4
      assert(vertical>.39&&vertical<3.60)
      if(same(color,glint))ice++
      else shadow++
    }
    if(same(color,cement)&&along>.08)cut++
  }
  assert(ice>=16&&ice===shadow,'both sides of a tapered glass fracture must remain')
  assert(cut>8,'exposed exterior stone must have a cut face')
  splits+=ice/4;facets+=cut
  maxTriangles=Math.max(maxTriangles,geo.index.count/3)
  assert(geo.index.count/3<14000,'local break detail must be bounded')
  const before=a.position.array.slice()
  world.reset()
  assert(!shell())
  assert.deepEqual(strike().attributes.position.array,before,'damage detail should be repeatable')
  world.reset()
}
world.dispose()
assert(!scene.children.length)
console.log('PANES OK',{facades:4,splits,facets,maxTriangles})
