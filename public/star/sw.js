'use strict'
const here=self.registration.scope
const name='star-'+new URL(here).pathname+'-d107497e0717a7'
const expected={"touch.png":"1c2cb20d94f79aad1eb0b55f29756b1bea06411b00cbd71c5d301a656471586a","icon.png":"44e84fcd1903292c91136ff2347e0a62f430379f4426ff0e974926ea829cbd7d","buddy.webp":"6dfc5d0858ee34fb3b6052441d91ae79ce7f3a36904911031d6037da36dce973","reader.js":"d50578978d9624d6dd8ae0077bc807092d38a2d521494b7460f30fb0172b5dd4","skin.css":"612680f5c4b9b095706067ce669f528039aa3b63fcc903fe35f8651d9cf85fbb","decor.js":"9cdf39b7c202e4af911833c28d53bed58283d8a109488dfcf340c8e997962265","start.js":"ad5e13d26bfb587b7808472c6b968e19c8d30caddc0e42e38d6472a93173403f","./":"1f525e17710abfbb3f558b6e26ee25b7b4661cfe63ce2235bafba70b6087331c","app.webmanifest":"806197cc35ce4d9ebface6fac2eae14af636df64b34c6bce954cd20fd9fed330"}
const entries=Object.entries(expected).map(([relative,hash])=>[new URL(relative,here).href,hash])
const allowed=new Set(entries.map(([url])=>url))
const hex=buf=>Array.from(new Uint8Array(buf),n=>n.toString(16).padStart(2,'0')).join('')
async function checked(url,sha){
  const r=await fetch(url,{cache:'reload',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'})
  if(!r.ok||r.status!==200||hex(await crypto.subtle.digest('SHA-256',await r.clone().arrayBuffer()))!==sha)throw Error('Incomplete installation')
  return r
}
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const target=await caches.open(name)
  await Promise.all(entries.map(async([url,hash])=>target.put(url,await checked(url,hash))))
  await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{
  const req=e.request
  if(req.method!=='GET'||!allowed.has(req.url)){e.respondWith(Response.error());return}
  e.respondWith((async()=>{
    const c=await caches.open(name)
    const hit=await c.match(req.url,{ignoreVary:true})
    if(hit)return hit
    const r=await checked(req.url,entries.find(([url])=>url===req.url)[1])
    await c.put(req.url,r.clone())
    return r
  })())
})
self.addEventListener('message',e=>{
  if(e.data!=='ready'||!e.ports[0])return
  e.waitUntil((async()=>{
    const c=await caches.open(name)
    const found=await Promise.all(entries.map(([url])=>c.match(url,{ignoreVary:true})))
    e.ports[0].postMessage(found.every(Boolean))
  })())
})
