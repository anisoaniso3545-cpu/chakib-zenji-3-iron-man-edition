// Compare the runtime decoder with the Python reference PCM, then ensure playback
// only touches a clip on first use and registers one-shots for pause.
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {decode,sampler} from '../src/audio24/sampler.js'
import bank from '../src/audio24/bank31.json' with {type:'json'}
import originals from '../src/audio24/bank.json' with {type:'json'}
import cuts from '../src/audio24/cuts.json' with {type:'json'}
const source=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
const credits=source('src/audio24/CREDITS.md')
const hash=createHash('sha256')
let bytes=0,loads=0
const ctx={
  createBuffer(ch,length,hz){
    assert.equal(ch,1);assert.equal(hz,32000);loads++
    const samples=new Float32Array(length)
    return {duration:length/hz,getChannelData:()=>samples}
  }
}
assert.deepEqual(Object.keys(bank),Object.keys(cuts))
assert.equal(Object.keys(bank).length,41)
for(const name of Object.keys(bank).sort()){
  const entry=cuts[name],buf=decode(ctx,name),data=buf.getChannelData(0)
  assert.notEqual(bank[name],originals[name])
  assert.equal(entry.license,'CC0-1.0')
  assert.match(entry.sha256,/^[a-f0-9]{64}$/)
  assert(credits.includes(entry.url)&&credits.includes(name),name)
  assert(data.length===entry.frames&&data.length>500)
  const pcm=Buffer.alloc(data.length*2)
  let squares=0,steps=0
  for(let i=0;i<data.length;i++){
    const s=data[i]
    assert(Number.isFinite(s)&&Math.abs(s)<1)
    squares+=s*s;steps+=(s-data[i?i-1:0])**2
    pcm.writeInt16LE(s*32768,i*2)
  }
  assert(squares/data.length>.0001,name)
  if(entry.overlapSec)assert(Math.abs(data.at(-1)-data[0])<Math.max(.04,4*Math.sqrt(steps/data.length)),name)
  bytes+=data.byteLength
  hash.update(pcm)
}
assert.equal(hash.digest('hex'),'cdb09c410c8da6f85f05381cd827a1f8a09002f08c05e0e5d5ca7d30f8c26e2a')
assert(bytes<7*1024*1024)
let sources=[]
function node(){return {connect(n){return n},start(){},stop(t){this.end=t},playbackRate:{},gain:{setValueAtTime(){},linearRampToValueAtTime(){}},pan:{setTargetAtTime(){}}}}
ctx.createBufferSource=()=>{const n=node();sources.push(n);return n}
let voices={},batch=[]
const m=sampler(ctx,node(),voices,batch,()=>{},node,node,node())
const initial=loads
m.bed('left','slip',0,1,0)
assert.equal(sources.length,0)
for(let i=0;i<1000;i++){
  m.bed('left','slip',i/60,.92,.4,-.54)
  m.bed('right','slip',i/60,1.08,.4,.54)
}
assert.equal(loads-initial,1)
assert.equal(sources.length,2)
assert(sources.every(src=>src.loop))
m.play(2,'snap1',.33,1,-.4)
m.play(2.2,'snap1',.31,1,.4)
assert.equal(loads-initial,2);assert.equal(batch.length,2)
assert(batch.every(s=>s.end===s.src.end))
console.log('BANK OK',Object.keys(cuts).length,'cuts,',new Set(Object.values(cuts).map(c=>c.file)).size,'original files,',bytes,'bytes max PCM')
