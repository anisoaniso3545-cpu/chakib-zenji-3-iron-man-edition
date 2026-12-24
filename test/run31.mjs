import {spawnSync} from 'node:child_process'
import {writeFileSync,mkdirSync} from 'node:fs'
const dir='test/v31'
mkdirSync(dir,{recursive:true})
const checks=process.argv.slice(2)
let bad=0
for(const check of checks){
 const [name,...args]=check.split(':')
 const t=spawnSync(process.execPath,['test/'+name+'.mjs',...args],{encoding:'utf8',timeout:160000,windowsHide:true,maxBuffer:12000000})
 writeFileSync(dir+'/'+name+'.log',t.stdout+'\n'+t.stderr+'\n'+(t.error||'')+'\nexit '+t.status+'\n')
 console.log(name,t.status)
 if(t.status!==0){bad++;console.log(t.stderr.slice(-460))}
}
process.exitCode=Number(!!bad)