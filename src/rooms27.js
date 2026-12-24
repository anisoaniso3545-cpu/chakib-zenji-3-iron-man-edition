// One repeat per four metres. Reuse layer 7, keeping roof and facade
// sampling untouched. Canvas work is done at load, never during fracture.
export function roomPanel(g,index,rnd){
  const rand=rnd(7481+index*247),door=index<2
  function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
  function shade(x,y,w,h,a,b,across=false){
    const c=g.createLinearGradient(x,y,x+(across?w:0),y+(across?0:h))
    c.addColorStop(0,a);c.addColorStop(1,b);rect(x,y,w,h,c)
  }
  function frame(x,y,w,h,c){
    rect(x-4,y-4,w+8,h+9,'#171b24')
    rect(x,y,w,h,c)
    rect(x,y,w,2,'#efe6dbaa');rect(x,y,2,h,'#cad7df77')
    rect(x+w-3,y,3,h,'#141a22aa');rect(x,y+h-4,w,4,'#10151d')
    for(const i of [x+6,x+w-9])for(const j of [y+6,y+h-10])rect(i,j,3,3,'#151c25cc')
  }
  function grille(x,y,w,count){
    frame(x,y,w,14+count*6,'#697078')
    for(let i=0;i<count;i++)shade(x+7,y+7+6*i,w-14,6,'#0e1219','#83878b')
  }
  function crack(x,y,n){
    for(let j=0;j<n;j++){
      const tx=x+rand()*22-9,ty=y+rand()*14
      g.beginPath();g.moveTo(x,y);g.lineTo(tx,ty)
      g.strokeStyle='#28242a9b';g.lineWidth=.55+rand()*1.7;g.stroke()
      x=tx;y=ty
    }
  }
  g.save()
  const accent=index===1?'#ac6238':'#387287'
  shade(0,0,512,512,'#c8c0b3',index===1?'#978776':'#88939b')
  shade(0,0,512,109,'#101420fa','#10142000')
  rect(0,31,512,9,'#342f31');rect(0,39,512,3,'#cec3b7')
  for(let i=0;i<512;i+=128){
    rect(i,44,2,380,'#17192348');rect(i+2,44,1,351,'#e1ddc965')
    for(let j=58;j<360;j+=76)rect(i+7,j,2,3,'#29272577')
  }
  rect(0,356,512,156,'#454e56');rect(0,342,512,9,accent)
  rect(0,354,512,8,'#1c1e23');rect(0,354,512,2,'#cfc4b0')
  shade(0,408,512,104,'#17131900','#131417c9')
  rect(0,486,512,26,'#242529');rect(0,485,512,2,'#a6a199')
  for(let i=0;i<3;i++)crack(rand()*512,42,6+rand()*12)
  if(door){
    const x=index?252:104
    shade(x-20,176,208,336,'#17171b00','#17171baa',true)
    frame(x,176,172,334,'#56595d')
    rect(x+10,187,152,325,'#101015')
    shade(x+14,191,144,312,index?'#9c533b':'#507386',index?'#4b322d':'#293842')
    shade(x+14,191,144,24,'#131822db','#141a2400')
    frame(x+39,218,58,99,'#2d3842')
    shade(x+45,224,46,87,'#0c1824',index?'#ce9260':'#59748a')
    rect(x+46,242,43,3,'#bec9d345')
    for(let j=0;j<4;j++)rect(x+46,264+4*j,43,1,'#14172155')
    frame(x+133,350,13,39,'#9b9b95')
    rect(x+104,371,39,6,'#24272d')
    shade(x+104,366,39,6,'#fffae8','#525159')
    shade(x+17,462,138,39,'#96938e','#53555a')
    for(const j of [218,335,433])rect(x+10,j,5,21,'#b9b3a5')
    frame(x+44,129,84,29,'#253642')
    rect(x+49,134,6,16,accent)
    g.font='bold 15px sans-serif';g.fillStyle='#ffebcf'
    g.fillText(index?'STAIRS':'LOBBY',x+60,149)
    grille(index?60:317,111,113,6)
    frame(x+192,314,26,43,'#353a42')
    rect(x+196,321,18,4,'#ffc386')
  }else if(index===2){
    frame(37,131,438,175,'#50565e')
    for(let i=0;i<3;i++){
      const x=47+i*142
      shade(x,142,133,153,'#18202e','#596374')
      rect(x,142,133,4,'#ac9772')
      rect(x+26,162,5,112,'#343c47')
      for(let j=0;j<8;j++)shade(x,147+7*j,133,6,'#a4a4a0','#38424b')
      rect(x,256,133,39,'#1b2430');rect(x+62,234,43,31,'#151f29')
      rect(x+65,237,37,23,'#334252')
      shade(x,142,133,153,'#b9cddd25','#76869f00',true)
    }
    rect(28,306,456,7,'#c3baae');shade(28,313,456,15,'#151820aa','#14171d00')
  }else{
    grille(116,114,279,13)
    for(const x of [126,257]){
      frame(x,241,118,184,'#67737a')
      grille(x+18,261,82,5)
      rect(x+18,317,36,13,'#c79c4b');rect(x+22,322,24,3,'#29292d')
      rect(x+90,354,9,29,'#282e33')
    }
  }
  for(const x of [21,33]){
    shade(x,0,9,487,'#363a3c','#afaca4',true)
    for(let i=74;i<488;i+=144)rect(x-2,i,13,6,'#424145')
  }
  for(let j=0;j<600;j++){
    const x=rand()*512,y=rand()*512
    rect(x,y,rand()*3+1,rand()*2+1,'#29292e4d')
    if(j<56)shade(x,44,rand()*4+1,rand()*146,'#33262152','#33262100')
  }
  g.restore()
  const a=g.getImageData(0,0,512,512).data
  let seed=7463+index
  for(let i=0;i<a.length;i+=4){
    seed=Math.imul(seed,1664525)+1013904223|0
    const noise=(seed>>27)*.62
    a[i]+=noise;a[i+1]+=noise;a[i+2]+=noise
  }
  return a
}
