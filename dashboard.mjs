// Presentation-only groupings; all amounts come from the existing estimation engine.
import { GROUPS } from "./engine.mjs";
const fields = new Map(GROUPS.flatMap(([, items]) => items.map(item => [item[0], item])));
export const MODULES = [
  {id:"ttu", title:"TTU Dashboard", icon:"↔", caption:"Vehicle, contract and financing", keys:["tractorCost","trailerCost","contractYears","workingDays","kmMonth","loanPct","interestPct"], costs:["depreciation","interest"]},
  {id:"labour", title:"Labour / Wages", icon:"♙", caption:"Crew, overtime and employer contributions", keys:GROUPS[1][1].map(i=>i[0]).concat(["medicalUniform"]), costs:["wages","bonus","overtime","employerPF","workerCover","welfare"]},
  {id:"fuel", title:"Fuel", icon:"◉", caption:"Diesel, DEF and lubricant", keys:["fuelPrice","kmL","defPct","defPrice","lubePct"], costs:["fuel","def","lube"]},
  {id:"tyre", title:"Tyre & Battery", icon:"◎", caption:"Replacement allowances", keys:["tyreCount","tyrePrice","tyreLifeKm","batteryPrice","batteryLifeYears"], costs:["tyres","battery"]},
  {id:"maintenance", title:"Maintenance", icon:"⚙", caption:"Servicing and maintenance", keys:["maintenancePct"], costs:["maintenance"]},
  {id:"insurance", title:"Insurance", icon:"◇", caption:"Annual vehicle insurance", keys:["vehicleInsurance"], costs:["insurance"]},
  {id:"tax", title:"Road Tax & Permit", icon:"▣", caption:"Permits, tolls and other expenses", keys:["roadTax","tollsMonth","otherMonth"], costs:["permits","toll","other"]},
  {id:"accessories", title:"Accessories", icon:"+", caption:"New accessories and recovery", keys:["accessoriesCost"], costs:["accessoryRecovery"]},
  {id:"vintage", title:"Vintage TTU Dashboard", icon:"◷", caption:"Age, useful life and residual value", keys:["vehicleAge","lifeYears","salvagePct"], costs:["depreciation","interest"]},
  {id:"quotation", title:"Quotation", icon:"₹", caption:"Cost markup and illustrative tax", keys:["markupPct","taxPct"], costs:[]},
].map(m=>({...m,fields:m.keys.map(key=>fields.get(key))}));
export const CATEGORY_COLORS=["#f47820","#0da6e0","#9775ea","#1fb97a","#eaaa35","#e8534a","#6388d8","#14b8a6"];
export const COST_CATEGORIES=[
  ["Capital recovery & interest",["depreciation","accessoryRecovery","interest"]],
  ["Labour & wages",["wages","bonus","overtime","employerPF","workerCover","welfare"]],
  ["Fuel & fluids",["fuel","def","lube"]],
  ["Tyre & battery",["tyres","battery"]],
  ["Maintenance",["maintenance"]],
  ["Insurance",["insurance"]],
  ["Road tax & permits",["permits"]],
  ["Tolls & other",["toll","other"]],
];
export const sumCosts=(costs,keys)=>keys.reduce((total,key)=>total+(costs[key]??0),0);
export function categoryBreakdown(result){
  return COST_CATEGORIES.map(([label,keys],i)=>({label,value:sumCosts(result.totals,keys),color:CATEGORY_COLORS[i]}));
}
export function moduleBreakdown(module,result){
  return result.years.map(y=>({year:y.year,value:sumCosts(y.costs,module.costs)}));
}
