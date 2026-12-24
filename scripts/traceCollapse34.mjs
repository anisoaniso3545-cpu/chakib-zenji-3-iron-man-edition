// Compare repeated destruction runs created by test/profile34.mjs. The same
// hits must destroy the same area regardless of CPU and GPU load.
import { readFileSync,writeFileSync } from 'node:fs'
import { resolve,join } from 'node:path'
import { strict as assert } from 'node:assert'
const dir=resolve(process.env.AEGIS_TEST_OUT||'artifacts/v34')
const groups=process.argv.slice(2)
if(!groups.length)groups.push('baseVerified','verified','baseRepeat','repeat')
let expected
const output=[]
for(const tag of groups){
 const {sha,gpu,scenes}=JSON.parse(readFileSync(join(dir,tag,'bench.json'),'utf8'))
 const selected=Object.entries(scenes).filter(([key])=>key.startsWith('2560-collapse'))
 assert(selected.length,tag)
 for(const [key,s] of selected){
   const state=[gpu,s.width,s.height,s.settings.preset,s.settings.aa,s.hits,s.area,s.collapses]
   expected??=state
   assert.deepEqual(state,expected,key)
   const strikes=[],rest=[]
   for(let i=40;i<s.times.length;i++){
     const set=i<200&&i%20===0?strikes:rest
     set.push({i,ms:s.times[i],step:s.cpu[i]})
   }
   assert.equal(strikes.length,8)
   const worst=rows=>rows.reduce((a,b)=>a.ms>b.ms?a:b)
   output.push({tag,key,sha,fps:s.fps,p95:s.p95,worstHit:worst(strikes),worstOther:worst(rest),strikes})
 }
}
console.table(output.map(({tag,key,fps,p95,worstHit:h,worstOther:r})=>({tag,key,fps,p95,frame:h.i,peakHit:h.ms,step:h.step,other:r.ms})))
writeFileSync(join(dir,'collapse-times.json'),JSON.stringify({expected,output},null,2))
