// Bake the long 32 kHz motor loops without constructing an AudioContext or
// touching the output device. The regular decoder remains the fallback.
import {renderMotor} from './motors30.js'
const sink={createBuffer:(_,length)=>{const a=new Float32Array(length);return {getChannelData:()=>a}}}
for(const key of ['compressor','pressureHull','ignition','current','reactor','induction','recoil','clutch']){
 const data=renderMotor(sink,key).getChannelData(0)
 postMessage({key,data},[data.buffer])
}
close()
