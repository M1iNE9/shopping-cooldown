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
