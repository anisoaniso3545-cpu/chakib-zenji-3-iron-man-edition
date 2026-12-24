// The site and game use static assets. Only MP4 requests need a byte-range handler.
import sizes from './media.json'
export function interval(header,n){
  const m=/^bytes=(\d*)-(\d*)$/i.exec(header.trim())
  if(!m||(!m[1]&&!m[2]))return null
  const start=m[1]?Number(m[1]):Math.max(0,n-Number(m[2]))
  const end=m[1]&&m[2]?Math.min(n-1,Number(m[2])):n-1
  return start>=n||end<start?false:[start,end]
}
// Sequential streaming keeps memory bounded even for the full-quality master.
// A seek opens only the physical parts intersecting the requested byte range.
async function forward(url,assets,dest,info,start,end){
  const writer=dest.getWriter()
  try{
    for(let i=Math.floor(start/info.stride);i<=Math.floor(end/info.stride);i++){
      const offset=i*info.stride
      const part=await assets.fetch(new Request(new URL(info.parts[i],url),{headers:{'accept-encoding':'identity'}}))
      if(part.status!==200||!part.body)throw Error('Missing media part '+i)
      const first=Math.max(0,start-offset),last=Math.min(end-offset,info.stride-1)
      const reader=part.body.getReader()
      let pos=0
      try{
        while(pos<=last){
          const {done,value}=await reader.read()
          if(done)throw Error('Incomplete media part '+i)
          if(pos+value.byteLength>first){
            await writer.write(value.subarray(Math.max(0,first-pos),last+1-pos))
          }
          pos+=value.byteLength
        }
      }finally{await reader.cancel().catch(()=>{})}
    }
    await writer.close()
  }catch(e){await writer.abort(e).catch(()=>{})}
}
export default {
  async fetch(request,env){
    const path=new URL(request.url).pathname
    if(!Object.hasOwn(sizes,path)||!['GET','HEAD'].includes(request.method))return env.ASSETS.fetch(request)
    const info=sizes[path],n=info.length,tag='"'+info.sha256+'"'
    const headers=new Headers({'Content-Type':'video/mp4','Accept-Ranges':'bytes','Cache-Control':'public, max-age=86400, no-transform',ETag:tag})
    if(request.headers.get('if-none-match')===tag)return new Response(null,{status:304,headers})
    if(request.method==='HEAD'){
      headers.set('content-length',String(n))
      return new Response(null,{headers})
    }
    const test=request.headers.get('if-range'),raw=request.headers.get('range')
    const range=raw&&(!test||test===tag)?interval(raw,n):null
    if(range===false){
      headers.set('content-range','bytes */'+n)
      return new Response(null,{status:416,headers})
    }
    const [start,end]=range??[0,n-1]
    if(range)headers.set('content-range','bytes '+start+'-'+end+'/'+n)
    const {writable,readable}=new FixedLengthStream(end-start+1)
    void forward(request.url,env.ASSETS,writable,info,start,end)
    return new Response(readable,{status:range?206:200,headers})
  }
}
