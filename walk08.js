'use strict'
// Device coordinates are closure-local. No map SDK, network tile request or persistent origin.
const street=(()=>{
 const canvas=$('mapCanvas'), ctx=canvas.getContext('2d')
 const R=6371008.8, rad=Math.PI/180, mx=R*rad*Math.cos(30.589*rad),my=R*rad
 const bounds=[114.281,30.578,114.309,30.601]
 const center=[114.295,30.589]
 let features,loading=false,point=null,error='',locating=false,run=0,picking=false,zoom=1,focus=center.slice()
 let width=0,height=0,scale=1,lastId,drag=null
 const mobile=()=>innerWidth<=760
 let open=!mobile()
 function distance(a,b){
  const d=Math.sin((b[1]-a[1])*rad/2)**2+Math.cos(a[1]*rad)*Math.cos(b[1]*rad)*Math.sin((b[0]-a[0])*rad/2)**2
  return 2*R*Math.asin(Math.min(1,Math.sqrt(d)))
 }
 const meters=n=>n>=1000?(n/1000).toFixed(1)+tr(' 公里',' km'):Math.round(n)+tr(' 米',' m')
 const inside=([x,y])=>x>=bounds[0]&&x<=bounds[2]&&y>=bounds[1]&&y<=bounds[3]
 const toXY=([lon,lat])=>[width/2+(lon-focus[0])*mx*scale,height/2-(lat-focus[1])*my*scale]
 const toPoint=(x,y)=>[focus[0]+(x-width/2)/mx/scale,focus[1]-(y-height/2)/my/scale]
 const cap=(v,lo,hi)=>Math.min(hi,Math.max(lo,v))
 function limit(){
  const padX=width/2/mx/scale,padY=height/2/my/scale
  focus=[cap(focus[0],bounds[0]+padX,bounds[2]-padX),cap(focus[1],bounds[1]+padY,bounds[3]-padY)]
 }
 function fit(){
  zoom=1
  const pts=places.filter(p=>p.map.point).map(p=>p.map.point)
  if(point&&inside(point.xy))pts.push(point.xy)
  focus=[0,1].map(i=>(Math.max(...pts.map(p=>p[i]))+Math.min(...pts.map(p=>p[i])))/2)
  draw()
 }
 function paint(paths,color,w=0){
  ctx.beginPath()
  for(const line of paths){
   for(let i=0;i<line.length;i++){
    const [x,y]=line[i]
    if(!i)ctx.moveTo(x,y);else ctx.lineTo(x,y)
   }
  }
  if(w){ctx.strokeStyle=color;ctx.lineWidth=w;ctx.stroke()}
  else{ctx.fillStyle=color;ctx.fill()}
 }
 const scheme=matchMedia('screen and (prefers-color-scheme:dark)')
 scheme.addEventListener('change',()=>draw())
 window.addEventListener('beforeprint',()=>draw(true))
 window.addEventListener('afterprint',()=>draw())
 function draw(printing=false){
  if(!open||!canvas.clientWidth||!places.length||!features)return
  const night=!printing&&scheme.matches
  const oldPin=document.activeElement?.dataset?.pin
  width=canvas.clientWidth;height=canvas.clientHeight
  const ratio=Math.min(devicePixelRatio,2)
  canvas.width=width*ratio;canvas.height=height*ratio
  ctx.scale(ratio,ratio)
  ctx.lineCap=ctx.lineJoin='round'
  const pts=places.filter(b=>b.map.point).map(b=>b.map.point)
  if(point&&inside(point.xy))pts.push(point.xy)
  const span=i=>Math.max(...pts.map(p=>p[i]))-Math.min(...pts.map(p=>p[i]))
  scale=zoom*Math.max(width/2600,height/2500,Math.min((width-100)/(span(0)*mx),(height-85)/(span(1)*my)))
  limit()
  ctx.fillStyle=(night?'#243531':'#edeadf');ctx.fillRect(0,0,width,height)
  const lines=[],names=[]
  for(const [layer,kind,label,path] of features){
   const line=path.map(toXY)
   if(line.every(p=>p[0]<-10)||line.every(p=>p[1]<-10)||line.every(p=>p[0]>width+10)||line.every(p=>p[1]>height+10))continue
   if(layer==='water')paint([line],(night?'#194d62':'#aad5dc'))
   if(layer==='building')paint([line],(night?'#3b4843':'#d9d4c6'))
   if(layer==='landcover')paint([line],(night?'#335942':'#c4dbbc'))
   if(layer==='transportation')lines.push([line,kind])
   if(layer==='transportation_name')names.push([line,label])
  }
  for(const edge of [true,false])for(const [line,kind] of lines){
   const w=({primary:6,secondary:5,tertiary:4,minor:3,service:2,path:1})[kind]||2
   paint([line],edge?(night?'#30433e':'#d6d1c2'):kind==='primary'?(night?'#a59368':'#ffedbb'):(night?'#566b64':'#fffefa'),w*Math.min(1.8,zoom**.38)+(edge?1.3:0))
  }
  const placed=[],pins=[]
  const origin=point&&inside(point.xy)?toXY(point.xy):null
  if(origin)placed.push(origin)
  const used=new Set()
  for(const b of places.filter(b=>b.map.point).sort((a,b)=>(b.id===id)-(a.id===id))){
   const [x,y]=toXY(b.map.point)
   if(x<0||y<0||x>width||y>height)continue
   let px=x,py=y
   const pair=b.id==='40'||b.id==='44'
   const separation=pair?distance(at('40').map.point,at('44').map.point)*scale:0
   const dx=pair&&separation<38?(b.id==='40'?-1:1)*24:0
   for(let step=0;step<140;step++){
    const r=step?12+Math.floor((step-1)/12)*9:0
    px=x+dx+Math.cos(step*Math.PI/6)*r;py=y+(dx?-10:0)+Math.sin(step*Math.PI/6)*r
    if(px<18||py<18||px>width-18||py>height-38||(px>width-67&&py<155))continue
    if(placed.every(([u,v])=>Math.hypot(px-u,py-v)>37))break
   }
   if(Math.hypot(px-x,py-y)>1){
    paint([[[x,y],[px,py]]],(night?'#ffcc81':'#694923'),1.6)
    ctx.beginPath();ctx.arc(x,y,3,0,Math.PI*2);ctx.fillStyle=(night?'#ffcc81':'#694923');ctx.fill()
   }
   pins.push([b,px,py]);placed.push([px,py])
  }
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='12px "Microsoft YaHei",sans-serif'
  const priority='黎黄陂路 青岛路 一元路 胜利街 沿江大道 天津路 洞庭街 鄱阳街'
  names.sort((a,b)=>Number(priority.includes(b[1]))-Number(priority.includes(a[1])))
  for(const [line,name] of names){
   if(used.has(name)||name.length>10)continue
   const need=ctx.measureText(name).width+5
   let segment
   for(let i=1;i<line.length;i++){
    const [a,b]=line[i-1],[c,d]=line[i],length=Math.hypot(c-a,d-b)
    if(length<need*.74)continue
    for(const t of [.5,.3,.7,.16,.84]){
     const x=a+(c-a)*t,y=b+(d-b)*t
     if(x<need/2||x>width-need/2||y<16||y>height-33||(x>width-65&&y<150))continue
     if(placed.some(([u,v])=>Math.hypot(x-u,y-v)<need/2+16))continue
     segment=[x,y,Math.atan2(d-b,c-a)];break
    }
    if(segment)break
   }
   if(!segment)continue
   let [x,y,angle]=segment
   if(Math.abs(angle)>Math.PI/2)angle+=Math.PI
   ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.strokeStyle=(night?'#20332e':'#fffef9');ctx.lineWidth=3
   ctx.strokeText(name,0,0);ctx.fillStyle=(night?'#f4f1dd':'#525849');ctx.fillText(name,0,0);ctx.restore()
   placed.push([x,y]);used.add(name)
  }
  if(point&&inside(point.xy)){
   const [x,y]=toXY(point.xy)
   if(!point.manual){
    ctx.fillStyle=(night?'#78caff30':'#206bb521');ctx.strokeStyle=(night?'#80d9ff':'#206bb582');ctx.lineWidth=1
    ctx.beginPath();ctx.arc(x,y,point.accuracy*scale,0,Math.PI*2);ctx.fill();ctx.stroke()
   }
   ctx.fillStyle=point.manual?(night?'#bb408a':'#a6428c'):(night?'#007cdd':'#1168cc');ctx.strokeStyle='white';ctx.lineWidth=3
   ctx.beginPath();ctx.arc(x,y,8,0,Math.PI*2);ctx.fill();ctx.stroke()
  }
  ctx.fillStyle=(night?'#102821e8':'#fffef8de');ctx.fillRect(8,height-54,99,30);ctx.fillRect(5,6,34,24)
  ctx.font='bold 12px sans-serif';ctx.fillStyle=(night?'#daffe8':'#27463a');ctx.fillText('↑ N',22,18)
  const unit=[500,200,100,50,20,10].find(n=>n*scale<=90)||5
  const end=14+unit*scale
  paint([[[14,height-34],[14,height-29],[end,height-29],[end,height-34]]],'#234038',2)
  ctx.fillText(unit+' m',(14+end)/2,height-43)
  put('markers',pins.map(([b,x,y])=>'<button data-pin="'+b.id+'" aria-label="'+esc(nameOf(b))+'" title="'+esc(nameOf(b))+'" aria-pressed="'+(id===b.id)+'" style="left:'+x+'px;top:'+y+'px">'+number(places.indexOf(b)+1)+'</button>').join(''))
  if(oldPin)$('markers').querySelector('[data-pin="'+CSS.escape(oldPin)+'"]')?.focus({preventScroll:true})
 }
 function address(){
  const b=at(id)
  $('addressCard').hidden=!b
  if(!b)return
  const m=b.map,f=b.facts.find(x=>x.kind==='where')
  txt('address',english()?f.en:m.address)
  txt('addrSource','['+f.ref+' ↗]');$('addrSource').href=f.link;$('addrSource').title=f.loc
  const start=point?.manual?tr('手选起点','Picked point'):tr('设备定位','Device')
  txt('distance',point&&m.point?start+tr(' · 直线约 ',' · Approx. ')+meters(distance(point.xy,m.point))+tr('',' straight line'):'')
  txt('navigate',m.disputed?tr('查登记地址 ↗','Check address ↗'):tr('地址导航 ↗','Directions ↗'))
  const label=b.id==='B'?b.cn:b.id==='40'?'青岛路平和打包厂旧址':m.address.replace('院内','')
  $('navigate').href='https://uri.amap.com/search?city='+encodeURIComponent('武汉')+'&keyword='+encodeURIComponent('武汉市江岸区'+label)+'&src=JiangAnWalk&callnative=0'
  txt('pointInfo',m.disputed?tr('门牌存在分歧，未标点或测距','Conflicting street numbers · no pin or distance'):tr('街区参考点 · 查看依据','Approximate map point · Sources'))
  const note=m.disputed?tr('公报登记黎黄陂路8号。公开列表的源泰洋行旧址条目标为7号。请先核对现场标牌，暂不按此位置推荐。','The official list gives No. 8, while the public directory gives No. 7 for the related trading house. Check local signage.'):tr('参考点并非实测入口。','Reference point only. Entrance unverified.')
  put('origin','<p>'+note+'</p><a href="'+esc(m.source)+'" target="_blank" rel="noreferrer">'+esc(m.credit)+' ↗</a><p>'+tr('地址依据','Address source')+' · '+esc(f.loc)+'</p><p>'+tr('地址导航会打开高德地图搜索，仅传目的地，需自行确认路线。','Opens Amap with the destination only. Confirm the route there.')+'</p>')
  $('explain').open=m.disputed
 }
 function status(){
  const e={
    denied:tr('定位未获授权。可在地址栏网站设置中允许后重试，或手选起点。','Location blocked. Allow access in site settings, retry or pick a point.'),
    timeout:tr('定位超时。请到开阔处重试，或手选起点。','Location timed out. Retry outside or pick a point.'),
    unavailable:tr('设备没有返回有效位置。请检查定位服务或手选起点。','No usable location. Check device services or pick a point.'),
    insecure:tr('此地址不支持安全定位。请使用 HTTPS 或本机地址，或手选起点。','Location needs HTTPS or localhost. Pick a point instead.'),
    offline:tr('网络已断开。可在已加载的地图上手选，恢复连接后再定位。','Offline. Pick a point on the loaded map or retry after reconnecting.'),
    out:tr('所选点在街区地图之外，请在街区内点选。','Pick a point within the street map.')
  }
  let line=tr('点击编号选楼，拖动地图平移。','Choose a numbered site or drag the map.')
  if(point)line=point.manual?tr('紫点为手选起点。','Purple dot · manual start. '):tr('蓝点 · 设备定位精度约 ±','Blue dot · Accuracy ±')+meters(point.accuracy)+tr('。','. ')
  if(point&&!inside(point.xy))line+=tr('定位在图外，未自动选楼。','Outside this map. No automatic selection.')
  if(point&&!point.manual&&point.accuracy>80)line+=tr('误差较大，建议手选。','Low precision. Choose manually.')
  if(error)line=e[error]
  if(locating)line=tr('正在请求一次定位，可取消…','Requesting location once…')
  if(picking)line=tr('点地图设置起点，或按回车选地图中心。','Tap the map, or press Enter to use its centre.')
  txt('geoStatus',line)
  txt('geoInfo',tr('9 处参考点 · 1 处门牌待核。直线距离不含绕行，位置仅本页使用。','9 approximate pins, 1 unresolved. Straight-line distances only. Location stays on this page.'))
  txt('nearestLabel',!point?'':tr('按直线距离排序 · 请核对门牌后选楼','Nearest first · Verify the address and choose'))
  txt('pick',picking?tr('取消选点','Cancel'):tr('手选起点','Pick a start'))
  txt('clearGeo',tr('清除位置','Clear'));$('clearGeo').hidden=!point&&!error
  txt('geoExport',tr('位置依据 ↓','Sources ↓'))
  txt('fit',tr('全图','Fit'))
  $('plus').setAttribute('aria-label',tr('放大','Zoom in'));$('minus').setAttribute('aria-label',tr('缩小','Zoom out'))
  txt('mapView',open?tr('收起地图','Hide map'):tr('街区地图','Street map'))
  $('mapView').setAttribute('aria-expanded',open)
  txt('locate',locating?tr('取消定位','Cancel'):error||point?tr('◎ 重新定位','◎ Locate again'):tr('◎ 定位找附近','◎ Locate me'))
  $('mapPane').hidden=!open;$('frame').classList.toggle('picking',picking)
  $('pick').disabled=!features
  $('plus').disabled=$('minus').disabled=$('fit').disabled=!features
  $('mapCanvas').setAttribute('aria-label',tr('街区地图，方向键平移，回车设起点','Street map. Arrow keys to pan, Enter to pick start'))
  const ranked=point?places.filter(b=>b.map.point).map(b=>[b,distance(point.xy,b.map.point)]).sort((a,b)=>a[1]-b[1]):[]
  put('nearby',ranked.slice(0,3).map(([b,d])=>'<button data-near="'+b.id+'" aria-pressed="'+(b.id===id)+'">'+number(places.indexOf(b)+1)+' · '+esc(nameOf(b))+'<b>≈ '+meters(d)+'</b></button>').join(''))
  for(const button of $('sites').querySelectorAll('[data-site]')){
   const b=at(button.dataset.site)
   const found=ranked.find(([s])=>s===b)
   button.querySelector('small')?.remove()
   if(found||b.map.disputed){
    const el=document.createElement('small')
    el.textContent=found?'≈ '+meters(found[1]):tr('待核','Unverified')
    button.append(el)
   }
  }
  address();alignSite()
 }
 async function load(){
  if(loading||features)return
  loading=true
  try{
   const r=await fetch('/streets08.json',{signal:AbortSignal.timeout(10000)})
   if(!r.ok)throw Error()
   const data=await r.json()
   if(!data.features?.length)throw Error()
   features=data.features
   $('tileProblem').hidden=true
   status();fit()
  }catch{
   $('tileProblem').hidden=false
   $('tileProblem').querySelector('span').textContent=tr('地图未载入，请检查连接或从目录选楼。','Map unavailable. Reconnect or choose a site from the list.')
   txt('reloadMap',tr('重试地图','Retry map'))
  }finally{loading=false}
 }
 function select(k){
  if(mobile())open=false
  picking=false
  status()
  visit(k)
  if(mobile())$('mapView').scrollIntoView({block:'start'})
 }
 function cancel(){
  run++;locating=false;picking=false;error=''
 }
 function clear(){
  cancel();point=null;status();fit()
 }
 function locate(){
  const stop=locating
  cancel();open=true;point=null
  if(stop){status();fit();return}
  const token=run
  const fail=code=>{
   if(token!==run)return
   error=code;locating=false;status();fit()
  }
  locating=true;status();fit()
  if(!window.isSecureContext)return fail('insecure')
  if(!navigator.onLine)return fail('offline')
  if(!navigator.geolocation)return fail('unavailable')
  try{
   navigator.geolocation.getCurrentPosition(({coords})=>{
    if(token!==run)return
    const {longitude:x,latitude:y,accuracy}=coords
    if(![x,y,accuracy].every(Number.isFinite)||Math.abs(x)>180||Math.abs(y)>90||accuracy<0)return fail('unavailable')
    point={xy:[x,y],accuracy};locating=false
    status();fit()
   },e=>fail(({1:'denied',3:'timeout'})[e.code]||'unavailable'),{timeout:12000,maximumAge:0,enableHighAccuracy:true})
  }catch{fail('unavailable')}
 }
 function manual(xy){
  cancel()
  if(!inside(xy)){error='out';status();return}
  point={xy,manual:true};status();draw()
 }
 function resize(k){
  zoom=cap(zoom*k,1,6)
  if(zoom===1)fit();else draw()
 }
 $('pick').onclick=()=>{const mode=!picking;cancel();picking=mode;status();canvas.focus({preventScroll:true})}
 $('mapView').onclick=()=>{cancel();open=!open;status();draw();if(open)load()}
 $('clearGeo').onclick=clear;$('locate').onclick=locate
 $('reloadMap').onclick=load;$('fit').onclick=fit
 $('plus').onclick=()=>resize(1.5);$('minus').onclick=()=>resize(1/1.5)
 $('markers').onclick=e=>{if(e.target.dataset.pin)select(e.target.dataset.pin)}
 $('nearby').onclick=e=>{const b=e.target.closest('button');if(b)select(b.dataset.near)}
 canvas.onpointerdown=e=>{
  if(!features)return
  drag=[e.clientX,e.clientY,focus.slice()];canvas.setPointerCapture(e.pointerId)
 }
 canvas.onpointermove=e=>{
  if(!drag)return
  focus=[drag[2][0]-(e.clientX-drag[0])/mx/scale,drag[2][1]+(e.clientY-drag[1])/my/scale]
  draw()
 }
 canvas.onpointercancel=()=>{drag=null}
 canvas.onpointerup=e=>{
  if(picking&&drag&&Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<6)manual(toPoint(e.offsetX,e.offsetY))
  drag=null
 }
 canvas.onkeydown=e=>{
  if(!features)return
  const d={ArrowLeft:[-40,0],ArrowRight:[40,0],ArrowUp:[0,-40],ArrowDown:[0,40]}[e.key]
  if(d){focus=toPoint(width/2+d[0],height/2+d[1]);draw()}
  else if(e.key==='Enter')manual(focus.slice())
  else if(e.key==='Escape'){cancel();status()}
  else return
  e.preventDefault()
 }
 $('navigate').onclick=e=>{
  if(!navigator.onLine){e.preventDefault();say(tr('离线无法打开导航，请按登记地址核对，联网后重试。','Offline. Use the listed address or reconnect for directions.'))}
 }
 new ResizeObserver(()=>draw()).observe(canvas)
 return {
  show(){
   status();load()
   if(lastId!==id&&at(id)?.map.point&&zoom>1)focus=at(id).map.point.slice()
   if(lastId!==id&&zoom===1)fit()
   lastId=id;draw()
  },
  reset(){open=!mobile();clear()}
 }
})()
