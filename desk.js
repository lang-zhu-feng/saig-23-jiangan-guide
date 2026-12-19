'use strict'
;(()=>{
  let timer,last,epoch=0
  const desk=$('desk')

  const labels={pending:'待核对',matched:'已核对相符',recheck:'需补证'}
  const time=s=>new Date(s*1000).toLocaleString('zh-CN',{hour12:false})
  function render(data){
    const guide=data.role==='guide'
    const active=document.activeElement?.dataset
    $('work').hidden=!data.role;$('login').hidden=!!data.role
    $('ticket').hidden=!guide
    if(!data.role){put('tasks','');txt('badge','');return}
    txt('role',data.label+' · 本机账号')
    const n=data.items.filter(i=>guide?i.state!=='pending'&&!i.seen:i.state==='pending').length
    txt('badge',(guide?'未读回执 ':'待核对 ')+n+' · 自动刷新')
    put('tasks',data.items.map(i=>{
      const f=i.fact
      const button=(code,title)=>'<button data-num="'+i.num+'" data-state="'+code+'">'+title+'</button>'
      const action=i.state==='pending'?(guide?'等待资料核对员处理':button('matched','原文相符')+' '+button('recheck','需补证')):guide&&!i.seen?button('seen','确认收到'):i.seen?'讲解员已读':'已通知讲解员'
      return '<article><b>#'+i.num+' · '+esc(at(i.site)?.cn)+' · '+esc(i.reason)+' · '+labels[i.state]+'</b><small>讲解员提交于 '+time(i.created)+'</small><p>'+esc(f.zh)+'<br>'+esc(f.en)+'</p><a target="_blank" rel="noopener noreferrer" href="'+esc(f.link)+'">'+esc(f.code)+' · '+esc(f.loc)+' ↗</a><p>'+esc(f.title)+'</p>'+(i.finished?'<small>资料核对员反馈于 '+time(i.finished)+'</small>':'')+action+'</article>'
    }).join('')||'<p>暂无任务。讲解员可以从游客页的当前回答中选一条史实发起核对。</p>')
    if(active?.state&&active.num){
      const control=$('tasks').querySelector('[data-num="'+CSS.escape(active.num)+'"][data-state="'+CSS.escape(active.state)+'"]')
      if(control)control.focus({preventScroll:true})
      else $('badge').focus()
    }
  }
  async function refresh(){
    const v=++epoch
    try{
      const data=await api('desk',{})
      if(v!==epoch||!desk.open)return
      const s=JSON.stringify(data)
      if(last!==s){render(data);last=s}
      if($('notice').dataset.offline){txt('notice','连接已恢复');delete $('notice').dataset.offline}
    }catch{
      if(v===epoch){txt('notice','连接中断，自动重试中。');$('notice').dataset.offline='1'}
    }
  }
  async function action(path,body,message){
    epoch++
    try{
      const res=await api(path,body)
      txt('notice',message+(res.num?' #'+res.num:''))
    }catch(e){
      const message=e instanceof TypeError||e instanceof SyntaxError?'连接中断，请恢复后重试。':e.message
      if(path==='login')fieldError('key',message)
      else txt('notice',message)
    }
    await refresh()
  }
  $('openDesk').onclick=()=>{
    if(!result||inFlight){say('请等讲解加载完成或重试连接。');return}
    cancelMic();stopAudio()
    fieldError('key');last=null;txt('notice','');$('work').hidden=$('login').hidden=true
    put('fact',result.rows.map(f=>'<option value="'+f.kind+'">'+esc(f.code)+' · '+esc(f.zh)+'</option>').join('')||'<option>当前无史实，请先选择建筑</option>')
    $('send').disabled=!result.rows.length
    desk.showModal();refresh();timer=setInterval(refresh,1800)
  }
  $('closeDesk').onclick=()=>desk.close()
  desk.onclose=()=>{clearInterval(timer);epoch++;$('key').value='';put('tasks','');last=null}
  $('login').onsubmit=e=>{
    e.preventDefault()
    const key=$('key').value.trim()
    if(!key)return fieldError('key','请输入管理员分配的工作凭据。')
    if(!/^[A-Za-z0-9_-]{40}$/.test(key))return fieldError('key','凭据应为40位字母、数字、下划线或短横线，请完整复制。')
    fieldError('key');$('key').value=''
    action('login',{key},'登录成功。请查看待办或选择当前史实。')
  }
  $('logout').onclick=()=>action('logout',{},'已退出。')
  $('ticket').onsubmit=e=>{
    e.preventDefault()
    const f=result.rows.find(f=>f.kind===$('fact').value)
    if(f)action('submit',{site:id,kind:f.kind,reason:$('reason').value,version:f.version},'已送交资料核对员')
  }
  $('tasks').onclick=e=>{
    const {num,state}=e.target.dataset
    if(num)action(state==='seen'?'seen':'resolve',{num:Number(num),state},state==='seen'?'回执已读。':'结果已通知讲解员，原始讲解保持不变。')
  }
})()
