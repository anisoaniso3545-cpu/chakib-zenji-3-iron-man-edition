import {strict as assert} from 'node:assert'
import {skylineMap} from '../src/architecture21.js'

// Independent full raster from 0.34. Check both the CPU copy and the
// exact ranges the renderer sends to a texture, including two unflushed hits.
function reference(towers){
  const n=544,cell=(v,k=0)=>Math.round(v/4)+272+k
  const data=new Uint8Array(16*n*n)
  for(const t of towers){
    const y=t.grid?4*(1+Math.floor(t.grid.lastIndexOf(1)/(t.nx*t.nz))):t.top
    if(!y)continue
    for(let f=0;f<4;f++){
      const side=f<2
      const a=side?cell(t.base):cell(t.back,52),b=side?cell(t.base+t.w):cell(t.back+t.d,52)
      const l=Math.max(0,side?cell(t.back,52):cell(t.base))
      const r=Math.min(n,side?cell(t.back+t.d,52):cell(t.base+t.w))
      const step=f%2?1:-1,start=step===1?b:a-1
      for(let i=l;i<r;i++)for(let k=0,o=start;k<49&&o>=0&&o<n;k++,o+=step){
        const off=4*(n*n*f+(side?n*i+o:n*o+i)),d=k*4+2
        if(data[off]&&data[off]<=d)break
        data[off]=d;data[off+1]=Math.round(y/2);data[off+2]=t.style;data[off+3]=(t.seed||t.id*179)&255
      }
    }
  }
  return data
}
const lots=Array.from({length:400},(_,i)=>({id:i,base:(i%20-10)*101,back:Math.floor(i/20)*106-1230,
  nx:10,nz:12,w:40,d:48,top:4*(1+i%65),style:i%7}))
const field=skylineMap(lots),tex=field.texture,bytes=tex.image.data,gpu=new Uint8Array(bytes.length)
let full=0,partial=0,sent=0
function upload(){
  if(!tex.updateRanges.length){gpu.set(bytes);full++}
  else{
    partial++
    for(const {start,count} of tex.updateRanges){
      assert.equal(Math.floor(start/2176),Math.floor((start+count-1)/2176))
      gpu.set(bytes.subarray(start,start+count),start)
      sent+=count
    }
  }
  tex.clearUpdateRanges();tex.onUpdate()
  assert.equal(Buffer.compare(bytes,reference(lots)),0,'changed sky data')
  assert.equal(Buffer.compare(gpu,bytes),0,'partial upload left stale reflection texels')
}
upload()
for(let i=0;i<60;i++){
  const lot=lots[(i*97+11)%lots.length]
  lot.grid=new Uint8Array(lot.nx*lot.nz*lot.top/4)
  if(i%2)lot.grid.fill(1,0,Math.floor(lot.grid.length*.33))
  field.mark(lot);field.flush()
  if(i%3!==0)upload()
}
for(const t of lots)t.grid=null
field.mark();field.flush();upload()
assert(partial>15)
console.log('PASS reflection raster, uploads', {full,partial,sent,total:gpu.length})
tex.dispose()
