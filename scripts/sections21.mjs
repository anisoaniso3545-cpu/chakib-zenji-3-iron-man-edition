import {model19,parse19} from '../src/assets19.js'
import {readFileSync as read, writeFileSync as write, mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {strict as assert} from 'node:assert'
const dst=resolve(process.argv[2]||'artifacts/v21')
mkdirSync(dst,{recursive:true})
const old=parse19(read('test/v21/previous/assets19/titan.glb')),now=model19('titan')
function cut(arr,mm){
 const h=-mm/1000,d=[],xs=[]
 function edge(a,b,p,points){
   const u=p.getY(a),v=p.getY(b)
   if((u>h)===(v>h))return
   let t=(h-u)/(v-u)
   const x=(p.getX(a)*(1-t)+p.getX(b)*t)*1000,z=(p.getZ(a)*(1-t)+p.getZ(b)*t)*1000
   points.push(x.toFixed(2)+' '+z.toFixed(2))
   xs.push(x)
 }
 for(const {geometry:g,name} of arr){
  if(!name.startsWith('knee__'))continue
  const p=g.attributes.position,a=g.index.array
  for(let i=0;i<a.length;i+=3){
    const pts=[]
    edge(a[i],a[i+1],p,pts);edge(a[i+1],a[i+2],p,pts);edge(a[i+2],a[i],p,pts)
    if(pts.length===2)d.push('M'+pts[0]+'L'+pts[1])
  }
 }
 return {path:d.join(''),width:+(Math.max(...xs)-Math.min(...xs)).toFixed(1)}
}
const logo=read('src/aegis.svg','utf8').replace('<svg ','<svg x="68" y="46" width="172" height="50" ')
const out=[`<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000" viewBox="0 0 1600 1000" role="img" aria-labelledby="title description">
<title id="title">Titan’s shin armor, in four cross sections</title>
<desc id="description">Horizontal cuts through the front, back and sides of the actual right shin mesh in versions 0.20 and 0.21, drawn at one scale. At 200 millimeters below the knee, width decreased from 160.1 to 142.5 millimeters.</desc>
<style>text{font-family:"Segoe UI",sans-serif;fill:#edf3fb;font-variant-numeric:tabular-nums}.tag{font:600 19px Consolas,monospace;letter-spacing:2px;fill:#b3c4d5}.label{font-weight:600;font-size:26px}.gold{fill:#ffc468}.prev{fill:#87bbef}.note{font-size:23px;fill:#b3c4d5}.guide{stroke:#29384b;fill:none}</style>
<rect width="1600" height="1000" fill="#0b121e"/>${logo}
<text class="tag" x="1532" y="80" text-anchor="end">TITAN   /   0.20 → 0.21</text>
<path class="guide" d="M68 120H1532M68 913H1532"/>
<text x="64" y="204" font-weight="650" font-size="67" letter-spacing="-2.6">Where the armor got slimmer</text>
<text x="68" y="257" font-size="30" fill="#c6d6e7">Four cuts through the right shin, measured from the knee.</text>
<g transform="translate(1134 244)"><path d="M0 0h44" stroke="#87bbef" stroke-width="4"/><text class="label prev" x="58" y="8">0.20</text>
<path d="M199 0h44" stroke="#ffc468" stroke-width="4"/><text class="label gold" x="257" y="8">0.21</text></g>`]
for(const [i,y] of [150,200,260,330].entries()){
 const a=cut(old,y),b=cut(now,y),pc=(100*(1-b.width/a.width)).toFixed(1)
 assert(b.width<a.width)
 out.push(`<g transform="translate(${251+366*i} 0)" text-anchor="middle">
 ${i?'<path class="guide" d="M-183 322V868"/>':''}
 <text class="tag" y="347">${y} MM BELOW KNEE</text>
 <path class="guide" stroke-dasharray="4 6" d="M0 373V697M-154 535H154"/>
 <g transform="translate(0 552) scale(1.34)" fill="none" stroke-linecap="round">
 <path stroke="#87bbef" stroke-opacity=".8" stroke-width="1.25" d="${a.path}"/>
 <path stroke="#ffc468" stroke-width="1.5" d="${b.path}"/></g>
 <text class="label" y="756"><tspan class="prev">${a.width.toFixed(1)}</tspan> → <tspan class="gold">${b.width.toFixed(1)} mm</tspan></text>
 <text y="837" letter-spacing="-2" font-size="55" font-weight="650">−${pc}%</text>
 </g>`)
}
out.push('<text class="note" x="68" y="966">Width includes all armor panels at each height. All sections use the same scale.</text><path d="M1465 950v11m0-5.5h67M1532 950v11" stroke="#adbdcf" stroke-width="2"/><text class="tag" x="1448" y="963" text-anchor="end">50 MM</text></svg>')
write(resolve(dst,'Sections.svg'),out.join('\n'))
