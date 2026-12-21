"use strict";
// Affichage général : menu, rafraîchissement de la page, fenêtres.
/* ---------- Rendu général ---------- */
function preserve(root,fn){
  const vals={};root.querySelectorAll("input[id],select[id],textarea[id]").forEach(el=>{if(el.type==="file")return;vals[el.id]=el.type==="checkbox"?el.checked:el.value;});
  const act=document.activeElement,fid=root.contains(act)&&act.id?act.id:null;let sel=null;
  try{if(fid&&act.selectionStart!=null)sel=[act.selectionStart,act.selectionEnd];}catch(e){}
  fn();
  for(const [id,v] of Object.entries(vals)){const el=root.querySelector("#"+CSS.escape(id));if(el&&!el.hasAttribute("data-fresh")){if(el.type==="checkbox")el.checked=v;else el.value=v;}}
  if(fid){const el=root.querySelector("#"+CSS.escape(fid));if(el){el.focus();try{if(sel)el.setSelectionRange(sel[0],sel[1]);}catch(e){}}}
}
function ensureAlertSub(){if(S.alertSub||!S.db||!(S.isRH||S.role))return;S.alertSub=true;const now=new Date(),wk=dKey(weekStart(now));
  S.db.collection("pointages").where("month","==",mKey(now)).onSnapshot(sn=>{const m=new Map();sn.docs.forEach(d=>m.set(d.id,d.data()));S.todayDocs=m;renderAll();},()=>{});
  S.db.doc("plannings/"+wk).onSnapshot(sn=>{S.planToday=new Map(sn.exists?[[wk,sn.data()]]:[]);renderAll();},()=>{});}
function horsPlanToday(){const out=[],today=dKey(Date.now());if(!S.todayDocs||!(S.isRH||S.role))return out;
  for(const doc of S.todayDocs.values()){const e=S.employees.get(doc.emp);if(!e||!canPlan(e))continue;
    for(const p of (doc.p||[])){if(p.x||!p.horsPlan||dKey(p.ts)!==today)continue;const v=planCell(e.id,today,S.planToday||new Map());if(v&&v.t==="w")continue;out.push({e,p,v});}}
  return out.sort((a,b)=>b.p.ts-a.p.ts);}
function horsPlanBanner(){if(S.view==="pointage"||S.view==="journee")return "";const L=horsPlanToday().filter(x=>!(S.hpHide&&S.hpHide.has(x.p.id)));if(!L.length)return "";
  return `<div class="notice crit" role="alert"><strong>${L.length} arrivée${L.length>1?"s":""} pointée${L.length>1?"s":""} aujourd’hui sans poste prévu au planning.</strong> Vérifiez la présence, puis complétez le planning ou traitez la situation.
    <div class="misslist">${L.map(x=>`<button data-a="hpOpen" data-id="${esc(x.e.id)}">${esc(empName(x.e))}, ${esc(x.e.equipe||"")}, ${hhmm(x.p.ts)}${x.v?" (prévu : "+esc(planLabel(x.v))+")":""}</button>`).join("")}</div>
    <p style="margin-top:8px"><button class="btn link" data-a="hpHide">Masquer jusqu’à la prochaine alerte</button></p></div>`;}
function renderNav(){ensureAlertSub();const nHP=horsPlanToday().length;
  const items=S.isBorne?[["pointage","Pointer"]]:[];if(S.me&&S.me.regime==="forfait")items.push(["journee","Ma journée"]);if(S.isRH||S.role||S.me)ensureDemSub();ensureCorrSub();const nDem=demPendingCount(),nCorr=corrPendingCount();
  if(S.isRH)items.push(["tableau","Tableau de bord"]);
  if(S.isRH||S.role)items.push(["conges","Congés"+(nDem?` <span class="chip warn" title="Demandes en attente">${nDem}</span>`:"")]);
  if(S.isRH||S.role)items.push(["equipes","Équipes"+(nHP?` <span class="chip crit" title="Arrivées sans poste prévu aujourd’hui">${nHP}</span>`:"")+(nCorr?` <span class="chip warn" title="Oublis de pointage signalés">${nCorr}</span>`:"")],["planning","Planning"]);if(S.isRH){const nMaj=typeof majCount==="function"?majCount():0;items.push(["rh","Ressources humaines"+(nMaj?` <span class="chip warn" title="Changements de données demandés par des salariés">${nMaj}</span>`:"")]);}
  const ALPHA=(a,b)=>a[1].replace(/<[^>]+>/g,"").trim().localeCompare(b[1].replace(/<[^>]+>/g,"").trim(),"fr",{sensitivity:"base"});items.sort(ALPHA);
  $("#nav").innerHTML=items.map(([k,l])=>`<a href="#${k}" ${S.view===k?'aria-current="page"':""}>${l}</a>`).join("");
}
function renderNet(){const n=$("#net");if(!n)return;if(S.queueN){n.className="net warn";n.textContent=S.queueN+" pointage"+(S.queueN>1?"s":"")+" en attente d’envoi";}else{n.className="net";n.textContent="";}}
let rendering=false;
function renderAll(){
  if(rendering)return;rendering=true;
  try{
    renderNav();renderNet();
    preserve($("#app"),()=>{$("#app").innerHTML=horsPlanBanner()+viewHtml();});
    const dlg=$("#dlg");if(dlg.open&&S.dlgRender)preserve(dlg,()=>{dlg.innerHTML=S.dlgRender();});
  }finally{rendering=false;}
  const ids=[...document.querySelectorAll("[data-uid]")].map(e=>e.dataset.uid).filter(Boolean);
  if(ids.length&&S.user)resolveNames([...new Set(ids)]);
  document.querySelectorAll("[data-uid]").forEach(e=>{e.textContent=S.names[e.dataset.uid]||e.dataset.fallback||"un responsable";});
}
async function resolveNames(ids){try{const ps=await S.user.profiles(ids);let ch=false;for(const id of ids){const n=(ps[id]&&ps[id].name)||"";if(S.names[id]!==n){S.names[id]=n;ch=true;}}
  if(ch)document.querySelectorAll("[data-uid]").forEach(e=>{e.textContent=S.names[e.dataset.uid]||e.dataset.fallback||"un responsable";});}catch(e){}}
function uname(id,fb){return `<span data-uid="${esc(id)}" data-fallback="${esc(fb||"")}">${esc(S.names[id]||fb||"un responsable")}</span>`;}
function openDlg(fn){S.dlgRender=fn;const d=$("#dlg");d.innerHTML=fn();if(!d.open)d.showModal();}
function closeDlg(){const d=$("#dlg");S.dlgRender=null;S.detail=null;S.cancelId=null;if(d.open)d.close();}
function viewHtml(){
  if(S.fatal)return `<div class="center"><div class="panel" style="max-width:560px"><h2>Outil indisponible ici</h2><p>${esc(S.fatal)}</p></div></div>`;
  if(S.view==="equipes")return (S.isRH||S.role)?viewTeam():noAccess();
  if(S.view==="rh")return S.isRH?viewRH():noAccess();
  if(S.view==="journee")return viewJournee();
  if(S.view==="planning")return viewPlanning();
  if(S.view==="tableau")return S.isRH?`<h1>Tableau de bord</h1>`+rhTableau():noAccess();
  if(S.view==="conges")return viewConges();
  return S.isBorne?viewKiosk():viewNotBorne();
}
function noAccess(){return `<div class="center"><div class="panel" style="max-width:520px"><h2>Accès réservé</h2><p>Cette section est réservée aux responsables d’équipe et aux RH. Demandez aux RH de vous ajouter comme responsable.</p><a class="btn" href="#pointage">Revenir au pointage</a></div></div>`;}

/* ---------- Borne de pointage ---------- */
function clockHtml(){const d=new Date();return `${pad(d.getHours())}:${pad(d.getMinutes())}<span class="sec">${pad(d.getSeconds())}</span>`;}
