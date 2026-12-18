;(()=>{
'use strict'
const $=sel=>document.getElementById(sel)
const show=(id,visible=true)=>{$(id).hidden=!visible}
const msg=(title,detail)=>{$('headline').textContent=title;$('message').textContent=detail}
for(const el of document.querySelectorAll('#welcome [data-tile]'))el.innerHTML=Magic.icon(el.dataset.tile)
const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
const home=navigator.standalone||matchMedia('(display-mode: standalone)').matches
const encode=s=>new TextEncoder().encode(s)
const decode=b=>new TextDecoder('utf-8',{fatal:true}).decode(b)
const bytes=s=>Uint8Array.from(atob(s),t=>t.charCodeAt(0))
const wait=ms=>new Promise(r=>setTimeout(r,ms))
async function offline(){
  if(!navigator.serviceWorker)return false
  const r=await navigator.serviceWorker.register('./sw.js',{scope:'./'})
  const ready=await navigator.serviceWorker.ready
  if(ready.scope!==r.scope)return false
  const m=new MessageChannel()
  const answer=new Promise(res=>m.port1.onmessage=e=>res(e.data===true))
  ready.active.postMessage('ready',[m.port2])
  return answer
}
let db
function openDB(){
  return new Promise((resolve,reject)=>{
    const job=indexedDB.open('star-pocket-local-1',1)
    job.onupgradeneeded=()=>job.result.createObjectStore('device')
    job.onerror=job.onblocked=()=>reject(Error())
    job.onsuccess=()=>{db=job.result;db.onversionchange=()=>db.close();resolve()}
  })
}
function read(){
  return new Promise((resolve,reject)=>{
    const op=db.transaction('device').objectStore('device').get('current')
    op.onsuccess=()=>resolve(op.result)
    op.onerror=()=>reject(Error())
  })
}
function store(value,previous){
  return new Promise((resolve,reject)=>{
    const t=db.transaction('device','readwrite'),s=t.objectStore('device'),op=s.get('current')
    t.onabort=t.onerror=()=>reject(Error())
    t.oncomplete=()=>resolve()
    op.onsuccess=()=>{
      if((op.result?.rev??0)!==previous){t.abort();return}
      if(op.result)s.put(op.result,'previous')
      s.put(value,'current')
    }
  })
}
async function seal(key,clear){
  const iv=crypto.getRandomValues(new Uint8Array(12))
  return {iv,data:await crypto.subtle.encrypt({name:'AES-GCM',iv},key,clear)}
}
async function unseal(key,{iv,data}){
  return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv},key,data))
}
async function inspect(signed){
  if(signed.length<80||signed.length>1048576)throw Error()
  const key=await crypto.subtle.importKey('spki',bytes('MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEWazm5keFr/y2O31rrUW7QeCizXeehhCxa1gYTG2LmSwLuskGtjnB35GjmmvlyEd2h3RngZLQDRDfohOD/f7SVQ=='),{name:'ECDSA',namedCurve:'P-256'},false,['verify'])
  const body=signed.subarray(64)
  if(!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,signed.subarray(0,64),body))throw Error()
  const stream=new Blob([body]).stream().pipeThrough(new DecompressionStream('gzip'))
  const value=JSON.parse(await new Response(stream).text())
  if(value.version!==1||typeof value.run!=='string'||typeof value.view!=='string'||!value.initial)throw Error()
  return value
}
// Older imports render only the final figure. Complete that read-only preview
// using the unchanged figure on the home screen. No access to stored records.
function extendPreview(root){
  const body=root.querySelector('#body')
  if(!body)return
  const number=new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
  function cents(node){
    const text=node?.textContent||''
    if(!/^−?¥[\d,]+\.\d\d$/.test(text))return NaN
    return (text.startsWith('−')?-1:1)*Number(text.replace(/\D/g,''))
  }
  function line(label,value){
    const el=document.createElement('div'),title=document.createElement('span'),amount=document.createElement('b')
    el.className='summaryRow'
    title.textContent=label
    amount.textContent=(value<0?'−':'')+'¥'+number.format(Math.abs(value)/100)
    el.append(title,amount)
    return el
  }
  new MutationObserver(()=>{
    const box=root.querySelector('dialog[open][data-page="cost"] #preview .summary')
    if(!box||box.children.length!==1)return
    const option=body.querySelector('input[name=via]:checked')
    if(!option)return
    const paid=option.value==='cash'
    const left=cents(box.querySelector('.total b'))
    const same=cents(root.querySelector(paid?'#owed':'#total'))
    const total=paid?left+same:same,owed=paid?same:same-left
    if(!Number.isSafeInteger(total)||!Number.isSafeInteger(owed))return
    box.prepend(line(paid?'一共有':'一共有 · 不变',total),line(paid?'欠了多少 · 不变':'欠了多少',owed))
  }).observe(body,{childList:true,subtree:true})
}
async function launch(row){
  const obj=await inspect(await unseal(row.key,row.source))
  let raw=decode(await unseal(row.key,row.current))
  const bridge={async postMessage(job){
    if(job.task==='read')return raw
    if(job.task!=='save'||raw!==job.previous||typeof job.data!=='string')throw Error()
    const next={...row,rev:row.rev+1,current:await seal(row.key,encode(job.data))}
    await store(next,row.rev)
    raw=job.data;row=next
    return true
  }}
  const root=$('sakura-pocket')
  // Older signed imports start masked and mask again on backgrounding.
  // Use their existing control so the stored package and records stay intact.
  function reveal(){
    if(!document.hidden&&root.querySelector('#left')?.textContent==='••••'){
      root.querySelector('#hide')?.click()
    }
  }
  root.innerHTML=obj.view
  root.querySelector('#kero').src='./buddy.webp'
  Object.defineProperty(window,'starLocal',{value:bridge,configurable:true})
  const script=document.createElement('script')
  const url=URL.createObjectURL(new Blob([obj.run],{type:'text/javascript'}))
  try{
    root.style.visibility='hidden'
    show('welcome',false);show('sakura-pocket')
    await new Promise((resolve,reject)=>{
      script.src=url;script.onload=resolve;script.onerror=reject;document.head.append(script)
    })
    for(let i=0;i<120&&!root.dataset.ready;i++)await wait(25)
    if(!root.dataset.ready)throw Error()
    extendPreview(root)
    reveal()
    root.style.removeProperty('visibility')
    document.addEventListener('visibilitychange',reveal)
    window.addEventListener('pageshow',e=>{if(e.persisted)reveal()})
    document.title='下班啦 · 小樱版'
    window.scrollTo(0,0)
  }finally{URL.revokeObjectURL(url);script.remove();delete window.starLocal}
}
let busy=false
async function receive(signed){
  if(busy)return
  busy=true;stop();show('pick',false);show('unlock',false)
  msg('正在核对','请保持页面打开。')
  try{
    const obj=await inspect(signed)
    const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt'])
    const row={rev:1,key,source:await seal(key,signed),current:await seal(key,encode(JSON.stringify(obj.initial)))}
    await store(row,0)
  }catch{
    busy=false;resetFrames()
    msg('没有导入','请重新扫完整的一组码。已有的内容不会被替换。')
    show('pick');return
  }
  const row=await read()
  try{await navigator.storage?.persist?.()}catch{}
  await launch(row)
}
let generation=0,stream,loop,bookId='',chunks=[],parity=[],total=0,chunkSize=0,length=0
function resetFrames(){bookId='';chunks=[];parity=[];total=0;$('bar').value=0}
function stop(){
  generation++;cancelAnimationFrame(loop)
  if(stream)stream.getTracks().forEach(t=>t.stop())
  stream=null;document.querySelector('video').srcObject=null
  show('scanning',false);show('lens',false);show('art')
}
function main(){
  show('unlock',false);show('pick')
  msg('从电脑带过来','点下方按钮，对准电脑上连续变化的二维码。')
}
const seen=()=>chunks.filter(Boolean).length
// Each group includes a repair symbol for one dropped camera frame.
function collect(a){
  if(a.length<64||a[0]!==83||a[1]!==75||a[2]!==1)return
  const view=new DataView(a.buffer,a.byteOffset,a.byteLength)
  const id=view.getUint32(3)+':'+view.getUint32(7),n=view.getUint16(11),index=view.getUint16(13),size=view.getUint32(15),part=a.subarray(19)
  if(n<1||n>1024||size<80||size>1048576||n!==Math.ceil(size/part.length)||index>=n+Math.ceil(n/6))return
  if(bookId!==id){
    resetFrames();bookId=id;total=n;length=size;chunkSize=part.length
  }
  if(total!==n||size!==length||chunkSize!==part.length)return
  const g=index<n?Math.floor(index/6):index-n
  if(index<n)chunks[index]=part
  else parity[g]=part
  if(parity[g]){
    const missing=[]
    for(let i=g*6;i<Math.min(total,g*6+6);i++)if(!chunks[i])missing.push(i)
    if(missing.length===1){
      const recovered=parity[g].slice()
      for(let i=g*6;i<Math.min(total,g*6+6);i++)if(chunks[i])
        for(let j=0;j<chunkSize;j++)recovered[j]^=chunks[i][j]
      chunks[missing[0]]=recovered
    }
  }
  const count=seen()
  $('bar').value=count/total
  msg('已读取 '+count+' / '+total,'保持对准，漏掉的画面下一轮会自动补上。')
  if(count!==total)return
  const out=new Uint8Array(chunkSize*total)
  chunks.forEach((piece,i)=>out.set(piece,i*chunkSize))
  receive(out.slice(0,length)).catch(failed)
}
async function scan(){
  const token=++generation
  try{
    show('pick',false);show('scanning');show('art',false);show('lens')
    msg('对准电脑上的私人码','请让完整方块落在白框内，保持不动。')
    const temp=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}}})
    if(token!==generation){temp.getTracks().forEach(t=>t.stop());return}
    stream=temp
    const v=document.querySelector('video')
    v.srcObject=stream;await v.play()
    const c=document.createElement('canvas'),ctx=c.getContext('2d',{willReadFrequently:true})
    const size=660;c.width=c.height=size
    let last=0
    function step(t){
      if(token!==generation)return
      if(t-last>86&&v.readyState>=2&&v.videoWidth){
        last=t
        const w=v.videoWidth,h=v.videoHeight,d=Math.min(w,h)
        try{
          ctx.drawImage(v,(w-d)/2,(h-d)/2,d,d,0,0,size,size)
          const code=jsQR(ctx.getImageData(0,0,size,size).data,size,size,{inversionAttempts:'dontInvert'})
          if(code)collect(Uint8Array.from(code.binaryData))
        }catch{}
      }
      if(token===generation)loop=requestAnimationFrame(step)
    }
    loop=requestAnimationFrame(step)
  }catch{
    if(token!==generation)return
    stop();show('pick')
    msg('相机暂时无法使用','允许相机权限后再试，或选择本机文件导入。')
  }
}
function cancel(){stop();resetFrames();main()}
$('scan').onclick=scan;$('cancel').onclick=cancel
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!$('scanning').hidden)cancel()})
window.addEventListener('pagehide',()=>{if(stream)cancel()})
let pack
$('choose').onclick=()=>$('file').click()
$('file').onchange=async e=>{
  try{
    const f=e.target.files[0];e.target.value=''
    if(!f)return
    if(f.size>1600000)throw Error()
    const data=JSON.parse(await f.text())
    if(data.format!=='STAR1'||!data.salt||!data.iv||!data.locked)throw Error()
    pack=data;show('pick',false);show('unlock')
    msg('打开本机文件','请填写电脑上「文件导入」下方的口令。')
  }catch{msg('文件不匹配','请使用电脑上导出的加密文件。')}
}
$('back').onclick=()=>{pack=null;$('pass').value='';main()}
$('accept').onclick=async()=>{
  $('accept').disabled=true
  try{
    const base=await crypto.subtle.importKey('raw',encode($('pass').value.trim()),'PBKDF2',false,['deriveKey'])
    const key=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt:bytes(pack.salt)},base,{name:'AES-GCM',length:256},false,['decrypt'])
    const signed=await unseal(key,{iv:bytes(pack.iv),data:bytes(pack.locked)})
    $('pass').value='';pack=null
    await receive(signed).catch(failed)
  }catch{msg('没有打开','请检查口令和所选文件是否对应。')}
  finally{$('accept').disabled=false}
}
$('retry').onclick=()=>location.reload()
function failed(){
  stop();show('welcome');show('sakura-pocket',false)
  show('pick',false);show('unlock',false);show('retry')
  msg('暂时无法打开','请检查设备日期和储存空间后重试。请保留主屏幕图标和网站数据。')
}
async function init(){
  if(ios&&!home){
    msg('添加到主屏幕','只需添加一次。若有「作为网页 App 打开」，请保持开启。')
    show('install');$('badge').textContent='✦　初次打开新图标时请保持联网　✦'
    return
  }
  const ready=Promise.race([offline().catch(()=>false),wait(35000).then(()=>false)])
  await openDB()
  const row=await read()
  if(row)return launch(row)
  if(!await ready){
    msg('离线准备还差一步','请检查网络，用 Safari 或主屏幕图标重新打开。')
    show('retry');return
  }
  $('badge').textContent='✦　离线已就绪 · 只保存在本机　✦'
  main()
}
init().catch(failed)
})()
