import {mountPin,tabs} from './sl/controls.js'
import {diagram} from './maneuvers.js'

// Match the actual active move, never raw keyboard events. A blocked move
// (altitude, busy pilot, cooldown) must not trigger practice feedback.
const moves=[
 ['loop','Vertical loop','U','In flight','Tap U in open air. The suit flies a full circle and levels out.', 'Start over the river below 500 m. Leave 65 m overhead. Slow to a hover for a smaller loop.','Tap U in open air. Allow 65 m overhead.'],
 ['roll','Barrel roll','A A / D D','In flight','Boost with Shift and turn left or right to roll automatically.', 'Steer with A or D, the arrows or the mouse. For a sideways dodge, double-tap A or D within 0.32 s, even from a hover.','Turn on boost, or double-tap A or D.'],
 ['screw','Corkscrew','A / D + V','In flight','Hold A and tap V to spin left. Hold D and tap V to spin right.', 'Leave 12 m clear on that side. This move shifts your flight path even from a hover.','Hold A or D, then tap V. Leave 12 m to the side.'],
 ['kick','Wall kick','Space','At a wall','Fly into a wall and tap Space on contact to kick away.', 'Let go of Space before contact if you are climbing. You have 0.32 s after impact. Steer away from the wall.','Fly at a wall. Tap Space as you hit it.'],
 ['flip','Front flip','V','Ground or air','Release the direction keys and tap V to flip forward.', 'On foot, the flip takes you into flight. In the air, holding A or D changes the move to a corkscrew.','Release movement keys and tap V.','Flip'],
 ['vault','Back vault','S + V','On foot','Stand on solid ground. Hold S and tap V to spring backward into a hover.', 'Leave room behind you. Wait for the boots to lift before steering. Try this on the launch deck.','On foot, hold S and tap V.'],
 ['reverse','Reversal','Z','In flight','Tap Z to turn 180° and fly back the way you came.', 'Reversal and air dash share a cooldown. Wait just over a second after pressing B.','Tap Z to turn back. Wait a second after a dash.'],
 ['skid','Skid landing','W + C','Low flight','Fly level along a clear road at 40 km/h or more. Hold W and C together.', 'Release both keys as the boots touch down. For a kneeling landing, descend from a hover instead.','Fly low at 40+ km/h. Hold W + C to touchdown.','Skid']
]
const pages=[null,
 [
  ['Movement',['W A S D','Move on foot or in the air.'],['Mouse / ↑ ↓ ← →','Steer and aim.'],['Space','Tap to lift off. Hold to climb.'],['C / Left Ctrl','Descend. Keep holding to land.'],['Shift','Sprint or boost. Turn on boost to roll.'],['F','Toggle flight. Cut the jets to free-fall.']],
  ['Flight techniques',['7','Visit Meridian above the clouds. Also available in the pause menu.'],['G','Northstar Pier. Y selects a ride at the gate. Enter boards or exits. Move the mouse to look around.'],['I / Home','Return to Aegis Tower. You can also land on the open apron.'],['W + Shift','Hold on the tower deck to lean forward and blast out of the tunnel.'],['Release','Let go of movement and boost to hover. At 140+ km/h, release all controls to brake.'],['Alt','Hold while steering at speed to drift. Release and boost out of the turn.'],['B','Air dash toward the reticle. Shares a cooldown with Z.'],['C','Hover 20 m above the road. Hold C without steering or firing to land on one knee.']]
 ],
 [
  ['Close combat',['Tab','Focus a target in City patrol.'],['J','Hold for three hits. Add W before the third for an uppercut.'],['J + S','Fly within 19 m of a visible enemy. Hold J. On hit two, hold S instead of W. Land the knee to flip back.'],['2 / RMB','Release J and S. Hold either attack through the flip to follow up.'],['K','Face your attacker. Hold to guard, or press just before impact to parry.'],['A / D + L','Hold a direction and tap L to dodge.'],['S + L','Roll backward on foot. Hold Space during the roll to launch.']],
  ['Suit abilities',['LMB / RMB','Left mouse fires palm pulses. Hold right mouse for twin beams.'],['1 / 2','Chest beam / shoulder salvo.'],['3 / 4','Hold 3 for fire jets. Tap 4 for Solar sweep. Keep Shift held to boost while firing.'],['5','Aegis field absorbs up to three attacks in 3.2 s. Each hit restores 20% boost.'],['6','Flux tether. Aim at a building within 155 m and hold to pull yourself in. Release to coast.'],['Q / X','Shock wave / fracture.'],['E','Dive slam in flight. Space cancels. Shares a 3.6 s cooldown with Q.'],['T','Face a car. Tap to lift, tap again to throw. Press E in flight to drop it.'],['Shift','In patrol, boost within 2 m of an enemy at 120+ km/h to ram.']]
 ],
 [
  ['Game',['H','Open this manual. Press H again to return.'],['Esc / P','Pause. Press P to resume. Esc closes this manual to the menu.'],['R','Return to the start or retry the encounter. Invasion restarts with a restored city.'],['M','Toggle game sound.'],['F3','Show FPS, frame time and drawing resolution.'],['N','Switch between daylight and sunset.'],['O','Weather · Auto, clear, cloudy, rain or mist.']],
  ['Hangar',['G','Click a suit to preview it on the platform. G or Esc returns to the menu.'],['← / →','Browse 27 suits in the hangar. Press Enter to equip.'],['1 – 9','Preview one of the first nine suits in the hangar.'],['Drag','Rotate the suit on the platform. Double-click in the main menu to inspect it.'],['Y','Replay the suit assembly.']],
  ['Armor',['Seraph','Long wings unfold in flight. Release boost to glide.'],['Barrage','LMB fires a burst orb. Hold RMB for rapid shoulder fire.'],['Vector','Coast above 115 km/h for faster recharge.'],['Bastion','Hard landings repel nearby cars and enemies.'],['Pulsar','Every third palm shot fires twice.'],['Manta','Hold W and release Shift to glide. Release W to brake.'],['Citadel','Reinforced arms deliver 35% stronger punches. Hold K to absorb most frontal damage.'],['Comet','Jump jets accelerate faster. On foot the heavier legs cut sprint speed by 25%.']]
 ]
]
const by=id=>document.getElementById(id)
const keys=text=>text.split(' ').map(k=>['/','+'].includes(k)?k:'<kbd>'+k+'</kbd>').join(' ')
export function makeManual({mode,pause,play,click,alive}){
 const dialog=by('guide'),list=by('trickList'),coach=by('coach'),ref=by('reference')
 let selected=0,pinned=-1,resume=false,lastMove='',pulse=0,message=''
 const pin=mountPin(by('pinMove').parentNode,{onChange:({pinned:on})=>{setPin(on?selected:-1);click()}})
 function setPin(index){
   pinned=index
   pulse=0
   message=''
   coach.hidden=index<0
   pin.setPinned(selected===index)
   coach.classList.remove('lit')
   coach.textContent=''
   if(index>=0){
     coach.innerHTML='<strong>'+moves[index][1]+'</strong><span></span><small><kbd>H</kbd> Manual</small>'
   }
 }
 function update(dt,move,air,onFoot){
   if(pinned<0)return
   const [id,title,,where,,,hint,match=title]=moves[pinned]
   const needFoot=id==='vault'&&!onFoot
   const needLift=!air&&where!=='Ground or air'&&id!=='vault'
   if(move===match&&move!==lastMove){
     pulse=1.6
     coach.classList.add('lit')
   }
   lastMove=move
   if(pulse>0){
     pulse=Math.max(0,pulse-dt)
     if(!pulse)coach.classList.remove('lit')
   }
   const next=pulse?'✓ '+title+' started':needFoot?'Hold C to land. Then hold S and tap V.':needLift?'Tap Space to lift off. '+hint:hint
   if(message!==next){coach.querySelector('span').textContent=next;message=next}
 }
 list.innerHTML=moves.map(([,title,code],i)=>'<button role="tab" id="trick'+i+'" aria-controls="trickDetail"><b>'+title+'</b><span>'+keys(code)+'</span></button>').join('')
 const group=tabs(list,i=>{choose(i);click()},true)
 const top=tabs(by('manualTabs'),i=>{show(i);click()})
 function choose(i){
   selected=i
   group.paint(i)
   const [id,title,,where,method,tip]=moves[i]
   by('trickDetail').setAttribute('aria-labelledby','trick'+i)
   by('plot').innerHTML=diagram(id)
   by('moveTitle').textContent=title
   by('where').textContent=where
   by('method').textContent=method
   by('tip').textContent=tip
   pin.setPinned(pinned===selected)
 }
 function show(i){
   top.paint(i)
   by('manualPage').setAttribute('aria-labelledby','manualTab'+i)
   by('stuntDeck').hidden=i!==0
   ref.hidden=i===0
   if(!i){choose(selected);return}
   by('plot').replaceChildren()
   ref.innerHTML=pages[i].map(([label,...rows])=>'<section><h3>'+label+'</h3>'+rows.map(([code,text])=>'<div><kbd>'+code+'</kbd><span>'+text+'</span></div>').join('')+'</section>').join('')
   if(i===3)ref.insertAdjacentHTML('beforeend','<section class="projectCredits"><h3>Credits</h3><span>Chakib Zenji 3 is a modified version of AEGIS by Mnilax &nbsp; <a href="https://github.com/Mnilax/aegis" rel="noopener noreferrer" target="_blank">github.com/Mnilax/aegis</a> &nbsp; <a href="https://x.com/mnilax" rel="noopener noreferrer" target="_blank">x.com/mnilax</a></span></section>')
   ref.scrollTop=0
 }
 function hide(){
   if(!dialog.open)return
   dialog.close()
   dialog.hidden=true
   by('plot').replaceChildren()
 }
 function dismiss(back=false){
   hide()
   if(back&&resume)play()
 }
 function open(){
   if(mode()==='boot')return
   if(dialog.open){dismiss(true);return}
   resume=mode()==='play'
   if(resume)pause()
   if(pinned>=0)selected=pinned
   dialog.hidden=false
   dialog.showModal()
   by('practice').disabled=!alive()
   by('practice').title=mode()==='home'?'Pin this move and practice at street level':'Pin this move and resume here'
   show(0)
   by('manualTab0').focus({preventScroll:true})
   dialog.querySelector('.sheet').scrollTop=0
 }
 by('practice').onclick=()=>{setPin(selected);hide();play(false,false,false,true)}
 by('help').onclick=open
 by('dismiss').onclick=()=>dismiss(true)
 dialog.addEventListener('cancel',e=>{e.preventDefault();dismiss()})
 dialog.addEventListener('click',e=>{if(e.target===dialog)dismiss()})
 return {open,hide,dismiss,update,get pinned(){return pinned>=0}}
}
