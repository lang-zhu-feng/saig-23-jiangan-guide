'use strict'
let places=[], id='', result=null, request=null, serial=0, player=null, rev=0, listening=null
let inFlight, retryAction, spoken='zh', visited=new Set(), playback='ready', pendingVoice
const english=()=>spoken==='en'
const tr=(z,e)=>english()?e:z
const nameOf=b=>b[tr('cn','en')]
const at=k=>places.find(b=>b.id===k)
const number=n=>String(n).padStart(2,'0')
const storage='walk23.v2'
const topic={
 more:['再讲一点','Tell me more'],intro:['讲讲历史','Tell me its story'],where:['地址在哪','Where is it?'],finish:['何时建成','When was it completed?'],
 start:['哪年动工','When did construction begin?'],shape:['外观特点','What does it look like?'],
 owner:['谁建造的','Who built it?'],use:['当年做什么','What was it used for?'],year:['名录年代','Listed year'],
 protect:['保护身份','Heritage status'],door:['木门怎么修复的','How was the wooden door repaired?'],
 rooms:['最初有几套公寓','How many apartments?'],wings:['大小巴公','Two wings'],trees:['院里的树木','Courtyard trees'],
 detail:['工业细节','Industrial detail'],boundary:['保护范围','Protected area']
}
const promptFor=t=>topic[t][english()?1:0]
function problem(message,action){
  txt('warning',message);txt('retry',tr('重试','Retry'));retryAction=action;$('trouble').hidden=false
}
$('retry').onclick=()=>{ $('trouble').hidden=true;retryAction?.() }
async function local(path,body,signal=AbortSignal.timeout(12000)){
  const r=await fetch('/'+path,{method:'POST',headers:{'Content-Type':'application/json','X-App':'23'},body:JSON.stringify(body),signal})
  if(!r.ok)throw Error('Service unavailable')
  return path==='voice'?r.blob():r.json()
}
function setPlay(state,msg=''){
  playback=state
  txt('play',({ready:tr('▶ 听讲解','▶ Listen'),loading:tr('生成中…','Loading…'),playing:tr('Ⅱ 暂停','Ⅱ Pause'),
    paused:tr('▶ 继续','▶ Resume'),ended:tr('↻ 重播','↻ Replay'),failed:tr('↻ 重试播放','↻ Retry')})[state])
  $('play').disabled=!result?.rows.length||state==='loading'
  $('stop').disabled=!player&&!pendingVoice
  txt('audio',msg)
}
function stopAudio(){
  rev++
  pendingVoice?.abort();pendingVoice=null
  if(player){
    player.pause();URL.revokeObjectURL(player.src);player=null
  }
  $('timeline').hidden=true;$('seek').oninput=null
  setPlay('ready')
}
function failed(v){
  if(v!==rev)return
  stopAudio()
  setPlay('failed',tr('未能播放。检查音量、音频输出和系统语音包，点“重试播放”或阅读下方文字。','Audio unavailable. Check volume, output and the installed voice. Retry or read below.'))
}
async function play(){
  if(!result?.rows.length||inFlight)return
  cancelMic()
  let v=rev
  try{
    if(!player||player.ended){
      stopAudio();v=rev
      pendingVoice=new AbortController()
      setPlay('loading',tr('正在合成本机语音…','Preparing local audio…'))
      const blob=await local('voice',request,AbortSignal.any([pendingVoice.signal,AbortSignal.timeout(23000)]))
      if(v!==rev)return
      pendingVoice=null
      const sound=player=new Audio(URL.createObjectURL(blob))
      const stamp=n=>Math.floor(n/60)+':'+number(Math.floor(n%60))
      const show=()=>{
        if(v!==rev||!Number.isFinite(sound.duration))return
        $('timeline').hidden=false;$('seek').max=sound.duration;$('seek').value=sound.currentTime
        txt('clock',stamp(sound.currentTime)+' / '+stamp(sound.duration))
      }
      sound.ontimeupdate=sound.onloadedmetadata=show
      sound.onerror=()=>failed(v)
      sound.onended=()=>{if(v===rev)setPlay('ended',tr('播放完毕，可重播或切换下一处。','Finished. Replay or go to the next stop.'))}
      $('seek').oninput=e=>{if(v===rev)sound.currentTime=Number(e.target.value)}
    }else if(!player.paused){
      player.pause();setPlay('paused',tr('已暂停，可拖动进度或继续。','Paused. Seek or resume.'));return
    }
    const sound=player
    await sound.play()
    if(v===rev&&!sound.paused)setPlay('playing',tr('正在播放 · ','Playing · ')+nameOf(at(id)))
  }catch{failed(v)}
}
$('play').onclick=play
$('stop').onclick=()=>{stopAudio();txt('audio',tr('已停止播放','Stopped'))}
function micInfo(s='',fallback=false){
  txt('micState',s);$('typeInstead').hidden=!fallback
  txt('typeInstead',tr('改用键盘 ↓','Type instead ↓'))
  txt('mic',listening?tr('取消录音','Cancel'):tr('语音提问','Voice'))
}
function cancelMic(){
  const m=listening;listening=null
  if(m){clearTimeout(m.timer);try{m.abort()}catch{}}
  micInfo()
}
async function mic(){
  if(listening){cancelMic();micInfo(tr('已取消录音。','Cancelled.'),true);return}
  const Mic=window.SpeechRecognition||window.webkitSpeechRecognition
  const unsupported=()=>micInfo(tr('此浏览器缺少本机识别或对应语言包。可直接打字，听讲解不需要麦克风。','On-device recognition or language pack unavailable. Type a question. Listening needs no microphone.'),true)
  const turn=serial
  try{
    const permission=await navigator.permissions.query({name:'microphone'})
    if(turn!==serial||listening)return
    if(permission.state==='denied'){
      micInfo(tr('麦克风未授权。请在地址栏的网站设置中允许麦克风后重新提问，或改用键盘。','Microphone blocked. Allow it in site settings and try again, or type.'),true)
      return
    }
  }catch{}
  if(turn!==serial||listening)return
  if(!Mic||!('processLocally' in Mic.prototype)){unsupported();return}
  if(!confirm(tr('仅在浏览器本机识别，不保存录音。允许本次使用麦克风提问吗？','Use the microphone for on-device recognition? No recording is saved.'))){
    micInfo(tr('已取消。可以打字或重新提问。','Cancelled. Type or try again.'),true);return
  }
  stopAudio()
  try{
    const m=listening=new Mic()
    m.lang=tr('zh-CN','en-US');m.processLocally=true
    if(!m.processLocally){cancelMic();unsupported();return}
    const end=(message)=>{if(m!==listening)return;cancelMic();micInfo(message,true)}
    m.onstart=()=>{if(m===listening)micInfo(tr('正在聆听，请说一个问题。','Listening for one question…'))}
    m.onerror=e=>{
      if(m!==listening)return
      if(e.error==='language-not-supported'){cancelMic();unsupported();return}
      end(['not-allowed','service-not-allowed'].includes(e.error)?
        tr('麦克风未授权。请在地址栏的网站设置中允许麦克风后重新提问，或改用键盘。','Microphone blocked. Allow it in site settings and try again, or type.'):
        tr('没有识别成功，请检查输入设备后重试或打字。','Could not hear you. Check the input device and retry or type.'))
    }
    m.onend=()=>end(tr('没有听到问题，请重试。','No speech detected. Try again.'))
    m.timer=setTimeout(()=>end(tr('等候超时，请重试。','Timed out. Try again.')),20000)
    m.onresult=e=>{
      if(m!==listening)return
      const q=e.results[0][0].transcript.trim()
      if(!q||q.length>200){end(tr('请用一句短问题重新提问。','Please ask a short question.'));return}
      cancelMic()
      if(!$('q').value.trim())$('q').value=q
      ask(q)
    }
    micInfo(tr('请允许本次使用麦克风。','Allow microphone access.'));m.start()
  }catch{cancelMic();micInfo(tr('无法打开麦克风。请检查权限后重新提问。','Check microphone permissions and retry.'),true)}
}
$('mic').onclick=mic
$('typeInstead').onclick=()=>{$('q').focus();$('q').scrollIntoView({block:'center'})}
function alignSite(){
  const strip=$('sites'),active=strip.querySelector('.chosen')
  if(!active)return
  if(innerWidth>760){
    const a=active.getBoundingClientRect(),b=strip.getBoundingClientRect()
    if(a.bottom>b.bottom||a.top<b.top)strip.scrollTop+=a.top-b.top-8
    return
  }
  const target=active.getBoundingClientRect(),box=strip.getBoundingClientRect()
  strip.scrollLeft+=target.left-box.left-Math.max(0,(box.width-target.width)/2)
}
window.addEventListener('resize',alignSite)
function show(){
  const focusBefore=document.activeElement
  const focusKey=['pin','site','topic','near'].find(k=>focusBefore?.dataset?.[k])
  const b=at(id),pos=places.indexOf(b),next=places[(pos+1)%places.length]
  document.documentElement.lang=tr('zh-CN','en')
  txt('directory',tr('建筑目录','Stops'))
  txt('count',tr('已看 ','Viewed ')+visited.size+' / '+places.length)
  txt('reset',tr('新游客','Reset'));txt('download',tr('↓ 下载逐条出处','↓ Download sources'))
  txt('name',b?nameOf(b):tr('请选择建筑','Choose a site'))
  txt('en',b?b[tr('en','cn')]:tr('从目录中选一处，再继续提问。','Pick a stop to continue.'))
  txt('no',b?number(pos+1)+' / '+places.length+'   ·   '+tr('当前讲解','NOW SELECTED'):tr('建筑目录','STOPS'))
  txt('next',tr('下一处','Next')+'   '+number((pos+1)%places.length+1)+' →')
  $('next').title=nameOf(next);$('next').onclick=()=>visit(next.id)
  txt('stop',tr('停止','Stop'));txt('find',tr('查找答案','Ask'))
  txt('guidance',tr('听讲解无需麦克风。语音提问仅使用本机识别。原文来自武汉市政府网站，英文楼名为检索译名。','No mic needed to listen. Voice input is on-device only. Sources open Wuhan government pages in Chinese. English site names are search aids.'))
  txt('privacy',tr('本站不留存提问与录音 · 共用设备请点“新游客”','No questions or recordings saved · Reset before handing over'))
  txt('openDesk',tr('资料核对工作台','Staff review'))
  $('q').placeholder=b?tr('问问这栋楼…','Ask about this site…'):tr('请先选楼或输入建筑名称','Choose a site or type its name')
  $('q').setAttribute('aria-label',tr('输入讲解问题','Ask a question'))
  $('seek').setAttribute('aria-label',tr('播放进度','Playback position'))
  $('refs').querySelector('summary').textContent=tr('核对原文定位','Check sources')
  put('sites',places.map((s,i)=>'<button data-site="'+s.id+'" class="'+(s===b?'chosen':'')+'" aria-pressed="'+(s===b)+'"><i>'+number(i+1)+'</i>'+esc(nameOf(s))+'</button>').join(''))
  const kinds=b?['intro',...b.facts.map(f=>f.kind)]:[]
  if(b&&b.facts.length>b.intro.length)kinds.push('more')
  const order=['intro','where','finish','start','year','door','trees','detail','boundary','owner','use','shape','rooms','wings','protect','more']
  put('quick',order.filter(t=>kinds.includes(t)).map(t=>'<button data-topic="'+t+'">'+esc(promptFor(t))+'</button>').join(''))
  const rows=result.rows
  txt('question',result.topics[0]==='intro'&&['讲讲历史','Tell me its story'].includes(request.q)?tr('建筑讲解','Site story'):request.q)
  txt('mode',rows.length?rows.length+tr(' 条史实',rows.length===1?' fact':' facts'):tr('无可播资料','No audio'))
  put('answer',rows.length?rows.map(f=>esc(f[spoken])+'<a target="_blank" rel="noopener noreferrer" title="'+esc(f.loc)+'" href="'+esc(f.link)+'">[ '+esc(f.ref)+' ↗ ]</a>').join(' '):esc(result.text))
  put('choices',(result.choices||[]).map(k=>'<button data-site="'+k+'">'+esc(nameOf(at(k)))+'</button>').join(''))
  $('refs').hidden=!rows.length;$('refs').open=false
  put('sources',rows.map(f=>'<article><b>'+esc(f.code)+' · '+esc(f[spoken])+'</b><p>'+esc(f.title)+'</p><small>'+esc(f.agency)+' · '+esc(f.date)+'</small><a href="'+esc(f.link)+'" target="_blank" rel="noopener noreferrer">'+esc(f.loc)+' ↗</a></article>').join(''))
  micInfo();setPlay('ready');street.show()
  if(focusKey){
    const replacement=document.querySelector('[data-'+focusKey+'="'+CSS.escape(focusBefore.dataset[focusKey])+'"]')
    const target=replacement?.getClientRects().length?replacement:$('q')
    target.focus({preventScroll:true})
  }
}
function visit(key){return ask(promptFor('intro'),key,{guide:true})}
async function ask(q,key=id,options={}){
  if(!q.trim())return fieldError('q',tr('请输入问题，或选择下方快捷提问。','Type a question or select a topic below.'))
  if([...q].length>200||q.includes('\0'))return fieldError('q',tr('问题请控制在200字内，并删除无效字符。','Use at most 200 characters and remove invalid characters.'))
  if(!options.guide)fieldError('q')
  const turn=++serial
  stopAudio();cancelMic();say();$('trouble').hidden=true
  $('play').disabled=true;$('mic').disabled=true
  txt('audio',tr('正在查找资料…','Looking up sources…'))
  const setting=$('lang').value
  const req=options.req||{q,id:key,previous:result?.topics||[],lang:setting==='auto'&&options.guide?spoken:setting}
  inFlight=req
  let r
  try{r=await local('ask',req)}catch{
    if(turn!==serial)return
    inFlight=null
    if(options.guide&&at(key)&&q===promptFor('intro')){
      const b=at(key),rows=b.intro.map(k=>b.facts.find(f=>f.kind===k))
      id=key;request={...req,lang:spoken};result={id,lang:spoken,topics:['intro'],rows,text:rows.map(f=>f[spoken]).join(' ')}
      $('tour').hidden=false;$('mic').disabled=false;show()
      problem(tr('正在阅读已载入的资料，恢复连接后可听讲解或追问。','Reading loaded text. Reconnect to listen or ask.'),()=>visit(key))
      return
    }
    txt('audio',tr('未更新，仍显示上次内容。','Previous content shown.'))
    $('play').disabled=!result?.rows.length;$('mic').disabled=false
    problem(tr('无法读取资料，请恢复连接后重试。','Connection lost. Reconnect and retry.'),()=>ask(q,key,{...options,req}))
    return
  }
  if(turn!==serial)return
  inFlight=null;$('mic').disabled=false;id=r.id;result=r;spoken=r.lang;request={...req,lang:r.lang}
  if(!options.guide&&!options.translate&&$('q').value===q)$('q').value=''
  if(r.rows.length)visited.add(id)
  try{sessionStorage.setItem(storage,JSON.stringify({id,spoken,setting,visited:[...visited]}))}catch{}
  $('tour').hidden=false;show()
  if(innerWidth<=760){
    if(document.activeElement===$('q'))$('q').blur()
    if($('name').getBoundingClientRect().top<0||$('name').getBoundingClientRect().bottom>innerHeight)$('sites').scrollIntoView({block:'start'})
  }
}
$('sites').onclick=$('choices').onclick=e=>{const btn=e.target.closest('button');if(btn)visit(btn.dataset.site)}
$('quick').onclick=e=>{const k=e.target.dataset.topic;if(k)ask(promptFor(k),id,{guide:true})}
$('ask').onsubmit=e=>{e.preventDefault();ask($('q').value)}
$('q').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('ask').requestSubmit()}}
$('lang').onchange=()=>{
  const target=inFlight||request
  if(target)ask(target.q,target.id,{translate:!inFlight,req:{...target,lang:$('lang').value}})
}
$('reset').onclick=async()=>{
  serial++;stopAudio();cancelMic();visited.clear();result=request=inFlight=null;spoken='zh';id='B'
  street.reset();fieldError('q');$('q').value='';$('lang').value='auto';$('tour').hidden=true
  retryAction=null;$('trouble').hidden=true;say();$('answer').replaceChildren();$('question').replaceChildren();$('sources').replaceChildren()
  try{sessionStorage.removeItem(storage)}catch{}
  history.replaceState(null,'',location.pathname)
  try{await local('logout',{})}catch{problem(tr('连接中断，请重试以退出工作账号。','Reconnect and retry to sign out.'),$('reset').onclick);return}
  await visit(id)
}
$('download').onclick=e=>{
  e.preventDefault()
  run(async()=>{
    const res=await fetch('/sources')
    if(!res.ok)throw Error(tr('下载失败，请重试。','Download failed. Try again.'))
    save(await res.blob(),'江岸逐条出处.csv')
    say(tr('已请求下载，请查看浏览器下载列表。','Check the browser downloads list.'))
  })
}
async function boot(){
  try{places=await api('sites')}catch{problem('无法加载目录 · Could not load sites',boot);return}
  const params=new URLSearchParams(location.search)
  let state={}
  try{state=JSON.parse(sessionStorage.getItem(storage))||{}}catch{}
  const linked=params.get('site')
  id=linked||state.id||'B'
  if(!at(id))id=''
  const setting=params.get('lang')||state.setting
  $('lang').value=['zh','en'].includes(setting)?setting:'auto'
  spoken=$('lang').value==='auto'?state.spoken||'zh':setting
  visited=new Set((state.visited||[]).filter(at))
  if(linked||params.has('lang'))history.replaceState(null,'',location.pathname+location.hash)
  if(!id)await ask(tr('我在哪里','Where am I?'),'',{guide:true})
  else await visit(id)
  if(location.hash==='#desk'&&result){
    history.replaceState(null,'',location.pathname)
    $('openDesk').click()
  }
}
window.addEventListener('pagehide',()=>{cancelMic();stopAudio();if(places.length)street.reset()})
boot()
