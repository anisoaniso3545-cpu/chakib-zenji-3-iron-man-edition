import {Scene} from 'three'
import {createHash} from 'node:crypto'
import {strict as assert} from 'node:assert'
import {model19} from '../src/assets19.js'
import {createHero} from '../src/hero.js'
import {suits} from '../src/suits.js'

const full=['Titan','Mantis','Regent','Halo']
const joints='head spine hip scoop hatch arm guard elbow wrist knuckles tips distal thumb thumbTip thigh knee boot'.split(' ')
const signatures=new Map(joints.map(joint=>[joint,new Set()]))
for(const [i,name] of full.entries()){
  const selected=model19(i?'forge20':'titan')
  const parts=i?selected.filter(p=>p.name.startsWith(name+'__')):selected
  for(const key of joints){
    const panels=parts.filter(p=>p.name.split('__')[i?1:0]===key)
    assert(panels.length,name+' missing '+key)
    const hash=createHash('sha256')
    for(const {geometry,material} of panels){
      assert(/^(?:[0-9]|1[01])$/.test(material))
      hash.update(geometry.attributes.position.array)
    }
    signatures.get(key).add(hash.digest('hex'))
  }
}
for(const key of ['head','spine','arm','guard','elbow','thigh','knee'])assert.equal(signatures.get(key).size,4,key+' must have a separate shell')
assert(model19('wardrobe').length)
const h=createHero(new Scene()),records=[]
const body=()=>[h.head,h.spine,h.hip,...h.limbs.flatMap(l=>[l.arm,l.guard,l.elbow,l.wrist,l.knee,l.thigh,l.boot])]
 .map(j=>j.children.find(o=>o.isMesh&&o.material===h.material).geometry)
for(let i=0;i<18;i++){
  const pose=extra=>h.update(1/60,{showcase:true,time:.6,suit:i,...extra})
  pose({})
  records.push(body())
  for(const assembly of [.38,1.22,1.64,1.83,2.1]){pose({assembly});assert(h.assembly.active)}
  pose({})
  assert(!h.assembly.active)
  body().forEach((g,j)=>assert.equal(g,records[i][j]))
  pose({assembly:1.75})
}
for(const i of [15,17,0,16,2,17,16,15,0]){
  h.update(1/60,{suit:i,fly:1,boost:1,speed:91})
  assert(!h.assembly.active)
  body().forEach((g,j)=>assert.equal(g,records[i][j]))
}
for(let j=0;j<body().length;j++)assert.equal(new Set([0,1,15,16,17].map(i=>records[i][j])).size,5)
console.log('ARMOR OK',suits.length,'sets, 4 complete Blender builds, 14 retrofits, assembly and switch-back')
