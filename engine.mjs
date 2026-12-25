// Educational estimator only. Every business assumption is an editable fictional
// input; no internal reference schedule, tariff, vendor quote or company data.
export const MODEL_VERSION = "demo-1";
export const GROUPS = [
  ["Vehicle & contract", [
    ["tractorCost","Tractor purchase price","₹",0,100000000,0.01],
    ["trailerCost","Trailer purchase price","₹",0,100000000,0.01],
    ["accessoriesCost","New accessories","₹",0,10000000,0.01],
    ["vehicleAge","Existing vehicle age (0 = new)","years",0,30,1],
    ["lifeYears","Vehicle useful life","years",1,30,1],
    ["salvagePct","Residual value (% of original vehicle price)","%",0,100,0.01],
    ["contractYears","Contract length","years",1,10,1],
    ["workingDays","Working days per month","days",1,31,1],
    ["kmMonth","Distance per month","km",1,100000,1],
    ["loanPct","Financed share of opening investment","%",0,100,0.01],
    ["interestPct","Annual effective interest rate","%",0,50,0.01],
  ]],
  ["Crew & statutory assumptions", [
    ["operators","Operator count","people",0,20,1],
    ["opWage","Operator daily wage","₹/day",0,10000,0.01],
    ["helpers","Helper count","people",0,20,1],
    ["helperWage","Helper daily wage","₹/day",0,10000,0.01],
    ["supervisorWage","Supervisor daily wage","₹/day",0,10000,0.01],
    ["supervisorShare","Vehicles sharing supervisor","vehicles",1,100,1],
    ["wageGrowthPct","Annual wage escalation","%",0,50,0.01],
    ["bonusPct","Annual wage bonus","%",0,100,0.01],
    ["otPerPerson","Monthly overtime allowance per crew member","₹/month",0,100000,0.01],
    ["pfPct","Employer PF assumption","%",0,50,0.01],
    ["pfMonthlyCap","Monthly employer PF contribution cap","₹/month",0,100000,0.01],
    ["esiPct","Employer ESI assumption","%",0,50,0.01],
    ["esiThreshold","Monthly ESI eligibility ceiling","₹/month",0,1000000,0.01],
    ["ecAnnual","Alternative cover per ineligible worker","₹/year",0,100000,0.01],
  ]],
  ["Fuel, tyres & maintenance", [
    ["fuelPrice","Diesel price","₹/L",0,1000,0.01],
    ["kmL","Fuel economy","km/L",0.1,100,0.01],
    ["defPct","DEF litres as % of diesel litres","%",0,100,0.01],
    ["defPrice","DEF price","₹/L",0,1000,0.01],
    ["lubePct","Lubricant allowance as % of diesel cost","%",0,100,0.01],
    ["tyreCount","Tyres per vehicle","tyres",0,100,1],
    ["tyrePrice","Replacement tyre price","₹/tyre",0,500000,0.01],
    ["tyreLifeKm","Expected tyre life","km",1,1000000,1],
    ["batteryPrice","Battery replacement set","₹",0,1000000,0.01],
    ["batteryLifeYears","Battery life","years",0.1,30,0.01],
    ["maintenancePct","Annual maintenance on opening vehicle value","%",0,100,0.01],
  ]],
  ["Insurance, compliance & quotation", [
    ["vehicleInsurance","Vehicle insurance premium","₹/year",0,10000000,0.01],
    ["roadTax","Road tax and permits","₹/year",0,10000000,0.01],
    ["medicalUniform","Medical and uniform allowance per crew worker","₹/year",0,1000000,0.01],
    ["tollsMonth","Toll allowance","₹/month",0,1000000,0.01],
    ["otherMonth","Other expenses","₹/month",0,1000000,0.01],
    ["markupPct","Cost markup (not profit margin)","%",0,100,0.01],
    ["taxPct","Illustrative tax on quote; 0 if excluded","%",0,100,0.01],
  ]],
];
export const DEFAULTS = Object.freeze({
  tractorCost:2000000,trailerCost:500000,accessoriesCost:100000,vehicleAge:0,lifeYears:10,salvagePct:10,
  contractYears:4,workingDays:25,kmMonth:2500,loanPct:70,interestPct:10,
  operators:1,opWage:800,helpers:1,helperWage:500,supervisorWage:700,supervisorShare:5,
  wageGrowthPct:4,bonusPct:5,otPerPerson:750,pfPct:10,pfMonthlyCap:1800,esiPct:2.5,esiThreshold:24000,ecAnnual:2400,
  fuelPrice:100,kmL:4,defPct:2,defPrice:75,lubePct:1,tyreCount:10,tyrePrice:12000,tyreLifeKm:40000,
  batteryPrice:20000,batteryLifeYears:3,maintenancePct:3,vehicleInsurance:50000,roadTax:18000,
  medicalUniform:3000,tollsMonth:4000,otherMonth:1500,markupPct:8,taxPct:0,
});
export function samplePreset(type) {
  return { ...DEFAULTS, ...(type === "30" ? { tractorCost:2800000,trailerCost:750000,accessoriesCost:140000,kmL:3.5,tyreCount:14,helpers:2 } : {}) };
}
const fields = GROUPS.flatMap(([,items])=>items);
const decimal = /^\d+(?:\.\d{1,2})?$/;
export function validate(raw) {
  const values={},errors=[];
  if(!raw||typeof raw!=="object"||Array.isArray(raw)) return {values,errors:["Expected an estimate input object."]};
  for(const [key,label,,min,max,step] of fields) {
    const value=raw[key];
    const numericType=typeof value==="number"||typeof value==="string";
    const number=numericType?Number(value):NaN;
    const valid=numericType&&decimal.test(String(value))&&Number.isFinite(number);
    if(!valid || number<min || number>max || (step===1&&!Number.isInteger(number))) {
      errors.push(`${label}: enter ${step===1?"a whole number":"a number (max 2 decimal places)"} from ${min} to ${max}.`);
    } else values[key]=number;
  }
  if(!errors.length&&values.vehicleAge+values.contractYears>values.lifeYears) errors.push("Vehicle age plus contract years cannot exceed useful life. This model does not include a mid-contract vehicle replacement.");
  if(!errors.length&&(values.tractorCost+values.trailerCost)<=0) errors.push("Vehicle purchase price must be positive.");
  return {values,errors};
}
const sum=values=>values.reduce((a,b)=>a+b,0);
export function loanPayment(principal,monthlyRate,months) {
  if(!Number.isFinite(principal)||principal<0||!Number.isFinite(monthlyRate)||monthlyRate<0||!Number.isInteger(months)||months<1) throw new RangeError("Invalid loan inputs.");
  if(principal===0)return 0;
  // log1p/expm1 avoid subtraction of almost-equal numbers at tiny rates.
  return monthlyRate===0?principal/months:principal*monthlyRate/(-Math.expm1(-months*Math.log1p(monthlyRate)));
}
// Cover uses an illustrative user-defined ceiling (inclusive), not a legal rule.
// Employee deductions are excluded: this models the employer's outgo.
export function workerCost(monthlyWage,assumptions) {
  const pf = Math.min(monthlyWage*assumptions.pfPct/100,assumptions.pfMonthlyCap);
  // The inclusive eligibility boundary is a rupee amount to two decimals;
  // compare integer paise so floating-point drift can't change coverage.
  const mode=Math.round(monthlyWage*100)<=Math.round(assumptions.esiThreshold*100)?"ESI assumption":"Alternative cover";
  const cover=mode==="ESI assumption"?monthlyWage*assumptions.esiPct/100:assumptions.ecAnnual/12;
  return {pf,cover,mode};
}
export const COMPONENTS = [
  ["depreciation","Vehicle depreciation"],["accessoryRecovery","Accessory recovery"],["interest","Loan interest only"],
  ["wages","Wages and supervision"],["bonus","Bonus"],["overtime","Overtime"],["employerPF","Employer PF"],
  ["workerCover","Worker cover"],["fuel","Diesel"],["def","DEF"],["lube","Lubricants"],["tyres","Tyre allowance"],
  ["battery","Battery allowance"],["maintenance","Maintenance"],["insurance","Vehicle insurance"],["permits","Road tax and permits"],
  ["welfare","Medical and uniforms"],["toll","Tolls"],["other","Other recurring costs"],
];
export function calculate(raw) {
  const {values:a,errors}=validate(raw);
  if(errors.length)throw new Error(errors.join("\n"));
  const vehicleCost=a.tractorCost+a.trailerCost;
  const salvage=vehicleCost*a.salvagePct/100;
  const annualDepreciation=(vehicleCost-salvage)/a.lifeYears;
  const openingVehicle=vehicleCost-annualDepreciation*a.vehicleAge;
  const capitalCost=vehicleCost+a.accessoriesCost;
  const openingInvestment=openingVehicle+a.accessoriesCost;
  const principal=openingInvestment*a.loanPct/100;
  const monthlyRate=Math.expm1(Math.log1p(a.interestPct/100)/12);
  const months=a.contractYears*12;
  const payment=loanPayment(principal,monthlyRate,months);
  let loanBalance=principal,bookValue=openingVehicle;
  const years=[];
  for(let y=0;y<a.contractYears;y++) {
    // Loan schedule; principal is not an operating expense. Use interest only
    // because depreciation already accounts for consumption of the asset.
    let interest=0,principalPaid=0;
    for(let m=0;m<12;m++) {
      const i=loanBalance*monthlyRate;
      // Settle any sub-paise residual in the final month.
      const p=y===a.contractYears-1&&m===11?loanBalance:Math.min(loanBalance,Math.max(0,payment-i));
      interest+=i;principalPaid+=p;loanBalance=Math.max(0,loanBalance-p);
    }
    const growth=Math.pow(1+a.wageGrowthPct/100,y);
    const roles=[
      [a.operators,a.opWage*growth*a.workingDays],
      [a.helpers,a.helperWage*growth*a.workingDays],
      [1/a.supervisorShare,a.supervisorWage*growth*a.workingDays],
    ];
    const monthlyWages=sum(roles.map(([count,wage])=>count*wage));
    const employerPF=sum(roles.map(([count,wage])=>count*workerCost(wage,a).pf))*12;
    const workerCover=sum(roles.map(([count,wage])=>count*workerCost(wage,a).cover))*12;
    const annualKm=a.kmMonth*12, litres=annualKm/a.kmL, fuel=litres*a.fuelPrice;
    const depreciation=Math.min(annualDepreciation,Math.max(0,bookValue-salvage));
    bookValue-=depreciation;
    const crew=a.operators+a.helpers;
    const costs={
      depreciation,accessoryRecovery:a.accessoriesCost/a.contractYears,interest,
      wages:monthlyWages*12,bonus:monthlyWages*12*a.bonusPct/100,overtime:crew*a.otPerPerson*12,
      employerPF,workerCover,fuel,def:litres*a.defPct/100*a.defPrice,lube:fuel*a.lubePct/100,
      tyres:annualKm*a.tyreCount*a.tyrePrice/a.tyreLifeKm,battery:a.batteryPrice/a.batteryLifeYears,
      maintenance:openingVehicle*a.maintenancePct/100,insurance:a.vehicleInsurance,permits:a.roadTax,
      welfare:crew*a.medicalUniform,toll:a.tollsMonth*12,other:a.otherMonth*12,
    };
    const total=sum(Object.values(costs));
    const markup=total*a.markupPct/100, beforeTax=total+markup, tax=beforeTax*a.taxPct/100;
    years.push({year:y+1,annualKm,costs,total,markup,beforeTax,tax,quote:beforeTax+tax,principalPaid,loanBalance,bookValue});
  }
  const totals=Object.fromEntries(COMPONENTS.map(([key])=>[key,sum(years.map(y=>y.costs[key]))]));
  const totalCost=sum(Object.values(totals));
  const totalQuote=sum(years.map(y=>y.quote)),totalKm=a.kmMonth*months,totalMarkup=sum(years.map(y=>y.markup)),totalTax=sum(years.map(y=>y.tax));
  return {capitalCost,openingVehicle,openingInvestment,principal,payment,years,totals,totalKm,totalCost,totalQuote,totalMarkup,totalTax,
    costPerKm:totalCost/totalKm,quotePerKm:totalQuote/totalKm,monthlyCost:totalCost/months};
}
export function quoteCsvCell(value) {
  let text=String(value??"");
  // Escape potential spreadsheet formulas in user-entered text.
  if(/^[\s]*[=+\-@\t\r\n]/.test(text))text="'"+text;
  return '"'+text.replaceAll('"','""')+'"';
}
export function buildCsv(name,type,a,result) {
  const money=v=>v.toFixed(2);
  const rows=[
    ["Public TTU Estimator — illustrative planning only"],["Scenario",name],["Vehicle class",type==="30"?"30–35 MT":"20–24 MT"],["Model",MODEL_VERSION],
    ["Units","INR; displayed values rounded to 2 decimals"],["Editable assumptions","Value","Unit"],...fields.map(([k,label,unit])=>[label,unit.startsWith("₹")?money(a[k]):a[k],unit]),
    [],["Component",...result.years.map(y=>"Year "+y.year),"Full contract"],...COMPONENTS.map(([k,label])=>[label,...result.years.map(y=>money(y.costs[k])),money(result.totals[k])]),
    ["Estimated cost",...result.years.map(y=>money(y.total)),money(result.totalCost)],
    ["Markup",...result.years.map(y=>money(y.markup)),money(result.totalMarkup)],
    ["Illustrative tax",...result.years.map(y=>money(y.tax)),money(result.totalTax)],
    ["Quote",...result.years.map(y=>money(y.quote)),money(result.totalQuote)],
    ["Distance (km)",...result.years.map(y=>y.annualKm),result.totalKm],
    ["Quote per km",...result.years.map(y=>money(y.quote/y.annualKm)),money(result.quotePerKm)],
    [],["Capital and financing summary","INR"],
    ["Purchase capital",money(result.capitalCost)],
    ["Opening vehicle book value",money(result.openingVehicle)],
    ["Opening investment including accessories",money(result.openingInvestment)],
    ["Financed principal",money(result.principal)],
    ["Scheduled monthly loan repayment",money(result.payment)],
    ["Average cost per month",money(result.monthlyCost)],
    ["Cost per km",money(result.costPerKm)],
    [],["Financing and asset schedule (INR)"],
    ["Year","Principal repaid","Loan interest","Closing loan balance","Closing vehicle book value"],
    ...result.years.map(y=>[y.year,money(y.principalPaid),money(y.costs.interest),money(y.loanBalance),money(y.bookValue)]),
    ["Contract totals / final balances",money(result.principal),money(result.totals.interest),money(result.years.at(-1).loanBalance),money(result.years.at(-1).bookValue)],
  ];
  return rows.map(r=>r.map(quoteCsvCell).join(",")).join("\r\n");
}
