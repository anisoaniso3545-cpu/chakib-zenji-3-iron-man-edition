import * as T from 'three'

// One 50-texel row per guest: 14 affine joint transforms, seven fabric
// colours and the current accessories. The wheel, chairs and train supply
// the moving coordinate frames. This rig never overrides a ride's roll.
const JOINTS=14,PALETTE=JOINTS*3,COLS=PALETTE+8,ROW=COLS*4
const {cos,sin,PI,min,max,sqrt}=Math,TAU=PI*2
const linen=0xfff5e1,ink=0x172638,gold=0xffbc32
const SKIN=0,COAT=1,HAIR=2,PANTS=3,TRIM=4,SHOE=5,SHORT=6,FIXED=7
const skin=[0xb96c49,0xad6344,0xe5a77a,0x854d37,0xf5c899,0xd18c66,0xecac84,0x653f33]
const hair=[0x4b2f26,0x312530,0x9a5837,0x241d24,0x45261a,0x312226,0xc08652,0x251c21]
// Coordinated outerwear, trim and trousers, with park navy reserved for staff.
const fabrics=[
  [0xd64237,0xffcf61,0x294050],[0x2765ac,0xe8c999,0x213341],[0x368072,0xe6d764,0xf0cd91],
  [0xf8ab31,0xb04741,0x213653],[0xf0c7a6,0x732f5a,0x642743],[0x594a8f,0xf7a38b,0x24364e],
  [0x2093b3,0xfcf1dc,0x2d3f51],[0x7d3148,0xffc16b,0x30374c],[0x285485,0xe64542,0x87623c],
  [0x52854a,0xefe9b6,0x303748],[0xd76078,0xffe6c6,0x414271],[0x127c7c,0xffb246,0x192f4a],
  [0xd8cdaa,0xc13734,0x325779],[0x252f44,0x5baadd,0x637b88],[0x1e6875,0xffbc32,0x122637]
]
const hash=n=>((n=Math.imul(n^(n>>>16),0x7feb352d)),(n=Math.imul(n^(n>>>15),0x846ca68b)),(n^(n>>>16))>>>0)
const clamp=v=>min(1,max(0,v)),mix=(a,b,t)=>a+(b-a)*t
function guestData(row) {
  const h=hash(row+719)
  const size=.953+.093*((h&255)/255)
  return {size,phase:TAU*((h>>>8)&1023)/1024,width:.918+.163*((h>>>18)&31)/31,
    hair:h%5,glasses:(h>>>5)%7===0?1:0,shirt:fabrics[(h>>>10)%(fabrics.length-1)],
    skin:skin[h>>>29],tone:hair[(h>>>24)&7],short:(h>>>4)%4===1,
    look:(h>>>17)%5,bias:h&32?1:-1}
}

// Rounded, tapered sections match the street figures. Vertex tint adds
// contact shade beneath collars, shirt hems and the underside of shoes.
function model(level){
  const high=level===0,mid=level===1,far=level===2
  const p=[],normal=[],rgb=[],meta=[],ix=[],colour=new T.Color()
  // change is applied in the author's +Z forward space before normals form.
  function part(geometry,j,dye,tint=0xffffff,feature=0){
    const start=p.length/3,attr=geometry.attributes
    for(let i=0;i<attr.position.count;i++){
      p.push(attr.position.getX(i),attr.position.getY(i),attr.position.getZ(i))
      normal.push(attr.normal.getX(i),attr.normal.getY(i),attr.normal.getZ(i))
      colour.set(tint)
      colour.multiplyScalar(attr.shade?.getX(i)??1).toArray(rgb,rgb.length)
      meta.push(j,dye,feature)
    }
    for(const n of geometry.index.array)ix.push(start+n)
  }
  function round(j,dye,n,rings,tint=0xffffff,feature=0,change){
    const pos=[],faces=[],shade=[]
    for(let k=0;k<rings.length;k++){
      const [y,rx,rz,z=0]=rings[k]
      for(let i=0;i<n;i++){
        const a=TAU*(i+.5)/n,u=cos(a),v=sin(a)
        pos.push(rx*u,y+(change?change(k,u,v):0),z+rz*v)
        shade.push(k===0?.62:k===1&&rings.length>3?.81:1)
        if(k){
          const a=(k-1)*n+i,b=(k-1)*n+(i+1)%n
          faces.push(a,a+n,b,b,a+n,b+n)
        }
      }
    }
    const l=n*(rings.length-1)
    for(let i=1;i<n-1;i++)faces.push(0,i,i+1,l,l+i+1,l+i)
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('shade',new T.Float32BufferAttribute(shade,1))
    g.setIndex(faces);g.computeVertexNormals()
    part(g,j,dye,tint,feature)
  }
  function box(j,dye,x,y,z,w,h,d,tint=0xffffff,feature=0,tilt=0,twist=0,yaw=0){
    part(new T.BoxGeometry(w,h,d).rotateX(tilt).rotateZ(twist).rotateY(yaw).translate(x,y,z),j,dye,tint,feature)
  }
  function bulb(j,dye,x,y,z,rx,ry,rz,tint=0xffffff,feature=0,n=7){
    part(new T.SphereGeometry(1,n,4).scale(rx,ry,rz).translate(x,y,z),j,dye,tint,feature)
  }
  const n=high?10:mid?7:4
  round(0,COAT,n,high?[
    [-.079,.177,.129],[-.068,.194,.146],[.062,.178,.133],[.205,.162,.11,.008],
    [.33,.184,.131,.017],[.416,.204,.123,.009],[.473,.185,.109],[.515,.071,.061,.019]
  ]:[[-.074,.184,.125],[.394,.209,.132,.007],[.518,.103,.08,.019]])
  round(1,SKIN,high?12:n,high?[
    [-.132,.038,.045,.045],[-.109,.066,.081,.021],[-.048,.091,.092,.017],
    [.009,.097,.106,.007],[.061,.093,.106,.003],[.106,.072,.089],[.128,.045,.056]
  ]:far?[[-.131,.109,.115,.008],[.06,.124,.135,.007]]:[[-.129,.071,.082,.026],[-.022,.101,.105,.011],[.087,.098,.116]])
  round(1,HAIR,n,high?[
    [-.049,.101,.115,.001],[.043,.114,.125,-.002],[.098,.097,.108,-.005],[.138,.064,.071,-.004],[.149,.035,.038]
  ]:[[.019,.118,.123,-.01],[.14,.093,.097,-.008]],0xffffff,0,high?(k,u,v)=>k<2?max(0,v)*(.097-.02*k+.025*u)+min(0,v)*.042:0:null)
  if(!far){
    round(0,SKIN,n,[[.47,.062,.059,.013],[.59,.055,.048,.017]])
    round(0,TRIM,n,[[.477,.121,.096,.008],[.517,.097,.083,.013]])
    round(0,TRIM,n,[[-.063,.198,.151],[-.031,.197,.15]])
    // Bob, ponytail, peaked cap and a woollen hat have distinct outlines.
    bulb(1,HAIR,0,-.077,-.078,.11,.153,.083,0xffffff,3)
    bulb(1,HAIR,0,.056,-.125,.071,.081,.076,0xffffff,4)
    bulb(1,HAIR,0,-.084,-.139,.053,.148,.053,0xffffff,4)
    round(1,TRIM,n,[[.061,.122,.13,.003],[.114,.121,.135],[.154,.083,.086],[.17,.052,.053]],0xffffff,2)
    box(1,TRIM,0,.063,.133,.167,.015,.118,0xffffff,2,.099)
    round(1,TRIM,n,[[.024,.124,.132],[.097,.126,.132],[.17,.063,.071]],0xffffff,5)
    bulb(1,TRIM,0,.173,-.018,.039,.037,.039,0xffffff,5)
    box(0,TRIM,-.082,.331,.143,.078,.055,.011)
    box(0,FIXED,-.083,.326,.151,.052,.028,.009,linen)
    // A brass lapel badge and park pass, on an enamel neck strap.
    box(0,FIXED,0,.237,.154,.086,.117,.012,ink,7)
    box(0,FIXED,0,.239,.162,.073,.105,.007,linen,7)
    box(0,FIXED,0,.264,.17,.055,.03,.004,gold,7)
    for(const s of [-1,1])box(0,FIXED,s*.047,.392,.136,.013,.222,.014,gold,7,-.154,-s*.345)
  }
  if(high){
    // Expressions, inset eyes, highlighted glasses, cap patch and a folded hood.
    bulb(1,SKIN,0,-.032,.109,.018,.028,.022)
    box(1,FIXED,0,-.077,.106,.038,.006,.007,0x783c39)
    bulb(1,FIXED,0,-.078,.105,.027,.02,.009,0x59202b,8)
    box(1,FIXED,0,.009,.124,.065,.008,.009,ink,6)
    box(1,FIXED,0,.105,.133,.062,.033,.011,linen,2,-.33)
    box(1,FIXED,0,.105,.14,.026,.021,.005,0xef5442,2,-.33)
    round(1,TRIM,n,[[.013,.129,.135],[.058,.131,.137]],0xffe4c7,5)
    bulb(0,TRIM,0,.435,-.107,.159,.12,.099,0xffffff,1)
    box(0,FIXED,0,.336,.146,.008,.215,.01,ink,1,-.029)
    box(0,FIXED,0,.138,.134,.008,.215,.01,ink,1,.1)
    // Double stripes and canvas satchels distinguish guests in the crowd.
    round(0,TRIM,n,[[.228,.17,.13,.011],[.266,.177,.135,.013]],0xffffff,3)
    round(0,TRIM,n,[[.178,.17,.129,.01],[.199,.17,.129,.011]],0xffffff,3)
    box(0,PANTS,-.02,.285,.138,.037,.507,.015,0xffffff,4,-.01,-.52)
    bulb(0,TRIM,-.132,.108,.127,.106,.094,.069,0xffffff,4)
    box(0,FIXED,-.129,.118,.197,.13,.013,.013,ink,4)
    box(0,FIXED,-.079,.108,.202,.017,.031,.009,gold,4)
    box(0,FIXED,.091,.33,.15,.046,.069,.012,gold,7)
    box(0,FIXED,.091,.331,.158,.018,.044,.008,ink,7)
    box(0,FIXED,0,.282,-.135,.19,.065,.01,linen,7)
    for(let i=0;i<5;i++)box(0,FIXED,(i-2)*.034,.283,-.142,.022,.038,.005,ink,7)
    for(const s of [-1,1]){
      bulb(1,SKIN,s*.093,-.012,.003,.021,.036,.022)
      box(1,FIXED,s*.04,-.003,.105,.032,.012,.006,0xffeee6,0,0,0,s*.29)
      box(1,FIXED,s*.038,-.003,.11,.015,.013,.005,0x311d1c,0,0,0,s*.29)
      box(1,FIXED,s*.04,.003,.109,.036,.004,.003,0x341e22,0,0,s*.047,s*.29)
      box(1,FIXED,s*.021,-.074,.104,.017,.005,.006,0x783c39,0,0,s*.39,s*.33)
      bulb(1,FIXED,s*.099,-.041,.016,.01,.014,.01,gold,3)
      bulb(1,FIXED,s*.099,-.041,.016,.01,.014,.01,gold,4)
      box(1,HAIR,s*.042,.02,.104,.043,.007,.01,0xffffff,0,0,-.107*s,s*.27)
      bulb(1,FIXED,s*.046,.003,.107,.045,.03,.016,0x19263d,6)
      box(1,FIXED,s*.044,.014,.124,.027,.004,.006,0x86c8dc,6,0,.18)
      box(0,TRIM,s*.084,.147,.122,.064,.007,.011,0xffffff,1,0,s*.28,s*.27)
      box(0,FIXED,s*.043,.406,.149,.007,.145,.007,linen,1,-.17,s*.059)
    }
  }
  for(const s of [0,1]){
    const limbN=high?7:mid?5:3
    function limb(j,channel,len,r,d){
      round(j,channel,limbN,high?[
        [-len-r*.4,r*.5,d*.49],[-len+r*.16,r*.8,d*.86],
        [-len*.44,r*.917,d*.94],[-len*.15,r,d],[r*.31,r*.91,d*.92],[r*.77,r*.53,d*.55]
      ]:[[-len-r*.24,r*.858,d*.86],[r*.46,r*1.11,d*1.06]])
    }
    limb(2+s,COAT,.295,.073,.077)
    limb(4+s,SHORT,.246,.059,.058)
    limb(6+s,PANTS,.449,.081,.098)
    limb(8+s,PANTS,.449,.074,.081)
    if(high){
      round(10+s,SHOE,8,[[-.087,.059,.138,.046],[-.061,.064,.144,.045],[-.03,.061,.139,.043],[.008,.054,.106,.014],[.056,.046,.069,-.01]])
      round(10+s,FIXED,8,[[-.087,.061,.14,.046],[-.065,.065,.147,.045]],linen)
      box(10+s,TRIM,0,.005,.073,.078,.013,.042,0xffffff,0,.29)
      round(2+s,TRIM,8,[[-.235,.07,.073],[-.208,.071,.074]])
      bulb(12+s,SKIN,0,-.052,0,.041,.086,.052)
      bulb(12+s,SKIN,s?.031:-.031,-.047,.032,.019,.045,.024)
      round(12+s,FIXED,7,[[-.015,.046,.048],[.008,.047,.048]],gold)
    }else{
      box(10+s,SHOE,0,-.036,.051,.126,.117,.263)
      if(!far)box(12+s,SKIN,0,-.049,0,.089,.133,.096)
    }
  }
  if(!far){
    // The operator's scanner and a guest's yellow coupon follow opposite hands.
    box(12,FIXED,0,-.165,0,.144,.171,.011,gold,9)
    box(12,FIXED,0,-.2,.001,.147,.049,.015,ink,9)
    box(12,FIXED,0,-.136,0,.126,.028,.015,linen,9)
    box(13,FIXED,0,-.139,.012,.091,.139,.066,ink,7)
    box(13,FIXED,0,-.16,.049,.082,.08,.01,0x44e7c1,7)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.setAttribute('jointDye',new T.Uint8BufferAttribute(meta,3))
  g.setIndex(ix)
  return g
}

function costume(texture){
  const mat=new T.MeshLambertMaterial({vertexColors:true})
  mat.name='Northstar • passenger wardrobe'
  mat.onBeforeCompile=shader=>{
    shader.uniforms.guests={value:texture}
    shader.vertexShader=`
      uniform highp sampler2D guests;
      attribute vec3 jointDye;
      attribute float passenger;
      vec4 guestRow(int col){
        return texelFetch(guests,ivec2(col,int(passenger)),0);
      }
    `+shader.vertexShader
      .replace('#include <color_vertex>',`
        int joint=3*int(jointDye.x);
        vec4 rowA=guestRow(joint),rowB=guestRow(joint+1),rowC=guestRow(joint+2);
        mat3 basis=transpose(mat3(rowA.xyz,rowB.xyz,rowC.xyz));
        int dye=int(jointDye.y);
        vec4 guestFlags=guestRow(${COLS-1});
        vec3 fabric=dye==7?vec3(1.):guestRow(${PALETTE}+dye).rgb;
        vColor=vec4(color*fabric,1.);
      `)
      .replace('#include <beginnormal_vertex>',`
        vec3 objectNormal=basis*normal;
      `)
      .replace('#include <begin_vertex>',`
        float feature=jointDye.z;
        float onBody=1.;
        if(feature>0.){
          onBody = feature<5.5 ? float(guestFlags.x==feature) :
            feature==6. ? guestFlags.y : feature==7. ? guestFlags.z :
            feature==8. ? guestFlags.w : guestRow(${PALETTE}).a;
        }
        vec3 transformed=basis*(position*onBody)+vec3(rowA.w,rowB.w,rowC.w);
      `)
  }
  return mat
}

function skeleton(){
  // All live transforms share this scratch space, including during queue
  // transitions. Three affine rows are consumed per rigid vertex group.
  const trunk=new T.Matrix4(),local=new T.Matrix4(),tmp=new T.Matrix4(),e=new T.Euler()
  const tint=new T.Color()
  function joint(parent,x,y,z,rx=0,ry=0,rz=0){
    local.makeRotationFromEuler(e.set(rx,ry,rz,'YXZ')).setPosition(x,y,z)
    return parent?tmp.multiplyMatrices(parent,local):local
  }
  function save(buffer,k,m){
    const a=m.elements
    for(let i=0;i<3;i++){
      buffer[k++]=a[i];buffer[k++]=a[4+i];buffer[k++]=a[8+i];buffer[k++]=a[12+i]
    }
  }
  function swatch(buf,i,hex,a=0){
    tint.setHex(hex)
    buf[i]=tint.r;buf[i+1]=tint.g;buf[i+2]=tint.b;buf[i+3]=a
  }
  function wardrobe(b,r,look,staff){
    const f=staff?fabrics[fabrics.length-1]:look.shirt
    const base=r+PALETTE*4
    swatch(b,base,look.skin);swatch(b,base+4,f[0]);swatch(b,base+8,look.tone)
    swatch(b,base+12,f[2]);swatch(b,base+16,f[1])
    swatch(b,base+20,staff?ink:look.bias>0?f[0]:ink)
    swatch(b,base+24,look.short&&!staff?look.skin:f[0])
    b[base+28]=staff?2:look.hair+1;b[base+29]=look.glasses;b[base+30]=+staff
  }
  function pose(b,r,guest,look,t){
    const seated=guest.seat||0,walk=(1-seated)*(guest.walk||0),cycle=guest.step||0
    const still=(1-walk)*(1-seated),panic=guest.panic||0,cheer=(guest.cheer||0)*seated
    const phase=look.phase,sway=sin(phase+t*1.52),breath=sin(phase*3+t*2.35)
    const staff=!!guest.staff
    const ticket=clamp(guest.ticket??(staff?.35+.32*breath:0))*(1-panic)
    const idle=still*(1-ticket)*(1-panic)
    const wave=look.look===1&&!staff?clamp((sin(t*1.17+phase)-.42)*2.1)*idle:0
    const inspect=look.look===2&&!staff?clamp((sin(t*.93+phase)-.35)*1.95)*idle:0
    const gesture=look.look===3&&!staff?clamp((sin(t*1.39+phase)-.18)*1.61)*idle:0
    const footWeight=sin(cycle)*walk
    const hip=mix(.963-.043*walk+.022*footWeight*footWeight-.137*panic,.102,seated)
    const side=.017*footWeight+.012*sway*idle
    const forward=.135*walk+.31*panic+.139*ticket+.02*breath-.048*seated-.108*cheer
    const turn=.128*footWeight+.083*sway*idle+.18*look.bias*gesture+.106*breath*cheer
    const bank=-.022*footWeight+.016*sway*idle+.053*sway*cheer
    const shift=.02*ticket-.026*seated
    trunk.copy(joint(null,side,hip,shift,forward,turn,bank))
    save(b,r,trunk)
    // The gaze usually leads the head turn, with a downward check of the
    // scanner or wristband and upward chin motion at the crest.
    const gaze=.22*sin(.68*t+phase)+.127*sway+.29*look.bias*gesture
    const pitch=-.66*forward+.059*breath+.49*ticket+.42*inspect-.19*wave-.31*cheer+.17*panic
    save(b,r+12,joint(trunk,0,.667,.027,pitch,gaze*(1-.82*ticket),.07*sway))
    b[r+PALETTE*4+3]=staff?0:clamp((ticket-.03)*3)
    b[r+ROW-1]=clamp((cheer-.21)*1.88)
    for(let j=0;j<2;j++){
      const s=2*j-1
      // Solve each leg with a planted stance foot, then blend the ankle
      // toward a hanging position before solving for the seated knee.
      const phase01=((cycle/TAU+j*.5)%1+1)%1,swing=max(0,(phase01-.514)/.486)
      const lift=sin(PI*swing)
      const step=phase01<.514?.257-phase01:-.257*cos(swing*PI)-.042*sin(TAU*swing)
      const free=guest.ride==='swings'||guest.ride==='orbit'
      const pendulum=free?.123*sin(phase+2.17*t+j*.71):0
      const ankleY=mix(.088+lift*lift*walk*.139,-.381+.068*pendulum,seated)
      const ankleZ=step*1.31*walk+seated*(.445+pendulum)
      const dz=ankleZ-shift,dy=hip-ankleY
      const length2=dy*dy+dz*dz
      const rise=sqrt(max(0,.449*.449/length2-.25))
      const kneeY=(hip+ankleY)*.5+dz*rise,kneeZ=(shift+ankleZ)*.5+dy*rise
      const x=s*(.084+seated*.014)
      save(b,r+(6+j)*12,joint(null,x+side,hip,shift,Math.atan2(shift-kneeZ,hip-kneeY)))
      save(b,r+(8+j)*12,joint(null,x,kneeY,kneeZ,Math.atan2(kneeZ-ankleZ,kneeY-ankleY)))
      save(b,r+(10+j)*12,joint(null,x,ankleY,ankleZ,lift*walk*.4+seated*(free?.36:.083),s*.072))

      // Arms use absolute pitch and abduction in the upper-body frame.
      // Guests present a ticket in their right hand. Staff reach with the
      // left so the folded pass and scanner remain visible at the gate.
      let upper=s*.49*cos(cycle)*walk-.15*walk-.063+.056*breath
      let lower=upper+.33+.46*walk
      let open=.112+.035*sway,cross=.023
      upper=mix(upper,.388,seated);lower=mix(lower,1.16,seated)
      open=mix(open,.067,seated);cross=mix(cross,-.23,seated)
      const greeting=s<0?wave:0
      const armOut=s===look.bias?gesture:0
      const wrist=s>0?inspect:0
      const extend=s===(staff?1:-1)?ticket:0
      upper=mix(upper,1.49+.12*sway,greeting)
      lower=mix(lower,2.77+.07*sway,greeting)
      cross=mix(cross,.36*sin(phase+t*9.46),greeting)
      open+=.21*greeting
      upper=mix(upper,.74+.21*breath,armOut)
      lower=mix(lower,1.84+.25*sway,armOut)
      cross-=.28*armOut
      upper=mix(upper,.81,wrist);lower=mix(lower,2.29,wrist);cross-=.76*wrist
      upper=mix(upper,staff?.72:1.04,extend)
      lower=mix(lower,staff?1.66:1.73,extend)
      cross=mix(cross,-.37,extend)
      const excitement=cheer*(look.look===2&&s<0?.36:1)
      upper=mix(upper,2.59+.24*sin(t*4.83+phase+j),excitement)
      lower=mix(lower,3.01+.095*breath,excitement)
      open=mix(open,.296+.059*sway,excitement)
      cross=mix(cross,.201*breath,excitement)
      upper=mix(upper,1.12+.4*s,panic)
      lower=mix(lower,3.07+.24*s,panic)
      open+=.25*panic;cross-=.67*panic
      const sx=s*.193,sy=.414,ua=.295*cos(open),fa=.246*cos(cross)
      const x1=sx+s*.295*sin(open),y1=sy-ua*cos(upper),z1=ua*sin(upper)
      const x2=x1+s*.246*sin(cross),y2=y1-fa*cos(lower),z2=z1+fa*sin(lower)
      save(b,r+(2+j)*12,joint(trunk,sx,sy,0,-upper,0,s*open))
      save(b,r+(4+j)*12,joint(trunk,x1,y1,z1,-lower,0,s*cross))
      save(b,r+(12+j)*12,joint(trunk,x2,y2,z2,-lower+.13*extend,0,s*cross))
    }
  }
  return {wardrobe,pose}
}

function shadeMaterial(){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 uv0;
      void main(){
        uv0=uv;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 uv0;
      void main(){
        float falloff=1.-smoothstep(0.,.51,length(uv0-vec2(.5)));
        gl_FragColor=vec4(.019,.011,.036,.51*falloff);
      }`
  })
}
export function guestRenderer(parent,capacity=256){
  const root=new T.Group()
  root.name='Northstar • guests';parent.add(root)
  const data=new Float32Array(ROW*capacity)
  const poses=new T.DataTexture(data,COLS,capacity,T.RGBAFormat,T.FloatType)
  poses.name='Northstar • joints';poses.needsUpdate=true
  const material=costume(poses)
  function batch(g,mat,name,rows){
    const mesh=new T.InstancedMesh(g,mat,capacity)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    if(rows){
      const ids=new T.InstancedBufferAttribute(new Float32Array(capacity),1)
      ids.setUsage(T.DynamicDrawUsage)
      g.setAttribute('passenger',ids)
    }
    mesh.count=0;mesh.visible=false
    mesh.name=name;mesh.receiveShadow=rows;mesh.frustumCulled=false
    root.add(mesh)
    return mesh
  }
  const sets=[batch(model(0),material,'Faces and outfits',true),
    batch(model(1),material,'Midway guests',true),batch(model(2),material,'Distant guests',true)]
  const contact=batch(new T.PlaneGeometry().rotateX(-PI*.5),shadeMaterial(),'Queue shadows',false)
  const per=sets.map(m=>m.geometry.index.count/3)
  const stats={visible:0,close:0,mid:0,far:0,seated:0,staff:0,draws:0,triangles:0}
  const look=Array.from({length:256},(_,i)=>guestData(i))
  const rig=skeleton(),basis=new T.Matrix4(),shadow=new T.Matrix4(),scale=new T.Vector3(),left=new T.Vector3()
  const records=Array.from({length:capacity},()=>({actor:null,d2:0}))
  const list=[],byRange=(a,b)=>a.d2-b.d2
  function dirty(attr,count){
    attr.clearUpdateRanges()
    attr.addUpdateRange(0,attr.itemSize*count)
    attr.needsUpdate=true
  }
  function draw(guests,viewer,time){
    stats.visible=stats.close=stats.mid=stats.far=stats.seated=stats.staff=stats.draws=stats.triangles=0
    for(const mesh of root.children){mesh.count=0;mesh.visible=false}
    list.length=0
    for(const actor of guests){
      const d2=viewer.distanceToSquared(actor.position)
      if(d2>=218*218)continue
      const item=records[list.length]
      item.actor=actor;item.d2=d2;list.push(item)
      if(list.length===capacity)break
    }
    if(!list.length)return
    list.sort(byRange)
    // Reserve enough triangles for a far proxy for every visible guest
    // before distributing the rest by distance. No one drops out in a line.
    let remaining=155000-(per[2]+2)*list.length
    for(let i=0;i<list.length;i++){
      const {actor,d2}=list[i],style=look[actor.id&255],r=i*ROW
      const {position,up,forward,right}=actor
      const seat=actor.seat||0,staff=!!actor.staff
      rig.wardrobe(data,r,style,staff)
      rig.pose(data,r,actor,style,time)
      const full=d2<25*25&&sets[0].count<32
      const tier=full&&per[0]-per[2]<=remaining?0:d2<70*70&&per[1]-per[2]<=remaining?1:2
      remaining-=per[tier]-per[2]
      left.copy(right).negate()
      basis.makeBasis(left,up,forward).setPosition(position)
      if(seat<.17&&d2<90*90){
        shadow.copy(basis).scale(scale.set(.947,1,1.243))
        shadow.elements[13]+=.024
        contact.setMatrixAt(contact.count++,shadow)
      }
      const m=sets[tier],index=m.count++
      const size=mix(style.size,1,seat*.81)
      basis.scale(scale.set(size*style.width,size,size))
      m.setMatrixAt(index,basis)
      m.geometry.attributes.passenger.setX(index,i)
      if(seat>=.5)stats.seated++
      if(staff)stats.staff++
    }
    poses.needsUpdate=true
    for(const m of root.children){
      if(!m.count)continue
      m.visible=true
      dirty(m.instanceMatrix,m.count)
      if(m!==contact)dirty(m.geometry.attributes.passenger,m.count)
      stats.triangles+=m.geometry.index.count*m.count/3
      stats.draws++
    }
    stats.visible=list.length;stats.close=sets[0].count;stats.mid=sets[1].count;stats.far=sets[2].count
  }
  return {draw,get stats(){return stats}}
}
