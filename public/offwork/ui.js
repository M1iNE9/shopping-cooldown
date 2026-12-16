;(() => {
'use strict'
const $=q=>document.querySelector(q), $$=q=>Array.from(document.querySelectorAll(q))
const {key,date,validDate,offset,diff,month,later,sunday,allDays,sum,fen,basis,rate,bookDays,
       payroll,daily,forecast,upcoming,combine,repay,remove,check}=Book

const todayKey=()=>key(new Date())
const storageKey='offwork-cat-v1'
let today=todayKey(), s, raw, busy=false, timer, currentSave
const modal=$('#modal'), body=$('#body')
const esc=str=>String(str??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))
const currencyFormat=new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
const qnum=n=>currencyFormat.format(n/100)
const money=n=>s.hidden?'••••':(n<0?'−':'')+'¥'+qnum(Math.abs(n))
const dec=n=>n==null?'':String(n/100)
const md=d=>Number(d.slice(5,7))+'月'+Number(d.slice(8))+'日'
const weekday=d=>'日一二三四五六'[date(d).getDay()]
const when=d=>{const n=diff(d,today);return n<0?'已过 '+(-n)+' 天':n===0?'今天到期':n===1?'明天到期':n+' 天后'}
const iconPaths={
  edit:'<path d="m4 16 12-12a2.8 2.8 0 0 1 4 4L8 20l-5 1Zm10-10 4 4"/>',
  eye:'<path d="M2 12Q12-4 22 12 12 28 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  blind:'<path d="m3 3 18 18M9 5Q16 3 22 12l-3 4M5 7l-3 5q7 11 16 5M10 10q-2 5 4 4"/>',
  book:'<rect x="5" y="3" width="15" height="18" rx="2"/><path d="M9 3v18M3 7h4m-4 5h4m-4 5h4m6-9h4"/>',
  gear:'<path d="M10 2h4l.8 2.5 2 .9 2.4-1 2 3.5-1.8 2V14l1.8 2-2 3.5-2.4-1-2 .9L14 22h-4l-.8-2.6-2-.9-2.4 1-2-3.5 1.8-2v-4.1l-1.8-2 2-3.5 2.4 1 2-.9Z"/><circle cx="12" cy="12" r="3.3"/>',
  plus:'<path d="M12 4v16M4 12h16"/>',right:'<path d="m9 5 7 7-7 7"/>',left:'<path d="m15 5-7 7 7 7"/>',
  close:'<path d="m5 5 14 14M19 5 5 19"/>',check:'<path d="m4 12 5 5L20 6"/>',
  flag:'<path d="M5 21V3m0 1c5-4 9 4 15 0v10c-6 4-10-4-15 0Z"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-13 5h2m4 0h2"/>',
  stamp:'<path d="M5 3h14v18l-7-4-7 4Z"/><path d="m9 10 2 2 4-5"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.5"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
  scan:'<path d="M3 8V4h5m8 0h5v4m0 8v4h-5m-8 0H3v-4m0-4h18"/>'
}
const svg=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9" aria-hidden="true">'+iconPaths[k]+'</svg>'
const btn=(action,text,cls='ghost',id='')=>'<button type="button" class="'+cls+'" data-action="'+action+'" data-id="'+esc(id)+'">'+text+'</button>'
const note=txt=>'<div class="note">'+txt+'</div>'
const row=(label,value)=>'<div class="row"><span>'+label+'</span><strong>'+value+'</strong></div>'
const item=(label,sub,action='')=>'<div class="item"><div><b>'+label+'</b><small>'+sub+'</small></div>'+action+'</div>'
const input=(name,label,value='',other='')=>'<label>'+label+'<input name="'+name+'" value="'+esc(value)+'" '+other+'></label>'
const amount=(name,label,value)=>input(name,label,dec(value),'inputmode="decimal" autocomplete="off" placeholder="0.00"')
const dayInput=(name,label,d=today,opt='')=>input(name,label,d,'type="date" min="2000-01-01" max="2099-12-31" '+opt)
const submit=label=>'<button class="solid" type="submit">'+label+'</button>'
const fields=html=>'<div class="two">'+html+'</div>'
const coinHTML='<canvas class="token" aria-hidden="true"></canvas>'
const drawCoins=()=>$$('.token').forEach(Art.coin)
function drawScene(){Art.scene($('#scene'),matchMedia('(max-width:680px)').matches)}
function toast(msg){
  clearTimeout(timer);$('#toast').hidden=false;$('#toast').textContent=msg
  timer=setTimeout(()=>{$('#toast').hidden=true},3600)
}
function error(msg){
  if(!modal.open)return toast(msg)
  $('#error').hidden=false;$('#error').textContent=msg
}
function close(){modal.close();body.innerHTML='';currentSave=null}
function show(title,html,fn){
  $('#dialogTitle').textContent=title;$('#error').hidden=true;$('#toast').hidden=true
  body.innerHTML=fn?'<form autocomplete="off">'+html+'</form>':html;currentSave=fn
  if(!modal.open)modal.showModal()
  modal.scrollTop=0;drawCoins()
}
function confirmAction(title,txt,action,fn){
  show(title,note(txt)+'<div class="bar">'+btn('close','取消')+'<button class="danger">'+action+'</button></div>',fn)
}
function celebrate(){
  const wrap=$('#particles')
  wrap.replaceChildren()
  for(let i=0;i<30;i++){
    const el=document.createElement('span'), angle=Math.random()*Math.PI*2
    el.textContent=i%2?'✦':'●';el.style.color=['#fffbea','#ffd532','#f57946','#eaff86'][i%4]
    el.style.fontSize=(9+Math.random()*21)+'px'
    el.style.setProperty('--x',Math.cos(angle)*(90+Math.random()*140)+'px')
    el.style.setProperty('--y',Math.sin(angle)*(60+Math.random()*100)-45+'px')
    wrap.append(el)
  }
  setTimeout(()=>wrap.replaceChildren(),1600)
}
async function save(change,msg,happy=false) {
  if(busy)return
  busy=true
  try{
    const next=JSON.parse(JSON.stringify(s))
    change(next)
    const data=JSON.stringify(check(next))
    {
      if((localStorage.getItem(storageKey)||'')!==raw)throw Error('数据已变化，请重新打开页面。')
      localStorage.setItem(storageKey,data)
    }
    if(!raw)navigator.storage?.persist?.().catch(()=>{})
    raw=data;s=next
    $('#preset').value=''
    close();render();if(happy)celebrate()
    if(msg)toast(typeof msg==='function'?msg():msg)
    return true
  }catch(e){error(e.message||'保存失败，请重试。')}finally{busy=false}
}
let liveGross=null,weekBase=0
function weekAmount(earned=0){
  const field=$('#weekEarned'),text=money(weekBase+earned)
  if(field&&field.textContent!==text)field.textContent=text
}
const formatTime=seconds=>[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60]
  .map(n=>String(n).padStart(2,'0')).join(':')
function displayAmount(n){
  const [whole,frac]=qnum(Math.abs(n)).split('.')
  const value=s.hidden?'••••':(n<0?'−':'')+'<small>¥</small>'+whole
  const cents=s.hidden?'':'.'+frac
  const integer=$('#integer'),fraction=$('#fraction')
  if(integer.innerHTML!==value)integer.innerHTML=value
  if(fraction.textContent!==cents)fraction.textContent=cents
  $('#net').classList.toggle('long',!s.hidden&&Math.abs(n)>=1000000)
}
function updateIncome(now){
  if(liveGross===null)return
  const h=s.plan.hours||Book.defaultHours
  const {phase,elapsed,total,earned}=Book.workClock(liveGross,now,h)
  const status=$('#shiftStatus')
  const label=phase==='before'?h.start+' 开始':phase==='break'?'午休中 · '+h.resume+' 继续':
    phase==='after'?'下班啦，记得打卡':'已上班 '+formatTime(elapsed)
  if(status.dataset.phase!==phase)status.dataset.phase=phase
  if(status.textContent!==label)status.textContent=label
  const width=Number((100*elapsed/total).toFixed(3))+'%'
  if($('#workFill').style.width!==width)$('#workFill').style.width=width
  displayAmount(earned)
  weekAmount(earned)
}
function renderIncome(t,off,monthGross){
  const paid=s.shifts[today]?.type==='paid', live=!off&&!t.done
  liveGross=live?t.gross:null
  $('.hero').classList.toggle('counting',live)
  $('#shiftStatus').hidden=$('#workMeter').hidden=!live
  if($('#showRecap'))$('#showRecap').hidden=!t.done||s.hidden||paid
  $('#headlineText').textContent=off?'休息日 · 本月已赚':paid?'今天带薪休，赚了':t.done?'下班啦，今天赚了':'今天已赚'
  if(live){
    $('#workEnd').textContent=(s.plan.hours||Book.defaultHours).end+' 下班'
    updateIncome(new Date())
  }else{
    displayAmount(off?monthGross:t.gross)
    weekAmount()
  }
  const detail=off?(sunday(today)?'周日不自动记工资和午饭':'尚未入职'):s.hidden?'查看计算方式':
    t.done?'今日结余 '+money(t.net):(t.net<0?'预计结余 ':'预计能攒 ')+money(t.net)
  $('#equation').innerHTML=detail+' '+svg('info')
  $('#meal').hidden=off||paid||s.hidden
  $('#meal').innerHTML=$('#meal').hidden?'':'午饭 '+money(t.meal)+' '+svg('edit')
  $('#meal').title='修改今天的午饭金额'
}
const payText=days=>'每月 '+days[0]+(days[0]===days[1]?'':'–'+days[1])+' 号'
function renderWallet(){
  const v=Book.overview(s,today)
  const text=(selector,n,empty='待填写')=>{
    const node=$(selector)
    node.textContent=s.hidden?'••••':n===null?empty:money(n)
    node.classList.toggle('shortNum',n===null||node.textContent.length>10)
    node.classList.toggle('negative',!s.hidden&&n<0)
  }
  text('#netAssets',v.net)
  text('#assets',v.assets,'—')
  text('#creditDue',v.due)
  text('#spent',v.spent)
  text('#creditSpent',v.huabei)
  $('#walletAction').textContent=v.assets===null?'填写余额':'核对余额'
  $('#quickCredit').hidden=!Phone.creditPhotos
  const last=s.funds?.months[month(today)]?.day
  $('#lastCredit').textContent=last&&!s.hidden?'消费核对至 '+md(last):'可选 1–2 张'
  $('#assetSetup').hidden=!s.plan.noSalary
}
const dayField=(key,label,n)=>input(key,label,n??'','inputmode="numeric" maxlength="2" placeholder="选填"')
function wallet(){
  const v=Book.overview(s,today),{cash,payDays}=s.plan
  const last=s.funds?.cash
  const previous=last?'上次核对于 '+last.day+'，当时账户余额为 '+money(last.amount)+'。':
    cash?'旧账本 '+cash.day+' 的手头余额为 '+money(cash.amount)+'。请重新核对今天的金额。':''
  show('核对钱包',
    input('cash','账户余额合计（元）',v.assets<0?'':dec(v.assets),'inputmode="decimal" required placeholder="银行卡、微信、支付宝和现金合计"')+
    '<p class="hint">填各账户现在的余额，不用先减花呗待还。'+previous+'</p>'+
    creditFields(v)+
    '<div class="monthHead" id="balancePreview" aria-live="polite"></div>'+
    note('总资产 = 账户余额 − 花呗总待还。打卡工资到账后再记入。')+
    '<details class="hours"><summary>发薪日 <span>'+(payDays?payText(payDays):'选填')+'</span></summary>'+
    fields(dayField('fromDay','每月最早发薪日',payDays?.[0])+dayField('toDay','每月最晚发薪日',payDays?.[1]))+'</details>'+
    submit('保存'),f=>save(x=>{
      if(!raw)x.plan.noSalary=true
      const balance=fen(f.get('cash')),credit=readCredit(f)
      const changed=credit.huabei!==v.huabei||credit.due!==v.due
      Book.reconcile(x,today,{assets:balance,...(changed?credit:{})})
      const a=f.get('fromDay').trim(),b=f.get('toDay').trim()
      if(a||b)x.plan.payDays=[Number(a||b),Number(b||a)]
      else delete x.plan.payDays
    },'已核对钱包'))
  bindCredit(v)
}
function creditFields(v){
  return fields(amount('huabei','本月花呗消费（元）',v.huabei)+amount('due','花呗总待还（元）',v.due))+
    '<p class="hint">消费填本月 1 日至今的累计。改完后，请按账单上的「全部待还」核对待还金额。</p>'
}
function readCredit(f){
  return {huabei:fen(f.get('huabei')),due:fen(f.get('due'))}
}
function bindCredit(v){
  const cumulative=$('#body [name=huabei]'),due=$('#body [name=due]'),cash=$('#body [name=cash]')
  let manual=false
  function preview(e){
    if(due&&e?.target===due)manual=true
    const box=$('#balancePreview')
    try{
      const spent=cumulative?fen(cumulative.value):v.huabei
      if(cumulative&&!manual)due.value=dec(Math.max(0,v.due+spent-v.huabei))
      const left=due?fen(due.value):v.due
      const balance=cash?(cash.value.trim()?fen(cash.value):null):v.assets
      const net=Book.netAssets(balance,left)
      box.innerHTML=(net===null?'':row('总资产',money(net)))+
        row('本月已花',money(spent+v.other))
    }catch{box.textContent='请填完整金额，最多两位小数。'}
  }
  $('#body form').oninput=preview
  preview()
}
function credit(){
  const v=Book.overview(s,today)
  show('更新花呗',creditFields(v)+
    '<div class="bar">'+btn('scan',svg('scan')+'选账单截图')+btn('paste','粘贴文字')+'</div><div id="scanList" class="wrap hint" aria-live="polite"></div>'+
    row('本月其他支付',money(v.other))+'<div id="balancePreview" class="monthHead" aria-live="polite"></div>'+
    note('花呗累计填扣掉退款后的金额，重复更新不会多算。还过款请先记还款，再核对余额。')+
    submit('保存花呗')+btn('expense','记一笔花呗还款','ghost','settle'),f=>
      save(x=>Book.reconcile(x,today,readCredit(f)),'花呗已核对'))
  bindCredit(v)
}
function spending(day=today){
  const m=month(day),first=m+'-01',v=Book.spending(s,m),fix=s.funds?.months[m]
  const rows=v.entries.slice().reverse().sort((a,b)=>b.day.localeCompare(a.day))
  show('每月消费','<div class="row">'+(first>'2000-01-01'?btn('spending','上月','link',later(first,-1)):'<span></span>')+
    '<b>'+m+'</b>'+(m<month(today)?btn('spending','下月','link',later(first,1)):btn('spending','本月','link',today))+'</div>'+
    '<div class="monthHead">'+row('合计已花',money(v.spent))+row('花呗消费',money(v.huabei))+row('其他支付',money(v.other))+'</div>'+
    (fix?note(md(fix.day)+' 已核对花呗。逐笔记录 '+money(v.recorded)+'，对账差额 '+money(v.adjustment)+'。'):'')+
    (m===month(today)?'<div class="bar">'+btn('credit','更新花呗')+btn('expense','记一笔','solid')+'</div>':btn('spending','回到本月','link',today))+
    (rows.map(t=>item(esc(t.note||kindLabels[t.kind])+'　'+money(t.amount),md(t.day)+' · '+kindLabels[t.kind],
      t.lunch?btn('day','修改','link',t.day):btn('remove','撤销','remove',t.index))).join('')||
      note(fix?'本月按花呗累计记录。':'这个月还没有记消费。'))+
    '<p class="hint">按自然月统计。还花呗、工资调整和预计午饭不算消费。实际午饭可在打卡日历选择支付方式。</p>')
}
function render(){
  document.body.classList.toggle('fresh',!raw)
  if(!raw){
    $('#introDate').textContent=md(today)+'　周'+weekday(today)
    Art.cat($('#cat'),false)
    return
  }
  const p=s.plan,t=daily(s,today),tot=payroll(s)
  const off=!t.done && (sunday(today)||today<p.start),isTrial=today<p.regular
  document.body.classList.toggle('assetOnly',!!p.noSalary)
  renderWallet()
  $('#hide').innerHTML=svg(s.hidden?'blind':'eye')
  $('#hide').title=s.hidden?'显示金额':'隐藏金额'
  $('#hide').setAttribute('aria-label',$('#hide').title)
  $('#date').innerHTML=md(today)+' 周'+weekday(today)+'<span>'+(isTrial?'试用期':'已转正')+' · '+(s.shifts[today]?.type==='paid'?'带薪休':off?'休息日':'上班第 '+(bookDays(s).filter(d=>d<today&&s.shifts[d].type!=='paid').length+1)+' 天')+'</span>'
  const monday=offset(today,-((date(today).getDay()+6)%7))
  const logged=bookDays(s).filter(d=>d>=monday&&d<=today)
  // Restore the gross for each booked day at the same monthly rounding used in payroll.
  // The time-based estimate only runs until that day's shift has been logged.
  weekBase=sum(logged,d=>tot.records[d]+s.shifts[d].meal)
  renderIncome(t,off,tot.gross[month(today)]||0)
  const noteLabel=$('#weekNote')
  if(noteLabel)noteLabel.textContent='已打卡 '+logged.length+' 天'+(liveGross!==null?' · 含今日实时估算':'')
  $('.hero').classList.toggle('checked',t.done)
  Art.cat($('#cat'),t.done||off)
  $('#checkin').classList.toggle('done',t.done)
  $('#checkin').innerHTML=t.done?svg('check')+'已下班':off?svg('calendar')+'查看日历':coinHTML+'下班打卡'
  $('#weekdays').innerHTML=Array.from({length:7},(_,i)=>{
    const d=offset(monday,i),shift=s.shifts[d],disabled=d>today||d<p.start
    return '<button class="day '+(d===today?'today ':'')+(shift?'logged':sunday(d)?'rest':'')+'" data-action="day" data-id="'+d+'" '+(disabled?'disabled':'')+'><span>周'+weekday(d)+' '+Number(d.slice(-2))+'</span><b>'+(shift?coinHTML+(shift.type==='paid'?'带薪休':'已打卡'):sunday(d)?'休息':d===today?'今天':disabled?'· · ·':'补打卡')+'</b></button>'
  }).join('')
  $('#foot').innerHTML=(p.noSalary?'':btn('formula',svg('info')+' 工资怎么算',''))+'<span class="center">'+svg('lock')+'账本仅存本机</span>'+btn('files','备份账本','link')
  drawCoins()
}
const mealLabels={included:'只算工资结余',huabei:'花呗支付',cash:'其他支付'}
function billedField(day){
  const via=Book.mealMode(s.shifts[day]||s.meals?.[day])
  return '<label>午饭怎么算<select name="payment">'+Object.entries(mealLabels).map(([value,label])=>
    '<option value="'+value+'" '+(value===via?'selected':'')+'>'+label+'</option>').join('')+'</select></label>'+
    '<p class="hint">默认只从工资估算里扣。已包含在花呗累计里的午饭保留默认。想单独记消费时，选花呗或其他支付。</p>'
}
function meal(){
  const t=daily(s,today),actual=t.done||s.meals?.[today]!==undefined
  show('今天的午饭',amount('meal','实际花了多少元',t.meal)+
    billedField(today)+note('只改 '+md(today)+' 的午饭。没花钱就填 0，不用另记支出。')+
    submit('保存饭钱')+(actual?btn('resetMeal','恢复默认 '+money(s.plan.meal),'link'):''),f=>
      save(x=>Book.setMeal(x,today,fen(f.get('meal')),f.get('payment')==='huabei',f.get('payment')),'今天的饭钱已更新'))
  const field=$('[name=meal]')
  field.focus();field.select()
}
function workHours(p){
  const h=p.hours||Book.defaultHours
  const time=(name,label,value)=>input(name,label,value,'type="time" required')
  return '<details class="hours"><summary>工作时间 <span>'+h.start+'–'+h.pause+' · '+h.resume+'–'+h.end+'</span></summary>'+
    fields(time('workStart','上班',h.start)+time('workEnd','下班',h.end))+
    fields(time('pause','午休开始',h.pause)+time('resume','午休结束',h.resume))+
    '<p class="hint">午休暂停估算。没有午休时，两个午休时间填同一时刻。只影响实时显示，不改日薪。</p></details>'
}
function formula(){
  const p=s.plan,mo=month(today),t=forecast(s,today)
  const v=daily(s,today),h=p.hours||Book.defaultHours
  const details=(sunday(today)&&!v.done)||today<p.start?'':row('全天日薪',money(v.gross))+
    row('午饭估算',money(v.meal))+(v.extra?row('其他收支',money(v.extra)):'')+
    row(v.done?'今日结余':'下班预计结余',money(v.net))+
    (v.done?'':note('今天已赚 = 全天日薪 × 已工作时长 ÷ 全天工时。按 '+h.start+'–'+h.pause+'、'+h.resume+'–'+h.end+' 实时估算。午饭和其他收支算入结余，打卡后才记入当天工资。'))
  show('这笔钱怎么算',details+row('本周已打卡工资',money(weekBase))+note('本周已赚按周一至今天的打卡工资加上今天尚未打卡的实时估算。打卡后只算一次。午饭和其他支出会从结余里扣除。')+note('按你提供的计薪规则估算。入职月用自然日，之后默认按非周日天数均摊。转正月按每天对应的月薪分段计算，每月合计再四舍五入。')+
    row('今天的日薪',money(rate(s,today))+' ÷ '+basis(s,mo)+' 天')+
    row('本月预计计薪',t.count+' 天')+row('本月预计工资',money(t.salary))+row('预计午饭',money(t.meals))+
    row('已记额外收支',money(t.other))+row('本月预计能攒',money(t.net))+
    note('这是工资估算。扣除打卡午饭和逐笔开销，花呗对账差额、到账收入和还款不参与估算。资产与消费请看「我的钱包」。')+
    btn('settings','修改计薪设置'))
}
function settings(preset){
  const p=preset||s.plan,m=month(today)
  show(preset?'核对工资设置':'工资与出勤',fields(dayInput('start','入职日期',p.start)+dayInput('regular','预计转正日期',p.regular))+
    fields(amount('trialPay','试用期月薪',p.trialPay||null)+amount('pay','转正后月薪',p.pay||null))+
    fields(amount('meal','每个出勤日午饭',p.meal)+input('divisor',m+' 计薪天数',p.divisors[m]||'','inputmode="numeric" placeholder="默认 '+basis({...s,plan:{...p,divisors:{}}},m)+' 天"'))+
    workHours(p)+(raw?btn('wallet','余额与发薪日'):'')+
    '<button id="connectionButton" data-action="connection" type="button" class="ghost">'+(Phone.offline.get().lan?'同一 Wi-Fi 直连说明':'离线与更新')+'</button>'+
    note('周日默认休息。完整月可按公司排班调整计薪天数，留空恢复默认值。薪资和日期变更会重算对应月份，已记午饭保持原金额。')+
    (!raw?'<label class="inline"><input type="checkbox" name="first" '+(preset&&p.start<today?'checked':'')+'>补记入职第一天的打卡和午饭</label>':'<div class="bar">'+btn('accounts','旧账单')+btn('files','账本与备份')+'</div>')+submit(raw?'保存设置':'保存并开始'),f=>{
      const start=f.get('start'),regular=f.get('regular'),n=f.get('divisor')
      if(start>today)throw Error('入职日期不能晚于今天。')
      return save(x=>{
        delete x.plan.noSalary
        Object.assign(x.plan,{start,regular,trialPay:fen(f.get('trialPay')),pay:fen(f.get('pay')),meal:fen(f.get('meal'))})
        x.plan.hours={start:f.get('workStart'),end:f.get('workEnd'),pause:f.get('pause'),resume:f.get('resume')}
        if(n)x.plan.divisors[m]=Number(n);else delete x.plan.divisors[m]
        if(!raw&&f.has('first'))Book.logShift(x,start,x.plan.meal,false,false,'included')
      },'设置已保存')
    })
}
// A suspended v8 document may briefly receive new scripts before a full reload.
const cheerFor=day=>globalThis.dailyEncouragement?.(day)??'辛苦啦！今天这份努力，值得好好记一笔。'
function recap(){
  if(s.hidden||s.shifts[today]?.type!=='work')return
  const v=daily(s,today),wallet=Book.overview(s,today)
  const count=bookDays(s).filter(d=>d<=today&&s.shifts[d].type==='work').length
  const line=cheerFor(today)
  const summary='<div class="monthHead">'+
    (wallet.net===null?btn('wallet','填写余额','link'):row('总资产',money(wallet.net)))+
    row('本月已花',money(wallet.spent))+'</div>'
  show('下班啦！','<div class="recap">'+
    '<div class="recapPay"><div><b>'+coinHTML+'今天赚了</b><strong>'+money(v.gross)+'</strong></div>'+
    '<canvas id="happyCat" aria-hidden="true"></canvas></div>'+
    summary+'<div class="cheer"><b>第 '+count+' 天打卡</b><p>'+esc(line)+'</p></div>'+
    btn('close','收工，休息啦！','solid')+
    '<p class="recapFine">工资到账后再记收入，打卡不改变总资产。</p></div>')
  Art.cat($('#happyCat'),true)
}
async function checkin(d=today){
  if(!validDate(d)||d>today||d<s.plan.start||s.shifts[d])return
  const ok=await save(x=>Book.checkIn(x,d),s.hidden?cheerFor(d):'',true)
  if(ok&&d===today)recap()
}
function editDay(d){
  if(d>today||d<s.plan.start)return
  const v=daily(s,d),sh=s.shifts[d]
  show(md(d)+' · 周'+weekday(d),row('当天日薪',money(v.gross))+
    amount('meal','当天午饭（元）',v.meal)+billedField(d)+
    '<label class="inline"><input type="checkbox" name="paid" '+(sh?.type==='paid'?'checked':'')+'>带薪休假，计一天工资，免午饭</label>'+
    (sunday(d)?note('这天是周日，只有确实计薪时才打卡。'):'')+
    (sh?btn('uncheck','撤销这天的打卡','danger',d):'')+submit(sh?'保存修改':d===today?'下班打卡':'补打卡'),async f=>{
      const paid=f.has('paid')
      const summarize=!sh&&!paid&&d===today
      const ok=await save(x=>Book.logShift(x,d,paid?0:fen(f.get('meal')),paid,f.get('payment')==='huabei',f.get('payment')),summarize?'':'已更新 '+md(d)+' 的打卡',!sh)
      if(ok&&summarize)recap()
    })
}
function calendar(d=today){
  const m=month(d),first=m+'-01',pad=(date(first).getDay()+6)%7
  show('打卡日历','<div class="row">'+btn('calendar','上月','link',later(first,-1))+'<strong>'+m+'</strong>'+btn('calendar','下月','link',later(first,1))+'</div>'+
    '<div class="month">'+[...'一二三四五六日'].map(day=>'<b>'+day+'</b>').join('')+'<span></span>'.repeat(pad)+allDays(m).map(k=>'<button class="day '+(k===today?'today ':'')+(s.shifts[k]?'logged':sunday(k)?'rest':'')+'" data-action="day" data-id="'+k+'" '+(k>today||k<s.plan.start?'disabled':'')+'>'+Number(k.slice(-2))+'</button>').join('')+'</div>'+
    note('绿色表示已打卡。点日期补打卡、调整当天午饭、标为带薪休或撤销。周日默认休息，无薪请假不用打卡。')+btn('calendar','回到本月','link',today))
}
const kindLabels={huabei:'花呗消费',expense:'其他支付',income:'收入到账',settle:'花呗还款',cut:'工资扣款',bonus:'补发收入',pay:'旧账还款'}
const kinds={
  huabei:'花呗消费增加本月已花和待还，扣减总资产。已计入累计的消费不用再记。',
  expense:'微信、银行卡或现金支付，计入当月消费并扣减总资产。',
  income:'收入到账后填写，账户余额和总资产一起增加。打卡工资不会重复入账。',
  settle:'还款后，账户余额和花呗待还一起减少，总资产和本月已花不变。',
  cut:'用于校正工资估算，不计入消费，也不改总资产。',
  bonus:'用于校正工资估算，不改总资产。收到钱请用「收入到账」。'
}
function expense(type='huabei'){
  const v=Book.overview(s,today)
  show('记一笔','<label>类型<select name="kind">'+Object.keys(kinds).filter(k=>!s.plan.noSalary||!['cut','bonus'].includes(k))
    .map(k=>'<option value="'+k+'" '+(k===type?'selected':'')+'>'+kindLabels[k]+'</option>').join('')+'</select></label>'+
    fields(amount('amount','金额（元）',type==='settle'&&v.due?v.due:null)+dayInput('day','日期'))+
    input('note','备注（选填）','','maxlength="50" placeholder="例如，买了杯咖啡"')+
    '<div id="entryHint" class="note"></div>'+submit('保存记录')+btn('credit','直接填本月花呗累计','link'),f=>{
      const amount=fen(f.get('amount')),kind=f.get('kind'),day=f.get('day')
      if(!amount||!validDate(day)||day>today)throw Error('请输入正数金额，日期不能晚于今天。')
      if(kind==='settle'&&amount>v.due)throw Error('还款超过了花呗待还，请先核对待还金额。')
      return save(x=>x.items.push({kind,day,amount,note:f.get('note').trim()}),'已记下'+kindLabels[kind]+' '+money(amount))
    })
  const kind=$('#body [name=kind]'),date=$('#body [name=day]')
  const hint=()=>{
    const k=kind.value,old=s.funds?.cash?.day>date.value
    $('#entryHint').textContent=kinds[k]+(k==='settle'?'当前待还 '+money(v.due)+'。':'')+
      (['expense','income','settle'].includes(k)?v.assets===null?'填好账户余额后就能看到总资产。':old?'该日期早于上次核对，手头余额不变。':'':'')
  }
  kind.onchange=()=>{if(type==='settle')$('#body [name=amount]').value='';hint()}
  date.onchange=hint
  hint()
  $('#body [name=amount]').focus()
}
function history(){
  const list=s.items.map((t,i)=>({d:t.day,html:item(esc(t.note||kindLabels[t.kind])+'　'+money(t.amount),t.day+' · '+kindLabels[t.kind],btn('remove','撤销','remove',i))})).reverse()
  for(const d of bookDays(s)){
    const sh=s.shifts[d]
    list.push({d,html:item(sh.type==='paid'?'带薪休':'下班打卡',d+' · 午饭 '+money(sh.meal)+' · '+mealLabels[Book.mealMode(sh)],btn('day','修改','link',d))})
  }
  for(const [m,t] of Object.entries(s.funds?.months||{})){
    if(t.delta)list.push({d:t.day,html:item('花呗对账差额　'+money(t.delta),t.day+' · 已含在月消费中',btn('spending','看明细','link',m+'-01'))})
  }
  show('收支明细','<div class="bar">'+btn('spending','每月消费')+btn('expense','记一笔','solid')+'</div>'+
    (list.length?list.sort((a,b)=>b.d.localeCompare(a.d)).map(t=>t.html).join(''):note('还没有收支记录。'))+
    btn('accounts','查看旧账单','link'))
}
function accounts(){
  const p=payroll(s)
  show('旧账单',note('旧版账单保留在这里，不计入新钱包。当前花呗请回首页点「更新花呗」。')+row('旧账记录余额',money(p.balance))+
    btn('code',svg('scan')+'拍照导入账本码')+
    btn('wallet','余额与发薪日','link')+
    '<p class="hint">选「拍照」拍下另一台设备上的完整账本码，或从相册选图。保留四周白边，核对后点「确认导入」。</p>'+
    note('平台总待还已包含各期金额，更新旧余额不修改钱包。')+
    s.accounts.map(a=>item(esc(a.name)+'　'+money(a.balance),(a.partial?'部分账单 · ':'')+a.bills.length+' 期待还'+(a.balance>sum(a.bills)?' · 未排期 '+money(a.balance-sum(a.bills)):''),
      btn('account','编辑','ghost',a.id))).join('')+
    '<div class="bar">'+btn('import',svg('scan')+'识别截图')+btn('account','添加欠款','solid')+'</div>'+
    (s.accounts.length?'<div class="bar">'+btn('bills','还款计划','link')+btn('pay','记还款','link')+'</div>':''))
}
function bills(){
  const u=upcoming(s,today),unassigned=s.accounts.filter(a=>a.balance>sum(a.bills))
  let list='',last=''
  for(const b of u.rows){
    if(b.day!==last){
      last=b.day
      list+='<div class="row rule"><h3>'+b.day+'</h3><span class="tag '+(b.day<=today?'red':'')+'">'+when(b.day)+' · 共 '+money(sum(u.rows.filter(r=>r.day===b.day)))+'</span></div>'
    }
    list+=item(esc(b.name)+'　'+money(b.amount),'',btn('pay','记还款','mini',b.account+'|'+b.day))
  }
  show('还款计划',row('今起 7 天内',money(u.soon))+(u.overdue?row('已过还款日，待核实',money(u.overdue)):'')+
    (list||note('尚无待还日期。可以按平台添加还款时间和金额。'))+
    unassigned.map(a=>item(esc(a.name),'未排期 '+money(a.balance-sum(a.bills)),btn('account','补日期','link',a.id))).join('')+
    '<div class="bar">'+btn('accounts','旧账单')+btn('account','添加账单','solid')+'</div>'+
    (u.rows.some(t=>t.day>=today)?btn('exportPlan',svg('calendar')+'导出日历','link'):'')+
    '<p class="hint">仅展示已录入的未还账单，请以平台最新金额和截止时间为准。这里不会发起付款或后台通知。</p>')
}
function exportPlan(){
  show('导出日历',note('只导出今天及以后的已排期账单。每个还款日一个日程，附前一天和当天上午 9 点的提醒，是否通知由日历应用决定。')+
    '<label class="inline"><input type="checkbox" name="details">在日历中写入平台和金额</label>'+
    '<p class="hint">默认只写「还款日」。日历可能跨设备同步，请留意隐私。导出的日程不会随账本更新，修改或还款后需要自行调整。保存后请打开 .ics 文件导入。</p>'+
    submit('保存日历文件'),async f=>{
      const data=reminderFile(s,today,f.has('details'))
      Phone.download(data,'还款日.ics','text/calendar;charset=utf-8')
      close();toast('请打开导出的 .ics 文件，核对后导入日历。')
    })
}
function pay(id=''){
  const [acct,forDay]=id.split('|'),options=s.accounts.filter(a=>a.balance)
  if(!options.length)return accounts()
  const a=options.find(a=>a.id===Number(acct))||options[0]
  const first=a.bills.find(b=>b.day===forDay)||a.bills[0]
  show('记录实际还款','<label>还款平台<select name="account">'+options.map(t=>'<option value="'+t.id+'" '+(t.id===a.id?'selected':'')+'>'+esc(t.name)+' · 待还 '+money(t.balance)+'</option>').join('')+'</select></label>'+
    fields(amount('amount','已还金额（元）',first?.amount??a.balance)+dayInput('day','实际还款日'))+
    '<label class="inline"><input type="checkbox" name="use" checked>优先使用准备金，当前 '+money(payroll(s).saved)+'</label>'+
    note((first?'优先冲减 '+first.day+' 的账单，超出部分按最早到期顺序抵扣。':'')+'只记录你已经在平台还过的钱。未勾选或准备金不足的部分按其他资金处理。')+submit('确认已还'),f=>{
      const day=f.get('day')
      if(day>today||day<s.plan.start)throw Error('请在入职至今天之间选择实际还款日。')
      return save(x=>repay(x,a.id,fen(f.get('amount')),day,f.has('use'),first?.day),'还款已记录，账单已更新',true)
    })
  $('[name=account]').onchange=e=>pay(e.target.value)
}
let activeInput=null
body.addEventListener('focusin',e=>{if(['bill','due','balance'].includes(e.target.name))activeInput=e.target})
const billRow=(d='',n)=>'<div class="dates">'+dayInput('due','还款日',d)+amount('bill','本期待还（元）',n)+btn('dropBill','移除','remove')+'</div>'
function account(id='',ocr=null){
  const a=s.accounts.find(x=>x.id===Number(id))
  const nextId=a?.id??(Math.max(0,...s.accounts.map(t=>t.id))+1)
  const rows=a?.bills.length?a.bills.map(b=>billRow(b.day,b.amount)).join(''):billRow()
  show(a?'更新欠款':'添加欠款',
    ('<div class="bar">'+btn('scan',svg('scan')+'选账单截图')+btn('paste','粘贴文字')+'</div><div id="scanList" class="wrap hint" aria-live="polite"></div>')+
    input('name','平台或产品名称',a?.name||ocr?.label||'','maxlength="32" placeholder="例如，支付宝花呗"')+
    amount('balance','总待还（含下列各期，不清楚可留空）',a?.partial?null:a?.balance)+
    '<div class="stack" id="billRows">'+rows+'</div><div class="bar">'+btn('addBill','＋ 再加一期')+btn('repeat','按月重复')+'</div>'+
    '<div id="billSum" class="hint"></div>'+
    '<p class="hint">只填已确定的待还金额。请核对年份、还款日和总待还，避免填入可用额度或最低还款额。更新总额会校准余额，不会生成还款记录。</p>'+
    submit(a?'确认更新':'确认添加')+
    (a&&!s.items.some(t=>t.account===a.id)?btn('deleteAccount','删除这个平台','danger',a.id):''),f=>{
      const name=f.get('name').trim(),str=f.get('balance').trim()
      if(!name)throw Error('请填写平台或产品名称。')
      if(s.accounts.some(t=>t.name===name&&t.id!==nextId))throw Error('已有同名平台，请在「旧账单」里编辑，避免重复。')
      const amounts=f.getAll('bill')
      const bills=combine(f.getAll('due').map((day,i)=>({day,amount:amounts[i]})).filter(t=>t.day||t.amount).map(t=>({day:t.day,amount:fen(t.amount)})))
      const balance=str?fen(str):sum(bills)
      if(!balance&&!a)throw Error('请至少填一笔欠款或分期账单。')
      const data={id:nextId,name,balance,bills,partial:!str}
      return save(x=>{if(a)x.accounts[x.accounts.findIndex(t=>t.id===a.id)]=data;else x.accounts.push(data)},'已保存 '+name+' 的账单')
    })
  activeInput=$('[name=bill]')
  $('#body form').oninput=updateSum
  updateSum()
  if(ocr)displayScan(ocr)
}
function updateSum(){
  const r=$('#billSum')
  if(!r)return
  try{
    const total=sum($$('[name=bill]'),v=>fen(v.value||'0'))
    r.textContent='已排期待还合计 '+money(total)
  }catch{r.textContent='请核对每期金额。'}
}
function addBill(){
  $('#billRows').insertAdjacentHTML('beforeend',billRow())
  activeInput=$$('[name=bill]').at(-1)
  activeInput.focus()
}
function repeat(){
  const parent=$('#billRows')
  if($('#repeats'))return
  parent.insertAdjacentHTML('afterend','<div id="repeats" class="row">'+input('months','按末行追加几期（同一天同金额）','1','type="number" min="1" max="120"')+btn('expand','追加','mini')+'</div>')
}
function expand(){
  const last=$$('.dates').at(-1), d=last.querySelector('[name=due]').value, n=fen(last.querySelector('[name=bill]').value),times=Number($('[name=months]').value)
  if(!validDate(d)||!n||!Number.isInteger(times)||times<1||times>120)throw Error('请先填好末行日期和金额，再追加 1 到 120 期。')
  for(let i=1;i<=times;i++)$('#billRows').insertAdjacentHTML('beforeend',billRow(later(d,i),n))
  $('#repeats').remove();updateSum()
}
function displayScan({label,candidates}){
  const wrap=$('#scanList')
  if($('#body [name=huabei]')){
    const numbers=candidates.filter(v=>v.kind==='cash'&&!/额度|最低还款/.test(v.hint))
    wrap.textContent=numbers.length?'核对金额，再选填到哪一栏。保存后才记账。':'没有读到消费或待还金额，请手动填写。'
    for(const v of numbers){
      const line=document.createElement('div')
      line.className='scanAmounts'
      const label=document.createElement('b')
      label.textContent=v.hint+' ¥'+v.value
      line.append(label)
      for(const key of ['huabei','due']){
        const b=document.createElement('button')
        b.type='button';b.className='pick';b.textContent=key==='huabei'?'填消费':'填待还'
        b.onclick=()=>{
          const field=$('#body [name='+key+']')
          field.value=v.value
          field.dispatchEvent(new Event('input',{bubbles:true}))
        }
        line.append(b)
      }
      wrap.append(line)
    }
    return
  }
  if(!$('[name=name]').value)$('[name=name]').value=label
  wrap.innerHTML='<p class="hint">'+(candidates.length?'先点要填的格子，再点识别结果。默认填本期，日期和金额都请核对。':'没有识别到明确的日期或金额，请手动填写或换张图。')+'</p>'
  for(const v of candidates){
    const b=document.createElement('button')
    b.type='button';b.className='pick';b.textContent=v.hint+' '+(v.kind==='cash'?'¥':'')+v.value
    b.onclick=()=>{
      let el=activeInput?.isConnected?activeInput:$('[name=bill]')
      if(!el){addBill();el=activeInput}
      const root=el.closest('.dates')||$('#billRows')
      if(v.kind==='date'||el.name!=='balance')el=root.querySelector(v.kind==='date'?'[name=due]':'[name=bill]')
      if(!el){addBill();el=v.kind==='date'?$('[name=due]'):activeInput}
      el.value=v.value;el.focus();updateSum()
    }
    wrap.append(b)
  }
}
function connection(){
  const {lan,supported}=Phone.offline.get()
  if(lan)return show('同一 Wi-Fi 临时使用',note('手机和 Mac 连接同一个可信 Wi-Fi，Mac 直连服务运行时即可打开。无需 VPN。')+
    '<p class="hint">此入口只适合临时使用。Mac 休眠、服务停止或网络地址变化后，可能无法重新打开这份账本。</p>'+
    '<p class="hint">先从原小猫的「备份账本」导出文件。不同入口不会自动同步，离开前请再备份。</p>'+
    (raw?btn('files','账本与备份','solid'):btn('restore','导入已有账本','solid'))+btn('close','知道了'))
  if(!supported)return show('暂时无法离线使用',note('请在 Safari 正常浏览窗口打开原来的安全网址。先保留旧图标和网站数据。')+btn('close','知道了'))
  show('离线与更新','<div id="offlinePanel">'+
    '<div class="note"><b id="coreTitle"></b><span id="coreHint"></span></div>'+
    '<div class="row"><span>截图识别</span><strong id="ocrState"></strong></div>'+
    '<p class="hint">识别账单截图需要额外的文件。直接拍照导入账本码不需要下载它们。</p>'+
    btn('prepareCore','重新准备离线文件','solid')+btn('prepareOCR','下载截图识别文件（约 9 MB）')+
    btn('updateApp','检查更新')+'<p id="offlineResult" role="status"></p>'+
    '<p class="hint">请从常用的小猫图标里确认离线状态。更换入口前先备份，清理网站数据会移除离线文件和账本。</p></div>')
  syncConnection()
  Phone.offline.verify()
}
function syncConnection(){
  if(!$('#offlinePanel'))return
  const {core,ocr,checking,newer,release}=Phone.offline.get()
  $('#coreTitle').textContent=core?'离线已就绪':checking?'正在准备离线文件…':'离线尚未就绪'
  $('#coreHint').textContent=core?'断网也能重新打开、看收入、打卡和记账。更新版本时才需要连接原网站。':'请先连上原网站，等这里显示「离线已就绪」再断网。'
  $('#ocrState').textContent=ocr?'可离线识别':'未下载完整'
  $('[data-action=prepareCore]').hidden=core||checking
  $('[data-action=prepareOCR]').hidden=!core||ocr
  $('[data-action=updateApp]').textContent=newer?'打开新版':'v'+release+' · 检查更新'
}
window.addEventListener('offwork-state',syncConnection)
async function prepareOffline(action){
  if(action==='update'&&Phone.offline.get().newer)return location.reload()
  const panel=$('#offlinePanel'),msg=$('#offlineResult')
  const buttons=panel.querySelectorAll('button')
  buttons.forEach(b=>b.disabled=true)
  msg.textContent=action==='update'?'正在检查更新…':'正在下载，请保持此页面打开。'
  msg.dataset.error='false'
  try{
    const result=await Phone.offline.prepare(action)
    msg.textContent=Phone.offline.get().newer?'新版已就绪，点「打开新版」即可。':
      action==='update'?'已是最新版':action==='ocr'&&result.ocr?'截图识别已可离线使用。':'离线已就绪'
  }catch{
    msg.dataset.error='true'
    msg.textContent='暂时无法完成，请在能访问原网站时重试。已有记录未改动。'
    Phone.offline.verify()
  }finally{buttons.forEach(b=>b.disabled=false)}
}
function how(){
  if(Phone.offline.get().lan)return connection()
  show('添加到 iPhone 主屏幕',note('用 Safari 打开本页即可，不需要登录或下载其他应用。')+
    '<div class="steps"><p>1　点浏览器的「共享」，或先点页面菜单，再选「共享」。</p><p>2　选「添加到主屏幕」。如果有「作为网页 App 打开」，请打开这个开关。</p><p>3　点「添加」，回到主屏幕打开小猫图标，再带入设置或导入账本。</p></div>'+
    '<p class="hint">请固定用主屏幕图标打开。不同入口或不同设备可能各自保存账本。清理网站数据或删掉应用前，请先备份。</p>'+btn('close','知道了','solid'))
}
function files(){
  show('账本与备份',note('账本保存在当前设备，不自动同步到 Mac。建议定期导出，删除网页 App 或清理网站数据可能会丢失记录。')+
    btn('backup','导出账本文件','solid')+btn('restore','导入账本文件')+
    '<p class="hint">备份是包含工资、账户余额、花呗及收支记录的明文 JSON，请自己保管。导入前会先预览，确认后替换当前账本。</p>'+
    (localStorage.getItem(storageKey+'-prev')?btn('previous','找回上次导入前的账本','link'):'')+btn('how',Phone.offline.get().lan?'直连说明':'如何添加到主屏幕','link'))
}
function backup(){
  Phone.download(raw,'下班啦-'+today+'.json','application/json')
  toast('请在下载后妥善保管账本。')
}
function previewBackup(text){
  const x=Phone.loadBackup(text,today)
  show('核对导入内容',row('入职日期',x.plan.start)+row('打卡记录',bookDays(x).length+' 天')+row('旧账平台',x.accounts.length+' 个')+(x.funds?row('钱包','含资产或花呗对账记录'):'')+row('收支明细',x.items.length+' 笔')+
    note(raw?'确认后将替换整个账本。导入前的账本会在此设备保留一个版本。':'只导入这份文件，不会与其他设备同步。')+
    '<div class="bar">'+btn('close','取消')+submit(raw?'确认替换':'确认导入')+'</div>',()=>{
      if(raw)localStorage.setItem(storageKey+'-prev',raw)
      return save(next=>{for(const k of Object.keys(next))delete next[k];for(const k of ['version','hidden','plan','items','accounts','shifts','meals','funds'])next[k]=x[k]},'账本已导入')
    })
}
$('#codeFile').addEventListener('change',async e=>{
  const file=e.target.files[0]
  if(!file||busy||s.hidden)return
  const previous=raw
  try{
    const incoming=await Transfer.read(file,today)
    if(busy||raw!==previous)return
    const {next,added,changes,skipped,completed,details}=Transfer.merge(raw?s:null,incoming)
    const personal=(details.includes('cash')?row(md(next.plan.cash.day)+' 手头余额',money(next.plan.cash.amount)):'')+
      (details.includes('payDays')?row('发薪日',payText(next.plan.payDays)):'')
    const accounts=added.map(a=>item(esc(a.name)+'　'+money(a.balance),
      a.bills.map(b=>md(b.day)+' '+money(b.amount)).join('　')+(sum(a.bills)<a.balance?'　部分待排期':''))).join('')
    const updates=completed.map(a=>'<h3>'+esc(a.name)+' · 补齐扣款日</h3>'+a.extra.map(b=>
      row(md(b.day)+' 补排 '+money(b.amount),'当日共 '+money(a.bills.find(x=>x.day===b.day).amount))).join('')).join('')
    const meals=changes.map(t=>row(md(t.day)+' 午饭'+(t.log?'（补打卡）':''),money(t.meal)+(t.billed?' · 账单内':''))).join('')
    const skip=skipped.length?note('保留本机已有的 '+skipped.map(esc).join('、')+'。'+(incoming.walletOnly?'需要修改时，请在「设置」里点「余额与发薪日」。':'请核对平台余额，避免重复。')):''
    if(!added.length&&!changes.length&&!completed.length&&!details.length)return show('无需重复导入',skip+note('本机没有需要新增的记录。')+btn('close','知道了'))
    const setup=raw?note(completed.length?'补排的金额已包含在待还总额中，原有还款记录保留。':'保留本机工资设置和收支，只导入下面列出的变动。'):
      note('将按 '+next.plan.start+' 入职，试用期月薪 '+money(next.plan.trialPay)+'，转正月薪 '+money(next.plan.pay)+' 建立本机账本。')
    const review=incoming.walletOnly?
      personal+skip+note('只补充未填写的余额和发薪日。工资、账单、还款、打卡和午饭记录都保持原样。'):
      setup+personal+updates+skip+accounts+meals+row('导入后待还合计',money(payroll(next).balance))+
      note('请核对是否有已扣款或重复的账单。不会操作付款。')
    show('核对账本码',review+
      '<div class="bar">'+btn('close','取消')+submit('确认导入')+'</div>',()=>{
        if(previous)localStorage.setItem(storageKey+'-prev',previous)
        return save(x=>Object.assign(x,next),incoming.walletOnly?'余额与发薪日已更新':'账本已导入')
      })
  }catch(err){error(err.message||'无法识别，请换一张清晰的账本码照片。')}
})
function openFile(id){
  const input=$(id)
  if(id==='#photoFile')input.multiple=!modal.open||!!$('#body [name=huabei]')||!!$('#photoReview')||!!$('#creditProgress')
  input.value='';input.click()
}
$('#backupFile').addEventListener('change',async e=>{
  const file=e.target.files[0];if(!file)return
  try{
    if(file.size>3000000)throw Error('请选用小于 3 MB 的账本文件。')
    previewBackup(await file.text())
  }catch(err){error(err.message)}
})
$('#quick').addEventListener('submit',e=>{
  e.preventDefault()
  try{settings(Phone.preset($('#preset').value,today))}catch(err){error(err.message)}
})
function openScan(){
  account()
  openFile('#photoFile')
}
function pasteBill(){
  const box=$('#scanList')
  const credit=!!$('#body [name=huabei]')
  box.innerHTML='<label>粘贴账单上的文字<textarea rows="3" maxlength="15000" placeholder="'+(credit?'本月消费、总待还…':'还款日、本期待还、总待还…')+'" autocomplete="off"></textarea></label>'+btn('parseBill',credit?'提取金额':'提取日期和金额','mini')
  box.querySelector('textarea').focus()
}
function parseBill(){
  const v=$('#scanList textarea').value
  displayScan(Scan(v.split(/\r?\n/),today))
}
$('#photoFile').addEventListener('change',async e=>{
  if(e.target.multiple){
    const photos=Array.from(e.target.files)
    e.target.value=''
    if(photos.length&&raw&&!s.hidden&&!busy)await scanCreditPhotos(photos)
    return
  }
  const file=e.target.files[0],target=$('#scanList')
  if(!file||!target)return
  const job=String(Date.now())
  target.dataset.job=job
  const report=t=>{if(target.isConnected&&target.dataset.job===job)target.textContent=t}
  report(Phone.offline.get().ocr?'正在本机识别…':'正在本机识别，首次使用需要加载识别文件…')
  try{
    const lines=await Phone.ocr(file,p=>report('正在本机识别 '+p+'%'))
    Phone.offline.verify?.()
    if(target.isConnected&&target.dataset.job===job)displayScan(Scan(lines,today))
  }catch{report('没能识别这张图片。请联网重试，或复制截图文字，点「粘贴文字」。')}
})
async function scanCreditPhotos(photos){
  const retry='<div class="bar">'+btn('scan','重新选图')+btn('credit','手动更新')+'</div>'
  show('截图更新花呗','<div id="creditProgress" role="status"></div>'+retry)
  const progress=$('#creditProgress')
  if(photos.length>2){
    progress.textContent='每次选 1–2 张最新截图，分别包含本月花呗消费和全部待还。'
    return
  }
  const pages=[]
  let failures=0
  for(const [index,photo] of photos.entries()){
    if(!progress.isConnected||!modal.open)return
    const report=(p,retry)=>{
      const info=p===undefined&&!Phone.offline.get().ocr?'首次使用需下载识别文件，图片留在手机上。':'只在本机识别，不上传图片。'
      progress.innerHTML='<b>'+(retry?'再次核对':'正在识别')+'第 '+(index+1)+' / '+photos.length+' 张'+(p===undefined?'…':' · '+p+'%')+'</b><progress max="100" '+(p===undefined?'':'value="'+p+'"')+'></progress><span class="hint">'+info+'</span>'
    }
    report()
    try{pages.push(...await Phone.creditPhotos(photo,report,today))}
    catch{failures++}
  }
  Phone.offline.verify?.()
  if(!progress.isConnected||!modal.open)return
  if(failures===photos.length){
    progress.textContent='图片没能读出来。请用清晰的账单截图，每张小于 25 MB。首次识别需要联网，也可以点「手动更新」粘贴文字。'
    return
  }
  reviewCredit(Scan.credit(pages,today),photos,failures)
}
function reviewCredit(result,photos,failures){
  const v=Book.overview(s,today),{values,options,conflict,uncertain,excluded}=result
  const hints=[]
  if(failures)hints.push('有一张没能识别，下面只显示另一张的结果。')
  if(excluded)hints.push('已跳过其他月份或其他账单的内容。')
  if(conflict.length)hints.push(conflict.join('、')+'有不同的数字，请选最新的金额。')
  if(uncertain)hints.push('有些数字不清楚，请对照原图。')
  const both=values.huabei!==undefined&&values.due!==undefined
  if(!Object.keys(values).length&&!conflict.length)
    hints.push(options.length?'没看清金额对应哪一项，点下方数字旁的按钮填入。':'没找到本月消费或全部待还。请截取花呗汇总页，保留金额和标题。')
  const choices=options.filter(t=>!t.hint||(t.amount!==values.huabei&&t.amount!==values.due))
  const picks=choices.map(({amount,hint})=>'<div class="scanAmounts"><b>'+hint+' '+money(amount)+'</b>'+
    '<button type="button" class="pick" data-fill="huabei" value="'+amount+'">填消费</button>'+
    '<button type="button" class="pick" data-fill="due" value="'+amount+'">填待还</button></div>').join('')
  const field=(k,title)=>input(k,title,values[k]===undefined?'':(values[k]/100).toFixed(2),'inputmode="decimal" placeholder="留空不改"')
  show('核对花呗截图','<div id="photoReview" class="stack">'+
    (hints.length?'<div class="note scanWarn">'+hints.join('')+'</div>':'')+
    fields(field('huabei','本月花呗消费（元）')+field('due','全部待还（元）'))+
    '<div id="photoChange" aria-live="polite"></div>'+
    '<label class="inline" id="linkDelta" hidden><input type="checkbox" name="link"><span></span></label>'+
    '<div class="monthHead" id="scanPreview" aria-live="polite"></div>'+
    (picks&&!both?'<div class="stack alternatives" id="scanList">'+picks+'</div>':'')+
    submit('确认更新')+
    '<details class="proof"><summary>查看原图'+(picks&&both?'和其他金额':'')+'</summary>'+
    (picks&&both?'<div class="stack alternatives" id="scanList">'+picks+'</div>':'')+'<div id="originals"></div></details>'+
    '<div class="bar">'+btn('scan','重新选图')+btn('credit','手动更新')+'</div>'+
    '<p class="hint">按本月 1 日至今的累计更新，已记的花呗不会再加一遍。截图不改账户余额。期间还过款，请先记还款再更新。</p></div>',()=>{
      const patch=read()
      if(!changed(patch))return
      return save(x=>Book.creditSnapshot(x,today,patch),'花呗已更新 · 本月已花 '+money((patch.huabei??v.huabei)+v.other))
    })
  const form=$('#body form'),button=form.querySelector('[type=submit]'),link=form.elements.link
  const change=$('#photoChange'),preview=$('#scanPreview'),pair=$('#linkDelta')
  const changed=p=>Object.keys(p).some(k=>p[k]!==v[k])
  function read(){
    const patch={}
    for(const k of ['huabei','due']){
      const text=form.elements[k].value.trim()
      if(text)patch[k]=fen(text)
    }
    pair.hidden=true
    if(Object.keys(patch).length===1){
      const k=Object.keys(patch)[0],other=k==='due'?'huabei':'due'
      const delta=patch[k]-v[k]
      const checked=s.funds?.credit?.day
      if(delta>0&&checked&&!s.funds.credit.partial&&checked===s.funds.months[month(today)]?.day&&!conflict.length&&!uncertain&&!failures){
        pair.hidden=false
        pair.querySelector('span').textContent='期间只有新消费，按增加的 '+money(delta)+' 同步'+(k==='due'?'本月消费':'待还')
        if(link.checked)patch[other]=v[other]+delta
      }
    }
    return patch
  }
  function refresh(e){
    if(e?.target!==link)link.checked=false
    button.disabled=true;pair.hidden=true
    try{
      const patch=read(),h=patch.huabei??v.huabei,d=patch.due??v.due
      const messages=[]
      if(patch.huabei===undefined)messages.push('本月消费保持 '+money(v.huabei))
      else if(h!==v.huabei)messages.push('本月消费'+(h>v.huabei?'增加 ':'减少 ')+money(Math.abs(h-v.huabei)))
      if(patch.due===undefined)messages.push('待还保持 '+money(v.due))
      else if(d!==v.due)messages.push('待还'+(d>v.due?'增加 ':'减少 ')+money(Math.abs(d-v.due)))
      const empty=!Object.keys(patch).length,lower=h<v.huabei||d<v.due
      if(lower)messages.push('金额变小了，请确认是最新截图')
      change.className=lower?'note scanWarn':'hint'
      change.textContent=empty?'填入一项即可，空白的金额保持不变。':changed(patch)?messages.join('。')+'。':'和账本一致，不用重复更新。'
      preview.innerHTML=row('更新后本月已花',money(h+v.other))+
        row('更新后总资产',v.assets===null?'待填余额':money(Book.netAssets(v.assets,d)))
      button.disabled=!changed(patch)
      button.textContent=empty?'请先选择金额':!changed(patch)?'无需更新':patch.huabei===undefined?'只更新待还':patch.due===undefined?'只更新本月消费':'确认更新'
    }catch{
      change.textContent='请核对金额，最多保留两位小数。'
      preview.replaceChildren()
    }
  }
  form.oninput=refresh
  for(const b of form.querySelectorAll('[data-fill]'))b.onclick=()=>{
    form.elements[b.dataset.fill].value=(Number(b.value)/100).toFixed(2)
    refresh()
  }
  const proof=form.querySelector('.proof')
  proof.ontoggle=()=>{
    if(!proof.open||proof.querySelector('img'))return
    for(const photo of photos){
      const image=new Image(),url=URL.createObjectURL(photo)
      image.onload=image.onerror=()=>URL.revokeObjectURL(url)
      image.alt='本次选择的花呗截图';image.src=url
      proof.querySelector('#originals').append(image)
    }
  }
  refresh()
}
const actions={
 connection,prepareCore:()=>prepareOffline('repair'),prepareOCR:()=>prepareOffline('ocr'),updateApp:()=>prepareOffline('update'),
 close,formula,settings,wallet,credit,spending,recap,meal,calendar,history,expense,accounts,bills,exportPlan,pay,account,repeat,expand,addBill,
 resetMeal:()=>save(x=>Book.setMeal(x,today,null,false,'included'),'已恢复默认午饭金额'),
 hide:()=>save(x=>{x.hidden=!x.hidden}),
 day:editDay,
 checkin:()=>s.shifts[today]?editDay(today):sunday(today)?calendar():checkin(),
 uncheck:d=>confirmAction('撤销打卡',md(d)+' 的日薪和午饭会一起撤销，其他支出保留。','撤销打卡',()=>save(x=>{delete x.shifts[d]},'已撤销打卡')),
 remove:i=>confirmAction('撤销记录','确认撤销 '+esc(s.items[i].note||kindLabels[s.items[i].kind])+' '+money(s.items[i].amount)+' 这条记录？'+(s.items[i].kind==='pay'?'余额和对应账单会加回这笔钱。':''),'确认撤销',()=>save(x=>remove(x,Number(i)),'记录已撤销')),
 deleteAccount:id=>confirmAction('删除平台','这会同时移除该平台下所有待还日期和金额。','确认删除',()=>save(x=>{x.accounts=x.accounts.filter(a=>a.id!==Number(id))},'平台已移除')),
 dropBill:(_,b)=>{b.closest('.dates').remove();updateSum()},
 scan:()=>openFile('#photoFile'),paste:pasteBill,parseBill,import:openScan,how,files,backup,
 code:()=>openFile('#codeFile'),restore:()=>openFile('#backupFile'),previous:()=>previewBackup(localStorage.getItem(storageKey+'-prev'))
}
document.addEventListener('click',async e=>{
  const b=e.target.closest('button[data-action]')
  if(!b||busy||!s)return
  $('#error').hidden=true
  const a=b.dataset.action,id=b.dataset.id||undefined
  try{
    if(!modal.open&&s.hidden&&!['hide','checkin','connection'].includes(a)){
      toast('金额已隐藏。请先点右上角眼睛，再查看或编辑。');return
    }
    if(s.hidden&&a==='checkin'&&s.shifts[today])return
    await actions[a](id,a==='dropBill'?b:undefined)
  }catch(err){error(err.message)}
})
modal.addEventListener('submit',async e=>{
  e.preventDefault();$('#error').hidden=true
  try{await currentSave?.(new FormData(e.target))}catch(err){error(err.message)}
})
modal.addEventListener('close',()=>{if(!modal.open){body.innerHTML='';activeInput=null}})
// A private QR may carry optional settings after #. Never replace an existing book.
function offerSetup(){
  const value=location.hash.match(/^#setup=(\d{10})$/)?.[1]
  if(!value)return
  window.history.replaceState(null,'',location.pathname+location.search)
  if(raw||modal.open||busy)return
  try{
    const preset=Phone.preset(value,today)
    $('#preset').value=value
    settings(preset)
  }catch(e){error(e.message)}
}
function tick(){
  if(!s||document.hidden)return
  const now=new Date(),day=key(now)
  if(today!==day){today=day;close();render();toast('日期已更新')}
  else updateIncome(now)
}
async function start(){
  $$('i[data-icon]').forEach(el=>{el.outerHTML=svg(el.dataset.icon)})
  Art.logo($('#logo'));Art.coin($('#coin'));drawScene()
  matchMedia('(max-width:680px)').addEventListener('change',drawScene)
  try{
    raw=localStorage.getItem(storageKey)||''
    const fallback={version:1,hidden:false,accounts:[],items:[],shifts:{},plan:{start:today,regular:later(today,2),trialPay:0,pay:0,meal:0,divisors:{}}}
    s=raw?check(JSON.parse(raw)):fallback
    render()
    offerSetup()
    window.addEventListener('hashchange',offerSetup)
    window.addEventListener('focus',tick)
    window.addEventListener('pageshow',tick)
    document.addEventListener('visibilitychange',tick)
    setInterval(tick,1000)
    window.addEventListener('pageshow',()=>{if((localStorage.getItem(storageKey)||'')!==raw)location.reload()})
    window.addEventListener('storage',e=>{if(e.key===storageKey&&e.newValue)location.reload()})
  }catch(e){
    document.querySelector('main').textContent='暂时无法打开账本，原数据已保留。'+e.message
  }
}
start()
})()
