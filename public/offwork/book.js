// Money is stored in fen. Date keys always refer to a local calendar day.
globalThis.Book = (() => {
  const pad = n => String(n).padStart(2,'0')
  const key = d => [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')
  const date = s => new Date(s+'T12:00:00')
  const validDate = s => /^20\d\d-\d\d-\d\d$/.test(s) && key(date(s))===s
  const offset = (s,n) => {const d=date(s); d.setDate(d.getDate()+n); return key(d)}
  const diff = (a,b) => Math.round((date(a)-date(b))/86400000)
  const month = s => s.slice(0,7)
  const days = m => {const d=date(m+'-01'); d.setMonth(d.getMonth()+1,0); return d.getDate()}
  function later(s,n) {
    const d=date(s), day=d.getDate()
    d.setMonth(d.getMonth()+n,1)
    d.setDate(Math.min(day,days(month(key(d)))))
    return key(d)
  }
  const sunday = s => date(s).getDay()===0
  const allDays = m => Array.from({length:days(m)},(_,i)=>m+'-'+pad(i+1))
  const sum = (a,f=t=>t.amount) => a.reduce((n,t)=>n+f(t),0)
  const positive = n=>Math.max(0,n)
  const okMoney = n=>Number.isSafeInteger(n)&&n>=0&&n<1e12
  function fen(str) {
    const s=String(str).normalize('NFKC').trim().replace(/^[¥￥]\s*/,'')
    if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(s))throw Error('金额请填非负数字，最多保留两位小数。')
    const [whole,part='']=s.replaceAll(',','').split('.')
    const n=Number(whole)*100+Number(part.padEnd(2,'0'))
    if(!okMoney(n))throw Error('请检查金额大小。')
    return n
  }
  // Only settled cash flows affect the account balance. Estimated wages and old bills do not.
  const cashFlow=t=>t.kind==='income'?t.amount:
    (t.kind==='expense'||t.kind==='settle')?-t.amount:0
  const forWages=t=>['expense','huabei','bonus','cut'].includes(t.kind)
  // Unconfirmed default lunches remain a payroll estimate. Keep legacy cash lunches.
  const mealMode=v=>v?.payment||(v&&!v.billed?'cash':'included')
  function transactions(s){
    const rows=s.items.map((v,i)=>({...v,index:i}))
    for(const [day,v] of Object.entries({...s.meals,...s.shifts})){
      const via=mealMode(v)
      if(!v.meal||via==='included')continue
      rows.push({kind:via==='huabei'?'huabei':'expense',amount:v.meal,day,note:'午饭',lunch:true})
    }
    return rows
  }
  // A reconciliation stores the difference against the entries already recorded.
  // Re-entering the same cumulative amount is idempotent. New purchases still count.
  function spending(s,m,rows=transactions(s)){
    const entries=rows.filter(t=>month(t.day)===m&&['expense','huabei'].includes(t.kind))
    const other=sum(entries.filter(t=>t.kind==='expense'))
    const recorded=sum(entries.filter(t=>t.kind==='huabei'))
    const adjustment=s.funds?.months[m]?.delta??0
    const huabei=recorded+adjustment
    return {entries,other,recorded,adjustment,huabei,spent:huabei+other}
  }
  function cashSince(rows,day){
    return sum(rows.filter(t=>t.day>=day),cashFlow)
  }
  function creditFlow(s,rows){
    return sum(rows,t=>t.kind==='huabei'?t.amount:t.kind==='settle'?-t.amount:0)+
      sum(Object.values(s.funds?.months||{}),t=>t.delta)
  }
  // Keep the v11 cash snapshot intact. Only net is shown as 总资产.
  const netAssets=(balance,due)=>balance===null?null:balance-due
  function overview(s,day){
    const rows=transactions(s),cash=s.funds?.cash
    const assets=cash?cash.amount+cashSince(rows,cash.day)-cash.base:null
    const due=creditFlow(s,rows)+(s.funds?.credit?.delta??0)
    return {...spending(s,month(day),rows),assets,due,net:netAssets(assets,due)}
  }
  function reconcile(s,day,{assets,huabei,due}){
    if(!validDate(day)||![assets,huabei,due].every(n=>n===undefined||okMoney(n)))
      throw Error('请核对金额和日期。')
    const f=s.funds??={months:{}},rows=transactions(s)
    if(assets!==undefined)f.cash={day,amount:assets,base:cashSince(rows,day)}
    if(huabei!==undefined)f.months[month(day)]={day,delta:huabei-spending(s,month(day),rows).recorded}
    if(due!==undefined)f.credit={day,delta:due-creditFlow(s,rows)}
  }
  // A missing field in a photo must not move the other balance through creditFlow.
  function creditSnapshot(s,day,{huabei,due}){
    if(huabei===undefined&&due===undefined)throw Error('请先核对花呗金额。')
    reconcile(s,day,{huabei,due:due===undefined?overview(s,day).due:due})
    if(huabei===undefined||due===undefined)s.funds.credit.partial=true
  }
  function checkFunds(s){
    const f=s.funds
    const valid=n=>Number.isSafeInteger(n)&&Math.abs(n)<1e14
    const fix=v=>v&&validDate(v.day)&&valid(v.delta)
    if(f!==undefined){
      if(!f||!f.months||typeof f.months!=='object'||Array.isArray(f.months)||
         (f.cash!==undefined&&(!f.cash||!validDate(f.cash.day)||!okMoney(f.cash.amount)||!valid(f.cash.base)))||
         (f.credit!==undefined&&!fix(f.credit)))throw Error('请检查账户余额或花呗记录。')
      for(const [m,v] of Object.entries(f.months)){
        if(!fix(v)||month(v.day)!==m)throw Error('请检查花呗对账月份。')
        if(!okMoney(spending(s,m).huabei))throw Error('花呗月消费会超出范围，请先核对该月累计。')
      }
      if(f.cash&&!valid(f.cash.amount+cashSince(transactions(s),f.cash.day)-f.cash.base))
        throw Error('请核对账户余额。')
    }
    if(!okMoney(creditFlow(s,transactions(s))+(f?.credit?.delta??0)))
      throw Error('花呗待还超出范围。请核对待还金额或先撤销对应的还款。')
  }
  function basis(s,m) {
    if(s.plan.divisors[m])return s.plan.divisors[m]
    if(m===month(s.plan.start))return days(m)
    return allDays(m).filter(d=>!sunday(d)).length
  }
  const rate = (s,d)=>d<s.plan.regular?s.plan.trialPay:s.plan.pay
  const bookDays = s=>Object.keys(s.shifts).sort()
  const defaultHours=Object.freeze({start:'08:30',pause:'12:00',resume:'13:30',end:'18:00'})
  function checkHours(hours){
    const {start,pause,resume,end}=hours||{}
    if(![start,pause,resume,end].every(t=>typeof t==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t))||
       !(start<pause&&pause<=resume&&resume<end))
      throw Error('请按上班、午休开始、午休结束、下班的顺序填写同一天的时间。')
  }
  // Recompute from the device clock after sleep or reload. Never accrue into the ledger.
  function workClock(gross,now,hours=defaultHours){
    const seconds=t=>Number(t.slice(0,2))*3600+Number(t.slice(3))*60
    const [start,pause,resume,end]=[hours.start,hours.pause,hours.resume,hours.end].map(seconds)
    const current=now.getHours()*3600+now.getMinutes()*60+now.getSeconds()
    const elapsed=positive(Math.min(current,pause)-start)+positive(Math.min(current,end)-resume)
    const total=pause-start+end-resume
    const phase=current<start?'before':current>=end?'after':current>=pause&&current<resume?'break':'work'
    const earned=Math.floor(gross/total)*elapsed+Math.round((gross%total)*elapsed/total)
    return {phase,elapsed,total,earned}
  }
  const lunch=(s,d)=>s.shifts[d]??s.meals?.[d]??{meal:s.plan.meal}
  const mealFor=(s,d)=>lunch(s,d).meal
  // An actual lunch before check-in replaces the estimate, without booking a second expense.
  function setMeal(s,d,amount,billed=false,payment){
    if(s.shifts[d]?.type==='paid')throw Error('带薪休假免午饭。')
    const meal=amount??s.plan.meal,record={meal,billed:!!meal&&billed}
    if(payment)record.payment=payment
    if(s.shifts[d])Object.assign(s.shifts[d],record)
    else{
      s.meals??={}
      if(amount===null)delete s.meals[d]
      else s.meals[d]=record
    }
  }
  function logShift(s,d,meal=mealFor(s,d),paid=false,billed=!!lunch(s,d).billed,payment=lunch(s,d).payment){
    s.shifts[d]={meal:paid?0:meal,type:paid?'paid':'work',billed:!paid&&!!meal&&billed}
    if(payment&&!paid)s.shifts[d].payment=payment
    if(s.meals)delete s.meals[d]
  }
  function checkIn(s,d){
    const v=lunch(s,d)
    logShift(s,d,v.meal,false,!!v.billed,mealMode(s.meals?.[d]))
  }
  // Use one rounding per payroll month, including a month with a pay change.
  function payroll(s) {
    const gross={}, partial={}, records={}
    let salary=0, meals=0, billedMeals=0, expenses=0, cuts=0, bonus=0, paid=0, used=0
    for(const d of bookDays(s)) {
      const m=month(d)
      partial[m]=(partial[m]||0)+rate(s,d)
      const next=Math.round(partial[m]/basis(s,m))
      const earned=next-(gross[m]||0)
      gross[m]=next
      salary+=earned
      meals+=s.shifts[d].meal
      if(s.shifts[d].billed)billedMeals+=s.shifts[d].meal
      records[d]=earned-s.shifts[d].meal
    }
    for(const t of s.items) {
      if(t.kind==='expense'||t.kind==='huabei')expenses+=t.amount
      if(t.kind==='cut')cuts+=t.amount
      if(t.kind==='bonus')bonus+=t.amount
      if(t.kind==='pay'){paid+=t.amount; used+=t.used}
    }
    const net=salary+bonus-meals-expenses-cuts
    // Billed lunches reduce daily net, but use cash only when the bill is repaid.
    const saved=positive(net+billedMeals-used), balance=sum(s.accounts,a=>a.balance)
    const gap=positive(balance-saved), target=balance+paid
    return {gross,records,salary,meals,billedMeals,expenses,cuts,bonus,paid,net,used,saved,balance,gap,target,
            progress:target?(target-gap)/target:0}
  }
  function daily(s,d) {
    const done=Object.hasOwn(s.shifts,d), meal=mealFor(s,d)
    // Match the same monthly rounding before and after check-in, down to the last fen.
    const m=month(d), divisor=basis(s,m)
    const prior=sum(bookDays(s).filter(k=>k<d&&month(k)===m),k=>rate(s,k))
    const gross=Math.round((prior+rate(s,d))/divisor)-Math.round(prior/divisor)
    const items=s.items.filter(t=>t.day===d && forWages(t))
    const extra=sum(items,t=>t.kind==='bonus'?t.amount:-t.amount)
    return {done,meal,billed:!!lunch(s,d).billed,gross,extra,net:gross-meal+extra}
  }
  function forecast(s,today) {
    const m=month(today)
    const dates=allDays(m).filter(d=>d>=s.plan.start&&(s.shifts[d]||(!sunday(d)&&d>=today)))
    const salary=Math.round(sum(dates,d=>rate(s,d))/basis(s,m))
    const meals=sum(dates,d=>mealFor(s,d))
    const other=sum(s.items.filter(t=>month(t.day)===m&&forWages(t)),t=>t.kind==='bonus'?t.amount:-t.amount)
    return {salary,meals,other,count:dates.length,net:salary-meals+other}
  }
  function schedule(s) {
    return s.accounts.flatMap(a=>a.bills.map(b=>({...b,account:a.id,name:a.name})))
      .sort((a,b)=>a.day.localeCompare(b.day))
  }
  function upcoming(s,today) {
    const rows=schedule(s), due=rows.filter(t=>t.day===rows[0].day)
    return {rows,first:rows[0]?.day,total:sum(due),due,soon:sum(rows.filter(t=>t.day>=today&&t.day<offset(today,7))),
            overdue:sum(rows.filter(t=>t.day<today))}
  }
  function combine(bills) {
    const byDate={}
    for (const t of bills) {
      if(!validDate(t.day)||!okMoney(t.amount)||!t.amount)throw Error('每期都要填写还款日和金额。')
      byDate[t.day]=(byDate[t.day]||0)+t.amount
    }
    return Object.keys(byDate).sort().map(day=>({day,amount:byDate[day]}))
  }
  function repay(s,id,amount,day,fromSaved,billDay='') {
    const a=s.accounts.find(a=>a.id===id)
    if(!a||!amount||!okMoney(amount)||amount>a.balance)throw Error('请填大于零且不超过该平台余额的还款金额。')
    if(billDay&&!a.bills.some(b=>b.day===billDay))throw Error('这期账单有变化，请重新选择。')
    const used=fromSaved?Math.min(amount,payroll(s).saved):0, parts=[]
    let left=amount
    const order=billDay?[...a.bills.filter(b=>b.day===billDay),...a.bills.filter(b=>b.day!==billDay)]:a.bills
    for(const b of order) {
      const n=Math.min(b.amount,left)
      if(n)parts.push({day:b.day,amount:n})
      b.amount-=n;left-=n
    }
    a.bills=a.bills.filter(b=>b.amount>0)
    a.balance-=amount
    s.items.push({kind:'pay',amount,used,day,account:id,parts,note:a.name})
  }
  function remove(s,i) {
    const t=s.items[i]
    if(t.kind==='pay'){
      const a=s.accounts.find(a=>a.id===t.account)
      if(!a)throw Error('无法找到还款平台。')
      a.balance+=t.amount
      a.bills=combine([...a.bills,...t.parts])
    }
    s.items.splice(i,1)
  }
  function checkWallet(p) {
    if(p.payDays!==undefined&&(!Array.isArray(p.payDays)||p.payDays.length!==2||
      !p.payDays.every(n=>Number.isInteger(n)&&n>=1&&n<=31)||p.payDays[1]<p.payDays[0]))
      throw Error('请按先后顺序填写每月发薪的起止日，范围 1 到 31 号。')
    if(p.cash!==undefined&&(!p.cash||!okMoney(p.cash.amount)||typeof p.cash.day!=='string'||!validDate(p.cash.day)))
      throw Error('请检查手头余额及记录日期。')
    return p
  }
  function check(s) {
    const p=s.plan
    if(s.version!==1||!validDate(p.start)||!validDate(p.regular)||p.start>p.regular||
      ![p.pay,p.trialPay,p.meal].every(okMoney)||(p.noSalary===true?(p.pay!==0||p.trialPay!==0):(!p.pay||!p.trialPay)))
      throw Error('请检查入职、转正日期和月薪。')
    if(p.hours!==undefined)checkHours(p.hours)
    checkWallet(p)
    const validLunch=v=>v&&okMoney(v.meal)&&(v.payment===undefined||['included','cash','huabei'].includes(v.payment))&&(v.billed===undefined||typeof v.billed==='boolean')
    if(s.meals!==undefined){
      if(!s.meals||typeof s.meals!=='object'||Array.isArray(s.meals))throw Error('请检查午饭记录。')
      for(const [d,entry] of Object.entries(s.meals))
        if(!validDate(d)||d<p.start||s.shifts[d]||!validLunch(entry))throw Error('请检查未打卡的午饭日期和金额。')
    }
    for(const [m,n] of Object.entries(p.divisors))
      if(!validDate(m+'-01')||!Number.isInteger(n)||n<1||n>days(m)) throw Error('请检查当月计薪天数。')
    for(const [d,v] of Object.entries(s.shifts))
      if(!validDate(d)||d<p.start||!validLunch(v)||(v.type==='paid'&&v.billed))throw Error('打卡日期不能早于入职日期，请检查午饭金额。')
    const ids=new Set()
    for(const a of s.accounts){
      if(typeof a.name!=='string'||!a.name.trim()||a.name.length>32||!Number.isSafeInteger(a.id)||ids.has(a.id))
        throw Error('请检查平台名称。')
      ids.add(a.id)
      if(!okMoney(a.balance)||sum(a.bills)>a.balance)throw Error('各期待还之和超过了总待还，请核对金额。')
      if(combine(a.bills).length!==a.bills.length)throw Error('请合并同一天的账单。')
    }
    for (const t of s.items) {
      if(!validDate(t.day)||!okMoney(t.amount)||!t.amount||!['pay','cut','bonus','expense','huabei','settle','income'].includes(t.kind))
        throw Error('请检查记录的日期和金额。')
      if(t.kind==='pay'&&(!ids.has(t.account)||!okMoney(t.used)||t.used>t.amount||
          sum(combine(t.parts))>t.amount))throw Error('请检查还款记录。')
    }
    checkFunds(s)
    return s
  }
  return {overview,netAssets,spending,mealMode,reconcile,creditSnapshot,checkIn,key,date,validDate,offset,diff,month,days,later,sunday,allDays,sum,fen,basis,rate,bookDays,
    defaultHours,workClock,setMeal,logShift,payroll,daily,forecast,schedule,upcoming,combine,repay,remove,checkWallet,check}
})()

// Calendar snapshots are explicitly exported by the user, never synced.
globalThis.reminderFile = function(s,today,details=false) {
  const rows=Book.schedule(s).filter(b=>b.day>=today)
  const stamp=new Date().toISOString().replaceAll(/[-:]/g,'').split('.')[0]+'Z'
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//OffworkCat//Calendar//ZH','CALSCALE:GREGORIAN']
  const escapeText=t=>t.replaceAll('\\','\\\\').replace(/[\r\n]/g,' ').replace(/[,;]/g,'\\$&')
  for(const day of new Set(rows.map(t=>t.day))){
    const list=rows.filter(t=>t.day===day), when=day.replaceAll('-','')
    const title=details?'还款日 ¥'+(Book.sum(list)/100).toFixed(2):'还款日'
    lines.push('BEGIN:VEVENT','UID:offworkcat-'+when+'@offwork.local','DTSTAMP:'+stamp,
      'DTSTART:'+when+'T090000','DTEND:'+when+'T091500','CLASS:PRIVATE','SUMMARY:'+title)
    if(details)lines.push('DESCRIPTION:'+list.map(t=>escapeText(t.name)+' ¥'+(t.amount/100).toFixed(2)).join('\\n'))
    for(const trigger of ['-P1D','PT0S'])lines.push('BEGIN:VALARM','TRIGGER:'+trigger,'ACTION:DISPLAY','DESCRIPTION:'+title,'END:VALARM')
    lines.push('END:VEVENT')
  }
  lines.push('END:VCALENDAR')
  const encoder=new TextEncoder()
  return lines.map(line=>{
    let result='',len=0
    for(const ch of line){
      const n=encoder.encode(ch).length
      if(len+n>75){result+='\r\n ';len=1}
      result+=ch;len+=n
    }
    return result
  }).join('\r\n')+'\r\n'
}
