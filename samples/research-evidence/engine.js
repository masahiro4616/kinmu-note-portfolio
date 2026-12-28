/* Browser + Node compatible, pure local format checker. */
const Evidence = (() => {
  'use strict';
  const fields=['管理ID','名称','公式URL','参照URL','確認日','確認状態','確認不能理由','備考'];
  const audit=['検査行ID','指摘コード','指摘理由','候補相手','注意メモ'];
  const statuses=['確認済','未確認','掲載なし','公式サイト不明','ページ閲覧不可'];
  const messages={
    REQUIRED_ID:'管理IDが空欄',ID_DUP:'管理IDが重複',REQUIRED_NAME:'名称が空欄',
    OFFICIAL_URL_REQUIRED:'確認済だが公式URLが空欄',OFFICIAL_URL_FORMAT:'公式URLの形式を確認',
    SOURCE_REQUIRED:'参照URLが空欄',SOURCE_URL_FORMAT:'参照URLの形式を確認',
    DATE_REQUIRED:'確認日が空欄',DATE_INVALID:'確認日の形式・日付を確認',DATE_FUTURE:'確認日が基準日より未来',
    STATUS_INVALID:'確認状態が規定外',REASON_REQUIRED:'未確認等の理由が空欄',STATE_CONFLICT:'確認済だが確認不能理由がある',
    DUP_EXACT:'名称・公式URLが一致する重複候補（同一とは未確定）',
    DUP_VARIANT:'法人表記・空白等の正規化名とホストが一致する候補（同一とは未確定）',
    FORMULA_RISK:'表計算式として実行され得るセル。CSV出力時に文字列化'
  };
  function parseCsv(text){
    if(typeof text!=='string') throw Error('CSVテキストを指定してください');
    text=text.replace(/^\uFEFF/,'');
    if(text.length>5000000)throw Error('CSVは5MB以内で指定してください');
    const rows=[]; let row=[],f='',mode=0; // 0 start,1 plain,2 quoted,3 closed
    const push=()=>{row.push(f);f='';mode=0;};
    const line=()=>{push();rows.push(row);row=[];if(rows.length>5001)throw Error('データは5000行までです');};
    for(let i=0;i<text.length;i++){
      const c=text[i];
      if(mode===2){if(c==='"'){if(text[i+1]==='"'){f+='"';i++;}else mode=3;}else f+=c;continue;}
      if(c===',' ){push();continue;}
      if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;line();continue;}
      if(mode===3)throw Error('閉じ引用符の直後に余分な文字があります（行 '+(rows.length+1)+'）');
      if(c==='"'){if(mode!==0)throw Error('引用符の位置が不正です（行 '+(rows.length+1)+'）');mode=2;continue;}
      mode=1;f+=c;
    }
    if(mode===2)throw Error('閉じていない引用符があります');
    if(row.length||f||mode!==0)line();
    return rows;
  }
  function importCsv(text){
    const rows=parseCsv(text);
    if(!rows.length)throw Error('CSVが空です');
    const header=rows.shift();
    if(new Set(header).size!==header.length)throw Error('見出し名が重複しています');
    const missing=fields.filter(h=>!header.includes(h));
    if(missing.length)throw Error('不足する見出し：'+missing.join('、'));
    if(header.some(h=>!fields.includes(h)&&!audit.includes(h)))throw Error('テンプレート以外の列があります。元のCSVを保持し、指定8列のコピーを使用してください。');
    if(rows.some(r=>r.length!==header.length))throw Error('見出しとデータの列数が一致しない行があります。原本を修正して再読込みしてください。');
    return rows.map((r,i)=>({key:'R'+String(i+1).padStart(4,'0'),values:fields.map(h=>r[header.indexOf(h)])}));
  }
  function unsafe(value){
    const s=String(value??'').normalize('NFKC');
    return /^[\t\r\n]/.test(s)||/^[\s\u200b\uFEFF]*[=+\-@]/u.test(s);
  }
  const safeCell=v=>unsafe(v)?"'"+v:String(v??'');
  const csvQuote=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
  const csv=(rows,{bom=true,safe=true}={})=>(bom?'\uFEFF':'')+rows.map(r=>r.map(x=>csvQuote(safe?safeCell(x):x)).join(',')).join('\r\n')+'\r\n';
  function dateOK(s){if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+'T00:00:00Z');return !isNaN(d.getTime())&&d.toISOString().slice(0,10)===s;}
  function urlInfo(s){
    s=String(s).trim();if(!/^https?:\/\//i.test(s)||/[\s\\]/u.test(s))return null;
    try{let u=new URL(s);if(!['http:','https:'].includes(u.protocol)||!u.hostname||!u.hostname.includes('.')||u.username||u.password)return null;return {host:u.hostname.toLowerCase().replace(/^www\./,'').replace(/\.$/,''),url:u.href.replace(/#.*$/,'').replace(/\/$/,'')};}catch{return null;}
  }
  function nameNorm(s){return s.normalize('NFKC').replace(/株式会社|有限会社|合同会社|\(株\)|\(有\)|\(同\)/g,'').replace(/[\s\u200B]/gu,'').toLowerCase();}
  function inspect(records,asOf,options={}){
    const officialRequired=options.officialRequired!==false;
    if(!dateOK(asOf))throw Error('基準日は正しい日付を指定してください');
    const entries=records.map(r=>({key:r.key,values:r.values.slice(),issues:[],partners:[],notes:[]}));
    const ids=new Map(), exact=new Map(), variants=new Map(), hosts=new Map();
    const add=(r,c,field)=>{const reason=messages[c]+(field?'（'+field+'）':'');if(!r.issues.some(i=>i.code===c&&i.reason===reason))r.issues.push({code:c,reason});};
    const link=(prior,r,c)=>{add(r,c);prior.partners.push(r.key);r.partners.push(prior.key);};
    for(const r of entries){
      const [id,name,official,source,date,state,reason]=r.values;
      const n=name.trim(),d=date.trim(),s=state.trim(),o=official.trim(),src=source.trim();
      if(!id.trim())add(r,'REQUIRED_ID');
      else if(ids.has(id.trim())){link(ids.get(id.trim()),r,'ID_DUP');}else ids.set(id.trim(),r);
      if(!n)add(r,'REQUIRED_NAME');
      const u=o?urlInfo(o):null;
      if(officialRequired&&!o&&s==='確認済')add(r,'OFFICIAL_URL_REQUIRED');
      else if(o&&!u)add(r,'OFFICIAL_URL_FORMAT');
      if(!src)add(r,'SOURCE_REQUIRED');else if(!urlInfo(src))add(r,'SOURCE_URL_FORMAT');
      if(!d)add(r,'DATE_REQUIRED');else if(!dateOK(d))add(r,'DATE_INVALID');else if(d>asOf)add(r,'DATE_FUTURE');
      if(!statuses.includes(s))add(r,'STATUS_INVALID');
      else if(s!=='確認済'&&!reason.trim())add(r,'REASON_REQUIRED');
      else if(s==='確認済'&&reason.trim())add(r,'STATE_CONFLICT');
      r.values.forEach((v,i)=>{if(unsafe(v))add(r,'FORMULA_RISK',fields[i]);});
      if(n&&u){
        const e=JSON.stringify([n,u.url]), v=JSON.stringify([nameNorm(n),u.host]);
        if(exact.has(e)){link(exact.get(e),r,'DUP_EXACT');}
        else if(nameNorm(n)&&variants.has(v)){link(variants.get(v),r,'DUP_VARIANT');}
        else if(hosts.has(u.host)){const prior=hosts.get(u.host);r.notes.push('同じホストの別名称：'+prior.key+'（確認任意・同一と判定しない）');prior.notes.push('同じホストの別名称：'+r.key+'（確認任意・同一と判定しない）');}
        if(!exact.has(e))exact.set(e,r);
        if(nameNorm(n)&&!variants.has(v))variants.set(v,r);
        if(!hosts.has(u.host))hosts.set(u.host,r);
      }
    }
    const primary=entries.filter(r=>r.issues.length).length;
    return {entries,primary,total:entries.length,clean:entries.length-primary,partnerOnly:entries.filter(r=>!r.issues.length&&r.partners.length).length,officialRequired};
  }
  function reportCsv(result){return csv([[...fields,...audit],...result.entries.map(r=>[...r.values,r.key,r.issues.map(i=>i.code).join(';'),r.issues.map(i=>i.reason).join(';'),r.partners.join(';'),r.notes.join(';')])]);}
  function edit(records,key,values,history,now){
    const r=records.find(x=>x.key===key);if(!r)throw Error('検査行が見つかりません');
    if(values.length!==fields.length||values[0]!==r.values[0])throw Error('管理IDは変更できません');
    const before=r.values.slice(),after=values.map(String);
    if(JSON.stringify(before)!==JSON.stringify(after)){history.push({key,at:now,before,after});r.values=after;}
  }
  return {fields,audit,statuses,messages,parseCsv,importCsv,unsafe,safeCell,csv,dateOK,urlInfo,nameNorm,inspect,reportCsv,edit};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Evidence;
