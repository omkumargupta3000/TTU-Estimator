import test from "node:test";
import assert from "node:assert/strict";
import {GROUPS,calculate,samplePreset} from "./engine.mjs";
import {MODULES,categoryBreakdown,moduleBreakdown} from "./dashboard.mjs";
test("dashboard modules cover every original validated assumption exactly once",()=>{
  const expected=GROUPS.flatMap(([,fields])=>fields.map(f=>f[0])).sort();
  assert.deepEqual(MODULES.flatMap(m=>m.keys).sort(),expected);
  assert(MODULES.every(m=>m.fields.every(Boolean)));
});
test("dashboard cost categories reconcile to total cost for both fictional presets",()=>{
  for(const type of ["20","30"]){
    const result=calculate(samplePreset(type));
    const breakdown=categoryBreakdown(result);
    assert(Math.abs(breakdown.reduce((s,c)=>s+c.value,0)-result.totalCost)<0.00001);
    assert(breakdown.every(c=>Number.isFinite(c.value)&&c.value>=0));
  }
});
test("individual module chart is derived from actual year-wise costs",()=>{
  const result=calculate(samplePreset("20"));const module=MODULES.find(m=>m.id==="fuel");
  assert.deepEqual(moduleBreakdown(module,result).map(y=>y.value),result.years.map(y=>y.costs.fuel+y.costs.def+y.costs.lube));
});
