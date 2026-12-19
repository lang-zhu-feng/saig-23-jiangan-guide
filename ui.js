const $=id=>document.getElementById(id),esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;'),form=id=>Object.fromEntries(new FormData($(id))),put=(i,v)=>$(i).innerHTML=v,txt=(i,v)=>$(i).textContent=v;
const say=(m='')=>{txt('msg',m);$('msg').hidden=!m};
async function api(path,args,blob=false){
 const r=await fetch('/'+path,args===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json','X-App':'23'},body:JSON.stringify(args)})
 if(!r.ok)throw Error((await r.json()).error);return blob?r.blob():r.json()
}
async function run(f){say();try{return await f()}catch(e){say(e.message||'操作失败，请重试')}}
function save(b,name){let a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}
window.addEventListener('unhandledrejection',()=>say('操作未完成，请重试。Please retry.'))
function fieldError(k,message=''){
 const ctrl=$(k)
 txt(k+'Error',message)
 ctrl.setAttribute('aria-invalid',String(!!message))
 if(message){ctrl.focus();ctrl.scrollIntoView({block:'nearest'})}
}
for(const k of ['q','key'])$(k)?.addEventListener('input',()=>fieldError(k))
