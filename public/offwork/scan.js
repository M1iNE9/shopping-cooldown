// OCR output stays in the editor until the user chooses and confirms each value.
globalThis.Scan = (lines,today) => {
  const cleaned=lines.slice(0,500).map(l=>l.normalize('NFKC').replace(/\s+/g,' ').trim())
  const platforms=['花呗','借呗','京东白条','京东金条','白条','金条','微粒贷','美团月付','美团借钱','抖音月付','支付宝','京东']
  const label=platforms.find(p=>cleaned.some(l=>l.includes(p)))||''
  const candidates=[],seen=new Set()
  function pick(kind,value,hint) {
    const id=kind+value
    if(seen.has(id))return
    seen.add(id);candidates.push({kind,value,hint})
  }
  for (let i=0;i<cleaned.length;i++){
    const line=cleaned[i],context=cleaned[i-1]||''
    const hint=(line+' '+context).match(/本月花呗消费|本月消费|本月已花|本月支出|累计消费|本月已用|总待还|全部待还|待还总额|最低还款|剩余待还|待还金额|未还本金|应还金额|本期应还|本月应还|还款日|还款时间|还款金额|剩余本金|账单日|下期应还|当期应还|待还|应还|额度/)?.[0]||''
    const rest=line.replace(/(?<!\d)(?:(20\d{2})\s*[-年/.]\s*)?(\d{1,2})\s*[-月/]\s*(\d{1,2})日?(?!\d)/g,(_,y,m,d)=>{
      const suffix='-'+m.padStart(2,'0')+'-'+d.padStart(2,'0')
      let day=(y||today.slice(0,4))+suffix
      if(!y&&Book.diff(day,today)<-90)day=(Number(today.slice(0,4))+1)+suffix
      if(Book.validDate(day))pick('date',day,(y?'':'核对年份 ')+hint)
      return ' '
    })
    if(/手机号|银行卡号|身份证|尾号|授信|可用额度|总额度/.test(rest))continue
    for(const match of rest.matchAll(/(?<![\d.,:])([¥￥]?\s*(?:\d{1,3}(?:,\d{3})+|\d{1,8})(?:\.\d{1,2})?)(?![\d.,:期%天笔])/g)){
      if(!/[¥￥.,]/.test(match[1])&&!/元|应还|待还|还款金额|消费|本月已花|本月支出/.test(rest))continue
      try{
        const n=Book.fen(match[1])
        if(n>0)pick('cash',(n/100).toFixed(2),hint)
      }catch{}
    }
  }
  return {label,candidates:candidates.slice(0,80)}
}

// A screenshot is a snapshot, never a list of purchases to add together.
// Associate a value only with a clear label on its own line or the line immediately above it.
Scan.credit = (pages,today) => {
  const labels={huabei:'本月消费',due:'总待还'}
  const matches={huabei:new Set(),due:new Set()},options=new Map()
  const conflict=[],values={}
  let uncertain=false,excluded=false
  const month=Number(today.slice(5,7)),year=Number(today.slice(0,4))
  const spending=/(?:本月|当月|这个月)(?:花呗)?(?:累计|总计|合计|共计|共|已)?(?:消费|支出|花费|花了|已花)(?:金额|总额)?/
  const debt=/(?:全部|总计|合计|总)待还(?:款)?(?:金额|总额)?|待还(?:款)?(?:总额|合计|总计)|全部未还(?:金额)?/
  const ignore=/额度|最低|应还|(?:本月|本期|下期|\d+月)(?:总计|合计|总)?待还|未出账|已出账|还款日|账单日|还款金额|已还款|已还清|已结清|利息|服务费|本金|余额|可用|优惠|退款|退回|借呗|白条|银行卡|尾号|身份证|手机号|还款成功|支付成功|交易成功|单笔|本周|上周|今日|昨日|上月|上个月|上期|下月|本期账单|近\d+天/
  const wrongMonth=m=>m&&(Number(m[2])!==month||m[1]&&Number(m[1])!==year)
  for(const page of pages){
    let previous=null
    const rows=page.slice(0,500).map(v=>v.normalize('NFKC').trim()).filter(Boolean)
    const other=rows.some(row=>{
      const text=row.replace(/\s/g,'')
      return /借呗账单|白条账单|信用卡账单|美团月付|微信支付|支付宝(?:月)?账单|^借呗$|^京东白条$/.test(text)||
        wrongMonth(text.match(/^(?:(20\d\d)年)?(\d{1,2})月(?:花呗)?(?:账单)?$/))
    })
    if(other){excluded=true;continue}
    for(const row of rows){
      const line=row.replace(/(?<=[\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/g,'').replace(/\s*([.,])\s*/g,'$1')
      const prior=previous
      previous=null
      // Restrict lookalike substitutions to the two labels. Never repair digits.
      const compact=line.replace(/\s/g,'').replace(/月花[贝鹃]消费/g,'月花呗消费').replace('全部竺还','全部待还')
      const dated=compact.match(/(?:(20\d\d)年)?(\d{1,2})月(?:花呗)?(?:累计|总计|共|已)?(?:消费|支出|已花)/)
      const old=wrongMonth(dated)
      const hasSpent=spending.test(compact)||!!dated,hasDue=debt.test(compact)
      const key=hasSpent===hasDue?null:hasSpent?'huabei':'due'
      if(ignore.test(compact)||old||hasSpent&&hasDue){
        previous='skip'
        if(old)excluded=true
        continue
      }
      const body=line.replace(/(?:20\d\d\s*年)?\d{1,2}\s*月(?:\d{1,2}\s*日)?/g,' ').replace(/\d+\s*笔/g,' ')
      if(/[时%折天期日/]|[+\-−]|[0-9]\s*:\s*[0-9]/.test(body))continue
      const tokens=body.match(/(?:¥\s*)?[\d.,]+/g)||[]
      if(!tokens.length){
        if(key)previous=key
        continue
      }
      if(!key&&prior==='skip')continue
      const source=key||prior
      const standalone=/^[¥\d.,\s元()]+$/.test(body)
      const target=key||(standalone?prior:null)
      if(source&&tokens.length!==1)uncertain=true
      for(const token of tokens){
        if(!/\d/.test(token))continue
        if(!source&&!/[¥.]|元/.test(token+body.slice(-1)))continue
        let n
        try{n=Book.fen(token)}catch{if(source)uncertain=true;continue}
        if(!options.has(n)||target)options.set(n,labels[target]||'')
        // OCR often drops decimal points or reads ¥1,200.00 as ",200.00".
        // Keep uncertain candidates available for review, but never guess missing digits.
        const reliable=/\.\d{2}$/.test(token)||n===0
        if(target&&tokens.length===1&&reliable)matches[target].add(n)
        else if(source)uncertain=true
      }
    }
  }
  for(const key of Object.keys(labels)){
    if(matches[key].size===1)values[key]=[...matches[key]][0]
    if(matches[key].size>1)conflict.push(labels[key])
  }
  return {values,conflict,uncertain,excluded,options:[...options].slice(0,12).map(([amount,hint])=>({amount,hint}))}
}
