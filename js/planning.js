"use strict";
// Planning : cases, publication, horaires types, plannings types, sélection multiple, modification en masse.
/* ---------- Planning ---------- */
const TPL_DEF=[{c:"M",l:"Matin",s:"06:00",e:"13:30",p:30,k:1},{c:"A",l:"Après-midi",s:"13:30",e:"21:00",p:30,k:2},{c:"J",l:"Journée",s:"08:00",e:"16:30",p:60,k:3},{c:"N",l:"Nuit",s:"21:00",e:"05:00",p:30,k:4}];
const MON=["lun.","mar.","mer.","jeu.","ven.","sam.","dim."];
const byName=(a,b)=>cmpEmp(a,b);
function tpls(){return S.pcfg&&S.pcfg.templates&&S.pcfg.templates.length?S.pcfg.templates:TPL_DEF;}
function rots(){return (S.pcfg&&S.pcfg.rotations)||[];}
function tplByCode(c){return tpls().find(t=>t.c===c);}
function canPlan(e){return S.isRH||!!(S.role&&(S.role.equipes||[]).includes(e.equipe));}
function tsAt(k,hm){const [h,m]=String(hm||"0:0").split(":").map(Number);const d=parseDay(k);d.setHours(h,m,0,0);return d.getTime();}
function shiftBounds(k,v){const a=tsAt(k,v.s);let b=tsAt(k,v.e);if(b<=a)b=tsAt(dKey(addDays(parseDay(k),1)),v.e);return [a,b];}
function rawCell(id,k,pl){const doc=(pl||S.plans).get(dKey(weekStart(parseDay(k))));return doc&&doc.cells&&doc.cells[id]?doc.cells[id][k]||null:null;}
function planCell(id,k,pl){const v=rawCell(id,k,pl);return v&&v.t&&v.t!=="0"?v:null;}
function cleanCell(v){const o={};for(const [a,b] of Object.entries(v))if(b!=null&&a!=="mod")o[a]=b;return o;}
function planLabel(v){if(!v)return "";if(v.t==="w")return v.s+" – "+v.e;if(v.t==="r")return "Repos";if(v.t==="a")return (ABS[v.cat]||"Absence")+(+v.h?" ("+fmtMin(Math.round(v.h*60))+")":"");if(v.t==="j")return v.v===0.5?"½ journée":"Journée";return "";}
function cellWork(v){let d=hm2m(v.e)-hm2m(v.s);if(d<=0)d+=1440;return Math.max(0,d-(+v.p||0));}
function cellPlanName(v){if(v&&v.n)return v.n;const r=v&&v.rot?rots().find(x=>x.id===v.rot):null;if(r)return rotLabel(r);const t=tplByCode(v&&v.c);return t?tplName(t):"";}
function brShort(br){return (br||[]).map(b=>(/15/.test(b.n)?"P ":"R ")+(b.t==="fl"||!b.a?"libre":b.a+"–"+b.b)).join(" · ");}
function affOn(k){const v=(S.settings||{})[k];return v===undefined?DEF[k]===true:v===true;}
function chipFor(v,team){if(!v)return "";if(v.t==="w"){const t=tplByCode(v.c),br=cellBr(v),bt=brText(br),nm=cellPlanName(v);
  const xs=[affOn("affNom")&&nm?`<small class="pc-x pc-nm">${esc(nm)}</small>`:"",affOn("affPauses")?(br&&br.length?br.map(b=>`<small class="pc-x">${esc((/15/.test(b.n)?"Pause ":"Repas ")+b.d+"′ "+(b.t==="fl"||!b.a?"libre":b.a+"–"+b.b))}</small>`).join(""):`<small class="pc-x">${esc(+v.p?"pause "+v.p+" min":"sans pause")}</small>`):"",affOn("affLieu")&&v.lieu?`<small class="pc-x pc-li">${esc(v.lieu)}</small>`:""].join("");
  const rr=v.rot?rots().find(x=>x.id===v.rot):null,pc=rr?rotCol(rr):teamCol(team);
  return `<span class="pchip ${pc?"pal"+pc:"tc"+(t?t.k:6)}${xs?" pc-big":""}" title="${esc((nm?nm+" · ":"")+"Embauche "+v.s+" · "+(bt||("pause "+(+v.p||0)+" min"))+" · sortie "+v.e+(v.lieu?" · lieu : "+v.lieu:""))}"><span class="pc-h">${esc(v.s)}–${esc(v.e)}${affOn("affTemps")?`<span class="pc-tw"> · ${fmtMin(cellWork(v))}</span>`:""}</span>${xs}</span>`;}
  if(v.t==="r")return `<span class="pchip rep">Repos</span>`;if(v.t==="a")return `<span class="pchip abs" title="${esc((ABS[v.cat]||"")+(+v.h?" · "+fmtMin(Math.round(v.h*60)):""))}">${esc(ABSC[v.cat]||"Abs.")}${+v.h?" "+fmtMin(Math.round(v.h*60)):""}</span>`;
  if(v.t==="j")return `<span class="pchip tc3">${v.v===0.5?"½ J":"J"}</span>`;return "";}
function bizDaysUntil(k){let n=0,d=addDays(new Date(),1);d.setHours(0,0,0,0);const end=parseDay(k);while(d<end){const w=d.getDay();if(w!==0&&w!==6&&!ferie(dKey(d)))n++;d=addDays(d,1);}return n;}
function ensurePlanSub(ws){if(!S.db)return;const weeks=[];for(let i=-12;i<=1;i++)weeks.push(dKey(addDays(ws,7*i)));const key=weeks.join(",");if(S.planKey===key)return;
  if(S.unsubPl)S.unsubPl();S.planKey=key;S.planLoading=true;
  S.unsubPl=S.db.collection("plannings").where("week","in",weeks).onSnapshot(sn=>{const m=new Map();sn.docs.forEach(d=>m.set(d.id,d.data()));S.plans=m;S.planLoading=false;S.planAn=new Map();S.anCache=new Map();renderAll();},()=>{S.planLoading=false;renderAll();});}
async function planWrite(wk,data){const ref=S.db.doc("plannings/"+wk);
  try{await ref.update(data);}catch(e){if(e&&e.code==="invalid_argument"){const sn=await ref.get();if(sn.exists)await ref.update(data);else await ref.set({week:wk,status:"brouillon",cells:{},...data});}else throw e;}}
async function setCells(list,pl){
  pl=pl||S.plans;const byWk=new Map(),now=Date.now();let late=0;
  for(const {e,k,v} of list){const wk=dKey(weekStart(parseDay(k)));if(!byWk.has(wk))byWk.set(wk,{});const doc=pl.get(wk),pub=doc&&doc.status==="publie";
    let val=v?{t:null,s:null,e:null,p:null,c:null,cat:null,v:null,h:null,mod:null,...v}:null;
    if(pub){const lt=e.regime==="partiel"&&bizDaysUntil(k)<(S.settings.prevenancePartiel||7);if(lt)late++;val=val||{t:"0",s:null,e:null,p:null,c:null,cat:null,v:null};val.mod={at:now,by:S.uid,late:lt};}
    const pt=byWk.get(wk);(pt[e.id]=pt[e.id]||{})[k]=val;}
  for(const [wk,patch] of byWk)await planWrite(wk,{cells:patch});
  if(late)toast(late+" modification(s) à moins de "+(S.settings.prevenancePartiel||7)+" jours ouvrés pour un temps partiel : délai de prévenance à respecter.");
}
function brushApply(e,k){const B=S.brush;let v=null;
  if(B.t==="w"){const t=tplByCode(B.x);if(!t)return;v=e.regime==="forfait"?{t:"j",v:1}:{t:"w",c:t.c,s:t.s,e:t.e,p:+t.p||0,br:t.br||null};}
  else if(B.t==="j"){if(e.regime!=="forfait"){toast("J et ½ J sont réservés aux forfaits jours.");return;}v={t:"j",v:+B.x};}
  else if(B.t==="r")v={t:"r"};else if(B.t==="a")v={t:"a",cat:B.x};
  setCells([{e,k,v}]).catch(err=>toast("Échec : "+(err.message||err.code||"erreur")));}
function synth(k,v){
  if(v.t==="w"){const [a,b]=shiftBounds(k,v),out=[{id:"pl"+k+"i",t:"in",ts:a}],p=(+v.p||0)*M;
    if(p>0&&b-a>p){const mid=a+Math.round((b-a-p)/2/(5*M))*5*M;out.push({id:"pl"+k+"b",t:"pb",ts:mid},{id:"pl"+k+"e",t:"pe",ts:mid+p});}
    out.push({id:"pl"+k+"o",t:"out",ts:b});return out;}
  if(v.t==="j")return [{id:"pl"+k,t:v.v===0.5?"dj":"jt",ts:tsAt(k,"12:00")}];return [];}
function planAn(e){let a=S.planAn.get(e.id);if(a)return a;
  const src=e.regime==="forfait"&&S.fdocs&&S.fdocs.size?new Map([...S.pointages,...S.fdocs]):S.pointages;
  const act=punchesIn(src,e.id).filter(p=>p.t!=="abs"),done=new Set(act.filter(p=>!p.x&&(p.t==="in"||DECL(p.t))).map(p=>dKey(p.ts))),syn=[];
  for(const doc of S.plans.values()){const c=doc.cells&&doc.cells[e.id];if(!c)continue;for(const [k,v] of Object.entries(c))if(v&&v.t&&!done.has(k))syn.push(...synth(k,v));}
  a=analyze(e,[...act,...syn],Date.now(),{all:true});S.planAn.set(e.id,a);return a;}
async function nextShift(emp){const now=Date.now();
  for(let i=0;i<2;i++){const wk=dKey(addDays(weekStart(new Date()),7*i));let doc=S.plans.get(wk);
    if(!doc){const sn=await S.db.doc("plannings/"+wk).get();doc=sn.exists?sn.data():null;}
    const src=doc?(doc.pub||(doc.status==="publie"&&!("pub" in doc)?doc.cells:null)):null,c=src&&src[emp.id];if(!c)continue;
    for(const k of Object.keys(c).sort()){const v=c[k];if(!v||!v.t)continue;
      if(v.t==="w"&&shiftBounds(k,v)[0]>now+60*M)return {k,v};if(v.t==="j"&&k>dKey(now))return {k,v};}}
  return null;}
function planEmps(){ensureAffSub();const wk=dKey(S.week);let emps=[...S.employees.values()].filter(e=>e.actif!==false&&canPlan(e)&&(msSel("team").length?msSel("team").includes(teamAt(e,wk)):!/absence/i.test(teamAt(e,wk))));
  if(S.search){const q=S.search.toLowerCase();emps=emps.filter(e=>(empName(e)+" "+(e.matricule||"")).toLowerCase().includes(q));}
  return emps.sort((a,b)=>(S.planGroup===false?0:teamAt(a,wk).localeCompare(teamAt(b,wk),"fr"))||cmpEmp(a,b));}
function cellKey(v){if(!v||!v.t||v.t==="0")return "";return JSON.stringify([v.t,v.s||"",v.e||"",+v.p||0,v.c||"",v.cat||"",v.v||"",+v.h||0]);}
function pubSnapshot(doc){const out={};for(const [emp,days] of Object.entries((doc&&doc.cells)||{})){for(const [k,v] of Object.entries(days||{})){if(!cellKey(v))continue;(out[emp]=out[emp]||{})[k]=cleanCell(v);}}return out;}
function pubDiff(doc){if(!doc||doc.status!=="publie"||!doc.pub)return 0;let n=0;const emps=new Set([...Object.keys(doc.cells||{}),...Object.keys(doc.pub||{})]);
  for(const e of emps){const a=(doc.cells||{})[e]||{},b=(doc.pub||{})[e]||{};for(const k of new Set([...Object.keys(a),...Object.keys(b)]))if(cellKey(a[k])!==cellKey(b[k]))n++;}return n;}
function pubBanner(doc){const pub=doc.status==="publie",d=pubDiff(doc),when=doc.pubAt?new Date(doc.pubAt).toLocaleString("fr-FR",{dateStyle:"short",timeStyle:"short"}):"";
  const sel=`<label class="row-flex small" style="gap:6px">pour<select id="pubN" style="min-height:40px;padding:4px 8px">${[[1,"cette semaine"],[2,"2 semaines"],[4,"4 semaines"],[8,"8 semaines"]].map(([v,l])=>`<option value="${v}">${l}</option>`).join("")}</select></label>`;
  if(!pub)return `<div class="pubbar draft"><div><b>Brouillon</b> : les salariés ne voient pas encore ce planning.</div><div class="row-flex"><button class="btn primary big-pub" data-a="planPub">Publier</button>${sel}</div></div>`;
  if(d)return `<div class="pubbar changed"><div><b>${d} modification${d>1?"s":""} non publiée${d>1?"s":""}</b> depuis la publication du ${when} : les salariés voient encore l’ancienne version.</div><div class="row-flex"><button class="btn primary big-pub" data-a="planPub">Publier les modifications</button>${sel}<button class="btn link" data-a="planUnpub">Retirer la publication</button></div></div>`;
  return `<div class="pubbar ok"><div><b>Publié</b> le ${when}${doc.pubBy?" par "+uname(doc.pubBy):""} : visible par les salariés sur la tablette et leur téléphone.</div><div class="row-flex"><button class="btn" data-a="planPub">Republier</button>${sel}<button class="btn link" data-a="planUnpub">Retirer la publication</button></div></div>`;}
function viewPlanning(){
  if(!(S.isRH||S.role))return noAccess();
  ensureTeamSub();ensurePlanSub(S.week);
  const ws=S.week,wk=dKey(ws),dks=[0,1,2,3,4,5,6].map(i=>dKey(addDays(ws,i))),doc=S.plans.get(wk)||{},teams=myTeams(),today=dKey(Date.now()),pub=doc.status==="publie";
  const groups=new Map();for(const e of planEmps()){const t=S.planGroup===false?"Tous les salariés":(teamAt(e,wk)||"Sans équipe");if(!groups.has(t))groups.set(t,[]);groups.get(t).push(e);}
  let html="",nC=0,nW=0,nE=0;
  for(const [t,mem] of groups){
    const allT=mem.every(e=>S.psel.has(e.id));
    html+=`<tr class="team-h"><td><label class="psel"><input type="checkbox" data-a="pselT" data-t="${esc(t)}" ${allT?"checked":""} data-fresh aria-label="Sélectionner l’équipe ${esc(t)}"></label><b>${esc(t)}</b> ${mem.length} salarié${mem.length>1?"s":""}</td>${dks.map(k=>{const n=mem.filter(e=>{const v=planCell(e.id,k);return v&&(v.t==="w"||v.t==="j");}).length;return `<td class="c">${n} en poste</td>`;}).join("")}<td></td><td></td></tr>`;
    for(const e of mem){nE++;const an=planAn(e),w=an.weeks.get(wk);let ec=0,ew=0;
      const cells=dks.map(k=>{const v=planCell(e.id,k),raw=rawCell(e.id,k),d=an.days.get(k),al=d?d.alerts.filter(a=>a.code!=="open"):[];
        if(raw&&raw.mod&&raw.mod.late)al.push({lvl:"warn",msg:"Modifié à moins de "+S.settings.prevenancePartiel+" jours ouvrés (temps partiel)"});
        const c=al.filter(a=>a.lvl==="crit").length,wa=al.filter(a=>a.lvl==="warn").length;ec+=c;ew+=wa;
        let inner=chipFor(v,teamAt(e,wk));
        if(!inner&&d&&(d.shifts.length||d.val!=null)&&k<=today)inner=`<span class="small muted">pointé ${d.val!=null?fmtJ(d.val):fmtShort(d.work)}</span>`;
        if(!inner)inner=`<span class="cell empty">+</span>`;
        if(raw&&raw.mod)inner+=` <span class="mod" title="Modifié après publication">•</span>`;
        return `<td class="pc c ${c?"crit":wa?"warn":""}" data-a="pcell" data-e="${esc(e.id)}" data-k="${k}" title="${esc(al.map(a=>a.msg).join("\n"))}">${inner}</td>`;}).join("");
      const wal=w?w.alerts.filter(a=>a.lvl!=="info"):[];ec+=wal.filter(a=>a.lvl==="crit").length;ew+=wal.filter(a=>a.lvl==="warn").length;nC+=ec;nW+=ew;
      const tot=w?(e.regime==="forfait"?fmtJ(w.daysWorked):fmtShort(w.work)):"–",hs=w&&w.hs>0?`<br><span class="small muted">dont HS ${fmtShort(w.hs)}</span>`:"";
      html+=`<tr${S.psel.has(e.id)?' class="sel"':""}><td class="name"><label class="psel"><input type="checkbox" data-a="pselE" data-id="${esc(e.id)}" ${S.psel.has(e.id)?"checked":""} data-fresh aria-label="Sélectionner ${esc(dispName(e))}"></label><b>${esc(dispName(e))}</b><span>${esc(REG[e.regime]||"")}${e.regime==="partiel"?" "+esc(e.heuresContrat)+" h":""}</span></td>${cells}<td class="c"><b>${tot}</b>${hs}</td>
        <td class="c" title="${esc(wal.map(a=>a.msg).join("\n"))}">${ec?`<span class="chip crit">${ec}</span> `:""}${ew?`<span class="chip warn">${ew}</span>`:""}${!ec&&!ew?"–":""}</td></tr>`;}}
  const B=S.brush,on=(t,x)=>!!B&&B.t===t&&(x===undefined||B.x===x);
  const head=dks.map(k=>{const d=parseDay(k),f=ferie(k);return `<th class="c">${JC[d.getDay()]} ${d.getDate()}${f?`<span class="fer">${esc(f)}</span>`:""}</th>`;}).join("");
  return `<h1>Planning</h1>
   <div class="toolbar"><div class="weeknav"><button class="btn" data-a="wk" data-d="-7" aria-label="Semaine précédente">‹</button><span class="wl">${weekLabel(ws)}</span><button class="btn" data-a="wk" data-d="7" aria-label="Semaine suivante">›</button><button class="btn" data-a="wk" data-d="0">Cette semaine</button></div>
   ${teamPick()}
   <label class="f">Rechercher<input id="q" type="search" placeholder="Nom ou matricule" value="${esc(S.search)}"></label>${sortCtl()}<label class="row-flex" style="padding-bottom:10px"><input id="planGroup" type="checkbox" ${S.planGroup===false?"":"checked"}> Regrouper par équipe</label></div>
   ${pubBanner(doc)}
   <div class="row-flex" style="margin-bottom:12px"><button class="btn" data-a="sugOpen">Proposer un planning</button><button class="btn" data-a="planCopy">Copier la semaine précédente</button><button class="btn" data-a="rotOpen">Appliquer un planning type</button><button class="btn" data-a="massOpen">Modifier en masse</button>${S.isRH?`<button class="btn" data-a="rotLib">Bibliothèque des plannings types</button><button class="btn" data-a="tplOpen">Horaires types</button>`:""}<button class="btn" data-a="planCsv">Exporter</button></div>
   <div class="stats"><div class="stat crit"><b>${nC}</b>alertes bloquantes</div><div class="stat warn"><b>${nW}</b>points à vérifier</div><div class="stat"><b>${nE}</b>salariés affichés</div></div>
   ${S.psel.size?`<div class="selbar"><b>${S.psel.size} salarié${S.psel.size>1?"s":""} sélectionné${S.psel.size>1?"s":""}</b><button class="btn primary" data-a="rotOpen">Appliquer un planning type</button><button class="btn" data-a="massOpen">Modifier en masse</button><button class="btn link" data-a="pselNone">Désélectionner</button></div>`:""}
   
   <div class="tablewrap"><table class="wide pgrid"><thead><tr><th>Salarié</th>${head}<th class="c">Heures</th><th class="c">Alertes</th></tr></thead><tbody>${html||`<tr><td colspan="10" class="muted" style="padding:24px">Aucun salarié dans cette sélection.</td></tr>`}</tbody></table></div>
   <p class="small muted" style="margin-top:10px">Les alertes appliquent au prévisionnel les règles du pointage, complété par le réalisé des jours déjà pointés. Heures : réalisé et prévu de la semaine. • : case modifiée après publication.</p>`;
}
function pcellDlg(){const P=S.pedit;if(!P)return "";const e=S.employees.get(P.e);if(!e)return "";const k=P.k,v=planCell(e.id,k),
  _i=(S.pcBrKey!==P.e+"|"+k)&&(S.pcBrKey=P.e+"|"+k,S.pcBr=JSON.parse(JSON.stringify(cellBr(v)||(v&&v.t==="w"&&+v.p?[{n:"Pause repas",d:+v.p,t:"fl"}]:[{n:"Pause 15'",d:15,t:"sf",a:"10:00",b:"11:00"},{n:"Pause repas",d:30,t:"sf",a:"12:00",b:"14:00"}])))),d=planAn(e).days.get(k),al=d?d.alerts.filter(a=>a.code!=="open"):[],fj=e.regime==="forfait";
  return `<div class="dlg-head"><div><h2>${esc(empName(e))}</h2><p class="muted small">${longDay(k)}${ferie(k)?", "+esc(ferie(k)):""}, ${esc(e.equipe||"")}</p></div><span class="spacer"></span><button class="btn" data-a="close">Fermer</button></div><div class="dlg-body">
   <p>Actuellement : <b>${v?esc(planLabel(v)):"rien de prévu"}</b>${v&&v.t==="w"&&cellPlanName(v)?`<br><span class="small muted">${esc(cellPlanName(v))}</span>`:""}${v&&v.t==="w"&&cellBr(v)?`<br><span class="small muted">${esc(brText(cellBr(v)))}</span>`:""}${v&&v.lieu?`<br><span class="small muted">Lieu : ${esc(v.lieu)}</span>`:""}</p>
   ${al.length?`<ul class="alist">${al.map(a=>`<li class="${a.lvl}">${esc(a.msg)}</li>`).join("")}</ul>`:""}
   ${fj?`<h3>Journée</h3><div class="row-flex"><button class="btn tc3" data-a="pset" data-x="j" data-v="1">Journée</button><button class="btn tc3" data-a="pset" data-x="j" data-v="0.5">½ journée</button></div>`:""}
   ${fj?"":`<h3>Modifier l’horaire</h3><div class="row-flex"><label class="f">Début<input id="pc_s" type="time" value="${v&&v.t==="w"?esc(v.s):""}"></label><label class="f">Fin<input id="pc_e" type="time" value="${v&&v.t==="w"?esc(v.e):""}"></label><div class="f pcwork"><span>Temps travaillé</span><b id="pc_work">${pcWorkTxt(v&&v.t==="w"?v.s:"",v&&v.t==="w"?v.e:"")}</b></div></div><div style="margin-top:10px">${brEdGen(S.pcBr,"pcb")}<p class="small muted" style="margin:4px 0 0">Pauses non payées : ${S.pcBr.reduce((a,x)=>a+(+x.d||0),0)} min</p></div><p style="margin:10px 0 0"><button class="btn primary" data-a="pset" data-x="custom">Appliquer</button></p>`}
   <label class="f" style="margin-top:14px;max-width:340px">Appliquer à<select id="pc_rep"><option value="1">ce jour seulement</option><option value="rest">ce jour et les suivants de la semaine</option><option value="lv">du lundi au vendredi</option><option value="ls">du lundi au samedi</option><option value="all">toute la semaine</option></select></label>
   <h3>Repos ou absence</h3><div class="row-flex"><button class="btn" data-a="pset" data-x="r">Repos</button><select id="pc_a"><option value="">Motif d’absence…</option>${ABS_LIST.map(([c,l])=>`<option value="${c}" ${v&&v.t==="a"&&v.cat===c?"selected":""}>${esc(l)}</option>`).join("")}</select><label class="row-flex" style="gap:6px">Durée <input id="pc_ah" type="number" min="0" max="12" step="0.25" style="width:80px" value="${v&&v.t==="a"&&+v.h?esc(v.h):""}" placeholder="journée" aria-label="Durée de l’absence en heures"> h</label><button class="btn" data-a="pset" data-x="a">Planifier l’absence</button><span class="spacer"></span><button class="btn danger" data-a="pset" data-x="clear">Effacer la case</button></div></div>`;}
function askOk(msg){return new Promise(res=>{const o=document.createElement("div");o.className="askok";o.setAttribute("role","alertdialog");o.setAttribute("aria-modal","true");
  o.innerHTML=`<div class="askok-box"><p>${esc(msg)}</p><div class="row-flex" style="justify-content:flex-end;gap:8px"><button type="button" class="btn" data-k="0">Annuler</button><button type="button" class="btn primary" data-k="1">Confirmer</button></div></div>`;
  const done=v=>{o.remove();document.removeEventListener("keydown",kd,true);res(v);};const kd=e=>{if(e.key==="Escape"){e.stopPropagation();done(false);}};
  o.addEventListener("click",e=>{const b=e.target.closest("[data-k]");e.stopPropagation();if(b)done(b.dataset.k==="1");},true);document.addEventListener("keydown",kd,true);
  const host=[...document.querySelectorAll("dialog[open]")].pop()||document.body;host.appendChild(o);setTimeout(()=>{const b=o.querySelector('[data-k="1"]');b&&b.focus();},0);});}
const PERIODS=["Matin","Journée","Après-midi","Nuit"];
function isoWeekNo(d){d=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));const day=d.getUTCDay()||7;d.setUTCDate(d.getUTCDate()+4-day);const y0=new Date(Date.UTC(d.getUTCFullYear(),0,1));return Math.ceil(((d-y0)/864e5+1)/7);}
function isoMonday(y,w){const j4=new Date(y,0,4),d=(j4.getDay()+6)%7;const m=new Date(y,0,4-d);return addDays(m,7*(w-1));}
function ensureAffSub(){if(!S.db||S.affSub)return;S.affSub=true;S.affs=S.affs||new Map();
  S.db.collection("affectations").onSnapshot(sn=>{const m=new Map();sn.docs.forEach(d=>m.set(d.id,d.data()));S.affs=m;S.planAn=new Map();renderAll();},()=>{});}
function teamAt(e,wk){const a=S.affs&&S.affs.get(wk),r=a&&a.rows&&a.rows[e.id];return (r&&r.eq)||e.equipe||"";}
function affAt(e,wk){const a=S.affs&&S.affs.get(wk);return a&&a.rows&&a.rows[e.id]||null;}
function msSel(k){return S.ms[k]||(S.ms[k]=[]);}
function teamOpts(){const T=myTeams(),pre=t=>t.replace(/\s*\d+$/,"").trim(),cnt={};T.forEach(t=>{const q=pre(t);cnt[q]=(cnt[q]||0)+1;});return T.map(t=>({v:t,l:t,g:cnt[pre(t)]>1?pre(t):""}));}
function empOpts(){return [...S.employees.values()].filter(e=>e.actif!==false&&canPlan(e)).sort((a,b)=>(a.equipe||"").localeCompare(b.equipe||"","fr")||cmpEmp(a,b)).map(e=>({v:e.id,l:dispName(e)+(e.matricule?" ("+e.matricule+")":""),g:e.equipe||"Sans équipe"}));}
function msel(key,opts,ph){const sel=msSel(key),open=S.msOpen===key,q=rotNorm(S.msQ[key]||"").trim();
  const lab=!sel.length?ph:sel.length<=2?sel.map(v=>(opts.find(o=>o.v===v)||{l:v}).l.replace(/ \(\d+\)$/,"")).join(", "):sel.length+" sélectionnés";
  const groups=new Map();for(const o of opts){if(!groups.has(o.g))groups.set(o.g,[]);groups.get(o.g).push(o);}
  return `<div class="msel${open?" open":""}"><button type="button" class="msel-b" data-a="msToggle" data-k="${key}" aria-expanded="${open}"><span>${esc(lab)}</span><span aria-hidden="true">▾</span></button>
   ${open?`<div class="msel-p" data-k="${key}"><div class="row-flex" style="gap:6px;margin-bottom:6px"><input id="msq_${key}" type="search" placeholder="Filtrer…" value="${esc(S.msQ[key]||"")}" autocomplete="off" style="flex:1;min-width:120px"><button type="button" class="btn link" data-a="msAll" data-k="${key}">Tout</button><button type="button" class="btn link" data-a="msNone" data-k="${key}">Aucun</button></div>
    <div class="msel-l">${[...groups].map(([g,L])=>{const all=L.every(o=>sel.includes(o.v)),hid=q&&!L.some(o=>rotNorm(o.l+" "+g).includes(q));
      return `<div class="msel-grp" ${hid?"hidden":""}>${g?`<label class="msel-g"><input type="checkbox" data-a="msGroup" data-k="${key}" data-g="${esc(g)}" ${all?"checked":""} data-fresh> <b>${esc(g)}</b> <span class="muted small">${L.length}</span></label>`:""}
       ${L.map(o=>`<label class="msel-i${g?" in":""}" data-q="${esc(rotNorm(o.l+" "+g))}" ${q&&!rotNorm(o.l+" "+g).includes(q)?"hidden":""}><input type="checkbox" data-a="msItem" data-k="${key}" data-v="${esc(o.v)}" ${sel.includes(o.v)?"checked":""} data-fresh> ${esc(o.l)}</label>`).join("")}</div>`;}).join("")}</div>
    <p style="margin:8px 0 0;text-align:right"><button type="button" class="btn" data-a="msToggle" data-k="${key}">Fermer</button></p></div>`:""}</div>`;}
function msOptsFor(key){return /^(team|roT|mxT|hT)$/.test(key)?teamOpts():empOpts();}
function msTargets(kt,ke){const T=msSel(kt),E=msSel(ke);return [...S.employees.values()].filter(e=>e.actif!==false&&canPlan(e)&&(T.includes(e.equipe)||E.includes(e.id))).sort((a,b)=>(a.equipe||"").localeCompare(b.equipe||"","fr")||cmpEmp(a,b));}
function targetsLine(L){if(!L.length)return `<p class="small muted" style="margin:6px 0 0">Aucun salarié ciblé : choisissez des équipes et/ou des salariés.</p>`;
  return `<p class="small" style="margin:6px 0 0"><b>${L.length} salarié${L.length>1?"s":""} ciblé${L.length>1?"s":""}</b> : ${esc(L.slice(0,8).map(dispName).join(", "))}${L.length>8?" et "+(L.length-8)+" autres":""}</p>`;}
function teamPick(){return `<div class="f"><span>Équipes</span>${msel("team",teamOpts(),S.isRH?"Toutes les équipes":"Toutes mes équipes")}</div>`;}
function teamFilterOk(e){const T=msSel("team");return T.length?T.includes(e.equipe):true;}
function rotLabel(r){return r.src||r.name;}
const PAL=[["Vert","#9EC69B","#2F3A2D"],["Beige","#C7B29A","#4C423B"],["Terracotta","#CD584C","#F8F5EA"],["Or","#F9B558","#4C423B"],["Taupe","#746458","#F8F5EA"],["Brun","#4C423B","#F8F5EA"],["Vert clair","#CFE3CD","#2F3A2D"],["Beige clair","#E3D8CB","#4C423B"],["Terracotta clair","#E6ABA5","#4C423B"],["Or clair","#FCDAAB","#5A4E44"],["Taupe clair","#B9B0A8","#4C423B"],["Crème","#F8F5EA","#4C423B"]];
function rotCol(r){if(!r)return 0;if(+r.col>=1&&+r.col<=PAL.length)return +r.col;const g=rotGroup(r),L=rots().filter(x=>rotGroup(x)===g).sort((a,b)=>rotLabel(a).localeCompare(rotLabel(b),"fr"));
  const used=new Set(L.filter(x=>+x.col>=1).map(x=>+x.col));const auto=L.filter(x=>!(+x.col>=1));const free=PAL.map((_,i)=>i+1).filter(n=>!used.has(n));const i=auto.findIndex(x=>x.id===r.id);return free.length?free[i%free.length]:(i%PAL.length)+1;}
function teamCol(t){if(!t)return 0;const pre=x=>x.replace(/\s*\d+$/,"").trim(),T=teamsList(),g=T.filter(x=>pre(x)===pre(t)).sort((a,b)=>a.localeCompare(b,"fr",{numeric:true}));
  if(g.length>1)return g.indexOf(t)%PAL.length+1;const solo=T.filter(x=>T.filter(y=>pre(y)===pre(x)).length===1).sort((a,b)=>a.localeCompare(b,"fr"));return Math.max(0,solo.indexOf(t))%PAL.length+1;}
function palSw(n){const c=PAL[n-1];return c?`<span class="palsw" style="background:${c[1]}" title="${esc(c[0])}"></span>`:"";}
function lieux(){const s=new Set(((S.settings||{}).lieux||[]).map(x=>String(x).trim()).filter(Boolean));rots().forEach(r=>r.lieu&&s.add(r.lieu));for(const pl of S.plans.values())for(const ec of Object.values(pl.cells||{}))for(const v of Object.values(ec))if(v&&v.lieu)s.add(v.lieu);return [...s].sort((a,b)=>a.localeCompare(b,"fr"));}
function addMin(hm,d){let m=(hm2m(hm)+d)%1440;if(m<0)m+=1440;return String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0");}
function tplPer(t){const a=hm2m(t.s),b=hm2m(t.e);if(b<=a||a>=20*60)return "Nuit";if(a<7*60)return "Matin";if(a<11*60)return "Journée";return "Après-midi";}
function hm2m(x){const [h,m]=String(x||"0:0").split(":").map(Number);return h*60+(m||0);}
function tplWork(t){let d=hm2m(t.e)-hm2m(t.s);if(d<=0)d+=1440;return Math.max(0,d-(+t.p||0));}
function fmtMin(m){const h=Math.floor(m/60),r=m%60;return h+" h"+(r?" "+String(r).padStart(2,"0"):"");}
function tplsByPer(){const g=new Map(PERIODS.map(x=>[x,[]]));for(const t of tpls())g.get(tplPer(t)).push(t);for(const L of g.values())L.sort((a,b)=>a.s.localeCompare(b.s)||a.e.localeCompare(b.e));return g;}
function tplGeneric(l){return !l||/^(Matin|Journée|Après-midi|Nuit) \d\d:\d\d/.test(l)||/^F\d\d$/.test(l);}
function tplUsage(){if(S._tuK===S.pcfg)return S._tu;const m=new Map(),J=["lun.","mar.","mer.","jeu.","ven.","sam.","dim."];
  for(const r of rots()){const per=new Map();r.weeks.forEach(w=>w.forEach((c,d)=>{if(!c||c==="R")return;if(!per.has(c))per.set(c,new Set());per.get(c).add(d);}));
    for(const [c,ds] of per){if(!m.has(c))m.set(c,[]);m.get(c).push(rotLabel(r)+(per.size>1&&ds.size<7?" ("+[...ds].sort().map(d=>J[d]).join(", ")+")":""));}}
  S._tuK=S.pcfg;S._tu=m;return m;}
function tplName(t){if(!t)return "";if(!tplGeneric(t.l))return t.l;const u=tplUsage().get(t.c);if(!u||!u.length)return t.l||t.c;return u.slice(0,2).join(" / ")+(u.length>2?" + "+(u.length-2)+" autre"+(u.length>3?"s":""):"");}
function tplOpts(sel,blank){const g=tplsByPer();return (blank||"")+[...g].filter(([,L])=>L.length).map(([p,L])=>`<optgroup label="${p}">${L.map(t=>`<option value="${esc(t.c)}" ${sel===t.c?"selected":""}>${esc(t.s)}–${esc(t.e)} · ${fmtMin(tplWork(t))} · ${esc(tplName(t))}</option>`).join("")}</optgroup>`).join("");}
function rotGroup(r){return (r.g||"").trim()||"Autres";}
function rotNorm(x){return String(x||"").normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase();}
function rotsGrouped(){const m=new Map();for(const r of rots()){const g=rotGroup(r);if(!m.has(g))m.set(g,[]);m.get(g).push(r);}
  const L=[...m].sort((a,b)=>a[0]==="Autres"?1:b[0]==="Autres"?-1:a[0].localeCompare(b[0],"fr"));L.forEach(([,R])=>R.sort((a,b)=>rotLabel(a).localeCompare(rotLabel(b),"fr")));return L;}
function rotSummary(r){const w=r.weeks.length;let days=0,min=0;for(const wk of r.weeks)for(const c of wk){if(!c||c==="R")continue;const t=tplByCode(c);if(t){days++;min+=tplWork(t);}}
  return `${w>1?"cycle de "+w+" semaines · ":""}${(days/w).toLocaleString("fr-FR",{maximumFractionDigits:1})} j/sem. · ${fmtMin(Math.round(min/w))}/sem.`;}
function rotSuggest(team){const t=rotNorm(team).replace(/\s*\d+$/,"").trim();if(!t)return "";const G=rotsGrouped().map(([g])=>g);return G.find(g=>rotNorm(g).includes(t))||G.find(g=>t.split(/\s+/).some(w=>w.length>3&&rotNorm(g).includes(w)))||"";}
function rotSelectHtml(sel,team){const sug=rotSuggest(team);const L=rotsGrouped();if(sug)L.sort((a,b)=>(a[0]===sug?-1:b[0]===sug?1:0));
  return L.map(([g,R])=>`<optgroup label="${esc(g)}${g===sug?" (suggéré pour cette équipe)":""}">${R.map(r=>`<option value="${esc(r.id)}" ${sel===r.id?"selected":""}>${esc(rotLabel(r))}</option>`).join("")}</optgroup>`).join("");}
function brWin(b){return b.t==="fl"||!b.a?"à tout moment":b.t==="fx"?"fixe "+b.a+"–"+b.b:"entre "+b.a+" et "+b.b;}
function brText(br){return (br||[]).map(b=>b.n+" "+b.d+" min "+brWin(b)).join(" · ");}
function cellBr(v){return v&&(v.br||(tplByCode(v.c)||{}).br)||null;}
function brOf(br,kind){return (br||[]).find(b=>kind==="15"?/15/.test(b.n):!/15/.test(b.n));}
function rotPreview(r){return r.weeks.map((w,i)=>{const T=w.map(c=>c&&c!=="R"?tplByCode(c):null);
  const cell=(c,t,f)=>!c?`<td class="muted">·</td>`:c==="R"?`<td class="rp-rep">${f==="s"?"Repos":""}</td>`:!t?`<td>?</td>`:f==="s"?`<td><b>${esc(t.s)}</b></td>`:f==="e"?`<td><b>${esc(t.e)}</b></td>`:f==="w"?`<td class="small">${fmtMin(tplWork(t))}</td>`
    :(()=>{const b=brOf(t.br,f);if(!b)return t.br?`<td class="muted">–</td>`:(f==="R"&&+t.p?`<td>${+t.p} min</td>`:`<td class="muted">–</td>`);return `<td>${b.d} min<br><span class="small muted">${esc(b.t==="fl"||!b.a?"libre":(b.t==="fx"?"fixe ":"")+b.a+"–"+b.b)}</span></td>`;})();
  const row=(lab,f)=>`<tr><th>${lab}</th>${w.map((c,d)=>cell(c,T[d],f)).join("")}</tr>`;
  return `<table class="rotgrid rpt small">${r.weeks.length>1||i===0?`<tr><th>${r.weeks.length>1?"Semaine "+(i+1):""}</th>${MON.map(j=>`<th>${j}</th>`).join("")}</tr>`:""}
   ${row("Embauche","s")}${row("Pause 15 min","15")}${row("Pause repas","R")}${row("Sortie","e")}${row("Travaillé","w")}</table>`;}).join("");}
function rotPreviewOld(r){return `<table class="rotgrid small"><tr><th></th>${MON.map(j=>`<th>${j}</th>`).join("")}</tr>${r.weeks.map((w,i)=>`<tr><th>S${i+1}</th>${w.map(c=>`<td>${c==="R"?`<span class="pchip rep">R</span>`:c?`<span class="pchip tc${(tplByCode(c)||{k:6}).k}">${esc(c)}</span>`:"·"}</td>`).join("")}</tr>`).join("")}</table>`;}
function rotDlg(){const R=rots(),teams=myTeams(),emps=[...S.employees.values()].filter(e=>e.actif!==false&&canPlan(e)).sort(byName);
  const team=msSel("roT")[0]||"",sel=S.roSel&&R.some(r=>r.id===S.roSel)?S.roSel:"",cur=R.find(r=>r.id===sel),tg=msTargets("roT","roE");
  return `<div class="dlg-head"><h2>Plannings types</h2><span class="spacer"></span>${S.isRH?`<button class="btn" data-a="rotNew">Nouveau planning type</button>`:""}<button class="btn" data-a="close">Fermer</button></div><div class="dlg-body">
   ${R.length?`<div class="panel" id="roApply"><h3 style="margin-top:0">Appliquer un planning type</h3><div class="grid-form">
    <div class="f"><span>Équipes</span>${msel("roT",teamOpts(),"Aucune équipe")}</div>
    <div class="f"><span>Et / ou des salariés</span>${msel("roE",empOpts(),"Aucun salarié")}</div>
    <div style="grid-column:1/-1">${targetsLine(tg)}</div>
    <label class="f" style="grid-column:1/-1">Planning type (nom Factorial)<select id="ro_id"><option value="">Choisir un planning…</option>${rotSelectHtml(sel,team)}</select></label></div>
    <div id="ro_prev" class="tablewrap" style="border:none;margin-top:8px">${cur?`<p class="small muted" style="margin:0 0 4px">${esc(rotSummary(cur))}</p>`+rotPreview(cur):""}</div>
    <div class="grid-form" style="margin-top:8px">
    <label class="f">À partir de la semaine du<input id="ro_start" type="date" value="${dKey(S.week)}"></label>
    <label class="f">Nombre de semaines<input id="ro_n" type="number" min="1" max="52" value="4"></label>
    <label class="f">Commencer à la semaine n° du cycle<input id="ro_ph" type="number" min="1" max="8" value="1"></label></div>
    <label class="row-flex" style="margin-top:12px"><input id="ro_stag" type="checkbox"> Décaler chaque salarié d’une semaine dans le cycle (roulement)</label>
    <label class="row-flex"><input id="ro_over" type="checkbox"> Remplacer aussi les absences déjà planifiées</label>
    <p class="small muted">Les jours vides de la rotation laissent le planning tel quel. Les salariés au forfait jours reçoivent une journée à la place des horaires.</p>
    <p style="margin-top:12px"><button class="btn primary" data-a="rotApply">Appliquer le planning</button></p></div>
   <h3 id="rotLib">Bibliothèque des plannings types <span class="muted small">${R.length} plannings, classés par service</span></h3>
   <label class="f" style="max-width:420px;margin-bottom:10px">Rechercher<input id="rotQ" type="search" placeholder="Ex. cueille, nuit, samedi, 06:00…" autocomplete="off"></label>
   ${rotsGrouped().map(([g,L])=>`<details class="rotgrp" data-g="${esc(rotNorm(g))}"><summary><b>${esc(g)}</b> <span class="muted small">${L.length}</span></summary>
     ${L.map(r=>`<div class="day rotitem" data-q="${esc(rotNorm(g+" "+r.name+" "+(r.src||"")+" "+r.weeks.flat().map(c=>{const t=tplByCode(c);return t?t.s+" "+t.e:""}).join(" ")))}"><div class="day-h">${palSw(rotCol(r))}<b>${esc(rotLabel(r))}</b><span class="muted small">${esc(rotSummary(r))}${r.lieu?" · lieu : "+esc(r.lieu):""}</span><span class="spacer"></span>
       <button class="btn link" data-a="rotUse" data-id="${esc(r.id)}">Utiliser</button>${S.isRH?`<button class="btn link" data-a="rotEdit" data-id="${esc(r.id)}">Modifier</button><button class="btn link" data-a="rotDel" data-id="${esc(r.id)}">Supprimer</button>`:""}</div>
       ${r.src&&r.src!==r.name?`<p class="small muted" style="margin:0 0 4px">${esc(r.name)}</p>`:""}<div class="tablewrap" style="border:none">${rotPreview(r)}</div></div>`).join("")}</details>`).join("")}
   <p id="rotNone" class="muted" hidden>Aucune rotation ne correspond.</p>`:`<p class="muted">Aucune rotation pour l’instant. ${S.isRH?"Créez-en une avec « Nouvelle rotation ».":"Les RH créent les rotations."}</p>`}</div>`;}
function massDlg(){const tg=msTargets("mxT","mxE"),ws=S.week,we=addDays(ws,6);
  const used=new Set();for(const e of tg)for(let i=0;i<7;i++){const v=planCell(e.id,dKey(addDays(ws,i)));if(v&&v.t==="w"&&v.c)used.add(v.c);}
  return `<div class="dlg-head"><h2>Modifier en masse</h2><span class="spacer"></span><button class="btn" data-a="close">Fermer</button></div><div class="dlg-body">
   <p class="muted" style="margin-top:0">Change l’heure d’embauche, l’heure de fin, la pause ou le lieu des postes déjà planifiés, pour plusieurs salariés à la fois. Les repos et absences ne sont pas touchés.</p>
   <h3>Qui ?</h3><div class="grid-form">
    <div class="f"><span>Équipes</span>${msel("mxT",teamOpts(),"Aucune équipe")}</div>
    <div class="f"><span>Et / ou des salariés</span>${msel("mxE",empOpts(),"Aucun salarié")}</div>
    <div style="grid-column:1/-1">${targetsLine(tg)}</div></div>
   <h3>Quand ?</h3><div class="grid-form">
    <label class="f">Du<input id="mx_from" type="date" value="${dKey(ws)}"></label><label class="f">Au<input id="mx_to" type="date" value="${dKey(we)}"></label></div>
    <div class="row-flex" style="margin-top:8px;gap:12px">${MON.map((j,d)=>`<label class="row-flex" style="gap:4px"><input id="mx_d${d}" type="checkbox" checked> ${j}</label>`).join("")}</div>
   <h3>Quels postes ?</h3><div class="grid-form">
    <label class="f">Horaire actuel<select id="mx_fc"><option value="">Tous les postes travaillés</option>${tplOpts("")}</select></label>
    <label class="f">Ou commençant à (facultatif)<input id="mx_fs" type="time"></label></div>
   <h3>Quelle modification ?</h3><div class="tablewrap" style="border:none"><table class="mxt"><tbody>
    <tr><th>Heure d’embauche</th><td><select id="mx_sm"><option value="0">Inchangée</option><option value="=">Fixer à</option><option value="+">Décaler de</option></select></td><td><input id="mx_sv" type="time" aria-label="Nouvelle heure d’embauche"> ou <input id="mx_sd" type="number" step="5" style="width:90px" placeholder="± min" aria-label="Décalage de l’embauche en minutes"> min</td></tr>
    <tr><th>Heure de fin</th><td><select id="mx_em"><option value="0">Inchangée</option><option value="=">Fixer à</option><option value="+">Décaler de</option></select></td><td><input id="mx_ev" type="time" aria-label="Nouvelle heure de fin"> ou <input id="mx_ed" type="number" step="5" style="width:90px" placeholder="± min" aria-label="Décalage de la fin en minutes"> min</td></tr>
    <tr><th>Lieu</th><td><select id="mx_lm"><option value="0">Inchangé</option><option value="=">Fixer à</option><option value="x">Effacer</option></select></td><td><input id="mx_lv" type="text" list="lieux_dl2" placeholder="Lieu" aria-label="Lieu"><datalist id="lieux_dl2">${lieux().map(x=>`<option value="${esc(x)}">`).join("")}</datalist></td></tr>
    <tr><th>Pause</th><td><select id="mx_pm"><option value="0">Inchangée</option><option value="=">Fixer à</option></select></td><td><input id="mx_pv" type="number" min="0" max="180" step="5" style="width:90px" placeholder="min" aria-label="Durée de pause en minutes"> min</td></tr></tbody></table></div>
   <p class="small muted">Exemples : embauche « Décaler de » 30 → 06:00 devient 06:30 ; fin « Décaler de » −15 → 16:15 devient 16:00. Pour décaler tout le poste, décalez l’embauche et la fin du même nombre de minutes : les plages de pause suivent. Fixer la pause remplace les deux pauses par une durée unique. Sur une semaine publiée, chaque case modifiée est signalée (•).</p>
   <p style="margin-top:12px"><button class="btn primary" data-a="massApply">Appliquer les modifications</button></p></div>`;}
function rotEditDlg(){const D=S.rotDraft,groups=[...new Set(rots().map(rotGroup))].sort((a,b)=>a.localeCompare(b,"fr"));
  return `<div class="dlg-head"><h2>${D.id?"Modifier la rotation":"Nouvelle rotation"}</h2><span class="spacer"></span><button class="btn" data-a="rotOpen">Retour</button></div><div class="dlg-body">
   <div class="grid-form"><label class="f">Nom<input id="re_name" type="text" data-fresh value="${esc(D.name)}" placeholder="Ex. Matin / après-midi en alternance"></label>
   <label class="f">Lieu (facultatif)<input id="re_lieu" type="text" list="lieux_dl" data-fresh value="${esc(D.lieu||"")}" placeholder="Choisir un lieu"><datalist id="lieux_dl">${lieux().map(x=>`<option value="${esc(x)}">`).join("")}</datalist></label>
   <label class="f">Couleur<select id="re_col" data-fresh><option value="0">Automatique (unique dans le service)</option>${PAL.map((c,i)=>`<option value="${i+1}" ${+D.col===i+1?"selected":""}>${c[0]}</option>`).join("")}</select></label>
   <label class="f">Service (classement)<input id="re_g" type="text" list="re_gl" data-fresh value="${esc(D.g||"")}" placeholder="Ex. Cueille & référents"><datalist id="re_gl">${groups.map(g=>`<option value="${esc(g)}">`).join("")}</datalist></label>
   <label class="f">Durée du cycle (semaines)<input id="re_n" type="number" min="1" max="8" data-fresh value="${D.weeks.length}"></label></div>
   <div class="tablewrap" style="margin-top:12px"><table class="rotgrid"><tr><th></th>${MON.map(j=>`<th>${j}</th>`).join("")}</tr>${D.weeks.map((w,i)=>`<tr><th>Semaine ${i+1}</th>${w.map((c,d)=>`<td><select id="re_${i}_${d}" data-fresh>${tplOpts(c,`<option value="" ${!c?"selected":""}>—</option><option value="R" ${c==="R"?"selected":""}>Repos</option>`)}</select></td>`).join("")}</tr>`).join("")}</table></div>
   <p style="margin-top:12px"><button class="btn primary" data-a="rotSave">Enregistrer la rotation</button></p></div>`;}
function tplField(f,i,val){const t=S.tplDraft[i];if(!t)return;const key={c:"c",l:"l",s:"s",e:"e",p:"p",k:"k"}[f];t[key]=f==="p"||f==="k"?+val:val;}
function tplDur(t){if(!/^\d{2}:\d{2}$/.test(t.s||"")||!/^\d{2}:\d{2}$/.test(t.e||""))return "";const [a,b]=shiftBounds("2026-01-05",t);return fmtShort(b-a-(+t.p||0)*M);}
const BRK=[["15","Pause 15'","Pause"],["R","Pause repas","Repas"]];
function brEd(t,i){return BRK.map(([k,n,lab],j)=>{const b=brOf(t.br,k)||{t:"no",d:k==="15"?15:30};const ty=b.t||"sf";
  return `<div class="bred"><b>${lab}</b><select id="tpb_${i}_${j}_t" data-fresh aria-label="${lab} : type">${[["no","Aucune"],["fl","Flexible (libre)"],["sf","Semi-flexible (dans une plage)"],["fx","Fixe (heure précise)"]].map(([v,l])=>`<option value="${v}" ${ty===v?"selected":""}>${l}</option>`).join("")}</select>
   ${ty==="no"?"":`<input id="tpb_${i}_${j}_d" data-fresh type="number" min="5" max="180" step="5" value="${esc(b.d)}" aria-label="${lab} : durée"> min`}
   ${ty==="sf"?`entre <input id="tpb_${i}_${j}_a" data-fresh type="time" value="${esc(b.a||"")}" aria-label="${lab} : début de plage"> et <input id="tpb_${i}_${j}_b" data-fresh type="time" value="${esc(b.b||"")}" aria-label="${lab} : fin de plage">`:""}
   ${ty==="fx"?`à <input id="tpb_${i}_${j}_a" data-fresh type="time" value="${esc(b.a||"")}" aria-label="${lab} : heure"> ${b.a?`<span class="muted small">jusqu’à ${addMin(b.a,+b.d||0)}</span>`:""}`:""}
   ${ty==="fl"?`<span class="muted small">à tout moment du poste</span>`:""}</div>`;}).join("");}
function pcWorkTxt(st,en){if(!st||!en)return "–";let d=hm2m(en)-hm2m(st);if(d<=0)d+=1440;const p=(S.pcBr||[]).reduce((a,x)=>a+(+x.d||0),0),w=Math.max(0,d-p);return fmtMin(w)+` <span class="small muted">(amplitude ${fmtMin(d)} − pauses ${p} min)</span>`;}
function pcWorkUpd(){const el=document.getElementById("pc_work");if(el)el.innerHTML=pcWorkTxt(($("#pc_s")||{}).value,($("#pc_e")||{}).value);}
function brEdGen(br,pre){return BRK.map(([k,n,lab],j)=>{const b=brOf(br,k)||{t:"no",d:k==="15"?15:30};const ty=b.t||"sf";const id=f=>`${pre}_${j}_${f}`;
  return `<div class="bred"><b>${lab}</b><select id="${id("t")}" data-fresh aria-label="${lab} : type">${[["no","Aucune"],["fl","Flexible (libre)"],["sf","Semi-flexible (dans une plage)"],["fx","Fixe (heure précise)"]].map(([v,l])=>`<option value="${v}" ${ty===v?"selected":""}>${l}</option>`).join("")}</select>
   ${ty==="no"?"":`<input id="${id("d")}" data-fresh type="number" min="5" max="180" step="5" value="${esc(b.d)}" aria-label="${lab} : durée"> min`}
   ${ty==="sf"?`entre <input id="${id("a")}" data-fresh type="time" value="${esc(b.a||"")}" aria-label="${lab} : début de plage"> et <input id="${id("b")}" data-fresh type="time" value="${esc(b.b||"")}" aria-label="${lab} : fin de plage">`:""}
   ${ty==="fx"?`à <input id="${id("a")}" data-fresh type="time" value="${esc(b.a||"")}" aria-label="${lab} : heure"> ${b.a?`<span class="muted small">jusqu’à ${addMin(b.a,+b.d||0)}</span>`:""}`:""}
   ${ty==="fl"?`<span class="muted small">à tout moment du poste</span>`:""}</div>`;}).join("");}
function brSetGen(L,j,f,val){const [k,n]=BRK[j];L=(L||[]).map(x=>({...x}));let b=brOf(L,k);
  if(f==="t"){if(val==="no"){L=L.filter(x=>x!==b);}else{if(!b){b={n,d:k==="15"?15:30};L.push(b);}b.t=val;if(val==="fl"){delete b.a;delete b.b;}if(val==="fx"&&b.a)b.b=addMin(b.a,+b.d||0);}}
  else if(b){if(f==="d")b.d=Math.max(0,parseInt(val,10)||0);else b[f]=val;if(b.t==="fx"&&b.a)b.b=addMin(b.a,+b.d||0);}
  L.sort((x,y)=>(/15/.test(x.n)?0:1)-(/15/.test(y.n)?0:1));return L;}
function tplBrSet(i,j,f,val){const t=S.tplDraft[i];if(!t)return;const [k,n]=BRK[j];let L=(t.br||[]).slice();let b=brOf(L,k);
  if(f==="t"){if(val==="no"){L=L.filter(x=>x!==b);}else{if(!b){b={n,d:k==="15"?15:30};L.push(b);}b.t=val;if(val==="fl"){delete b.a;delete b.b;}if(val==="fx"&&b.a)b.b=addMin(b.a,+b.d||0);}}
  else if(b){if(f==="d")b.d=Math.max(0,parseInt(val,10)||0);else b[f]=val;if(b.t==="fx"&&b.a)b.b=addMin(b.a,+b.d||0);}
  L.sort((x,y)=>(/15/.test(x.n)?0:1)-(/15/.test(y.n)?0:1));t.br=L;t.p=L.reduce((a,x)=>a+(+x.d||0),0);}
function tplDlg(){const D=S.tplDraft,cn=["Vert","Ocre","Bleu","Prune","Brique","Gris"];
  return `<div class="dlg-head"><h2>Horaires types</h2><span class="spacer"></span><button class="btn" data-a="close">Fermer</button></div><div class="dlg-body">
   <p class="muted" style="margin-top:0">Pauses non payées : <b>flexible</b> = à prendre à tout moment, <b>semi-flexible</b> = dans une plage horaire, <b>fixe</b> = à heure précise.</p>
   <div class="tablewrap"><table class="tpltab"><thead><tr><th>Nom</th><th>Embauche</th><th>Sortie</th><th>Couleur</th><th class="c">Travail</th><th></th></tr></thead>
   ${D.map((t,i)=>`<tbody class="tplrow"><tr><td style="min-width:300px"><input id="tp_l_${i}" data-fresh type="text" style="width:100%" value="${esc(t.l)}" placeholder="Nom de l’horaire" title="${esc(t.l)}"></td>
     <td><input id="tp_s_${i}" data-fresh type="time" value="${esc(t.s)}"></td><td><input id="tp_e_${i}" data-fresh type="time" value="${esc(t.e)}"></td>
     <td><select id="tp_k_${i}" data-fresh>${cn.map((n,j)=>`<option value="${j+1}" ${+t.k===j+1?"selected":""}>${n}</option>`).join("")}</select></td><td class="c"><b>${tplDur(t)}</b><br><span class="small muted">pauses ${+t.p||0} min</span></td><td><button class="btn link" data-a="tplDel" data-i="${i}">Supprimer</button></td></tr>
     <tr><td colspan="6" class="brcell">${brEd(t,i)}</td></tr></tbody>`).join("")}</table></div>
   <p class="row-flex" style="margin-top:12px"><button class="btn" data-a="tplAdd">Ajouter un horaire</button><button class="btn primary" data-a="tplSave">Enregistrer</button></p>
   <p class="small muted">Un horaire dont la sortie précède l’embauche se termine le lendemain (poste de nuit). Modifier un horaire type ne change pas les plannings déjà saisis : réappliquez le planning type ou utilisez « Modifier en masse ».</p></div>`;}
