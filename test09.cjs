'use strict'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
const files=require('./runtime-files.json')
function stage(tmp){
 const root=path.join(tmp,'独立导览')
 fs.mkdirSync(root)
 for(const file of files)fs.copyFileSync(path.join(__dirname,file),path.join(root,file))
 return root
}
function python(){
 if(process.env.APP_PY)return process.env.APP_PY
 try{return execFileSync('py',['-3','-c','import sys;print(sys.executable)'],{encoding:'utf8',windowsHide:true,env:{...process.env,PYTHONUTF8:'1'}}).trim()}catch{return 'python'}
}
async function verify({browser,base,env,tmp,cwd,check,shot,question,errors}){
 const source=files.filter(n=>!n.endsWith('.json')).map(n=>fs.readFileSync(path.join(cwd,n),'utf8')).join('\n')
 check('发布副本仅含运行文件，无跨题入口和依赖',files,fs.readdirSync(cwd).length===files.length&&!/8611|saig-hub|codex-runtimes|hub-start|saig-collaboration/i.test(source))
 const cmd=(file,settings=env)=>execFileSync('cmd.exe',['/d','/c',file],{env:settings,cwd,windowsHide:true,encoding:'utf8',timeout:12000})
 check('独立工作台启动入口',true,cmd('账号与协作.cmd').includes(base+'/#desk'))
 assert.throws(()=>cmd('启动.cmd',{...env,APP_DATA:path.join(tmp,'other-data')}))
 check('不同数据目录不误复用已有服务',true,!fs.existsSync(path.join(tmp,'other-data')))
 const codes=[]
 for(const file of ['data/guide.key','review.key','store.db','settings.py','index.html','style.css'])codes.push((await fetch(base+'/'+file)).status)
 check('静态路由不提供私有文件或旧页面',codes,codes.every(c=>c>=400))
 const endpoints=[]
 for(const w of [1280,390,320]){
  const tab=await browser.newPage({viewport:{width:w,height:w===1280?720:812},hasTouch:w<500,colorScheme:'light'})
  tab.on('pageerror',e=>errors.push(e.message))
  tab.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(base+'/'))endpoints.push(new URL(r.url()).origin)})
  tab.setDefaultTimeout(10000)
  await tab.goto(base)
  await tab.waitForSelector('#answer a')
  const colors=[]
  for(const theme of ['light','dark']){
   await tab.emulateMedia({colorScheme:theme})
   await tab.selectOption('#lang','zh')
   await tab.waitForFunction(()=>spoken==='zh'&&!inFlight)
   await tab.waitForTimeout(180)
   const label=theme+' '+w
   const body=await tab.evaluate(()=>getComputedStyle(document.body).backgroundColor)
   colors.push(body)
   check('系统颜色 '+label,body,body===(theme==='dark'?'rgb(12, 23, 23)':'rgb(243, 242, 236)'))
   if(!await tab.isVisible('#mapPane'))await tab.click('#mapView')
   await tab.waitForSelector('[data-pin="F"]')
   await tab.focus('#mapCanvas');await tab.keyboard.press('ArrowLeft');await tab.keyboard.press('Enter')
   await tab.waitForSelector('#nearby button')
   await tab.click('#clearGeo')
   await tab.evaluate(()=>window.scrollTo(0,0))
   if(theme==='dark')await shot('地图-'+w+'-'+theme,tab)
   if(w===1280){
    await tab.focus('[data-pin="F"]');await tab.keyboard.press('Enter')
   }else await tab.tap('[data-pin="F"]')
   await tab.waitForFunction(()=>id==='F'&&!inFlight&&$('answer').innerText.includes('1865'))
   if(w===1280)assert(await tab.evaluate(()=>document.activeElement.dataset.pin==='F'))
   await tab.fill('#q','   ');await tab.press('#q','Enter')
   await tab.waitForSelector('#qError:not(:empty)')
   const invalid=await tab.evaluate(()=>document.activeElement===$('q')&&$('q').getAttribute('aria-invalid')==='true')
   if(theme==='dark'&&w===320)await shot('输入纠错-'+w+'-'+theme,tab)
   const d=await question('什么时候建成',tab)
   check('键盘或触控选楼、纠错与追问 '+label,d.text,invalid&&d.id==='F'&&d.text.includes('1865')&&await tab.innerText('#qError')==='')
   await tab.evaluate(()=>window.scrollTo(0,0))
   await tab.locator('#play').press('Enter');await tab.waitForFunction(()=>player?.currentTime>.12,null,{timeout:24000})
   await tab.locator('#play').press('Enter')
   await tab.waitForFunction(()=>playback==='paused')
   const state=await tab.evaluate(()=>{
    const targets=['play','mic','stop','find','q','next','lang','navigate','answer','mapView','locate']
    const bad=targets.filter(key=>{
      const el=$(key),r=el.getBoundingClientRect()
      const h=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)
      return r.left<0||r.right>innerWidth+1||r.width<1||r.height<1||(r.bottom<=innerHeight&&r.top>=0&&h!==el&&!el.contains(h))
    })
    return {bad,width:innerWidth,scrollWidth:document.documentElement.scrollWidth,paused:player.paused}
   })
   check('主界面无遮挡 '+label,state,!state.bad.length&&state.paused&&state.width>=state.scrollWidth-1)
   await shot('讲解-'+w+'-'+theme,tab)
   await tab.press('#stop','Enter');await tab.selectOption('#lang','en')
   await tab.waitForFunction(()=>spoken==='en'&&$('answer').textContent.includes('1865'))
   await tab.press('#refs summary','Enter')
   check('英语和证据 '+label,await tab.innerText('#sources'),await tab.isVisible('#sources a')&&await tab.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
   await tab.press('#next','Enter')
   await tab.waitForFunction(()=>id==='40'&&result.lang==='en')
   await tab.fill('#q','Where is it?');await tab.press('#q','Enter')
   await tab.waitForFunction(()=>$('answer').innerText.includes('10–12 Qingdao')&&result.topics[0]==='where')
   await tab.reload();await tab.waitForSelector('#answer a')
   check('刷新恢复建筑语言 '+label,await tab.innerText('#name'),await tab.evaluate(()=>id==='40'&&spoken==='en'&&!$('q').value))
  }
  assert.notEqual(...colors)
  await tab.goto(base+'/?site=B#desk')
  await tab.waitForSelector('#key')
  await tab.fill('#key',fs.readFileSync(path.join(tmp,'guide.key'),'ascii'))
  await tab.press('#key','Enter');await tab.waitForSelector('#ticket')
  const dialog=await tab.evaluate(()=>[$('desk').clientWidth,$('desk').scrollWidth,$('key').value.length])
  check('深色独立工作台 '+w,dialog,dialog[0]+1>=dialog[1]&&dialog[2]===0)
  await tab.screenshot({path:'截图/09-工作台-'+w+'-dark.png'})
  await tab.press('#closeDesk','Escape')
  await tab.waitForSelector('#desk',{state:'hidden'})
  await tab.close()
 }
 check('主流程无外站网络请求',endpoints,!endpoints.length)
}
module.exports={stage,python,verify}
if(require.main===module)require('./test08.cjs')

