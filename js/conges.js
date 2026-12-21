"use strict";
// Demandes d'absence et de congés (création, validation chef puis RH).
/* ---------- Demandes de congés ---------- */
const DEM_ST={attente:["En attente","warn"],acceptee:["Acceptée","ok"],refusee:["Refusée","crit"],annulee:["Annulée",""]};
const KIOSK_CATS=["cp", "maladie", "parental", "rtt", "da_sanction", "da_employeur", "da_volontaire", "css", "aaj_ss", "aaj_cp", "aa_ss", "evenementiel", "trajet", "at", "injustifiee", "at_h", "paternite", "mariage", "mariage_enfant", "deces_enfant", "deces_famille", "handicap_enfant", "jdc", "naissance", "enfant_malade", "deuil", "hospit_enfant", "cfess", "maternite", "map_disc", "map_cons", "tpt", "delegation", "recup_nuit", "naissance_supp", "preavis", "tom", "retard"];
function ensureDemSub(){if(S.demSub||!S.db)return;S.demSub=true;
  S.db.collection("demandes").onSnapshot(sn=>{const m=new Map();sn.docs.forEach(d=>m.set(d.id,{id:d.id,...d.data()}));S.dems=m;renderAll();},()=>{});}
function cpMode(){return S.settings.cpMode||"ouvrables";}
function cpUnit(){return {ouvrables:"ouvrables",ouvres:"ouvrés",calendaires:"calendaires"}[cpMode()]||"ouvrables";}
function dayCounts(k){const w=parseDay(k).getDay(),m=cpMode();if(ferie(k))return false;if(m==="calendaires")return true;if(w===0)return false;if(m==="ouvres"&&w===6)return false;return true;}
function demDays(d){const out=[];if(!d||!d.from)return out;let x=parseDay(d.from);const end=parseDay(d.to||d.from);
  while(x<=end){const k=dKey(x);if(dayCounts(k))out.push(k);x=addDays(x,1);}return out;}
function demLabel(d){if(d.partiel)return String(d.heures||0).replace(".",",")+" h"+(d.hd?" ("+d.hd+" – "+d.hf+")":"");if(d.jours!=null&&d.heures)return fmtJ(d.jours)+" ("+String(d.heures).replace(".",",")+" h)";return d.heures?String(d.heures).replace(".",",")+" h":fmtJ(demDays(d).length);}
function demVisible(d){const e=S.employees.get(d.emp);if(!e)return false;if(S.isRH)return true;if(S.role&&canPlan(e))return true;return !!(S.me&&S.me.id===e.id);}
function demPendingCount(){if(!S.dems)return 0;let n=0;for(const d of S.dems.values()){if(d.status!=="attente"||!demVisible(d))continue;if(S.isRH||!d.avis)n++;}return n;}
function demConflicts(d){const e=S.employees.get(d.emp);if(!e)return {max:0,names:[],team:0};const days=demDays(d),mates=[...S.employees.values()].filter(x=>x.actif!==false&&x.id!==e.id&&x.equipe===e.equipe&&x.equipe);
  const names=new Set();let max=0;
  for(const k of days){let n=0;for(const m of mates){let a=false;const v=planCellAny(m.id,k);if(v&&v.t==="a")a=true;
      else for(const o of (S.dems||new Map()).values()){if(o.id!==d.id&&o.emp===m.id&&(o.status==="attente"||o.status==="acceptee")&&o.from<=k&&(o.to||o.from)>=k){a=true;break;}}
      if(a){n++;names.add(empName(m));}}max=Math.max(max,n);}
  return {max,names:[...names],team:mates.length+1};}
function demSrc(d){return {rh:"saisie RH",chef:"saisie responsable",tablette:"demande sur la tablette",poste:"demande depuis son poste",mobile:"demande depuis son téléphone"}[d.src]||"";}
function viewConges(){
  if(!(S.isRH||S.role))return noAccess();
  ensureDemSub();ensurePlanSub(S.week);
  const f=S.demF||"attente",teams=myTeams(),all=[...(S.dems||new Map()).values()].filter(demVisible),cnt={attente:0,acceptee:0,refusee:0,annulee:0};
  for(const d of all)cnt[d.status]=(cnt[d.status]||0)+1;
  let L=f==="toutes"?all:all.filter(d=>d.status===f);
  if(S.demTeam)L=L.filter(d=>(S.employees.get(d.emp)||{}).equipe===S.demTeam);
  if(S.demQ){const q=S.demQ.toLowerCase();L=L.filter(d=>{const e=S.employees.get(d.emp);return (empName(e)+" "+(e.matricule||"")).toLowerCase().includes(q);});}
  L.sort((a,b)=>f==="attente"?(a.from<b.from?-1:a.from>b.from?1:0):(b.at||0)-(a.at||0));
  const rows=L.map(d=>{const e=S.employees.get(d.emp),fi=famInfo(famOf(d.cat)),st=DEM_ST[d.status]||["",""];
    return `<tr class="clickable" data-a="demOpen" data-id="${esc(d.id)}" tabindex="0"><td class="name"><b>${esc(dispName(e))}</b><span>${esc(e.equipe||"")}</span></td>
      <td><span class="pchip ${fi[3]}">${esc(fi[2])}</span> ${esc(ABS[d.cat]||d.cat)}</td><td>${frDate(d.from)}${d.to&&d.to!==d.from?" au "+frDate(d.to):""}</td><td class="c">${demLabel(d)}</td>
      <td class="small">${d.at?new Date(d.at).toLocaleDateString("fr-FR"):""}<br><span class="muted">${esc(demSrc(d))}</span></td>
      <td class="small">${d.avis?`<span class="chip ${d.avis.ok?"ok":"crit"}">${d.avis.ok?"Favorable":"Défavorable"}</span>`:"–"}</td><td><span class="chip ${st[1]}">${st[0]}</span></td></tr>`;}).join("");
  if(S.congView==="cal")return congesCal(teams);
  const seg=[["attente","En attente"],["acceptee","Acceptées"],["refusee","Refusées"],["toutes","Toutes"]].map(([k,l])=>`<button aria-pressed="${f===k}" data-a="demF" data-v="${k}">${l}${k!=="toutes"&&cnt[k]?" ("+cnt[k]+")":""}</button>`).join("");
  return `<h1>Demandes de congés</h1>${congViewSeg()}
   <div class="toolbar"><div class="seg" role="group" aria-label="Statut"><span>Statut</span>${seg}</div>
    <label class="f">Équipe<select id="demTeam"><option value="">${S.isRH?"Toutes les équipes":"Toutes mes équipes"}</option>${teams.map(t=>`<option ${S.demTeam===t?"selected":""}>${esc(t)}</option>`).join("")}</select></label>
    <label class="f">Rechercher<input id="dem_q" type="search" placeholder="Nom ou matricule" value="${esc(S.demQ||"")}"></label>${sortCtl()}
    <button class="btn primary" data-a="demNew" style="align-self:flex-end">Nouvelle demande</button></div>
   <div class="tablewrap"><table class="wide"><thead><tr><th>Salarié</th><th>Nature</th><th>Dates</th><th class="c">Durée</th><th>Demandée</th><th>Avis du responsable</th><th>Statut</th></tr></thead>
   <tbody>${rows||`<tr><td colspan="7" class="muted" style="padding:24px">Aucune demande dans cette sélection.</td></tr>`}</tbody></table></div>
   <p class="small muted" style="margin-top:10px">Circuit : le salarié demande sur la tablette ou depuis son poste (ou le responsable saisit la demande), le responsable donne son avis, les RH acceptent ou refusent. Une demande acceptée s’inscrit au planning et dans les compteurs d’absences. Durée en jours ${cpUnit()}, hors dimanches et jours fériés.</p>`;
}
function demNewDlg(){const emps=[...S.employees.values()].filter(e=>e.actif!==false&&canPlan(e)).sort(cmpEmp),e=S.demNewEmp?S.employees.get(S.demNewEmp):null;
  setTimeout(()=>demFormUpdate("dn",e),0);
  return `<div class="dlg-head"><h2>Nouvelle demande d’absence</h2><span class="spacer"></span><button class="btn" data-a="close">Fermer</button></div><div class="dlg-body">
   <label class="f" style="max-width:420px">Salarié<select id="dn_emp" data-fresh><option value="">Choisir…</option>${emps.map(x=>`<option value="${esc(x.id)}" ${e&&e.id===x.id?"selected":""}>${esc(dispName(x))} (${esc(x.equipe||"")})</option>`).join("")}</select></label>
   <div style="margin-top:12px">${demFormHtml("dn",ABS_LIST.filter(([c])=>c!=="repos").map(([c])=>c))}</div>
   ${S.isRH?`<label class="catl" style="margin-top:12px"><input id="dn_ok" type="checkbox"> Accepter directement et inscrire au planning</label>`:""}
   <p style="margin-top:14px"><button class="btn primary" data-a="demCreate">Enregistrer la demande</button></p></div>`;}
function demOpenDlg(){const d=S.dems&&S.dems.get(S.demId);if(!d)return `<div class="dlg-body"><p>Demande introuvable.</p></div>`;const e=S.employees.get(d.emp),fi=famInfo(famOf(d.cat)),st=DEM_ST[d.status]||["",""],days=demDays(d),c=demConflicts(d);
  let cp="";
  if(famOf(d.cat)==="cp"&&e){if((S.absPer||"cp")==="cp"&&(!S.absData||S.absData.key!==absPeriod().key)&&!S.absLoading){S.absLoading=true;setTimeout(()=>loadAbsences(absPeriod()),0);}
    if(S.absData&&S.absData.key===absPeriod().key){const x=absStats(e);cp=x.solde==null?`<div class="notice warn">Droits à congés payés non saisis pour ce salarié : solde inconnu.</div>`:
      `<div class="cards"><div class="stat"><b>${fmtJ(x.solde)}</b>Solde à prendre</div><div class="stat"><b>${fmtJ(x.solde-x.cpPlan)}</b>Après congés déjà planifiés</div><div class="stat big"><b style="${x.solde-x.cpPlan-(d.status==="acceptee"?0:days.length)<0?"color:var(--red)":""}">${fmtJ(x.solde-x.cpPlan-(d.status==="acceptee"?0:days.length))}</b>Après cette demande</div></div>`;}
    else cp=`<p class="muted small">Calcul du solde de congés payés…</p>`;}
  const canAvis=d.status==="attente"&&S.role&&canPlan(e)&&!S.isRH,canDecide=d.status==="attente"&&S.isRH;
  return `<div class="dlg-head"><div><h2>${esc(empName(e))}</h2><p class="muted small">${esc(e.equipe||"")}, ${esc(REG[e.regime]||"")}</p></div><span class="spacer"></span><span class="chip ${st[1]}">${st[0]}</span><button class="btn" data-a="close">Fermer</button></div>
   <div class="dlg-body">
    <p><span class="pchip ${fi[3]}">${esc(fi[2])}</span> <b>${esc(ABS[d.cat]||d.cat)}</b>, du ${longDay(d.from)}${d.to&&d.to!==d.from?" au "+longDay(d.to):""} : <b>${demLabel(d)}</b></p>
    ${d.motif?`<p>Commentaire : ${esc(d.motif)}</p>`:""}
    <p>Justificatif : ${d.file?fileLink(d.file):(justifReq(d.cat)?`<span class="chip crit">manquant (obligatoire)</span>`:`<span class="muted">aucun</span>`)}
     ${(S.isRH||(S.role&&canPlan(e)))&&d.status!=="annulee"?`<label class="btn link" style="cursor:pointer">${d.file?"Remplacer":"Joindre un justificatif"}<input type="file" accept="image/*,application/pdf" data-demfile="${esc(d.id)}" hidden></label>`:""}</p>
    <p class="small muted">Demandée le ${d.at?new Date(d.at).toLocaleString("fr-FR",{dateStyle:"short",timeStyle:"short"}):""}, ${esc(demSrc(d))}${d.by?" par "+uname(d.by):""}.</p>
    ${cp}
    <h3>Dans l’équipe sur ces dates</h3>${c.max?`<div class="notice ${c.max>=Math.max(2,Math.ceil(c.team/3))?"warn":""}">Jusqu’à ${c.max} autre${c.max>1?"s":""} absent${c.max>1?"s":""} le même jour sur ${c.team} salariés : ${esc(c.names.join(", "))}.</div>`:`<p class="muted">Aucun autre membre de l’équipe absent ou en demande sur ces dates.</p>`}
    ${d.avis?`<p>Avis du responsable : <span class="chip ${d.avis.ok?"ok":"crit"}">${d.avis.ok?"Favorable":"Défavorable"}</span> ${uname(d.avis.by)}${d.avis.comment?" : "+esc(d.avis.comment):""}</p>`:""}
    ${d.decision?`<p>Décision RH : ${d.decision.ok?"acceptée":"refusée"} par ${uname(d.decision.by)} le ${new Date(d.decision.at).toLocaleDateString("fr-FR")}${d.decision.comment?" : "+esc(d.decision.comment):""}</p>`:""}
    ${canAvis||canDecide?`<label class="f" style="margin-top:12px">Commentaire<input id="do_c" type="text" placeholder="Facultatif"></label>`:""}
    ${canAvis?`<p class="row-flex" style="margin-top:12px"><button class="btn primary" data-a="demAvis" data-ok="1">Avis favorable</button><button class="btn danger" data-a="demAvis" data-ok="0">Avis défavorable</button></p>`:""}
    ${canDecide?`<p class="row-flex" style="margin-top:12px"><button class="btn primary" data-a="demDecide" data-ok="1">Accepter et inscrire au planning</button><button class="btn danger" data-a="demDecide" data-ok="0">Refuser</button></p>`:""}
    ${S.isRH&&(d.status==="acceptee"||d.status==="attente")?`<p style="margin-top:12px"><button class="btn link" data-a="demCancel">${d.status==="acceptee"?"Annuler la demande et retirer l’absence du planning":"Annuler la demande"}</button></p>`:""}
   </div>`;}
async function demAccept(d,comment){const e=S.employees.get(d.emp);const days=d.partiel||(d.heures&&d.jours==null)?[d.from]:demDays(d);if(!days.length)throw {message:"Aucun jour ouvrable dans la période demandée"};
  const pl=new Map(S.plans);for(const wk of new Set(days.map(k=>dKey(weekStart(parseDay(k)))))){if(!pl.has(wk)){const sn=await S.db.doc("plannings/"+wk).get();if(sn.exists)pl.set(wk,sn.data());}}
  await setCells(days.map(k=>({e,k,v:{t:"a",cat:d.cat,...(d.partiel&&d.heures?{h:+d.heures}:{})}})),pl);
  await S.db.doc("demandes/"+d.id).update({status:"acceptee",jours:d.partiel?0:days.length,decision:{by:S.uid,at:Date.now(),ok:true,comment:comment||""}});}
function justifReq(cat){const L=Array.isArray(S.settings.justifRequis)?S.settings.justifRequis:DEF.justifRequis;return L.includes(cat);}
function dayStdH(e){return e.regime==="partiel"?(+e.heuresContrat||0)/5:(+S.settings.seuilHN||35)/5;}
function demCompute(e,f){const r={jours:0,heures:0,days:[]};if(!f.from)return r;const to=f.to&&f.to>=f.from?f.to:f.from;
  if(f.partiel){if(f.hd&&f.hf&&f.hf>f.hd){const [a,b]=[tsAt(f.from,f.hd),tsAt(f.from,f.hf)];r.heures=Math.round((b-a)/H*100)/100;}r.days=[f.from];return r;}
  r.days=demDays({from:f.from,to});r.jours=r.days.length;
  for(let d=parseDay(f.from);d<=parseDay(to);d=addDays(d,1)){const k=dKey(d),v=e?planCellAny(e.id,k):null;
    if(v&&v.t==="w"){const [a,b]=shiftBounds(k,v);r.heures+=(b-a-(+v.p||0)*M)/H;}else if(v&&(v.t==="r"))continue;else if(dayCounts(k)&&parseDay(k).getDay()!==0&&parseDay(k).getDay()!==6)r.heures+=e?dayStdH(e):7;}
  r.heures=Math.round(r.heures*100)/100;return r;}
function demFormHtml(px,cats,dflt){const t=dflt||dKey(addDays(new Date(),1));
  return `<div class="grid-form demform" data-px="${px}"><label class="f">Motif<select id="${px}_cat">${cats.map(c=>`<option value="${c}">${esc(ABS[c]||c)}</option>`).join("")}</select></label>
   <label class="f">Du<input id="${px}_from" type="date" value="${t}"></label><label class="f">Au (inclus)<input id="${px}_to" type="date" value="${t}"></label>
   <label class="catl" style="align-self:end;padding-bottom:12px"><input id="${px}_part" type="checkbox"> Quelques heures seulement (sur une journée)</label>
   <label class="f ${px}_hrs" style="display:none">De<input id="${px}_hd" type="time"></label><label class="f ${px}_hrs" style="display:none">À<input id="${px}_hf" type="time"></label>
   <label class="f">Justificatif <span id="${px}_jreq"></span><input id="${px}_file" type="file" accept="image/*,application/pdf">${(S.demFiles||{})[px]?`<span class="h">Fichier choisi : ${esc(S.demFiles[px].name)}</span>`:""}</label>
   <label class="f">Précision (facultatif)<input id="${px}_m" type="text"></label></div>
   <div class="notice" id="${px}_dur" style="margin-top:10px"></div>`;}
function demFormRead(px){const g=id=>{const el=$("#"+px+"_"+id);return el?el.value:"";};const part=$("#"+px+"_part")&&$("#"+px+"_part").checked;
  return {cat:g("cat"),from:g("from"),to:part?g("from"):(g("to")||g("from")),partiel:part,hd:g("hd"),hf:g("hf"),motif:(g("m")||"").trim(),file:(S.demFiles||{})[px]||null};}
function demFormUpdate(px,e){const f=demFormRead(px),out=$("#"+px+"_dur");document.querySelectorAll("."+px+"_hrs").forEach(x=>x.style.display=f.partiel?"":"none");const to=$("#"+px+"_to");if(to)to.disabled=f.partiel;
  const jr=$("#"+px+"_jreq");if(jr)jr.innerHTML=justifReq(f.cat)?`<b style="color:var(--red)">(obligatoire)</b>`:"(facultatif)";if(!out)return;
  if(!f.from){out.textContent="";return;}if(!f.partiel&&f.to<f.from){out.textContent="La date de fin précède la date de début.";return;}
  const r=demCompute(e,f);out.innerHTML=f.partiel?(r.heures?`Durée : <b>${String(r.heures).replace(".",",")} h</b> le ${frDate(f.from)}.`:"Indiquez l’heure de début et de fin."):`Durée : <b>${fmtJ(r.jours)}</b> ${cpUnit()} (hors fériés), soit <b>${String(r.heures).replace(".",",")} h</b> d’après le planning ou la durée habituelle.`;}
function demFormCheck(px,e){const f=demFormRead(px);if(!f.from){toast("Indiquez la date de début.");return null;}
  if(f.partiel){if(!f.hd||!f.hf||f.hf<=f.hd){toast("Indiquez une heure de début et une heure de fin.");return null;}}else if(f.to<f.from){toast("La date de fin précède la date de début.");return null;}
  if(justifReq(f.cat)&&!f.file){toast("Un justificatif est obligatoire pour ce motif.");return null;}
  const r=demCompute(e,f);if(!f.partiel&&!r.jours){toast("Aucun jour décompté sur cette période.");return null;}return {f,r};}
async function demFormSave(px,e,src){const c=demFormCheck(px,e);if(!c)return false;const {f,r}=c;let file=null;
  if(f.file){toast("Envoi du justificatif…");file=await uploadProof(f.file);if(!file)return false;}
  const d={emp:e.id,cat:f.cat,from:f.from,to:f.to,jours:f.partiel?0:r.jours,heures:r.heures||null,partiel:f.partiel||null,hd:f.partiel?f.hd:null,hf:f.partiel?f.hf:null,motif:f.motif,status:"attente",by:S.uid,at:Date.now(),src,...(file?{file}:{})};
  const ref=S.db.collection("demandes").doc();await ref.set(d);return {...d,id:ref.id};}
function fileLink(file){if(!file)return "";return typeof openProof==="function"?`<a href="#" data-a="openFile" data-path="${esc(file.id)}">📎 ${esc(file.name||"Justificatif")}</a>`:`<a href="/_blob/${esc(file.id)}" target="_blank" rel="noopener">📎 ${esc(file.name||"Justificatif")}</a>`;}
function congeForm(e){const k=S.k,today=dKey(Date.now()),mine=[...(S.dems||new Map()).values()].filter(d=>d.emp===e.id&&d.status!=="annulee"&&(d.to||d.from)>=today).sort((a,b)=>a.from<b.from?-1:1);
  setTimeout(()=>demFormUpdate("kc",e),0);
  return `<p class="state"><b>Demande d’absence</b></p>
   ${demFormHtml("kc",(()=>{const set=new Set(S.settings.motifsSalaries&&S.settings.motifsSalaries.length?S.settings.motifsSalaries:KIOSK_CATS);return ABS_LIST.filter(([c])=>set.has(c)).map(([c])=>c);})())}
   <div class="actions" style="margin-top:14px"><button class="big in" data-a="kCongeGo" ${k.busy?"disabled":""}>Envoyer la demande</button><button class="btn" data-a="kCongeBack">Revenir</button></div>
   ${mine.length?`<p class="small" style="margin-top:14px"><b>Vos demandes à venir</b></p><ul class="small">${mine.map(d=>`<li>${esc(ABS[d.cat]||"")} du ${frDate(d.from)}${d.to&&d.to!==d.from?" au "+frDate(d.to):""} : ${(DEM_ST[d.status]||[""])[0].toLowerCase()}</li>`).join("")}</ul>`:""}`;}

function congViewSeg(){return `<div class="seg" role="group" aria-label="Affichage" style="margin:6px 0 4px"><span>Vue</span><button aria-pressed="${S.congView!=="cal"}" data-a="congView" data-v="list">Demandes</button><button aria-pressed="${S.congView==="cal"}" data-a="congView" data-v="cal">Calendrier d’équipe</button></div>`;}
function congesCal(teams){
  const m0=S.congMonth||new Date(new Date().getFullYear(),new Date().getMonth(),1);S.congMonth=m0;const y=m0.getFullYear(),mo=m0.getMonth(),n=new Date(y,mo+1,0).getDate(),ks=[...Array(n)].map((_,i)=>dKey(new Date(y,mo,i+1))),mk=mKey(m0),today=dKey(Date.now());
  if(S.congLoaded!==mk&&!S.congLoading){S.congLoading=true;loadPlans(addDays(m0,-7),new Date(y,mo+1,0)).catch(()=>{}).then(()=>{S.congLoaded=mk;S.congLoading=false;renderAll();});}
  const team=S.demTeam||"",emps=[...S.employees.values()].filter(e=>e.actif!==false&&canPlan(e)&&(team?e.equipe===team:teams.includes(e.equipe))).sort((a,b)=>(a.equipe||"").localeCompare(b.equipe||"","fr")||cmpEmp(a,b));
  const dems=[...(S.dems||new Map()).values()].filter(d=>d.status==="attente"||d.status==="acceptee");const cnt=ks.map(()=>0);let cur=null,body="";
  for(const e of emps){if(e.equipe!==cur){cur=e.equipe;body+=`<tr class="team-h"><td class="nm" colspan="${n+1}"><b>${esc(cur||"Sans équipe")}</b></td></tr>`;}
    body+=`<tr><td class="nm">${esc(dispName(e))}</td>${ks.map((k,i)=>{const d=parseDay(k),we=d.getDay()===0||d.getDay()===6,v=planCellAny(e.id,k);let c="";
      if(v&&v.t==="a"){const f=famInfo(famOf(v.cat));c=`<span class="pchip ${f[3]}" title="${esc(ABS[v.cat]||"")}">${esc(f[2])}</span>`;}
      else{const dm=dems.find(x=>x.emp===e.id&&x.from<=k&&(x.to||x.from)>=k&&dayCounts(k));if(dm){const f=famInfo(famOf(dm.cat));c=`<span class="pchip ${f[3]} ${dm.status==="attente"?"plan":""}" title="${esc((ABS[dm.cat]||"")+(dm.status==="attente"?" (demande en attente)":""))}">${esc(f[2])}</span>`;}}
      if(c)cnt[i]++;return `<td class="${we?"we":""}">${c}</td>`;}).join("")}</tr>`;}
  return `<h1>Demandes de congés</h1>${congViewSeg()}
   <div class="toolbar"><div class="row-flex"><button class="btn" data-a="congM" data-d="-1" aria-label="Mois précédent">‹</button><b style="min-width:150px;text-align:center;text-transform:capitalize">${MOIS[mo]} ${y}</b><button class="btn" data-a="congM" data-d="1" aria-label="Mois suivant">›</button></div>
    <label class="f">Équipe<select id="demTeam"><option value="">${S.isRH?"Toutes les équipes":"Toutes mes équipes"}</option>${teams.map(t=>`<option ${S.demTeam===t?"selected":""}>${esc(t)}</option>`).join("")}</select></label>${sortCtl()}</div>
   ${legendHtml().replace("Planifiée (à venir)","Demande en attente")}
   <div class="tablewrap"><table class="mtab"><thead><tr><th class="nm">Salarié</th>${ks.map(k=>{const d=parseDay(k);return `<th class="${k===today?"td":""}" style="${d.getDay()===0||d.getDay()===6?"color:var(--muted)":""}">${JC[d.getDay()].slice(0,1).toUpperCase()}<br>${d.getDate()}${ferie(k)?"*":""}</th>`;}).join("")}</tr></thead>
   <tbody>${body||`<tr><td class="muted" style="padding:20px" colspan="${n+1}">Aucun salarié.</td></tr>`}<tr><td class="nm small muted">Absents</td>${cnt.map(c=>`<td class="small">${c||""}</td>`).join("")}</tr></tbody></table></div>
   <p class="small muted" style="margin-top:8px">Absences inscrites au planning et demandes acceptées ; les demandes en attente sont hachurées. * jour férié.</p>`;}
