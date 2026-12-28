const assert=require('node:assert/strict'),fs=require('node:fs'), crypto=require('node:crypto');
const E=require('../engine.js'), input=fs.readFileSync(__dirname+'/heldout.csv','utf8'), rows=E.importCsv(input), d='2026-12-28';
const old=JSON.parse(fs.readFileSync(__dirname+'/heldout-v1.json','utf8')), v1=E.inspect(rows,d), v2=E.inspect(rows,d,{officialRequired:false});
let pass=0;function t(name,f){f();pass++;console.log('PASS '+name);}
t('default v2 stays compatible with v1 heldout entry results',()=>assert.deepEqual(v1.entries,old.entries));
t('default retains old 9 primary and 3 clean',()=>{assert.equal(v1.primary,9);assert.equal(v1.clean,3);});
t('product mode exactly 6 primary',()=>assert.deepEqual(v2.entries.filter(r=>r.issues.length).map(r=>r.key),['R0004','R0005','R0006','R0009','R0010','R0011']));
t('1 partner-only row R0007',()=>assert.deepEqual(v2.entries.filter(r=>!r.issues.length&&r.partners.length).map(r=>r.key),['R0007']));
t('5 no primary or partner (includes R0008 different color)',()=>assert.deepEqual(v2.entries.filter(r=>!r.issues.length&&!r.partners.length).map(r=>r.key),['R0001','R0002','R0003','R0008','R0012']));
t('blank source always required even when reason provided',()=>assert.ok(v2.entries[5].issues.some(i=>i.code==='SOURCE_REQUIRED')));
t('both missing-source and missing-reason in R0011',()=>assert.deepEqual(v2.entries[10].issues.map(i=>i.code),['SOURCE_REQUIRED','REASON_REQUIRED']));
t('duplicate link original and duplicate both kept',()=>{assert.deepEqual(v2.entries[6].partners,['R0009']);assert.deepEqual(v2.entries[8].partners,['R0007']);assert.equal(E.importCsv(E.reportCsv(v2)).length,12);});
t('optional still validates malformed supplied official URL',()=>{const p=structuredClone(rows.slice(7,8));p[0].values[2]='https//example.invalid';assert.equal(E.inspect(p,d,{officialRequired:false}).entries[0].issues[0].code,'OFFICIAL_URL_FORMAT');});
fs.writeFileSync(__dirname+'/heldout-v2.json',JSON.stringify(v2,null,2)+'\n');
console.log('RESULT '+pass+'/'+pass+' PASS; '+v2.primary+' primary + '+v2.partnerOnly+' partner-only = 7 review; 5 others; 12 rows kept. Revised after observing heldout v1 output: retest, not a fresh blind validation.');
