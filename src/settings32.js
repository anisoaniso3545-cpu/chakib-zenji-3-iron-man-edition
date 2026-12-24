import {padGuide32} from './gamepad32.js'
const key='aegis.settings.32'
const levels=['low','medium','high','ultra']
const presetValues={
 low:   [60,0,0,0,0,false,false],
 medium:[75,1,0,1,1,false,true],
 high:  [90,2,2,1,2,true,true],
 ultra: [100,3,4,2,2,true,true]
}
const fields=['resolution','shadows','aa','reflections','clouds','occlusion','bloom']
function defaults(preset){
 return {preset,...Object.fromEntries(fields.map((n,i)=>[n,presetValues[preset][i]]))}
}
const fresh=()=>({
 video:{...defaults('ultra'),adaptive:true,meter:false},
 audio:{master:1,ambience:1,flight:1,effects:1,ui:1,muted:false},
 controls:{sensitivity:1,deadzone:.16,invertY:false,enabled:true}
})
const by=id=>document.getElementById(id)
const audioRows=[['master','Master volume','All in-game audio'],['ambience','Ambience','Wind, water and rides'],['flight','Flight','Turbines, boost and tricks'],['effects','Effects','Attacks, debris and impacts'],['ui','Interface','Menus and suit assembly']]
const cap=s=>s[0].toUpperCase()+s.slice(1)
const selectOptions={
 resolution:[[100,'100%'],[90,'90%'],[75,'75%'],[60,'60%'],[50,'50%']],
 shadows:[[3,'Ultra'],[2,'High'],[1,'Low'],[0,'Off']],
 aa:[[4,'4× MSAA'],[2,'2× MSAA'],[0,'Off']],
 reflections:[[2,'Full'],[1,'Reduced'],[0,'Sky only']],
 clouds:[[2,'Full'],[1,'Reduced'],[0,'Off']]
}
export function readOptions(){
 const s=fresh()
 if(globalThis.matchMedia?.('(pointer:coarse)').matches)Object.assign(s.video,defaults('medium'))
 try{
  const d=JSON.parse(localStorage.getItem(key))
  if(!d)return s
  for(const group in s)for(const id in s[group]){
    const v=d[group]?.[id]
    if(typeof v!==typeof s[group][id])continue
    if(id==='preset'){if(levels.includes(v))s.video.preset=v;continue}
    if(Object.hasOwn(selectOptions,id)&&!selectOptions[id].some(([n])=>v===n))continue
    if(typeof v==='number'&&!Number.isFinite(v))continue
    if(group==='audio'&&typeof v==='number'&&(v<0||v>1))continue
    if(id==='deadzone'&&(v<.04||v>.35)||id==='sensitivity'&&(v<.3||v>2.5))continue
    s[group][id]=v
  }
 }catch{}
 return s
}
const ico=id=>'<svg aria-hidden="true"><use href="#i-'+id+'"/></svg>'
const check=(id,title,sub='')=>'<label class="s-row"><span>'+title+(sub?'<small>'+sub+'</small>':'')+'</span><input id="opt-'+id+'" type="checkbox" role="switch"></label>'
const range=(id,title,sub,min=0,max=100,step=1)=>'<label class="s-row s-track"><span>'+title+'<small>'+sub+'</small></span><input type="range" min="'+min+'" max="'+max+'" step="'+step+'" id="opt-'+id+'"><output for="opt-'+id+'"></output></label>'
const select=(id,title)=>'<label class="s-row"><span>'+title+'</span><select id="opt-'+id+'">'+selectOptions[id].map(([n,txt])=>'<option value="'+n+'">'+txt+'</option>').join('')+'</select></label>'
const tabs={video:'Graphics',audio:'Audio',controls:'Controller'}
const icons={video:'M3 4h18v13H3zM8 21h8M12 17v4M7 13l3-3 2 2 5-5',audio:'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q7 7 0 14',controls:'M7 6h10c3 0 4 4 5 10 0 4-3 4-5 1l-2-2H9l-2 2c-2 3-5 3-5-1C3 10 4 6 7 6zM6 11h4m-2-2v4m7-1h.1m2-2h.1'}
export function makeOptions({model,sound,graphics,muted,meter,before}){
 const dlg=by('settings32')
 let tab='video',pad='',family='xbox',origin
 const video=()=>model.video
 const choose=p=>{if(levels.includes(p)){Object.assign(video(),defaults(p));sync();applyVideo();persist()}}
 dlg.innerHTML=`
 <div class="s-shell">
  <div class="s-top"><div>${ico('wing')}<h2 id="s-title">Settings</h2></div>
    <button id="closeSettings" title="Close [Esc]" aria-label="Close settings">${ico('x')}</button>
  </div>
  <div class="s-tabs" role="tablist" aria-label="Settings">
   ${Object.keys(tabs).map(t=>'<button id="s-tab-'+t+'" role="tab" aria-controls="s-'+t+'" data-tab="'+t+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[t]+'"/></svg>'+tabs[t]+'</button>').join('')}
  </div>
  <section id="s-video" role="tabpanel" aria-labelledby="s-tab-video">
    <div class="s-kicker">Quality preset <span id="s-size"></span></div>
    <div class="s-presets">${levels.map((p,i)=>'<button data-preset="'+p+'"><i style="--level:'+(i+1)+'"></i>'+cap(p)+'</button>').join('')}</div>
    <div class="s-pairs">
     ${select('resolution','Render scale')}${select('shadows','Shadows')}
     ${select('aa','Anti-aliasing')}${select('reflections','Reflections')}
     ${select('clouds','Cloud detail')}${check('occlusion','Contact shadows')}
     ${check('bloom','Bloom')}${check('meter','FPS counter')}
    </div>
    ${check('adaptive','Adaptive resolution','Lower render scale during sustained frame drops.')}
  </section>
  <section id="s-audio" role="tabpanel" aria-labelledby="s-tab-audio" hidden>
    ${audioRows.map(a=>range(...a)).join('')}
    ${check('muted','Mute all','Keep your individual levels.')}
  </section>
  <section id="s-controls" role="tabpanel" aria-labelledby="s-tab-controls" hidden>
    <div class="s-pairs">${check('enabled','Controller input')}${check('invertY','Invert look Y')}</div>
    ${range('sensitivity','Look sensitivity','Right stick',30,250,5)}
    ${range('deadzone','Stick dead zone','Increase if the camera drifts',4,35)}
    <div class="s-kicker">Button guide <span id="s-pad"></span></div>
    <div id="s-layout"><button data-family="xbox">Xbox</button><button data-family="ps">PlayStation</button></div>
    <dl id="s-guide"></dl>
  </section>
  <div class="s-bottom"><button id="s-reset">${ico('restore')}Reset tab</button><small id="s-save">Saved on this device</small><button id="s-done">Done</button></div>
 </div>`
 function persist(){
  try{localStorage.setItem(key,JSON.stringify(model));by('s-save').textContent='Saved on this device'}
  catch{by('s-save').textContent='Session only'}
 }
 function applyVideo(){
  graphics(video())
  const canvas=by('game')
  by('s-size').textContent=canvas.width+' × '+canvas.height
  meter(video().meter)
 }
 function guide(){
  by('s-pad').textContent=pad||'Press a button to connect'
  dlg.querySelectorAll('[data-family]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.family===family)))
  by('s-guide').innerHTML=padGuide32(family,pad).map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')
 }
 function sync(){
  for(const group in model)for(const id in model[group]){
   const el=by('opt-'+id)
   if(!el)continue
   const v=model[group][id]
   if(el.type==='range'){
    el.value=Math.round(v*100)
    el.nextElementSibling.textContent=el.value+'%'
    el.style.setProperty('--pct',(el.value-el.min)/(el.max-el.min)*100+'%')
   }else if(el.type==='checkbox')el.checked=v
   else el.value=v
  }
  dlg.querySelectorAll('[data-preset]').forEach(b=>{
   const d=defaults(b.dataset.preset)
   b.setAttribute('aria-pressed',String(Object.keys(d).every(k=>video()[k]===d[k])))
  })
 }
 function setTab(t){
  tab=t
  for(const name in tabs){
   const b=by('s-tab-'+name),p=by('s-'+name)
   b.setAttribute('aria-selected',String(name===tab))
   p.hidden=name!==tab
   if(!p.hidden)p.scrollTop=0
  }
 }
 function applyAudio(){
  const {muted:off,...mix}=model.audio
  sound.setMix(mix);sound.setMuted(off);muted(!off)
 }
 function saveMute(value){
  model.audio.muted=value
  sync();persist()
 }
 function open(e){
  if(dlg.open)return
  origin=e?.currentTarget||by('settingsOpen')
  before();sound.init();sound.click();sync();guide();setTab(tab)
  by('s-size').textContent=by('game').width+' × '+by('game').height
  dlg.showModal();by('s-tab-'+tab).focus({preventScroll:true})
 }
 function close(){if(dlg.open){dlg.close();sound.click();if(origin?.offsetWidth)origin.focus({preventScroll:true})}}
 for(const id of ['settingsOpen','pauseSettings'])by(id).onclick=open
 by('s-done').onclick=by('closeSettings').onclick=close
 by('s-reset').onclick=()=>{
  Object.assign(model[tab],fresh()[tab])
  if(tab==='audio')applyAudio()
  if(tab==='video')applyVideo()
  sync();persist();sound.click()
 }
 dlg.addEventListener('cancel',e=>{e.preventDefault();close()})
 dlg.addEventListener('click',e=>{
  if(e.target===dlg){close();return}
  const b=e.target.closest('button')
  if(!b)return
  if(b.dataset.tab){setTab(b.dataset.tab);sound.click()}
  if(b.dataset.preset){choose(b.dataset.preset);sound.click()}
  if(b.dataset.family){family=b.dataset.family;guide();sound.click()}
 })
 dlg.addEventListener('input',e=>{
   const el=e.target,id=el.id.slice(4)
   if(!Object.hasOwn(model[tab],id))return
   const val=el.type==='checkbox'?el.checked:el.type==='range'?+el.value/100:+el.value
   model[tab][id]=val
   if(tab==='audio')applyAudio()
   if(tab==='video')applyVideo()
   sync();persist()
 })
 dlg.addEventListener('change',()=>sound.click())
 dlg.addEventListener('keydown',e=>{
  if(e.target.matches('[role=tab]')&&['ArrowLeft','ArrowRight'].includes(e.code)){
   e.preventDefault()
   const t=Object.keys(tabs)
   setTab(t[(t.indexOf(tab)+(e.code==='ArrowRight'?1:t.length-1))%t.length])
   by('s-tab-'+tab).focus()
  }
 })
 applyAudio();sync();setTab(tab);guide()
 return {get:()=>model,preset:choose,open,close,get visible(){return dlg.open},saveMute,saveMeter:value=>{model.video.meter=value;persist()},
  connection(name,type){pad=name;family=type==='ps'?'ps':'xbox';guide()}}
}