import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {createStats} from '../src/stats.js'

const near=(a,b)=>assert(Math.abs(a-b)<1e-6,`${a} vs ${b}`)
function browserStore(){
  return {
    data:null,writes:0,reads:0,
    getItem(){this.reads++;return this.data},
    setItem(key,v){assert.equal(key,'steel-man.stats.v1');this.writes++;this.data=v}
  }
}
function setup(storage=browserStore(),enabled=true){
  const pos={x:0,y:0,z:0},vel={speed:0,length(){return this.speed}}
  const postStats={fallen:0},wreckStats={total:0},buildings={area:0,collapses:0},bridgeStats={area:0}
  const encounter={kills:0,clears:0}
  let samples=0
  const actions={dead:false,incidents:{active:true,stats(){samples++;return encounter}}}
  const stats=createStats({pos,vel,city:{postStats,wreckStats,bridgeStats},actions,blocks:{stats:buildings},enabled,storage})
  return {stats,pos,vel,storage,actions,encounter,postStats,wreckStats,buildings,bridgeStats,get samples(){return samples}}
}

// Constant paths at different render rates. Pausing mid-flight must not
// break a record. Horizontal ground mileage ignores changes in floor height.
for(const fps of [20,30,60,120]){
  const {stats,pos,vel,storage,actions}=setup()
  assert(!stats.open)
  assert.equal(storage.writes,0)
  for(let i=0;i<fps;i++){
    pos.z+=6/fps;pos.x+=8/fps;pos.y=i%2?.02:0
    stats.update(1/fps,false,true)
  }
  pos.y=0;stats.anchor()
  vel.speed=50
  for(let i=0;i<fps*2;i++){
    pos.y+=30/fps;pos.z+=40/fps
    stats.update(1/fps,true,false)
    if(i===fps-1){stats.flush();stats.anchor()}
  }
  const moving=stats.read()
  near(moving.flight,100);near(moving.run,10);near(moving.longest,100)
  near(moving.altitude,65);near(moving.time,3);near(moving.speed,50)
  // Hover, teleport, unpowered drop, knockout and an anchored reset.
  vel.speed=167
  for(let i=0;i<fps;i++)stats.update(1/fps,true,false)
  pos.x+=650;stats.update(1/fps,true,false)
  pos.y-=1;stats.update(1/fps,false,false)
  actions.dead=true
  pos.z+=.25;stats.update(1/fps,false,true)
  actions.dead=false
  pos.x+=1;stats.anchor();stats.update(1/fps,false,true)
  const after=stats.read()
  near(after.run,10);near(after.flight,100);near(after.speed,50)
  near(after.time,4+3/fps)
  stats.flush()
  const reload=setup(storage)
  near(reload.stats.read().flight,0)
  near(reload.stats.read('total').flight,100)
  near(reload.stats.read('total').longest,100)
  reload.pos.x=1;reload.vel.speed=10;reload.stats.update(.1,true,false)
  reload.stats.flush();reload.stats.flush()
  near(reload.stats.read('total').flight,101)
  near(reload.stats.read('total').longest,100)
  near(reload.stats.read('total').speed,50)
  assert.equal(storage.writes,3)
}

// A city restore changes the underlying counters, not the pilot totals.
// Reopening the report should not credit the same outcome twice.
{
  const {stats,buildings,wreckStats,postStats,encounter,storage}=setup()
  buildings.area=123.5;buildings.collapses=2;wreckStats.total=5;postStats.fallen=4
  encounter.kills=3;encounter.clears=1
  const snap=stats.read()
  assert.deepEqual(stats.read(),snap)
  stats.flush();stats.flush();assert.equal(storage.writes,1)
  buildings.area=buildings.collapses=wreckStats.total=postStats.fallen=0
  encounter.kills=encounter.clears=0;stats.anchor()
  buildings.area=56.25;buildings.collapses=1;wreckStats.total=2;postStats.fallen=1
  encounter.kills=2;encounter.clears=1
  const s=stats.read()
  assert.equal(s.area,179.75);assert.equal(s.collapses,3)
  assert.equal(s.cars,7);assert.equal(s.lights,5)
  assert.equal(s.defeats,5);assert.equal(s.incidents,2)
  assert.deepEqual(stats.read('total'),s)
  stats.flush()
  assert.deepEqual(setup(storage).stats.read('total'),s)
}

// Deck and floor areas add independently. Resetting one cannot credit
// the other a second time.
{
  const {stats,buildings,bridgeStats}=setup()
  buildings.area=33;bridgeStats.area=41.5
  near(stats.read().area,74.5)
  bridgeStats.area=0;buildings.area+=5
  near(stats.read().area,79.5)
  bridgeStats.area=19;buildings.area=0
  near(stats.read().area,98.5)
  stats.flush()
  near(stats.read('total').area,98.5)
}

// No storage access during capture. Handle invalid older saves or denied
// writes without losing the live counters. A second tab adds its own deltas.
{
  const storage=browserStore()
  const capture=setup(storage,false)
  capture.stats.update(.1,false,true);capture.stats.flush();capture.stats.read('total')
  assert.equal(storage.writes+storage.reads,0)
  storage.data='{'
  const first=setup(storage)
  assert.equal(first.stats.read('total').flight,0)
  storage.data='{"speed":-5,"run":"hello","flight":1e309}'
  const second=setup(storage)
  assert.equal(second.stats.read('total').speed,0)
  assert.equal(second.stats.read('total').run,0)
  assert.equal(second.stats.read('total').flight,0)
  first.pos.x=.5;first.stats.update(.1,false,true);first.stats.flush()
  second.pos.x=1;second.stats.update(.1,false,true);second.stats.flush()
  near(first.stats.read('total').run,1.5)
  near(first.stats.read().run,.5)
  const denied=setup({getItem(){throw Error('Storage disabled')}})
  assert(!denied.stats.persistent)
  const locked=setup({getItem(){return '{"flight":10}'},setItem(){throw Error('Quota')}})
  locked.pos.x=1;locked.vel.speed=10;locked.stats.update(.1,true,false)
  locked.stats.flush();assert(!locked.stats.persistent)
  near(locked.stats.read().flight,1);near(locked.stats.read('total').flight,11)
}

// No polling of all patrol enemies every tick. Writes are batched.
{
  const log=setup()
  for(let i=0;i<30*120;i++)log.stats.update(1/120,false,true)
  log.stats.flush()
  assert(log.storage.writes<=3)
  assert(log.samples<=124)
  near(log.stats.read('total').time,30)
}

const html=readFileSync(new URL('../src/index.html',import.meta.url),'utf8')
const metrics=[...html.matchAll(/data-metric="(\w+)"/g)].map(m=>m[1]).sort()
assert.deepEqual(metrics,Object.keys(setup().stats.read()).sort())
for(const id of ['stats','statistics','statsClose','statsSession','statsTotal','statsStorage','distanceSplit']){
  assert.equal(html.split('id="'+id+'"').length,2)
}
console.log('STATS OK',metrics.length,'metrics, 20/30/60/120 Hz, reset, persistence, failed storage, capture isolation')
