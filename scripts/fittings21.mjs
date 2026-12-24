// Export the mechanical attachments in their real rest pose for the .blend turntable.
import {Scene, Color} from 'three'
import {createHero} from '../src/hero.js'
import {suits,finishes} from '../src/suits.js'
import {resolve} from 'node:path'
import {mkdirSync,writeFileSync} from 'node:fs'
const root=resolve(process.argv[2]||'artifacts/v21/hangar')
mkdirSync(root,{recursive:true})
const h=createHero(new Scene()),catalog=[]
for(let suit=0;suit<suits.length;suit++){
  const paint=finishes[suit].map((c,i)=>{
    const col=new Color(c)
    if(i===7||i===8)col.lerp(new Color(0xffffff),i===7?.06:.28).multiplyScalar(2.5)
    return col
  }),p=new Color(),gear=[]
  h.update(1,{suit,showcase:true,time:0})
  h.root.traverseVisible(node=>{
    if(!node.isMesh||node.userData.armorFitting||node.material.name!=='SteelGear'+suit)return
    const g=node.geometry.clone().applyMatrix4(node.matrixWorld)
    const {position,color}=g.attributes
    const finish=[]
    for(let i=0;i<g.index.count;i+=3){
      p.fromBufferAttribute(color,g.index.array[i])
      const ds=paint.map(c=>(p.r-c.r)**2+(p.g-c.g)**2+(p.b-c.b)**2)
      finish.push(ds.indexOf(Math.min(...ds)))
    }
    gear.push({points:Array.from(position.array,v=>+v.toFixed(6)),triangles:[...g.index.array],finish})
    g.dispose()
  })
  catalog.push({name:suits[suit].title,palette:finishes[suit].map(x=>x.toString(16).padStart(6,'0')),gear})
}
writeFileSync(resolve(root,'models.json'),JSON.stringify(catalog))
console.log('Outfits',catalog.map(e=>e.name+' '+e.gear.length).join(', '))
