'use strict'
const Phone = (() => {
  // Portable settings, not a login code. No user-specific defaults in the site files.
  function preset(code,today) {
    const v=code.normalize('NFKC').replace(/[ -]/g,'')
    if(!/^\d{10}$/.test(v)) throw Error('请填完整的 10 位设置码。')
    const start=Book.offset('2020-01-01',Number(v.slice(0,4)))
    const trialPay=Number(v.slice(4,6))*10000, pay=Number(v.slice(6,8))*10000, meal=Number(v.slice(8))*100
    if(start>today||!trialPay||!pay)throw Error('设置码里的日期或工资不正确，请核对。')
    return {start,regular:Book.later(start,2),trialPay,pay,meal,divisors:{}}
  }
  function download(data,name,type) {
    const a=document.createElement('a')
    const file=URL.createObjectURL(new Blob([data],{type}))
    a.href=file;a.download=name
    document.body.append(a);a.click();a.remove()
    setTimeout(()=>URL.revokeObjectURL(file),90000)
  }
  function loadBackup(text,today) {
    let x
    try{x=Book.check(JSON.parse(text))}catch{throw Error('无法读取这份账本，请选择「下班啦」导出的 JSON 文件。')}
    if(!Array.isArray(x.accounts)||!Array.isArray(x.items)||x.plan.start>today||x.plan.cash?.day>today||
      x.funds?.cash?.day>today||x.funds?.credit?.day>today||Object.values(x.funds?.months||{}).some(v=>v.day>today)||
      typeof x.hidden!=='boolean'||typeof x.shifts!=='object'||Array.isArray(x.shifts)||
      Object.keys(x.meals||{}).some(d=>d>today)||
      Book.bookDays(x).some(d=>d>today||!['work','paid'].includes(x.shifts[d].type))||
      x.items.some(t=>t.day>today||typeof t.note!=='string'||t.note.length>100)||
      x.accounts.some(a=>!Array.isArray(a.bills)||a.id<1||typeof a.partial!=='boolean'))
      throw Error('账本格式或日期不对，原数据未变动。')
    return x
  }
  async function ocr(file,progress,creditDay){
    const base=new URL('./ocr/',location.href).href
    if(!file||file.size>25*1024*1024) throw Error('请选择小于 25 MB 的清晰账单截图。')
    let worker
    const url=URL.createObjectURL(file),image=new Image()
    try{
      image.src=url;await image.decode()
      const layer=document.createElement('canvas')
      const read=async width=>{
        const zoom=Math.min(1.6,width/image.width,3100/image.height)
        layer.width=Math.round(image.width*zoom);layer.height=Math.round(image.height*zoom)
        const ctx=layer.getContext('2d')
        ctx.fillStyle='white';ctx.fillRect(0,0,layer.width,layer.height);ctx.drawImage(image,0,0,layer.width,layer.height)
        const r=await worker.recognize(layer)
        return r.data.text.split(/\r?\n/).filter(l=>l.trim()).map(l=>l.replace(/([\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/g,'$1'))
      }
      if(!window.Tesseract)await new Promise((ok,fail)=>{
        const el=document.createElement('script');el.src=base+'tesseract.min.js'
        el.onload=ok;el.onerror=fail;document.head.append(el)
      })
      return await new Promise((resolve,reject)=>{
        let ended=false,retry=false
        const timer=setTimeout(()=>{ended=true;reject(Error('识别用时过长，请裁剪账单区域或粘贴文字。'))},60000)
        const fail=e=>{clearTimeout(timer);ended=true;reject(e)}
        Tesseract.createWorker(['chi_sim','eng'],1,{
          workerPath:base+'worker.min.js',corePath:base+'tesseract-core-lstm.wasm.js',
          langPath:base.slice(0,-1),workerBlobURL:false,cacheMethod:'none',
          logger:m=>{if(m.status==='recognizing text')progress(Math.round(100*m.progress),retry)},
          errorHandler:fail
        }).then(async w=>{
          if(ended){w.terminate();return}
          worker=w
          await w.setParameters({tessedit_pageseg_mode:'11'})
          const pages=[await read(1300)]
          if(creditDay&&layer.width>900&&!ended){
            const result=Scan.credit(pages,creditDay)
            // Reuse the loaded model. Never join a label in one read to a value in another.
            if(!result.excluded&&(result.uncertain||(!Object.keys(result.values).length&&result.options.length))){
              retry=true
              pages.push(await read(850))
            }
          }
          clearTimeout(timer);resolve(pages)
        }).catch(fail)
      })
    }finally{
      URL.revokeObjectURL(url)
      if(worker)try{await worker.terminate()}catch{}
    }
  }
  function updates(){
    const release=13,sw=navigator.serviceWorker
    const $=q=>document.querySelector(q)
    const check=$('#checkUpdate'),open=$('#newBuild'),status=$('#updateStatus'),badge=$('#offlineBadge')
    const lan=location.protocol==='http:'&&!window.isSecureContext
    const supported=!!sw&&window.isSecureContext
    let state={release,lan,supported,checking:supported,core:false,ocr:false,newer:false}
    function setState(patch){
      state={...state,...patch}
      if(badge){
        badge.dataset.ready=String(state.core)
        badge.textContent=lan?'同一 Wi-Fi 临时使用':!supported?'当前浏览器无法离线':state.core?'离线已就绪':state.checking?'正在准备离线文件…':'离线尚未就绪'
      }
      if(check&&state.newer){
        open.hidden=false
        check.textContent='打开新版'
        status.textContent='保留本机账本'
      }
      window.dispatchEvent(new Event('offwork-state'))
    }
    setState({})
    const get=()=>state
    if(!supported){
      if(check){check.disabled=true;check.textContent=lan?'v13 · 重新打开需连接 Mac':'v13 · 请用 Safari 打开'}
      if(lan){
        $('#localTip').hidden=false
        $('.helper').textContent='直连说明'
        $('.install-tip').textContent='只在此入口保存。离开前请导出备份。'
      }
      return {get}
    }
    const ask=(worker,action,ms=3800)=>new Promise(resolve=>{
      const channel=new MessageChannel()
      const done=value=>{clearTimeout(timer);channel.port1.close();resolve(value)}
      const timer=setTimeout(()=>done(null),ms)
      channel.port1.onmessage=e=>done(e.data)
      try{worker.postMessage('offwork-'+action,[channel.port2])}catch{done(null)}
    })
    const register=()=>sw.register('./sw.js',{updateViaCache:'none'})
    const offer=active=>{if(active>release)setState({newer:true,checking:false})}
    async function inspect(action='cache'){
      const worker=sw.controller
      if(!worker)return null
      const info=await ask(worker,action,action==='cache'?3800:60000)
      if(worker!==sw.controller)return null
      if(info?.release){
        setState({checking:false,core:!!info.core,ocr:!!info.ocr})
        offer(info.release)
        return info
      }
      if(action==='cache'){
        setState({checking:false,core:false,ocr:false})
        offer(await ask(worker,'version'))
      }
      return null
    }
    const verify=()=>inspect().catch(()=>setState({checking:false}))
    sw.addEventListener('controllerchange',verify)
    // Check the installed copy independently of a network update. A blocked host must never stall startup.
    if(sw.controller)verify()
    register().then(()=>sw.ready).then(verify).catch(()=>{if(!sw.controller)setState({checking:false})})
    setTimeout(()=>{if(state.checking)setState({checking:false})},15000)
    window.addEventListener('pageshow',()=>{if(sw.controller)verify()})
    async function update(){
      if(!navigator.onLine)throw Error()
      const reg=await sw.getRegistration()||await register()
      if(!reg.installing&&!reg.waiting)await reg.update()
      const worker=reg.installing||reg.waiting||reg.active
      if(!worker)throw Error()
      await new Promise((resolve,reject)=>{
        const timeout=setTimeout(()=>finish(false),24000)
        function finish(ok){
          clearTimeout(timeout);worker.removeEventListener('statechange',test)
          if(ok)resolve();else reject(Error())
        }
        function test(){
          if(worker.state==='activated')finish(true)
          else if(worker.state==='redundant')finish(false)
        }
        worker.addEventListener('statechange',test);test()
      })
      const info=await inspect()
      if(!info||info.release<release)throw Error()
      return info
    }
    let last=Date.now(),pending
    function refresh(){
      if(pending)return pending
      last=Date.now()
      check.disabled=true
      let timer
      pending=Promise.race([update(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error()),30000)})])
        .finally(()=>{clearTimeout(timer);check.disabled=false;pending=null})
      return pending
    }
    async function prepare(action){
      if(action==='update')return refresh()
      if(!sw.controller)await refresh()
      const info=await inspect(action)
      if(!info?.core||(action==='ocr'&&!info.ocr))throw Error()
      return info
    }
    open.onclick=()=>location.reload()
    check.onclick=async()=>{
      if(state.newer)return location.reload()
      status.textContent='检查中…'
      try{await refresh();if(!state.newer)status.textContent='已是最新版'}
      catch{if(!state.newer)status.textContent='暂时连不上更新服务，账本已保留。'}
    }
    function auto(){
      if(sw.controller)verify()
      if(!state.newer&&Date.now()-last>=60000)refresh().catch(()=>{})
    }
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)auto()})
    window.addEventListener('online',()=>{last=0;auto()})
    return {get,prepare,verify}
  }
  return {preset,download,loadBackup,ocr:async(file,progress)=>(await ocr(file,progress))[0],creditPhotos:ocr,offline:updates()}
})()
