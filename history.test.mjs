import test from "node:test";
import assert from "node:assert/strict";
import {samplePreset} from "./engine.mjs";
import {MAX_HISTORY,normalizeScenario,parseHistory,prependScenario} from "./history.mjs";
const record={name:"  Test scenario  ",type:"20",date:"2026-01-01T00:00:00Z",inputs:samplePreset("20")};
test("a legitimate existing storage record remains loadable with validated inputs",()=>{
  const parsed=parseHistory(JSON.stringify([record]));
  assert.equal(parsed.length,1);assert.equal(parsed[0].name,"Test scenario");
  assert.equal(parsed[0].date,"2026-01-01T00:00:00.000Z");assert.deepEqual(parsed[0].inputs,record.inputs);
});
test("corrupted or wrong-type browser history never throws",()=>{
  for(const text of [null,"","bad","null","42","{}",'{"name":"test"}'])assert.deepEqual(parseHistory(text),[]);
  const invalid=[null,[],true,{name:"X",type:"bogus",date:record.date,inputs:record.inputs},{...record,date:"not a date"},{...record,inputs:null},{...record,inputs:{...record.inputs,kmMonth:0}}];
  for(const item of invalid)assert.equal(normalizeScenario(item),null);
  const parsed=parseHistory(JSON.stringify([...invalid,record]));
  assert.equal(parsed.length,1);assert.equal(parsed[0].name,"Test scenario");
});
test("browser history is bounded and names and extra fields are normalized",()=>{
  const text=JSON.stringify(Array.from({length:MAX_HISTORY+10},(_,idx)=>({...record,name:"A".repeat(90)+idx,extra:"ignored"})));
  const parsed=parseHistory(text);
  assert.equal(parsed.length,MAX_HISTORY);assert.equal(parsed[0].name.length,80);assert.equal("extra" in parsed[0],false);
});

test("saving uses latest storage and keeps a newer scenario from another tab",()=>{
  const fromOtherTab={...record,name:"Other tab"};
  const current={...record,name:"My new estimate"};
  const next=prependScenario(current,JSON.stringify([fromOtherTab]));
  assert.deepEqual(next.map(item=>item.name),["My new estimate","Other tab"]);
  assert.equal(prependScenario(current,"invalid-json").length,1);
  assert.equal(prependScenario(current,JSON.stringify(Array(MAX_HISTORY).fill(record))).length,MAX_HISTORY);
  assert.throws(()=>prependScenario({...current,inputs:null},"[]"),TypeError);
});
