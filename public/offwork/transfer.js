// A private snapshot for importing bills and meals without sending them to a server.
globalThis.Transfer=(()=>{
  const normalize=name=>name.normalize('NFKC').replace(/\s|\([^)]*\)/g,'').replace(/^(京东|支付宝)(?=白条|先享后付|花呗)/,'')
  const day=s=>s.slice(0,4)+'-'+s.slice(4,6)+'-'+s.slice(6)
  function walletPlan(extra,today){
    if(!Array.isArray(extra)||extra.length!==4||typeof extra[2]!=='string'||!/^\d{8}$/.test(extra[2]))throw Error()
    const cash={day:day(extra[2]),amount:extra[3]}
    if(cash.day>today)throw Error()
    return Book.checkWallet({payDays:extra.slice(0,2),cash})
  }
  function decode(code,today){
    const prefix='OFFWORK-WALLET1:'
    if(typeof code!=='string'||code.length>4096)throw Error('请拍摄「下班啦」的账本码或余额补录码。原账本未改动。')
    code=code.trim()
    if(code.startsWith(prefix)){
      let fields
      try{fields=JSON.parse(code.slice(prefix.length))}catch{}
      if(!Array.isArray(fields)||fields.length!==4||typeof fields[2]!=='string'||!/^\d{8}$/.test(fields[2])||!Book.validDate(day(fields[2])))
        throw Error('补录码内容不完整。请从相册选择原图，或在「设置」里点「手头余额与发薪日」手动填写。')
      if(day(fields[2])>today)throw Error('补录日期 '+day(fields[2])+' 晚于手机日期 '+today+'。请核对手机日期或手动记录余额。')
      if(typeof Book.checkWallet!=='function')throw Error('页面还没更新完成，请联网后重新打开原来的小猫图标。')
      return {walletOnly:true,plan:walletPlan(fields,today)}
    }
    if(/^https?:\/\//i.test(code))throw Error('这是网页链接。请拍账本码或余额补录码，安装二维码不能导入。')
    if(!code.startsWith('OFFWORK1:'))throw Error('未识别这种码。请检查更新，或在「设置」里点「手头余额与发薪日」手动填写。')
    try{
      const payload=new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(code.slice(9)),c=>c.charCodeAt(0)))
      const [[start,regular,trialPay,pay,meal],accounts,meals,extra]=JSON.parse(payload)
      const plan={start:day(start),regular:day(regular),trialPay,pay,meal,divisors:{}}
      // The optional final tuple is ignored by earlier readers. Zero is a real cash snapshot.
      if(extra!==undefined)Object.assign(plan,walletPlan(extra,today))
      const data={version:1,hidden:false,plan,items:[],shifts:{},meals:{},accounts:[]}
      const names=new Set()
      for(const [name,balance,partial,rows] of accounts){
        const key=normalize(name)
        if(!key||names.has(key)||![0,1].includes(partial))throw Error()
        names.add(key)
        const bills=Book.combine(rows.map(([d,amount])=>({day:day(d),amount})))
        data.accounts.push({id:names.size,name,balance,partial:!!partial,bills})
      }
      for(const [d,amount,billed,logged] of meals){
        const date=day(d)
        if(!Book.validDate(date)||date>today||data.shifts[date]||data.meals[date]||
           ![0,1].includes(billed)||![0,1].includes(logged))throw Error()
        if(logged)Book.logShift(data,date,amount,false,!!billed)
        else Book.setMeal(data,date,amount,!!billed)
      }
      if(plan.start>today||(!accounts.length&&!meals.length))throw Error()
      return Book.check(data)
    }catch{throw Error('账本码无效或日期有误，原账本未改动。')}
  }
  // A complete snapshot can assign the remainder without replacing local balances or payments.
  function completeSchedule(book,old,full){
    const missing=old.balance-Book.sum(old.bills)
    if(!missing||full.name!==old.name||full.partial||Book.sum(full.bills)!==full.balance)return
    const paid=book.items.filter(t=>t.kind==='pay'&&t.account===old.id)
    const parts=paid.flatMap(t=>t.parts)
    if(old.balance!==full.balance&&
       (old.balance+Book.sum(paid)!==full.balance||Book.sum(parts)!==Book.sum(paid)))return
    const known=Book.combine(old.balance===full.balance?old.bills:old.bills.concat(parts))
    const byDate=new Map(full.bills.map(b=>[b.day,b.amount]))
    for(const b of known){
      const amount=byDate.get(b.day)
      if(!amount||amount<b.amount)return
      byDate.set(b.day,amount-b.amount)
    }
    const extra=Array.from(byDate,([day,amount])=>({day,amount})).filter(b=>b.amount)
    if(Book.sum(extra)!==missing)return
    old.bills=Book.combine(old.bills.concat(extra))
    return {name:old.name,extra,bills:old.bills}
  }
  function merge(local,incoming){
    if(incoming.walletOnly&&!local)throw Error('这张码只补余额和发薪日。请从原来的主屏幕图标打开已有账本，再拍照导入。')
    const next=local?JSON.parse(JSON.stringify(local)):{...incoming,plan:{...incoming.plan},shifts:{},meals:{},accounts:[]}
    const skipped=[],added=[],changes=[],completed=[]
    const details=[]
    for(const k of ['payDays','cash']){
      if(incoming.plan[k]===undefined)continue
      if(local?.plan[k]!==undefined){
        if(JSON.stringify(local.plan[k])!==JSON.stringify(incoming.plan[k]))
          skipped.push(k==='cash'?'手头余额':'发薪日')
        continue
      }
      next.plan[k]=incoming.plan[k]
      details.push(k)
    }
    // A wallet-only scan must never touch accounts, shifts, meals or payments.
    if(incoming.walletOnly)return {next:Book.check(next),added,changes,skipped,completed,details}
    let id=Math.max(0,...next.accounts.map(a=>a.id))
    for(const a of incoming.accounts){
      const matches=next.accounts.filter(b=>normalize(b.name)===normalize(a.name))
      if(matches.length){
        const update=matches.length===1&&completeSchedule(next,matches[0],a)
        if(update)completed.push(update)
        else skipped.push(a.name)
        continue
      }
      next.accounts.push({...a,id:++id})
      added.push(a)
    }
    // A repeat scan to complete an existing bill must keep any meal edits on this device.
    const scheduleOnly=incoming.accounts.length>0&&!added.length
    if(!scheduleOnly)for(const d of Object.keys({...incoming.shifts,...incoming.meals}).sort()){
      if(d<next.plan.start||next.shifts[d]?.type==='paid'){skipped.push(d+' 午饭');continue}
      const value=incoming.shifts[d]||incoming.meals[d]
      const old=next.shifts[d]||next.meals?.[d]
      const log=!!incoming.shifts[d]&&(!local||(!old&&!local.accounts.length&&!Object.keys(local.shifts).length&&local.plan.start===d))
      // A settings-only book may contain the auto-filled first lunch. Preserve actual edits.
      if(old&&old.meal===value.meal&&!!old.billed===value.billed)continue
      if(old&&(old.meal!==next.plan.meal||old.billed||!next.shifts[d])){
        skipped.push(d+' 午饭');continue
      }
      if(log)Book.logShift(next,d,value.meal,false,value.billed)
      else Book.setMeal(next,d,value.meal,value.billed)
      changes.push({day:d,...value,log})
    }
    return {next:Book.check(next),added,changes,skipped,completed,details}
  }
  async function read(file,today){
    if(file.size>25*1024*1024)throw Error('请选择小于 25 MB 的账本码图片。')
    const img=new Image(),url=URL.createObjectURL(file)
    try{
      img.src=url
      await img.decode()
      const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true})
      const scale=Math.min(1,1800/Math.max(img.width,img.height))
      canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale)
      ctx.drawImage(img,0,0,canvas.width,canvas.height)
      const pixels=ctx.getImageData(0,0,canvas.width,canvas.height)
      const hit=jsQR(pixels.data,pixels.width,pixels.height,{inversionAttempts:'dontInvert'})
      if(!hit)throw Error('没读到完整的账本码。请拍清整个二维码和四周白边。')
      return decode(hit.data,today)
    }finally{URL.revokeObjectURL(url)}
  }
  return {read,decode,merge}
})()
