// Only the application and optional OCR engines belong in CacheStorage.
const release=13
const root=new URL(self.registration.scope).pathname
const prefix=root==='/'?'offwork-pocket-':'offwork:'+root+':'
const version=prefix+'v'+release
const scoped=path=>root+path.slice(1)
const assets=['/','/ui.js','/encouragement.js','/style.css','/art.js','/scan.js','/book.js','/mobile.js','/transfer.js','/qr/jsQR.js',
  '/app.webmanifest','/cat-180.png','/cat-192.png','/cat-512.png']
const ocr=['/ocr/tesseract.min.js','/ocr/worker.min.js','/ocr/tesseract-core-lstm.wasm.js','/ocr/chi_sim.traineddata.gz','/ocr/eng.traineddata.gz']
const ocrVersion=root==='/'?'offwork-ocr-v1':prefix+'ocr-v1'
const lookup=(cache,path)=>cache.match(scoped(path),{ignoreVary:true})
function valid(r,path){
  if(!r||r.status!==200||r.redirected)return false
  const type=r.headers.get('content-type')||''
  if(path==='/')return type.includes('text/html')
  if(path.endsWith('.js'))return /javascript|ecmascript/.test(type)
  return !type.includes('text/html')
}
async function complete(name,paths){
  const c=await caches.open(name)
  const hits=await Promise.all(paths.map(p=>lookup(c,p)))
  return hits.every((r,i)=>valid(r,paths[i]))
}
async function cacheState(){
  return {release,core:await complete(version,assets),ocr:await complete(ocrVersion,ocr)}
}
async function fill(name,paths,fresh=false){
  const cache=await caches.open(name)
  await Promise.all(paths.map(async path=>{
    if(!fresh&&valid(await lookup(cache,path),path))return
    const url=scoped(path)+(name===version?'?v='+release:'')
    const response=await fetch(url,{cache:'reload',credentials:'same-origin'})
    if(!valid(response,path))throw Error('App asset unavailable')
    await cache.put(scoped(path),response)
  }))
  if(!await complete(name,paths))throw Error('Offline installation incomplete')
}
self.addEventListener('message',event=>{
  const port=event.ports[0]
  if(!port)return
  if(event.data==='offwork-version')return port.postMessage(release)
  if(!['offwork-cache','offwork-repair','offwork-ocr'].includes(event.data))return
  event.waitUntil((async()=>{
    try{
      if(event.data==='offwork-repair')await fill(version,assets)
      if(event.data==='offwork-ocr')await fill(ocrVersion,ocr)
      port.postMessage(await cacheState())
    }catch{port.postMessage(null)}
  })())
})
self.addEventListener('install',ev=>ev.waitUntil((async()=>{
  await fill(version,assets,true)
  await self.skipWaiting()
})()))
self.addEventListener('activate',ev=>ev.waitUntil((async()=>{
  await self.clients.claim()
  const savedOCR=await caches.open(ocrVersion)
  for (const key of await caches.keys()){
    if(!key.startsWith(prefix)||key===version||key===ocrVersion)continue
    const old=await caches.open(key)
    for(const path of ocr){
      if(await lookup(savedOCR,path))continue
      const copy=await lookup(old,path)
      if(valid(copy,path))await savedOCR.put(scoped(path),copy).catch(()=>{})
    }
    await caches.delete(key)
  }
})()))
self.addEventListener('fetch',ev=>{
  const req=ev.request,u=new URL(req.url)
  if(req.method!=='GET'||u.origin!==self.location.origin)return
  // Previous workers ignore new versioned asset URLs. Keep the same origin and ledger, including offline launches.
  if(!u.pathname.startsWith(root))return
  const relative='/'+u.pathname.slice(root.length)
  const home=req.mode==='navigate'&&(relative==='/'||relative==='/index.html')
  const path=home?'/':relative
  if(!home&&u.search&&u.search!=='?v='+release)return
  if(!assets.includes(path)&&!ocr.includes(path))return
  ev.respondWith((async()=>{
    const c=await caches.open(ocr.includes(path)?ocrVersion:version)
    const hit=await lookup(c,path)
    if(valid(hit,path))return hit
    const r=await fetch(req)
    if(valid(r,path))await c.put(scoped(path),r.clone()).catch(()=>{})
    return r
  })())
})
