"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const a = require("./logic.js");

test("June totals distinguish absent time, zero and non-work days",()=>{
  const initial=a.samples(), s=a.monthly(initial,"2026-06");
  assert.deepEqual([s.hours,s.worked,s.missing,s.rows.length],[23.5,4,1,6]);
  const next=a.upsert(initial,a.normalize("2026-06-03","office","0"));
  assert.deepEqual([a.monthly(next,"2026-06").missing,a.monthly(next,"2026-06").hours],[0,23.5]);
  const filled=a.upsert(initial,a.normalize("2026-06-03","office","7.5"));
  assert.deepEqual([a.monthly(filled,"2026-06").missing,a.monthly(filled,"2026-06").hours],[0,31]);
  assert.equal(a.monthly(initial,"2026-06").missing,1);
  assert.equal(a.monthly(initial,"2026-07").hours,8.5);
  assert.equal(a.monthly(initial,"2027-01").rows.length,0);
});
test("April opens the next fiscal year and March closes it",()=>{
  const data=[...a.samples(),a.normalize("2027-03-31","leave",""),a.normalize("2027-04-01","leave","")];
  assert.deepEqual(a.annual(data,"2026-03"),{start:"2025-04-01",end:"2026-03-31",taken:1,remaining:4});
  assert.deepEqual(a.annual(data,"2026-04"),{start:"2026-04-01",end:"2027-03-31",taken:3,remaining:2});
  assert.deepEqual(a.annual(data,"2027-03"),a.annual(data,"2026-06"));
  assert.equal(a.annual(data,"2027-04").taken,1);
  assert.equal(a.annual(Array.from({length:6},(_,i)=>a.normalize("2026-08-0"+(i+1),"leave","")),"2026-08").remaining,0);
});
test("invalid dates, durations and types cannot be stored",()=>{
  for(const day of ["2026-02-29","2026-04-31","2026-13-01","2026-6-01","not-a-date"]) assert.throws(()=>a.normalize(day,"office","8"));
  assert.equal(a.validDate("2028-02-29"),true);
  for(const hours of ["7.3","-1","25","NaN"," 7.5","0x10",true,undefined,Infinity]) assert.throws(()=>a.normalize("2026-06-01","office",hours));
  assert.throws(()=>a.normalize("2026-06-01","constructor","8"));
  assert.equal(a.normalize("2026-06-01","leave","8").hours,null);
});
test("data round trips and an edit replaces a unique date",()=>{
  const orig=a.samples();
  assert.deepEqual(a.parseEntries(JSON.stringify(orig)),orig);
  const changed=a.upsert(orig,a.normalize("2026-06-01","leave",""));
  assert.equal(orig.length,changed.length);
  assert.equal(a.annual(changed,"2026-06").taken,3);
  assert.throws(()=>a.parseEntries(JSON.stringify([orig[0],orig[0]])));
  assert.throws(()=>a.parseEntries(JSON.stringify([{date:"2026-06-01",type:["office"],hours:8}])),/勤務区分/);
  assert.throws(()=>a.parseEntries('{"oops": "not records"}'));
});

