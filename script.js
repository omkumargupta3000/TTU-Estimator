import {GROUPS,MODEL_VERSION,COMPONENTS,samplePreset,validate,calculate,buildCsv,workerCost} from "./engine.mjs";
import {parseHistory,prependScenario} from "./history.mjs";
import {MODULES,categoryBreakdown,moduleBreakdown,sumCosts} from "./dashboard.mjs";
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
  $("inputs").innerHTML=MODULES.map(m=>'<details class="panel" data-module="'+m.id+'" open><summary>'+esc(m.title)+'</summary><div class="field-grid">'+m.fields.map(([key,label,unit,min,max,step])=>'<div class="field-row" data-field="'+key+'"><label for="'+key+'">'+esc(label)+'</label><div class="number-field"><input id="'+key+'" name="'+key+'" type="number" min="'+min+'" max="'+max+'" step="'+step+'" inputmode="decimal" aria-describedby="'+key+'-unit" required><span class="unit" id="'+key+'-unit">'+esc(unit)+'</span></div></div>').join("")+'</div></details>').join("");
  $("module-links").innerHTML=MODULES.filter(m=>m.id!=="quotation").map(m=>'<button class="module-link" type="button" data-view="'+m.id+'"><span aria-hidden="true">'+m.icon+'</span><div><strong>'+esc(m.title)+'</strong><small>'+esc(m.caption)+'</small></div><b aria-hidden="true">›</b></button>').join("");
}
const inputs=()=>Object.fromEntries(GROUPS.flatMap(([,items])=>items.map(([key])=>[key,$(key).value])));
const DEFAULT_STORE=STORE+"-defaults", THEME_STORE=STORE+"-theme";
function activeDefaults(type){try{const records=JSON.parse(localStorage.getItem(DEFAULT_STORE)||"{}");const check=validate(records[type]);if(!check.errors.length)return check.values;}catch{}return samplePreset(type);}
function reset(type, useCustom=true){const values=useCustom?activeDefaults(type):samplePreset(type);for(const [key,value] of Object.entries(values))$(key).value=value;render();}
function updateProject(){ $("active-project").textContent=scenarioName();$("dashboard-name").textContent=scenarioName();$("active-vehicle").textContent=$("vehicle").selectedOptions[0].textContent; }
const percentage=(value,total)=>total?100*value/total:0;
function chartBar(label,value,total,color,amount=value){
  const share=percentage(value,total);
  return '<div class="chart-row"><div><span>'+esc(label)+'</span><strong>'+fmt(amount)+' <small> · '+share.toFixed(1)+'%</small></strong></div><div class="track" role="meter" aria-label="'+esc(label)+'" aria-valuenow="'+share.toFixed(1)+'" aria-valuemin="0" aria-valuemax="100"><span style="background:'+color+';width:'+share+'%"></span></div></div>';
}
function renderDashboard(a,r){
  updateProject();
  $("dashboard-meta").textContent=$("vehicle").selectedOptions[0].textContent+" · "+a.contractYears+" years · "+number(a.kmMonth)+" km/month · Fictional inputs";
  const initial=$("dashboard-kpis").getAttribute("aria-busy")==="true";$("dashboard-kpis").setAttribute("aria-busy","false");$("dashboard-kpis").classList.toggle("ready-handoff",initial);
  const items=[["Purchase capital",r.capitalCost,"Tractor, trailer & accessories"],["Average monthly cost",r.monthlyCost,"Cost before markup/tax"],["Average annual cost",r.totalCost/a.contractYears,"Cost before markup/tax"],["Contract cost",r.totalCost,a.contractYears+"-year estimate"],["Total quotation",r.totalQuote,"With markup and illustrative tax"],["Quoted rate / km",r.quotePerKm,number(r.totalKm)+" contract km"]];
  $("dashboard-kpis").innerHTML=items.map(([l,v,n],i)=>'<article class="dash-kpi" style="--accent:'+["#f47820","#0da6e0","#9775ea","#1fb97a","#eaaa35","#e8534a"][i]+'"><span>'+esc(l)+'</span><strong>'+fmt(v)+'</strong><small>'+esc(n)+'</small></article>').join("");
  const categories=categoryBreakdown(r);
  $("dashboard-bars").innerHTML=categories.map(c=>chartBar(c.label,c.value,r.totalCost,c.color,c.value/a.contractYears)).join("");
  let angle=0;const stops=categories.filter(c=>c.value>0).map(c=>{const start=angle;angle+=percentage(c.value,r.totalCost);return c.color+" "+start+"% "+angle+"%";});
  $("cost-chart").innerHTML='<div class="donut" role="img" aria-label="Cost distribution chart; amounts listed in the legend" style="--chart:'+(stops.length?'conic-gradient('+stops.join(",")+')':'var(--border)')+'"><div><span>Contract cost</span><strong>'+fmt(r.totalCost)+'</strong><small>'+a.contractYears+' years</small></div></div>';
  $("cost-legend").innerHTML=categories.map(c=>'<div class="legend-item"><span class="legend-dot" style="--color:'+c.color+'"></span><span>'+esc(c.label)+'</span><strong>'+percentage(c.value,r.totalCost).toFixed(1)+'%</strong></div>').join("");
  const max=Math.max(1,...r.years.flatMap(y=>[y.total,y.quote]));
  $("year-chart").innerHTML='<div class="chart-key"><span><i class="cost-swatch"></i>Estimated cost</span><span><i class="quote-swatch"></i>Quotation</span></div><div class="year-columns" style="--columns:'+r.years.length+'">'+r.years.map(y=>'<div class="year-column" aria-label="Year '+y.year+' cost '+fmt(y.total)+' quotation '+fmt(y.quote)+'"><div class="year-bars"><div class="column-bar cost-bar" title="'+fmt(y.total)+'" style="--height:'+percentage(y.total,max)+'%"></div><div class="column-bar quote-bar" title="'+fmt(y.quote)+'" style="--height:'+percentage(y.quote,max)+'%"></div></div><span>Y'+y.year+'</span></div>').join("")+'</div>';
  setTable("dashboardYearTable",["Year","Distance (km)","Estimated cost","Quotation","Quote/km"],r.years.map(y=>["Year "+y.year,number(y.annualKm),fmt(y.total),fmt(y.quote),fmt(y.quote/y.annualKm)]).concat([["Total",number(r.totalKm),fmt(r.totalCost),fmt(r.totalQuote),fmt(r.quotePerKm)]]));
  $("rate-card").innerHTML=[["Monthly cost",r.monthlyCost],["Annual cost (average)",r.totalCost/a.contractYears],["Cost per km",r.costPerKm],["Cost markup",r.totalMarkup],["Illustrative tax",r.totalTax],["Quoted rate per km",r.quotePerKm]].map(([l,v])=>moneyLine(l,v)).join("");
}
function renderModule(){
  const m=MODULES.find(value=>value.id===currentView);
  $("module-detail").hidden=!latest||!m;
  if(!latest||!m)return;
  const {a,r}=latest;
  $("module-result-title").textContent=m.title+" · cost projection";
  if(m.id==="quotation"){
    $("module-result").innerHTML=[["Base contract cost",r.totalCost],["Cost markup",r.totalMarkup],["Illustrative tax",r.totalTax],["Final quotation",r.totalQuote],["Quote per km",r.quotePerKm]].map(([l,v])=>moneyLine(l,v)).join("");
    return;
  }
  if(m.id==="vintage"){
    const fresh=calculate({...a,vehicleAge:0});
    $("module-result").innerHTML=[["Original purchase capital",r.capitalCost],["Opening vehicle book value",r.openingVehicle],["Closing vehicle book value",r.years.at(-1).bookValue],["Used-vehicle quotation per km",r.quotePerKm],["New-vehicle comparison per km",fresh.quotePerKm]].map(([l,v])=>moneyLine(l,v)).join("")+'<p class="section-note">Set existing vehicle age above zero to compare with a new vehicle using the same other assumptions. This is not a market valuation.</p>';
    return;
  }
  const total=sumCosts(r.totals,m.costs),years=moduleBreakdown(m,r),max=Math.max(1,...years.map(y=>y.value));
  $("module-result").innerHTML=(m.id==="ttu"?[["Purchase capital",r.capitalCost],["Opening investment",r.openingInvestment],["Loan principal",r.principal],["Monthly repayment",r.payment]].map(([l,v])=>moneyLine(l,v)).join(""):"")+[["Contract component cost",total],["Monthly component cost",total/(a.contractYears*12)],["Component cost per km",total/r.totalKm]].map(([l,v])=>moneyLine(l,v)).join("")+'<div class="module-chart">'+years.map(y=>chartBar("Year "+y.year,y.value,max,"#0da6e0")).join("")+'</div>';
}

function render(){
  const {values:a,errors}=validate(inputs());
  if(errors.length){
    latest=null;$("errors").hidden=false;$("errors").textContent=errors.join("\n");$("result-status").textContent="Review inputs";showResults(false);setButtons(false);return;
  }
  $("errors").hidden=true;
  try {
    const r=calculate(a);latest={a,r};showResults(true);renderDashboard(a,r);renderModule();$("result-status").textContent="Estimate ready";setButtons(true);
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
  $("result-status").classList.toggle("status-error",!ready);if(!ready)$("dashboard-kpis").setAttribute("aria-busy","false");
  for(const id of ["output","reports-body","method-body","dashboard-body"])$(id).hidden=!ready;
  for(const id of ["reports-unavailable","method-unavailable","dashboard-unavailable"])$(id).hidden=ready;
  if(!ready)$("module-detail").hidden=true;
}
const viewLabels={dashboard:"Main Dashboard",estimate:"All assumptions",history:"Projects",reports:"Reports",method:"Formula Viewer",...Object.fromEntries(MODULES.map(m=>[m.id,m.title]))};
let currentView="dashboard";
function showFields(){
  const m=MODULES.find(v=>v.id===currentView),q=$("search").value.trim().toLowerCase();
  $("assumption-title").textContent=m?m.title+" assumptions":"All cost assumptions";
  $("assumption-caption").textContent=m?m.caption+". The estimate recalculates as you type.":"Edit any assumption below. The estimate recalculates as you type.";
  let count=0;
  for(const panel of document.querySelectorAll("[data-module]")){
    const matchesSection=!m||panel.dataset.module===m.id;
    let matches=0;
    for(const row of panel.querySelectorAll("[data-field]")){
      const match=matchesSection&&(!q||(row.textContent+" "+row.dataset.field+" "+panel.querySelector("summary").textContent).toLowerCase().includes(q));row.hidden=!match;if(match)matches++;
    }
    panel.hidden=!matches;
    if(q&&matches)panel.open=true;
    count+=matches;
  }
  $("search-status").textContent=q?count+" matching inputs":"";
}
function showView(view,focus=false,keepSearch=false){
  if(!Object.hasOwn(viewLabels,view))return;
  currentView=view;
  if(!keepSearch)$("search").value="";
  const module=MODULES.some(m=>m.id===view);
  document.querySelectorAll("[data-view-panel]").forEach(panel=>panel.hidden=panel.dataset.viewPanel!==(module?"estimate":view));
  document.querySelectorAll(".primary-nav [data-view]").forEach(button=>{
    const active=button.dataset.view===view;
    button.classList.toggle("active",active);
    if(active)button.setAttribute("aria-current","page");else button.removeAttribute("aria-current");
  });
  $("view-title").textContent=viewLabels[view];$("view-label").textContent=viewLabels[view];
  if(module||view==="estimate"){showFields();renderModule();}
  if(view!=="estimate"&&!module)$("module-detail").hidden=true;
  closeModules();positionPill();
  window.scrollTo({top:0,behavior:"instant"});
  if(focus){$("view-title").tabIndex=-1;$("view-title").focus({preventScroll:true});}
}
document.addEventListener("click",event=>{const button=event.target.closest("[data-view]");if(button)showView(button.dataset.view,true);});
// A single decorative indicator follows the existing active navigation button.
const nav=document.querySelector(".primary-nav"),pill=document.createElement("span");
pill.className="nav-motion-pill";pill.setAttribute("aria-hidden","true");nav.prepend(pill);
function positionPill(){
  const active=nav.querySelector("button.active");if(!active||!nav.clientWidth)return;
  for(const [key,v] of Object.entries({left:active.offsetLeft,top:active.offsetTop,width:active.offsetWidth,height:active.offsetHeight}))pill.style.setProperty("--pill-"+key,v+"px");
  nav.classList.add("motion-nav-ready");
}
function closeModules(returnFocus=false){
  $("sidebar").classList.remove("mobile-open");$("menu").setAttribute("aria-expanded","false");
  if(returnFocus)$("menu").focus();
}
$("menu").addEventListener("click",event=>{
  if($("sidebar").classList.contains("mobile-open"))return closeModules();
  $("sidebar").classList.add("mobile-open");$("menu").setAttribute("aria-expanded","true");
  const b=$("menu").getBoundingClientRect(),r=$("sidebar").getBoundingClientRect();
  $("sidebar").style.setProperty("--menu-origin",Math.max(0,Math.min(r.width,b.left+b.width/2-r.left))+"px");
  positionPill();if(event.detail===0)nav.querySelector("button.active")?.focus();
});
document.addEventListener("keydown",event=>{if(event.key==="Escape"&&$("sidebar").classList.contains("mobile-open")){event.preventDefault();closeModules(true);}});
document.addEventListener("pointerdown",event=>{if($("sidebar").classList.contains("mobile-open")&&!$("sidebar").contains(event.target)&&!$("menu").contains(event.target))closeModules();});
if("ResizeObserver" in window)new ResizeObserver(positionPill).observe(nav);else window.addEventListener("resize",positionPill);
$("search").addEventListener("input",()=>{if(currentView!=="estimate")showView("estimate",false,true);else showFields();});
function setButtons(enabled){for(const id of ["save","csv","print","print-section","set-defaults"])$(id).disabled=!enabled;}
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
function clearNotice(){$("storage-status").textContent="";if($("save").classList.contains("saved-feedback"))resetSaveFeedback();}
$("inputs").addEventListener("input",()=>{clearNotice();render();});
$("scenario").addEventListener("input",()=>{clearNotice();updateProject();});
$("vehicle").addEventListener("change",()=>{clearNotice();reset($("vehicle").value);});
$("reset").addEventListener("click",()=>{clearNotice();reset($("vehicle").value);});
$("new").addEventListener("click",()=>{$("scenario").value="New TTU project";reset($("vehicle").value);showView("ttu");clearNotice();});
$("set-defaults").addEventListener("click",()=>{
  if(!latest)return;try{let records={};try{records=JSON.parse(localStorage.getItem(DEFAULT_STORE)||"{}")||{};}catch{}if(typeof records!=="object"||Array.isArray(records))records={};records[$("vehicle").value]=latest.a;localStorage.setItem(DEFAULT_STORE,JSON.stringify(records));$("storage-status").textContent="Defaults saved for this vehicle preset in this browser.";}catch{$("storage-status").textContent="Browser storage is unavailable.";}
});
// Restore affects the active preset only; the pointer hold is optional.
function restoreDefaults(){
  let persisted=true;
  try{let records=JSON.parse(localStorage.getItem(DEFAULT_STORE)||"{}")||{};delete records[$("vehicle").value];localStorage.setItem(DEFAULT_STORE,JSON.stringify(records));}catch{persisted=false;}
  reset($("vehicle").value,false);
  $("storage-status").textContent=persisted?"Original fictional sample values restored.":"Current sample values restored; browser storage is unavailable, so saved defaults could not be removed.";
}
const restore=$("clear-defaults"),dialog=$("restore-dialog");let startHold=null,pointer=null,skipClick=false;
function cancelHold(){startHold=null;pointer=null;restore.classList.remove("holding");}
restore.addEventListener("pointerdown",event=>{if(event.button!==0||!event.isPrimary)return;skipClick=false;startHold=performance.now();pointer=event.pointerId;restore.classList.add("holding");});
for(const name of ["pointerleave","pointercancel"])restore.addEventListener(name,cancelHold);
restore.addEventListener("contextmenu",event=>{if(startHold!==null)event.preventDefault();});
restore.addEventListener("pointerup",event=>{
  const complete=pointer===event.pointerId&&startHold!==null&&performance.now()-startHold>=650;
  cancelHold();if(complete){skipClick=true;restoreDefaults();setTimeout(()=>{skipClick=false;},0);}
});
restore.addEventListener("click",()=>{if(skipClick){skipClick=false;return;}if(typeof dialog.showModal==="function"){dialog.returnValue="cancel";dialog.showModal();}else if(window.confirm($("restore-copy").textContent))restoreDefaults();});
dialog.addEventListener("close",()=>{if(dialog.returnValue==="restore")restoreDefaults();restore.focus();});
window.addEventListener("blur",cancelHold);document.addEventListener("keydown",event=>{if(event.key==="Escape")cancelHold();});
function setTheme(theme){
  document.documentElement.dataset.theme=theme;
  $("theme-icon").textContent=theme==="dark"?"☀":"☾";$("theme-label").textContent=theme==="dark"?"Light mode":"Dark mode";
  $("theme").setAttribute("aria-pressed",String(theme==="dark"));
  try{localStorage.setItem(THEME_STORE,theme);}catch{}
}
try{setTheme(localStorage.getItem(THEME_STORE)==="light"?"light":"dark");}catch{setTheme("dark");}
$("theme").addEventListener("click",()=>{
  setTheme(document.documentElement.dataset.theme==="dark"?"light":"dark");
  if(!matchMedia("(prefers-reduced-motion:reduce)").matches&&$("theme-icon").animate)$("theme-icon").animate([{transform:"scale(1.22,.76)"},{transform:"scale(.91,1.08)"},{transform:"scale(1)"}],{duration:220,easing:"ease-out"});
});
let feedbackTimer;
function indicateSaved(){clearTimeout(feedbackTimer);$("save").textContent="Saved";$("save").classList.add("saved-feedback");feedbackTimer=setTimeout(resetSaveFeedback,1300);}
function resetSaveFeedback(){clearTimeout(feedbackTimer);$("save").textContent="Save scenario";$("save").classList.remove("saved-feedback");}
$("save").addEventListener("click",()=>{
  if(!latest)return;
  try {
    const record={name:scenarioName(),type:$("vehicle").value,inputs:latest.a,date:new Date().toISOString()};
    const next=prependScenario(record,localStorage.getItem(STORE));
    localStorage.setItem(STORE,JSON.stringify(next));
    saved=next;
    showHistory();
    $("storage-status").textContent="Scenario saved to this browser.";indicateSaved();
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
function printReport(full){
  if(!latest)return;
  const details=[...document.querySelectorAll("details")],states=details.map(d=>d.open),rows=[...document.querySelectorAll("[data-field]")],rowStates=rows.map(r=>r.hidden),groups=[...document.querySelectorAll("[data-module]")],groupStates=groups.map(g=>g.hidden);
  const previous=currentView;
  if(full){details.forEach(d=>d.open=true);rows.forEach(r=>r.hidden=false);groups.forEach(g=>g.hidden=false);document.body.dataset.print="full";$("view-title").textContent=scenarioName()+" · Contract estimate";}
  else{document.body.dataset.print="section";details.forEach(d=>{if(!d.hidden)d.open=true;});}
  window.addEventListener("afterprint",()=>{delete document.body.dataset.print;details.forEach((d,i)=>d.open=states[i]);rows.forEach((r,i)=>r.hidden=rowStates[i]);groups.forEach((g,i)=>g.hidden=groupStates[i]);$("view-title").textContent=viewLabels[previous];},{once:true});
  window.print();
}
$("print").addEventListener("click",()=>printReport(true));
$("print-section").addEventListener("click",()=>printReport(false));
// Keep a background tab from offering outdated scenario indexes.
// The open estimate is deliberately untouched.
window.addEventListener("storage",event=>{
  if(event.key===STORE||event.key===null){
    saved=readSaved();
    showHistory();
  }
});
initializeFields();
const pointerMotion=matchMedia("(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)");
const clamp=(v,max)=>Math.max(-max,Math.min(max,v));
const cta=document.querySelector(".dashboard-heading button");
function clearMagnet(){cta.style.removeProperty("--move-x");cta.style.removeProperty("--move-y");}
cta.addEventListener("pointermove",event=>{if(!pointerMotion.matches||event.pointerType!=="mouse")return clearMagnet();const r=cta.getBoundingClientRect();cta.style.setProperty("--move-x",clamp((event.clientX-r.left-r.width/2)/18,3)+"px");cta.style.setProperty("--move-y",clamp((event.clientY-r.top-r.height/2)/9,2)+"px");});
for(const name of ["pointerleave","pointercancel","blur"])cta.addEventListener(name,clearMagnet);
pointerMotion.addEventListener("change",clearMagnet);
for(const button of document.querySelectorAll(".module-link")){
 const icon=button.querySelector("span");let prev=null;
 const clear=()=>{prev=null;icon.style.removeProperty("--tilt");};
 button.addEventListener("pointermove",event=>{if(!pointerMotion.matches||event.pointerType!=="mouse")return clear();icon.style.setProperty("--tilt",clamp(prev===null?0:(event.clientX-prev)*.25,6)+"deg");prev=event.clientX;});
 for(const name of ["pointerleave","pointercancel"])button.addEventListener(name,clear);
 pointerMotion.addEventListener("change",clear);
}
saved=readSaved();showHistory();reset("20");showView("dashboard");
