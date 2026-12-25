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

test("capital amounts accept paise and malformed input objects fail validation",()=>{
  const a=samplePreset("20");
  const {values,errors}=validate({...a,tractorCost:"2000000.25",trailerCost:"500000.50",accessoriesCost:"100000.10"});
  assert.deepEqual(errors,[]);
  near(calculate(values).capitalCost,2600000.85);
  for(const invalid of ["10.001",{},Object.create(null),Symbol("bad")])assert.ok(validate({...a,tractorCost:invalid}).errors.length);
  for(const invalid of [null,undefined,[],true,42,"sample"])assert.ok(validate(invalid).errors.length);
});
test("inclusive worker-cover ceiling tolerates floating-point drift but not one extra paise",()=>{
  const a=samplePreset("20");
  assert.equal(workerCost(a.esiThreshold+4e-12,a).mode,"ESI assumption");
  assert.equal(workerCost(a.esiThreshold+0.01,a).mode,"Alternative cover");
  assert.equal(workerCost(a.esiThreshold-0.01,a).mode,"ESI assumption");
});
test("loan remains stable at small interest rates and closes exactly at allowed maxima",()=>{
  const tinyPayment=loanPayment(120000,1e-14,120);
  assert.ok(Number.isFinite(tinyPayment));near(tinyPayment,1000);
  assert.throws(()=>loanPayment(1000,0,0),RangeError);
  const r=calculate({...samplePreset("20"),tractorCost:100000000,trailerCost:100000000,accessoriesCost:10000000,loanPct:100,interestPct:0.01,contractYears:10});
  assert.equal(r.years.at(-1).loanBalance,0);
  assert.ok(Math.abs(r.years.reduce((s,y)=>s+y.principalPaid,0)-r.principal)<0.001);
  assert.ok(Math.abs(r.payment*120-r.principal-r.totals.interest)<0.001);
});
test("CSV formats monetary inputs and includes capital, financing and asset schedule",()=>{
  const a={...samplePreset("20"),tractorCost:2000000.25},r=calculate(a),csv=buildCsv("Sample","20",a,r);
  assert.ok(csv.includes('"Tractor purchase price","2000000.25","₹"'));
  assert.ok(csv.includes('"Trailer purchase price","500000.00","₹"'));
  assert.ok(csv.includes('"Purchase capital","2600000.25"'));
  assert.ok(csv.includes('"Financing and asset schedule (INR)"'));
  assert.ok(csv.includes('"Closing loan balance","Closing vehicle book value"'));
  assert.ok(csv.includes('"Contract totals / final balances"'));
  assert.ok(csv.includes(r.years.at(-1).bookValue.toFixed(2)));
});
test("financial guardrails and displayed default results hold across both sample types",()=>{
  for(const [type,expectation] of [["20","71.20"],["30","89.93"]]){
    const a=samplePreset(type),r=calculate(a);
    assert.equal(r.quotePerKm.toFixed(2),expectation);
    for(const y of r.years){
      assert.ok(y.loanBalance>=0&&y.bookValue>=0);
      assert.ok(Object.values(y.costs).every(v=>Number.isFinite(v)&&v>=0));
    }
    assert.equal(r.years.at(-1).loanBalance,0);
  }
});
