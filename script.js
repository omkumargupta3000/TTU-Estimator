import {GROUPS,MODEL_VERSION,COMPONENTS,samplePreset,validate,calculate,buildCsv,workerCost} from "./engine.mjs";
import {parseHistory,prependScenario} from "./history.mjs";
const $=id=>document.getElementById(id);
const rupees=new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",minimumFractionDigits:2,maximumFractionDigits:2});
const fmt=v=>rupees.format(v);
const number=v=>new Intl.NumberFormat("en-IN",{maximumFractionDigits:2}).format(v);
const esc=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const STORE="ttu-public-demo-"+MODEL_VERSION;
let latest=null;
let saved=[];
function moneyLine(label,value){return `<div class="data-line"><span>${esc(label)}</span><strong>${fmt(value)}</strong></div>`;}
function row(values,header=false) {
  return "<tr>"+values.map((value,index)=>{
    const cell=esc(value);
    if(header)return `<th scope="col">${cell}</th>`;
    if(index===0)return `<th scope="row">${cell}</th>`;
    return `<td>${cell}</td>`;
  }).join("")+"</tr>";
}
function setTable(id,headers,rows){$(id).innerHTML="<thead>"+row(headers,true)+"</thead><tbody>"+rows.map(r=>row(r)).join("")+"</tbody>";}
function initializeFields(){
  $("inputs").innerHTML=GROUPS.map(([title,items],idx)=>`<details class="panel" ${idx===0?"open":""}><summary>${esc(title)}</summary><div class="field-grid">${items.map(([key,label,unit,min,max,step])=>`<div class="field-row"><label for="${key}">${esc(label)}</label><div class="number-field"><input id="${key}" name="${key}" type="number" min="${min}" max="${max}" step="${step}" inputmode="decimal" aria-describedby="${key}-unit" required><span class="unit" id="${key}-unit">${esc(unit)}</span></div></div>`).join("")}</div></details>`).join("");
}
const inputs=()=>Object.fromEntries(GROUPS.flatMap(([,items])=>items.map(([key])=>[key,$(key).value])));
function reset(type){const values=samplePreset(type);for(const [key,value] of Object.entries(values))$(key).value=value;render();}
function render(){
  const {values:a,errors}=validate(inputs());
  if(errors.length){
    latest=null;$("errors").hidden=false;$("errors").textContent=errors.join("\n");$("result-status").textContent="Review inputs";showResults(false);setButtons(false);return;
  }
  $("errors").hidden=true;
  try {
    const r=calculate(a);latest={a,r};showResults(true);$("result-status").textContent="Estimate ready";setButtons(true);
    $("summary-period").textContent=a.contractYears+" years";
    $("summary-distance").textContent=number(r.totalKm)+" km";
    $("kpis").innerHTML=[["Purchase capital",r.capitalCost],["Contract cost",r.totalCost],["Full quotation",r.totalQuote],["Quoted rate / km",r.quotePerKm]].map(([label,val])=>`<article class="kpi"><span>${label}</span><strong>${fmt(val)}</strong></article>`).join("");
    const t=r.totals;
    const categories=[
      ["Capital recovery & interest",t.depreciation+t.accessoryRecovery+t.interest],
      ["Crew & welfare",t.wages+t.bonus+t.overtime+t.employerPF+t.workerCover+t.welfare],
      ["Fuel & fluids",t.fuel+t.def+t.lube],
      ["Tyres, battery & maintenance",t.tyres+t.battery+t.maintenance],
      ["Insurance, permits, tolls & other",t.insurance+t.permits+t.toll+t.other],
    ];
    $("bars").innerHTML=categories.map(([label,value])=>{const share=r.totalCost?100*value/r.totalCost:0;return `<div class="bar-row"><div><span>${label}</span><strong>${fmt(value)} · ${share.toFixed(1)}%</strong></div><div class="track" role="meter" aria-label="${label}" aria-valuenow="${share.toFixed(1)}" aria-valuemin="0" aria-valuemax="100"><span style="width:${share}%"></span></div></div>`;}).join("");
    setTable("yearTable",["Year","Distance (km)","Cost","Markup","Tax","Quote"],r.years.map(y=>[y.year,number(y.annualKm),fmt(y.total),fmt(y.markup),fmt(y.tax),fmt(y.quote)]).concat([["Total",number(r.totalKm),fmt(r.totalCost),fmt(r.totalMarkup),fmt(r.totalTax),fmt(r.totalQuote)]]));
    setTable("componentTable",["Component",...r.years.map(y=>"Year "+y.year),"Total"],COMPONENTS.map(([key,label])=>[label,...r.years.map(y=>fmt(y.costs[key])),fmt(t[key])]));
    $("capital").innerHTML=[["Original tractor + trailer + accessories",r.capitalCost],["Opening vehicle book value",r.openingVehicle],["Opening investment (incl. accessories)",r.openingInvestment],["Financed principal",r.principal],["Monthly loan repayment",r.payment],["Average cost per month",r.monthlyCost],["Cost per km",r.costPerKm]].map(([l,v])=>moneyLine(l,v)).join("");
    setTable("loanTable",["Year","Principal repaid","Loan interest","Loan balance","Vehicle book value"],r.years.map(y=>[y.year,fmt(y.principalPaid),fmt(y.costs.interest),fmt(y.loanBalance),fmt(y.bookValue)]));
    const fuel=r.years[0].costs.fuel,monthlyWage=a.opWage*a.workingDays,cover=workerCost(monthlyWage,a);
    const formula=[
      ["Capital","tractor price + trailer price + accessories = "+fmt(r.capitalCost)],
      ["Straight-line depreciation","(original vehicle value − residual value) / useful life. Year 1 = "+fmt(r.years[0].costs.depreciation)],
      ["Finance","Effective monthly rate = (1 + annual rate)^(1/12) − 1. Amortize over contract months; count interest only in cost."],
      ["Diesel","(distance per year ÷ km per litre) × ₹/litre. Year 1 = "+fmt(fuel)],
      ["DEF and lubricant","DEF litres = diesel litres × configured DEF %. Lubricant allowance = diesel expense × configured %."],
      ["Crew","Daily wage × working days × headcount; supervisors shared across vehicles. Escalate yearly; bonus and overtime separately."],
      ["Employer charges","PF = lower of wage × configured rate and configured cap. Compare the monthly wage with the configured ESI ceiling in paise (inclusive); otherwise use alternative cover. Operator year 1: "+cover.mode+", PF "+fmt(cover.pf)+" and cover "+fmt(cover.cover)+" / month."],
      ["Tyres & batteries","Tyres = distance × number of tyres × price / life km; batteries = replacement set price / life years."],
      ["Maintenance and permits","Opening vehicle value × annual maintenance % + separately entered annual insurance/road tax and monthly toll/other costs."],
      ["Quotation","Total cost + explicit cost markup + optional illustrative tax. Divide by distance for quote/km. Here: "+fmt(r.totalQuote)+" ÷ "+number(r.totalKm)+" km = "+fmt(r.quotePerKm)+"/km."],
      ["Scope limit","No asset replacements after useful life; no real wage compliance, actual tax determination, quote collection, payment processing or profit assertion. No asset interest-plus-principal double-counting. Users supply approved values."],
    ];
    $("formulas").innerHTML=formula.map(([title,detail])=>`<div class="formula"><strong>${esc(title)}</strong><p>${esc(detail)}</p></div>`).join("");
  }catch(e){latest=null;$("errors").textContent=e.message;$("errors").hidden=false;$("result-status").textContent="Estimate unavailable";showResults(false);setButtons(false);}
}
// Keep result panes synchronized without changing the calculation engine.
function showResults(ready){
  $("result-status").classList.toggle("status-error",!ready);
  for(const id of ["output","reports-body","method-body"])$(id).hidden=!ready;
  for(const id of ["reports-unavailable","method-unavailable"])$(id).hidden=ready;
}
const viewLabels={estimate:"Estimate builder",history:"Saved scenarios",reports:"Cost report",method:"Calculation guide"};
let currentView="estimate";
function showView(view,focus=false){
  if(!Object.hasOwn(viewLabels,view))return;
  currentView=view;
  document.querySelectorAll("[data-view-panel]").forEach(panel=>panel.hidden=panel.dataset.viewPanel!==view);
  document.querySelectorAll(".primary-nav [data-view]").forEach(button=>{
    const active=button.dataset.view===view;
    button.classList.toggle("active",active);
    if(active)button.setAttribute("aria-current","page");else button.removeAttribute("aria-current");
  });
  $("view-title").textContent=viewLabels[view];
  $("view-label").textContent=viewLabels[view];
  window.scrollTo({top:0,behavior:"instant"});
  if(focus){$("view-title").tabIndex=-1;$("view-title").focus({preventScroll:true});}
}
document.querySelectorAll("[data-view]").forEach(button=>button.addEventListener("click",()=>showView(button.dataset.view,true)));
function setButtons(enabled){for(const id of ["save","csv","print"])$(id).disabled=!enabled;}
function readSaved(){try{return parseHistory(localStorage.getItem(STORE));}catch{return [];}}
function showHistory(){
  $("history").replaceChildren(new Option("Select a saved scenario",""),...saved.map((s,idx)=>new Option(s.name+" · "+new Date(s.date).toLocaleDateString("en-IN"),String(idx))));
  const list=$("history-list");
  list.replaceChildren();
  if(!saved.length){const empty=document.createElement("p");empty.className="history-empty";empty.textContent="No saved scenarios yet. Edit an estimate and use Save scenario.";list.append(empty);return;}
  saved.forEach((scenario,index)=>{
    const entry=document.createElement("div");entry.className="history-entry";
    const detail=document.createElement("div"),name=document.createElement("strong"),date=document.createElement("small");
    name.textContent=scenario.name;date.textContent=(scenario.type==="30"?"30–35 MT":"20–24 MT")+" · "+new Date(scenario.date).toLocaleDateString("en-IN");
    detail.append(name,date);
    const button=document.createElement("button");button.type="button";button.className="secondary";button.textContent="Open estimate";
    button.addEventListener("click",()=>{$("history").value=String(index);$("load").click();});
    entry.append(detail,button);list.append(entry);
  });
}
function scenarioName(){return $("scenario").value.trim().slice(0,80)||"Sample contract";}
function clearNotice(){$("storage-status").textContent="";}
$("inputs").addEventListener("input",()=>{clearNotice();render();});
$("scenario").addEventListener("input",clearNotice);
$("vehicle").addEventListener("change",()=>{clearNotice();reset($("vehicle").value);});
$("reset").addEventListener("click",()=>{clearNotice();reset($("vehicle").value);});
$("save").addEventListener("click",()=>{
  if(!latest)return;
  try {
    const record={name:scenarioName(),type:$("vehicle").value,inputs:latest.a,date:new Date().toISOString()};
    const next=prependScenario(record,localStorage.getItem(STORE));
    localStorage.setItem(STORE,JSON.stringify(next));
    saved=next;
    showHistory();
    $("storage-status").textContent="Scenario saved to this browser.";
  }
  catch{$("storage-status").textContent="Browser storage is unavailable. Export CSV instead.";}
});
$("load").addEventListener("click",()=>{
  if($("history").value==="")return;
  const s=saved[Number($("history").value)];if(!s||validate(s.inputs||{}).errors.length)return;
  $("scenario").value=String(s.name).slice(0,80);$("vehicle").value=s.type==="30"?"30":"20";
  for(const [key,value] of Object.entries(validate(s.inputs).values))$(key).value=value;
  render();$("storage-status").textContent="Saved scenario loaded.";showView("estimate");
});
$("csv").addEventListener("click",()=>{
  if(!latest)return;
  const blob=new Blob(["\uFEFF",buildCsv(scenarioName(),$("vehicle").value,latest.a,latest.r)],{type:"text/csv;charset=utf-8"});
  const url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download="ttu-estimate.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
$("print").addEventListener("click",()=>{
  if(!latest)return;
  // Expand all assumption groups for a complete print report, then restore.
  const details=[...document.querySelectorAll("details")],states=details.map(d=>d.open);
  details.forEach(d=>d.open=true);
  const previous=currentView;
  $("view-title").textContent="Contract estimate";
  window.addEventListener("afterprint",()=>{details.forEach((d,i)=>d.open=states[i]);$("view-title").textContent=viewLabels[previous];},{once:true});
  window.print();
});
// Keep a background tab from offering outdated scenario indexes.
// The open estimate is deliberately untouched.
window.addEventListener("storage",event=>{
  if(event.key===STORE||event.key===null){
    saved=readSaved();
    showHistory();
  }
});
initializeFields();saved=readSaved();showHistory();reset("20");
