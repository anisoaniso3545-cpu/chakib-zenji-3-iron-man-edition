// Projected paths for the flight manual. The amber line tracks the pilot's
// position. Short blue arcs show rotation in place, independent of travel.
const amber='#ffc358',ice='#93deff',white='#effbff',ink='#091727'
const group=(transform,body,opacity=1)=>`<g transform="${transform}" opacity="${opacity}">${body}</g>`
const line=(d,color=ice,width=1,opacity=1,dash='')=>
  `<path d="${d}" stroke="${color}" stroke-width="${width}" opacity="${opacity}"${dash?' stroke-dasharray="'+dash+'"':''}/>`
const area=(d,color,opacity=1)=>`<path d="${d}" fill="${color}" opacity="${opacity}"/>`
const dot=(x,y,r,color=ice,opacity=1)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" opacity="${opacity}"/>`
const pose=(x,y,a,s=1)=>`translate(${x} ${y}) rotate(${a}) scale(${s})`
const arrow=(x,y,a,color=amber,s=1)=>group(pose(x,y,a,s),area('M2 0 -12 -6 -9 0 -12 6Z',color))
const cross=(x,y)=>line(`M${x-4} ${y}h8m-4 -4v8`,ice,1,.46)
const origin=(x,y)=>dot(x,y,6,amber,.22)+dot(x,y,3.8,amber)+dot(x,y,1.8,ink)
const striae=(x,y,n,pitch=11)=>line(Array.from({length:n},(_,i)=>`M${x+i*pitch} ${y}l-6 6`).join(''),ice,1,.34)
const grid=line('M8 78H352 M180 8V148 M94 20V136 M266 20V136 M24 35H336 M24 121H336',ice,.7,.13,'2 5')+
  cross(14,14)+cross(346,14)+cross(14,142)+cross(346,142)

// Two projections of the same miniature armour. Rear view makes an axial
// roll legible even when the path is nearly horizontal.
const flyer=area('M-18 -3 -3 -4 3 -6 9 -5 11 -2 14 -4 18 -3 20 1 17 5 11 4 9 6 -7 8 -17 4Z',ink)+
  area('M-17 -2 -14 -3 -4 -3 3 -5 8 -4 10 -2 9 2 3 3 -4 0 -15 0Z',white)+
  area('M12 -1 15 -3 18 -1 18 2 15 4 12 3Z',white)+
  area('M9 2 8 5 -4 8 -6 6 3 4Z M0 1 -7 4 -16 4 -16 2 -8 1 -4 0Z',ice)+
  area('M-16 -2 -29 -1 -16 0Z M-17 2 -25 3 -17 4Z',ice)
const rear=area('M-19 2 -9 -6 -5 -6 -3 -10 3 -10 5 -6 9 -6 19 2 17 6 8 2 6 10 -6 10 -8 2 -17 6Z',ink)+
  area('M-17 2 -9 -5 -3 -5 0 -3 3 -5 9 -5 17 2 15 4 8 -1 5 0 4 5 -4 5 -5 0 -8 -1 -15 4Z',white)+
  dot(0,-6,3,white)+dot(-3,6,2.4,ice)+dot(3,6,2.4,ice)+dot(-16,3,1.8,ice)+dot(16,3,1.8,ice)
const ghost=(x,y,a,glyph=flyer,s=.88)=>group(pose(x,y,a,s),glyph,.77)
const ground=(x,y,w)=>area(`M${x} ${y}h${w}v8h-${w}Z`,ice,.06)+
  line(`M${x} ${y}h${w}`,ice,1.5,.67)+striae(x+8,y+1,Math.floor(w/11))
const spark=(x,y,a)=>group(pose(x,y,a),dot(0,0,13,amber,.19)+dot(0,0,4,white)+
  line('M-5 -3 -20 -10 M-3 -6 -7 -19 M-6 1 -27 4 M-4 5 -17 16 M-1 6 -4 12',amber,1.6)+
  dot(-23,-12,1.8,amber)+dot(-29,-4,1.2,white)+dot(-10,16,1.3,amber))
const spin=(x,y,scale=1)=>group(`translate(${x} ${y}) scale(${scale} ${Math.abs(scale)})`,
  line('M-37 -11A39 39 0 0 1 33 -21 M37 11A39 39 0 0 1 -33 21',ice,1.6,.89)+
  arrow(36,-14,64,ice,.87)+arrow(-36,14,-116,ice,.87))

const diagrams={
  roll:()=>({
    path:'M35 78H310',from:[35,78],to:[321,78,0],body:rear,turn:360,
    backdrop:line('M23 116H335 M23 40H335',ice,1,.23,'5 7')+
      spin(180,78,1.38)+cross(180,24)+cross(180,132),
    phases:ghost(63,78,0,rear)+ghost(121,78,90,rear)+ghost(180,78,180,rear)+
      ghost(239,78,270,rear)+ghost(291,78,360,rear)
  }),
  screw:()=>({
    // Oblique view of the adjacent lane. The dotted line is the pilot's
    // projection onto the original flight level, without the vertical arc.
    path:'M38 120C87 120 118 68 155 43S225 76 274 76H308',
    from:[38,120],to:[319,76,0],body:rear,turn:360,
    backdrop:line('M23 120H337 M23 76H337 M38 120C105 120 168 76 274 76',ice,1.25,.48,'5 6')+
      line('M155 43V103 M221 61V84 M95 99V115',ice,1,.6,'2 4')+
      area('M38 120C87 120 118 68 155 43S225 76 274 76C168 76 105 120 38 120Z',ice,.06)+
      line('M315 116V91',ice,1.2,.8)+arrow(315,86,-90,ice,.63),
    phases:ghost(60,117,0,rear)+ghost(113,81,90,rear)+ghost(173,36,180,rear)+
      ghost(231,66,270,rear)+ghost(278,76,0,rear)
  }),
  loop:()=>({
    path:'M29 129H180A51 51 0 1 0 180 27A51 51 0 1 0 180 129H313',
    from:[29,129],to:[324,129,0],
    backdrop:line('M111 78H249 M180 12V144',ice,1,.5,'3 4')+cross(180,78)+
      line('M189 78H222 M226 74V82',ice,1,.55),
    phases:ghost(79,129,0)+ghost(180,27,180)+ghost(276,129,0),
    marks:arrow(231,73,-90)+arrow(129,82,90)
  }),
  kick:()=>({
    path:'M37 121L280 89L112 30',from:[37,121],to:[102,26,-161],
    backdrop:area('M280 15H330V141H280Z',ice,.09)+line('M280 15V141 M330 15V141',ice,2,.75)+
      line('M297 16V140M314 16V140 M281 31H330M281 49H330M281 67H330M281 85H330M281 103H330M281 121H330',ice,1,.32)+
      area('M298 32H313V48H298Z M315 86H329V102H315Z M281 104H296V120H281Z',ice,.21)+
      line('M280 89H178',ice,1,.53,'3 5'),
    phases:ghost(97,113,-7)+ghost(176,52,-161),
    marks:arrow(196,100,-7,amber,.9)+spark(280,89,0)
  }),
  flip:()=>({
    path:'M37 113C94 113 113 66 180 66S255 113 309 113',
    from:[37,113],to:[320,113,0],turn:360,
    backdrop:line('M23 113H337',ice,1,.46,'5 6')+spin(180,66,1.25),
    phases:ghost(64,109,0)+ghost(122,79,90)+ghost(180,66,180)+ghost(237,81,270)+ghost(288,110,360)
  }),
  vault:()=>({
    path:'M292 118C255 100 207 37 151 37S86 52 51 52',from:[292,118],to:[40,52,180],turn:-360,
    backdrop:ground(194,126,139)+spin(206,72,-1.03)+
      line('M151 38V126H187',ice,1,.37,'3 5'),
    phases:ghost(280,111,-26)+ghost(238,79,-90)+ghost(182,42,-180)+ghost(131,38,-270)+ghost(83,49,-360)
  }),
  reverse:()=>({
    path:'M40 118H255A40 40 0 0 0 255 38H51',from:[40,118],to:[40,38,180],
    backdrop:line('M53 78H316 M255 18V138',ice,1,.4,'4 5')+cross(255,78)+
      line('M221 108A43 43 0 0 1 221 48',ice,1,.32,'3 5'),
    phases:ghost(114,118,0)+ghost(295,78,-90)+ghost(101,38,180),
    marks:arrow(205,118,0)+arrow(199,38,180)
  }),
  skid:()=>({
    path:'M38 31C111 31 146 115 207 115H306',from:[38,31],to:[317,115,0],
    backdrop:ground(29,120,305)+line('M225 114H294 M218 118H278 M196 118H222',amber,1.3,.52)+
      line('M71 31H242 M218 109V32',ice,1,.36,'4 6')+
      line('M59 19H22 M47 24H30 M273 89H241 M273 95H221',ice,1.4,.53),
    phases:ghost(81,40,22)+ghost(143,83,37)+ghost(272,103,-63,flyer,.85),
    marks:spark(202,117,36),
    tilt:'0;30;36;10;-63;-63',timing:'0;.16;.42;.54;.63;1',
    height:'0 0;0 0;0 -12;0 -12'
  })
}

export function diagram(id){
  if(!Object.hasOwn(diagrams,id))return ''
  const {path,from,to,phases,marks='',backdrop,body=flyer,turn,tilt,timing,height}=diagrams[id]()
  const still=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const motion=still?'':`<g>
    <animateMotion path="${path}" dur="3.2s" rotate="${turn||tilt?0:'auto'}" repeatCount="indefinite"/>
    <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.04;.95;1" dur="3.2s" repeatCount="indefinite"/>
    <g>${height?`<animateTransform attributeName="transform" type="translate" values="${height}" keyTimes="0;.54;.63;1" dur="3.2s" repeatCount="indefinite"/>`:''}
    <g>${turn||tilt?`<animateTransform attributeName="transform" type="rotate" values="${tilt||'0;0;'+turn+';'+turn}" keyTimes="${timing||'0;.08;.92;1'}" dur="3.2s" repeatCount="indefinite"/>`:''}
      ${dot(0,0,15,ice,.15)}${body}
    </g></g></g>`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" style="width:100%;height:100%;fill:none;stroke:none" viewBox="0 0 360 156" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${grid}${backdrop}${line(path,amber,7,.1)}${line(path,amber,2.3)}${origin(...from)}${arrow(...to)}${marks}<g opacity="${still?1:.32}">${phases}</g>${motion}</svg>`
}
