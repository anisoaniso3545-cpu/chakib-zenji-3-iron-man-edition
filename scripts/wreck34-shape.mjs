// Regenerate contact support points whenever the Blender hull is rebuilt.
import {readUnit} from '../src/fleet33-loader.js'
import {writeFileSync} from 'node:fs'
const data=readUnit('capital',true),points=[]
for(let j=0;j<19;j++){
 const extreme=new Set()
 for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){
   if(!x&&!y&&!z)continue
   let winner=-1,max=-Infinity
   for(let i=0;i<data.pos.length;i+=3){
     if(data.part[i]!==j)continue
     const dot=x*data.pos[i]+y*data.pos[i+1]+z*data.pos[i+2]
     if(dot>max){winner=i;max=dot}
   }
   if(winner<0)throw new Error('Empty channel '+j)
   extreme.add(winner)
 }
 points.push([...extreme].flatMap(i=>[...data.pos.subarray(i,i+3)].map(v=>Math.round(v*100))))
}
writeFileSync(new URL('../src/wreck34-shape.js',import.meta.url),
 '// Blender capital support points in cm. Rebuild with node test/wreck34-shape.mjs\nexport const contact34=[\n '+points.map(p=>JSON.stringify(p)).join(',\n ')+'\n]\n')
