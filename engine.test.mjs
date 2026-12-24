import test from "node:test";
import assert from "node:assert/strict";
import {samplePreset,validate,calculate,loanPayment,workerCost,buildCsv,quoteCsvCell,COMPONENTS} from "./engine.mjs";
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7, a+" != "+b);
test("both fictional presets validate and compute positive finite results",()=>{
  for(const type of ["20","30"]){const a=samplePreset(type),r=calculate(a);assert.deepEqual(validate(a).errors,[]);assert.ok(Number.isFinite(r.totalQuote)&&r.totalQuote>0);assert.equal(r.years.length,a.contractYears);assert.equal(r.capitalCost,a.tractorCost+a.trailerCost+a.accessoriesCost);}
});
test("rejects blank, negative, extra decimals, invalid ranges and zero denominators",()=>{
  for(const [key,value] of [["kmL",0],["kmMonth",0],["fuelPrice",""],["interestPct","1.001"],["operators",1.5],["tractorCost",-1],["fuelPrice","1e2"],["kmL",Infinity],["lifeYears",1]])assert.ok(validate({...samplePreset("20"),[key]:value}).errors.length,key);
  assert.throws(()=>calculate({...samplePreset("20"),vehicleAge:8}),/useful life/);
});
test("reference arithmetic is easy to verify independently",()=>{
  const a={...samplePreset("20"),tractorCost:100000,trailerCost:50000,accessoriesCost:10000,vehicleAge:0,lifeYears:10,salvagePct:0,contractYears:1,kmMonth:1000,kmL:5,fuelPrice:100,loanPct:0};
  const r=calculate(a);
  assert.equal(r.capitalCost,160000);
  assert.equal(r.years[0].costs.depreciation,15000);
  assert.equal(r.years[0].costs.accessoryRecovery,10000);
  assert.equal(r.years[0].costs.fuel,240000);
  assert.equal(r.years[0].costs.interest,0);
  near(r.totalCost,Object.values(r.totals).reduce((s,v)=>s+v,0));
  near(r.totalQuote,r.totalCost+r.totalMarkup+r.totalTax);
  near(r.quotePerKm,r.totalQuote/12000);
});
test("zero-rate loan repayment remains valid; positive loan interest included once",()=>{
  assert.equal(loanPayment(120000,0,12),10000);
  const r=calculate({...samplePreset("20"),loanPct:100,interestPct:0,contractYears:1});
  near(r.years[0].principalPaid,r.principal);
  near(r.years[0].loanBalance,0);
  assert.equal(r.years[0].costs.interest,0);
  const rr=calculate({...samplePreset("20"),loanPct:100,interestPct:10,contractYears:1});
  near(rr.years[0].principalPaid,rr.principal);
  near(rr.years[0].loanBalance,0);
  near(rr.years[0].costs.interest,rr.payment*12-rr.principal);
});
test("configurable PF cap and inclusive ESI threshold can be explained",()=>{
  const a={...samplePreset("20"),pfPct:10,pfMonthlyCap:1800,esiThreshold:24000,esiPct:2.5,ecAnnual:2400};
  assert.deepEqual(workerCost(24000,a),{pf:1800,cover:600,mode:"ESI assumption"});
  assert.deepEqual(workerCost(24001,a),{pf:1800,cover:200,mode:"Alternative cover"});
});
test("higher fuel price increases total, and age reduces opening vehicle value",()=>{
  const a=samplePreset("20"),r=calculate(a);
  const b=calculate({...a,fuelPrice:a.fuelPrice+1});
  assert.ok(b.totalCost>r.totalCost);
  assert.ok(calculate({...a,vehicleAge:2}).openingVehicle<r.openingVehicle);
  assert.ok(r.years[0].costs.wages<r.years[1].costs.wages);
});
test("CSV includes assumptions, actual component totals and safe cells",()=>{
  const a=samplePreset("20"),r=calculate(a),csv=buildCsv("=user-input","20",a,r);
  assert.ok(csv.includes("'=user-input"));
  assert.ok(csv.includes("Editable assumptions")&&csv.includes("Quote per km"));
  assert.ok(csv.includes(r.totalQuote.toFixed(2)));
  for(const [,label] of COMPONENTS)assert.ok(csv.includes(label));
  assert.equal(quoteCsvCell('a"b'),'"a""b"');
  assert.equal(quoteCsvCell("  @foo"),'"\'  @foo"');
});
