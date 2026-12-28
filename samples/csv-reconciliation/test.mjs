import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const html=fs.readFileSync(new URL('index.html',import.meta.url),'utf8');
const context=vm.createContext({});
vm.runInContext(html.match(/<script>([\s\S]+)<\/script>/)[1],context);
const test=(code)=>vm.runInContext(code,context);
let n=0;function check(name,condition){assert.ok(condition,name);console.log('PASS',name);n++}
const result=test('compare(...samples())');
check('201 keys',result.length===201);
check('192 exact',result.filter(r=>r.state==='一致').length===192);
check('5 differences',result.filter(r=>r.state==='件数違い').length===5);
for (const state of ['重複','転記なし','原本なし','無効値'])check(state,result.filter(r=>r.state===state).length===1);
check('leading zero retained',result[192].id==='0193');
check('quoted comma and BOM',test(`compare('\uFEFF受付番号,日付,件数\\r\\n"A,001",2026-06-01,2','受付番号,日付,件数\\n"A,001",2026-06-01,02')[0].state==='一致'`));
check('quoted newline',test(`parseCSV('a,b\\n"x\\ny",z')[1][0]==='x\\ny'`));
for (const code of ["loadRows('受付番号,日付,件数\\n1,2026-02-30,1')","loadRows('受付番号,日付,件数,件数\\n1,2026-06-01,1,2')","parseCSV('a,b\\n\"x,y')","parseCSV('')","loadRows('受付番号,日付,件数\\n1,2026-06-01')"]) {let thrown=false;try{test(code)}catch{thrown=true}check('reject '+code,thrown)}
check('formula neutralized',test(`escapeCSV('=1+2')===String.fromCharCode(34,39)+'=1+2'+String.fromCharCode(34)`));
check('nine export lines plus header',test(`reportCSV(compare(...samples())).trim().split('\\r\\n').length===10`));
const t=performance.now();for(let i=0;i<100;i++)test('compare(...samples())');const ms=(performance.now()-t)/100;
console.log(JSON.stringify({passed:n,average_core_ms:ms,sample_keys:201,scope:'Node core only'}));
