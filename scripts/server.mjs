// Scripted players check lobby, PvP, respawn and co-op rules against the real server.
import {spawn} from 'node:child_process'
import {strict as assert} from 'node:assert'
import {WebSocket} from 'ws'
const PORT=4191,wait=ms=>new Promise(r=>setTimeout(r,ms))
const srv=spawn('node',['server/index.mjs'],{env:{...process.env,PORT},stdio:'ignore'})
await wait(2500)
function player(){
 const ws=new WebSocket('ws://127.0.0.1:'+PORT+'/ws'),p={log:[],send:m=>ws.send(JSON.stringify(m)),ws}
 ws.on('message',d=>{const m=JSON.parse(d);p.log.push(m);if(m.t==='joined')p.id=m.id;if(m.t==='room')p.room=m})
 p.last=t=>p.log.filter(m=>m.t===t).at(-1)
 return new Promise(r=>ws.on('open',()=>r(p)))
}
try{
 for(const mode of ['ffa','tdm','coop']){
  const list=[]
  const host=await player();list.push(host)
  host.send({t:'create',mode,name:'Host'});await wait(150)
  for(let i=1;i<5;i++){const p=await player();list.push(p);p.send({t:'join',code:host.room.code,name:'P'+i});await wait(100)}
  assert.equal(list[4].last('error').text,'Lobby is full (4 players)')
  const four=list.slice(0,4)
  four[1].send({t:'start'});await wait(100);assert(!four[1].last('start'),'only the host starts')
  host.send({t:'start'});await wait(150)
  for(const [i,p] of four.entries()){p.send({t:'enter'});await wait(60);p.send({t:'state',p:[i*10,110,300],a:[],action:'idle'})}
  await wait(2200) // spawn protection
  if(mode!=='coop'){
   const [a,b]=four,enemy=mode==='tdm'?four.find(p=>p!==a&&host.room.players.find(o=>o.id===p.id).team!==host.room.players.find(o=>o.id===a.id).team):b
   if(mode==='tdm'){
    const mate=four.find(p=>p!==a&&p!==enemy&&host.room.players.find(o=>o.id===p.id).team===host.room.players.find(o=>o.id===a.id).team)
    a.send({t:'hit',id:mate.id,dmg:60});await wait(150);assert(!mate.last('hp'),'no friendly fire')
   }
   const spawns=enemy.log.filter(m=>m.t==='spawn').length
   for(let i=0;i<2;i++){a.send({t:'hit',id:enemy.id,dmg:60});await wait(150)}
   assert.equal(enemy.last('hp').hp,0);assert(a.last('kill'))
   const died=Date.now()
   while(enemy.log.filter(m=>m.t==='spawn').length===spawns){await wait(50);assert(Date.now()-died<4000,'no respawn')}
   const took=Date.now()-died+150
   assert(took>2700&&took<3400,'respawn after '+took)
   console.log(mode,'ok: kill, score, respawn after',took,'ms',mode==='tdm'?host.room.score:'')
  }else{
   four[1].send({t:'hit',id:host.id,dmg:60});await wait(150);assert(!host.last('hp'),'no PvP in co-op')
   await wait(3000)
   const s=host.last('snap');assert(s.drones.length&&s.mission,'mission and drones')
   const id=s.drones[0].id
   for(let i=0;i<2;i++){host.send({t:'hit',id,dmg:60});await wait(150)}
   assert(!host.last('snap').drones.some(d=>d.id===id),'drone destroyed')
   console.log('coop ok:',s.mission.kind,'mission,',s.drones.length,'drones, drone destroyed')
  }
  for(const p of list)p.ws.close()
  await wait(200)
 }
}finally{srv.kill()}
