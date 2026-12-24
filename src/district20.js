import * as T from 'three'
import {model19,enabled19} from './assets19.js'

// The clock, train roundel and platform lettering share one decal atlas.
// Keep the glyphs legible when the sun moves behind the glazed roof.
function atlas(c){
  c.textAlign='center'
  c.textBaseline='middle'
  c.fillStyle='#102e32'
  c.fillRect(0,0,1024,1024)
  c.save()
  c.translate(0,768)
  c.fillStyle='#efe4c8'
  c.fillRect(0,0,622,256)
  c.fillStyle='#152332'
  c.fillRect(0,0,622,55)
  c.fillStyle='#fff9e6';c.font='bold 34px Arial'
  c.fillText('M    RAPID TRANSIT',223,29)
  c.fillStyle='#71a8bf'
  c.fillRect(327,55,50,201)
  c.lineWidth=11
  for(const [color,route] of [
    ['#ce3922',[[21,115],[162,115],[260,211],[602,211]]],
    ['#1469aa',[[74,239],[141,173],[266,173],[339,100],[596,100]]],
    ['#cf8017',[[28,210],[139,210],[266,84],[434,84],[589,231]]]
  ]){
    c.strokeStyle=color;c.beginPath()
    for(const [x,y] of route)c.lineTo(x,y)
    c.stroke()
    for(const [x,y] of route){
      c.fillStyle='#172134';c.beginPath();c.arc(x,y,11,0,Math.PI*2);c.fill()
      c.fillStyle='#fff';c.beginPath();c.arc(x,y,6,0,Math.PI*2);c.fill()
    }
  }
  c.restore()
  c.save()
  c.translate(256,256)
  c.fillStyle='#fff4d7'
  c.fillRect(-256,-256,512,512)
  c.fillStyle='#151c24'
  for(let i=0;i<60;i++){
    c.rotate(Math.PI/30)
    c.fillRect(i%5?-2:-5,-245,i%5?4:10,i%5?11:21)
  }
  c.font='bold 59px Georgia'
  for(let i=1;i<=12;i++){
    const a=i*Math.PI/6
    c.fillText(i,186*Math.sin(a),-186*Math.cos(a))
  }
  c.font='bold 27px Georgia'
  c.fillStyle='#8c551f'
  c.fillText('ZENJI 3',0,78)
  c.fillStyle='#101824'
  c.rotate(-Math.PI/3)
  c.fillRect(-11,-139,22,171)
  c.rotate(2*Math.PI/3)
  c.fillRect(-7,-185,14,216)
  c.beginPath();c.arc(0,0,24,0,Math.PI*2);c.fill()
  c.fillStyle='#d09343'
  c.beginPath();c.arc(0,0,16,0,Math.PI*2);c.fill()
  c.restore()
  c.fillStyle='#ffe2a1';c.font='900 294px Georgia'
  c.fillText('M',768,270)
  for(const s of [-1,1]) for(let i=0;i<3;i++)
    c.fillRect(768+s*148,168+39*i,s*(76-i*12),20)
  for(const [i,name] of ['RIVER  STREET','WEST  QUAY'].entries()){
    const y=576+i*128
    c.fillStyle='#ffe8b1'
    c.font='bold 72px Georgia'
    c.fillText(name,337,y,597)
    for(const [k,col] of ['#ad2b1d','#1767ac','#d28518'].entries()){
      const x=723+k*111
      c.fillStyle=col
      c.beginPath();c.arc(x,y,48,0,Math.PI*2);c.fill()
      c.fillStyle='white';c.font='bold 68px Arial'
      c.fillText((i?'4AS':'1AR')[k],x,y+3)
    }
  }
}

function geometry(name){
  const vertices=[], normals=[], tints=[], indices=[]
  for(const part of model19('district20')){
    if(part.name!==name)continue
    const base=vertices.length/3, a=part.geometry.attributes
    for(const n of a.position.array)vertices.push(n)
    for(const n of a.normal.array)normals.push(n)
    for(let i=0;i<a.position.count;i++)tints.push(part.color.r,part.color.g,part.color.b)
    for(const i of part.geometry.index.array)indices.push(i+base)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(tints,3))
  geo.setIndex(indices)
  geo.name='Meridian / '+name
  return geo
}

// Small round-faced decals use triangle fans. The transit bar is rectangular.
function decal(x,y,w,h,round){
  const geo=round?new T.CircleGeometry(.5,32):new T.PlaneGeometry()
  const a=geo.attributes.uv
  for(let i=0;i<a.count;i++)a.setXY(i,(x+a.getX(i)*w)/1024,1-(y+(1-a.getY(i))*h)/1024)
  return geo
}
function overlaps(point,radius){
  for(const box of this.hulls){
    const dx=Math.max(0,Math.abs(point.x-box.x)-box.w*.5)
    const dy=Math.max(0,Math.abs(point.y-box.y)-box.h*.5)
    const dz=Math.max(0,Math.abs(point.z-box.z)-box.d*.5)
    if(dx*dx+dy*dy+dz*dz<=radius*radius)return true
  }
  return false
}

export function district20({pool,put,object,texture,rot,shade}){
  if(!enabled19('district20'))return
  const paint=new T.MeshLambertMaterial({vertexColors:true})
  const letters=new T.MeshBasicMaterial({map:texture(1024,atlas),toneMapped:false})
  const platform=pool(geometry('Headhouse'),paint,true)
  const tower=pool(geometry('Horologium'),paint,true)
  const crane=pool(geometry('Lighterage'),paint,true)
  const trim=pool(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.36,metalness:.63}),true)
  const dial=pool(decal(0,0,512,512,true),letters)
  const subway=pool(decal(512,0,512,512,true),letters)
  const map=pool(decal(1,769,619,254),letters)
  const signs=[512,640].map(y=>pool(decal(0,y,1024,128),letters))
  // Each foundation owns the whole structure, its painted signs and its
  // contact shadow. A direct hit cannot leave a roof or clock face floating.
  function add(type,x,z,scale,w,h,d,offset=0){
    const o=object(x,h*scale/2,z+offset*scale,w*scale,h*scale,d*scale,'district')
    o.hulls=[]
    o.overlaps=overlaps
    put(type,o,x,0,z,scale,scale,scale,0xffffff)
    put(shade,o,x,.023,z,w*scale*1.72,1,(offset?9:d)*scale*1.64,0xffffff)
    function hull(dx,y,dz,width,height,depth){
      o.hulls.push({x:x+dx*scale,y:y*scale,z:z+dz*scale,w:width*scale,h:height*scale,d:depth*scale,id:o.id,owner:o})
    }
    function label(group,y,r,w,h,angle){
      put(group,o,x+Math.sin(angle)*r*scale,y*scale,z+Math.cos(angle)*r*scale,w*scale,h*scale,1,0xffffff,rot(0,angle,0))
    }
    return {hull,label,o}
  }

  for(const [x,z,id,s] of [[-20.1,269.8,0,1],[52,316.35,0,.865],[-122,126,1,1]]){
    const {hull,label}=add(platform,x,z,s,9.5,9.4,14.8)
    hull(0,2.07,0,8.7,4.14,12.85)
    hull(0,4.86,0,9.34,2.12,14.03)
    hull(0,6.53,0,7.77,1.58,13.4)
    hull(0,7.78,0,6.07,1.1,13.4)
    hull(0,8.7,0,3.98,1.21,13.35)
    for(const a of [-Math.PI/2,Math.PI/2])label(map,2.194,4.501,4.5,1.87,a)
    for(const a of [0,Math.PI]){
      label(subway,6.52,6.872,2.09,2.09,a)
      label(signs[id],4.51,7.003,8.59,.95,a)
    }
  }
  for(const [x,z,s] of [[-24.65,284.5,1],[16.29,313,.68],[-122,107,1]]){
    const {hull,label,o}=add(tower,x,z,s,4,16.9,4)
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2,dx=Math.sin(a),dz=Math.cos(a)
      for(const side of [-1,1]){
        put(trim,o,x+s*(dx*1.3+side*dz*.97),5.65*s,z+s*(dz*1.3-side*dx*.97),.082*s,6.6*s,.074*s,0xcca55e,rot(0,a,0))
        put(trim,o,x+s*(dx*1.91+side*dz*1.58),11.54*s,z+s*(dz*1.91-side*dx*1.58),.12*s,3.66*s,.11*s,0xd1ae69,rot(0,a,0))
      }
      for(const y of [9.58,13.43])put(trim,o,x+dx*1.92*s,y*s,z+dz*1.92*s,3.65*s,.127*s,.18*s,0xdfb66f,rot(0,a,0))
    }
    hull(0,.52,0,3.74,1.04,3.74)
    hull(0,1.72,0,3.09,1.49,3.09)
    hull(0,5.83,0,2.57,6.94,2.57)
    hull(0,11.45,0,3.8,4.4,3.8)
    hull(0,14.15,0,2.6,1.24,2.6)
    hull(0,15.42,0,1.15,1.62,1.15)
    hull(0,16.41,0,.26,.88,.26)
    for(let i=0;i<4;i++)label(dial,11.536,1.951,2.51,2.51,i*Math.PI/2)
  }
  // The waterfront cranes are anchored on the quay. Keep the centre under
  // the platform, approach road and river lane beneath the jib passable.
  for(const x of [-256,-160,-64,32,128]){
    const {hull}=add(crane,x,77,1,8.6,19.1,24,-6.2)
    for(const s of [-1,1])for(const t of [-1,1]){
      hull(s*3.25,1.91,t*2.83,1.37,3.82,1.67)
      hull(s*2.69,5.68,t*2.04,1.41,3.94,1.4)
    }
    hull(2.445,4.13,2.6,.96,8.24,.14)
    hull(0,8.87,0,6.6,2.89,5)
    hull(0,11.76,0,4.14,3.34,3.32)
    hull(0,10.65,3.85,4.57,2.41,3.97)
    hull(0,16.01,1.39,3,5.95,1.25)
    for(let i=0;i<5;i++)hull(0,11.41+1.35*i,-4.18-i*3,3.11-.27*i,2.46,3.07)
    hull(0,12.08,-17.63,1.03,11.69,.55)
    hull(0,6.11,-17.63,1.32,2.42,.84)
  }
}
