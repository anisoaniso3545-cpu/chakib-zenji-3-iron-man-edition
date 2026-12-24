import {build} from 'esbuild'
import {readFileSync as read,writeFileSync as put} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const out=resolve(process.argv[2]||'artifacts/v20/titan')
const entry=read('src/hero.js','utf8').replace('const titan=fitTitan(rig,shutters,sections,armor);','rig.sections=sections;const titan=null;')
const result=await build({stdin:{contents:entry,resolveDir:resolve('src')},format:'esm',bundle:true,platform:'node',write:false,define:{DEBUG:'false'}})
const {createHero}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].text).toString('base64'))
const {Scene}=await import('three')
const hero=createHero(new Scene())
hero.update(1,{suit:0,showcase:true})
const transforms={},context=[]
function add(key,joint){
  transforms[key]=joint.matrixWorld.toArray()
  const mesh=joint.children.find(m=>m.isMesh&&m.material===hero.material)
  const {index,attributes:a}=mesh.geometry
  const stages=hero.sections.find(p=>p.mesh===mesh)?.stages||[]
  context.push({key,position:Array.from(a.position.array,v=>+v.toFixed(7)),paint:[...a.plateIndex.array],index:[...index.array],stages})
}
for(const key of ['head','spine','hip'])add(key,hero[key])
for(const l of hero.limbs){
  for(const key of ['arm','guard','elbow','wrist','knuckles','tips','distal','thumb','thumbTip','thigh','knee','boot'])add(key+l.s,l[key])
  for(const [key,name] of [['scoop','Cooling louver'],['hatch','Back shutter']])add(key+l.s,hero.spine.children.find(o=>o.name===name&&o.position.x*l.s>0))
}
put(resolve(out,'original.json'),JSON.stringify({transforms,context}))
for(const o of context)if(!o.key.includes('-')) console.log(o.key,o.index.length/3, o.stages.map(s=>s.name+':'+s.side).join(','))
