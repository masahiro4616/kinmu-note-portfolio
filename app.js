"use strict";
const L = globalThis.KinmuDemo;
const $ = id => document.getElementById(id);
const key = "kinmu-note-portfolio-fiction-v1";
const month = $("month"), date = $("date"), type = $("type"), duration = $("duration");
const message = $("message"), editor = $("editor");
function tell(text,error=false){message.textContent=text;message.classList.toggle("error",error);}
let rows = L.samples();
try {
  const saved = localStorage.getItem(key);
  if (saved !== null) rows = L.parseEntries(saved);
} catch {tell("保存データを読めなかったため、画面にサンプルを表示しています。",true);}
month.value="2026-06";
let viewedMonth=month.value;
function render(){
  const summary=L.monthly(rows,viewedMonth), fy=L.annual(rows,viewedMonth);
  $("hours").textContent=summary.hours.toFixed(1)+"時間";
  $("work").textContent=summary.worked+"日";
  $("missing").textContent=summary.missing+"件";
  $("period").textContent=fy.start.replaceAll("-","/")+" 〜 "+fy.end.replaceAll("-","/");
  $("taken").textContent=fy.taken+"日";
  $("remaining").textContent=fy.remaining+"日";
  $("progress").value=Math.min(fy.taken,5);
  const list=$("records"); list.replaceChildren();
  if (!summary.rows.length) {
    const empty=document.createElement("li");
    empty.textContent="この月には記録がありません。下の入力欄から記録できます。";
    list.append(empty); return;
  }
  for(const row of summary.rows){
    const li=document.createElement("li"), t=document.createElement("time");
    const kind=document.createElement("span"), value=document.createElement("span"), button=document.createElement("button");
    li.className="record";t.dateTime=row.date;t.textContent=row.date.slice(5).replace("-","/");
    kind.textContent=L.types[row.type];
    const pending=L.workTypes.has(row.type)&&row.hours===null;
    value.textContent=pending?"要確認":row.hours===null?"―":row.hours.toFixed(1)+"h";
    if(pending)value.className="pending";
    button.type="button";button.textContent="編集";button.setAttribute("aria-label",row.date+"の勤怠を編集");
    button.addEventListener("click",()=>loadEditor(row.date,true));
    li.append(t,kind,value,button);list.append(li);
  }
}
function syncHours(){
  duration.disabled=!L.workTypes.has(type.value);
  $("durationHelp").textContent=duration.disabled?"この勤務区分では実働時間を集計しません。":"0.5時間単位。未入力なら「要確認」と表示します。";
}
function loadEditor(value,focus=false){
  const row=rows.find(item=>item.date===value);
  date.value=value;type.value=row?.type??"office";duration.value=row?.hours??"";
  $("editHeading").textContent=row?"勤怠を編集":"勤怠を入力";
  syncHours();
  if(focus) date.focus();
}
function storeRows(next){
  try {localStorage.setItem(key,JSON.stringify(next));rows=next;return true;}
  catch {tell("このブラウザーでは保存できませんでした。入力内容はまだ保存されていません。",true);return false;}
}
month.addEventListener("change",()=>{
  if(!month.validity.valid || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month.value) || month.value < "1900-01" || month.value > "9998-12"){
    month.value=viewedMonth;tell("表示月は YYYY-MM の形式で指定してください。",true);return;
  }
  viewedMonth=month.value;render();loadEditor(viewedMonth+"-01");
});
date.addEventListener("change",()=>{if(L.validDate(date.value))loadEditor(date.value);});
type.addEventListener("change",syncHours);
editor.addEventListener("submit",event=>{
  event.preventDefault();
  try {
    const row=L.normalize(date.value,type.value,duration.value);
    if(!storeRows(L.upsert(rows,row)))return;
    viewedMonth=row.date.slice(0,7);month.value=viewedMonth;
    render();loadEditor(row.date);tell(row.date+" の記録を保存しました。");
  } catch(err){tell(err.message,true);}
});
$("new").addEventListener("click",()=>{
  date.value="";type.value="office";duration.value="";
  $("editHeading").textContent="勤怠を入力";syncHours();tell("");date.focus();
});
$("reset").addEventListener("click",()=>{
  if(!confirm("このデモで入力した内容を消し、初期サンプルに戻しますか？"))return;
  if(!storeRows(L.samples()))return;
  viewedMonth="2026-06";month.value=viewedMonth;
  render();loadEditor(viewedMonth+"-01");tell("初期サンプルに戻しました。");
});
loadEditor(viewedMonth+"-01");render();

