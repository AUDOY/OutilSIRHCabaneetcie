"use strict";
// Vue des équipes et détail des pointages par salarié.
/* ---------- Vue équipes ---------- */
function teamsList(){const s=new Set(S.settings.equipes||[]);for(const e of S.employees.values())if(e.equipe)s.add(e.equipe);return [...s].sort((a,b)=>a.localeCompare(b,"fr"));}
function myTeams(){return S.isRH?teamsList():((S.role&&S.role.equipes)||[]);}
function ensureTeamSub(){
  if(!S.db)return;const ws=S.week,months=monthsBetween(addDays(ws,-84),addDays(ws,6)),key=months.join(",");
  if(S.subKey!==key){
    if(S.unsubP)S.unsubP();S.subKey=key;S.ploading=true;S.pstale=false;S.perr=null;
    const t=setTimeout(()=>{S.pstale=true;renderAll();},10000);
    S.unsubP=S.db.collection("pointages").where("month","in",months).onSnapshot(snap=>{
      if(!snap.metadata.fromCache){clearTimeout(t);S.pstale=false;}
      const m=new Map();snap.docs.forEach(d=>m.set(d.id,d.data()));S.pointages=m;S.anCache=new Map();S.planAn=new Map();S.ploading=false;renderAll();
    },err=>{clearTimeout(t);S.ploading=false;S.perr=err.code;renderAll();});
  }
  const wk=dKey(ws);
  if(S.valKey!==wk){if(S.unsubV)S.unsubV();S.valKey=wk;S.val={};
    S.unsubV=S.db.doc("validations/"+wk).onSnapshot(s=>{S.val=(s.exists&&s.data().emps)||{};renderAll();},()=>{});}
  const fids=[...S.employees.values()].filter(e=>e.regime==="forfait").map(e=>e.id).slice(0,30),fk=fids.join(",");
  if(S.fKey!==fk){if(S.unsubF)S.unsubF();S.fKey=fk;S.fdocs=new Map();S.unsubF=null;
    if(fids.length)S.unsubF=S.db.collection("pointages").where("emp","in",fids).onSnapshot(s=>{const m=new Map();s.docs.forEach(d=>m.set(d.id,d.data()));S.fdocs=m;S.anCache=new Map();S.planAn=new Map();renderAll();},()=>{});}
}
function cellFor(an,k,mi,ab,pa,pv,why){
  if(mi&&mi.has(k))return `<span class="cell miss" title="${esc(why||"")}">absent ?</span>`;
  const d=an.days.get(k),worked=d&&(d.shifts.length||d.val!=null);
  if(ab&&ab.has(k)&&!worked){const p=ab.get(k);return `<span class="cell abs" title="${esc(ABS[p.cat]||"")}${p.motif?" : "+esc(p.motif):""}">${esc(ABSC[p.cat]||"Abs.")}${p.file?" 📎":""}</span>`;}
  if(!worked&&pv&&pv.t==="a")return `<span class="cell abs" title="Absence prévue au planning : ${esc(ABS[pv.cat]||"")}">${esc(ABSC[pv.cat]||"Abs.")} (prévu)</span>`;
  if(!d||(!d.shifts.length&&!d.alerts.length&&d.val==null)){
    if(pv&&pv.t==="w"&&k>=dKey(Date.now()))return `<span class="cell empty" title="Prévu ${esc(pv.s)} – ${esc(pv.e)}" style="color:var(--muted)">${esc(pv.c||"prévu")}</span>`;
    return `<span class="cell empty">·</span>`;}
  const all=[...d.alerts,...(pa||[])];
  const lv=all.some(a=>a.lvl==="crit")?"crit":all.some(a=>a.lvl==="warn")?"warn":d.live?"live":"";
  const txt=d.val!=null?(d.val===1?"1 j":"½ j"):d.live?"en poste":d.shifts.some(s=>s.open)?fmtShort(d.work)+" ?":fmtShort(d.work);
  return `<span class="cell ${lv}" title="${esc((pv&&pv.t==="w"?"Prévu "+pv.s+" – "+pv.e+"\n":"")+all.map(a=>a.msg).join("\n"))}">${txt}</span>`;
}
function planAlertsFor(e,an,ws){const out=[],tol=(S.settings.tolRetard||10)*M;
  for(let i=0;i<7;i++){const k=dKey(addDays(ws,i)),v=planCell(e.id,k),d=an.days.get(k);
    if(d&&d.shifts.length&&(!v||v.t!=="w")&&d.shifts.some(s=>s.punches.some(p=>p.horsPlan))){out.push({lvl:"crit",day:k,msg:"Arrivée pointée à "+hhmm(d.first)+" sans poste prévu au planning"+(v?" (prévu : "+planLabel(v)+")":"")});continue;}
    if(!v)continue;const worked=d&&(d.shifts.length||d.val!=null);
    if(v.t==="w"&&d&&d.shifts.length){const [a,b]=shiftBounds(k,v);
      if(S.settings.alerteRetard!==false&&d.first-a>=tol)out.push({lvl:"warn",day:k,msg:"Arrivée à "+hhmm(d.first)+", prévue à "+v.s+" (retard de "+Math.round((d.first-a)/M)+" min)"});
      if(S.settings.alerteDepart!==false&&!d.live&&!d.shifts.some(s=>s.open)&&b-d.last>tol)out.push({lvl:"warn",day:k,msg:"Départ à "+hhmm(d.last)+", prévu à "+v.e+" ("+Math.round((b-d.last)/M)+" min plus tôt)"});}
    if((v.t==="r"||v.t==="a")&&worked)out.push({lvl:"info",day:k,msg:"Travail un jour prévu en "+(v.t==="r"?"repos":(ABS[v.cat]||"absence"))});}
  return out;}
function modifiedAfter(empId,ws,at){const a=+ws,b=+addDays(ws,7);for(const p of punchesIn(S.pointages,empId)){if(p.ts<a||p.ts>=b)continue;if((p.at&&p.at>at)||(p.x&&p.x.at>at))return true;}return false;}
function viewTeam(){
  ensureTeamSub();ensurePlanSub(S.week);
  const ws=S.week,dks=[0,1,2,3,4,5,6].map(i=>dKey(addDays(ws,i))),teams=myTeams();
  let emps=[...S.employees.values()].filter(e=>e.actif!==false&&(S.isRH||teams.includes(e.equipe)));
  emps=emps.filter(teamFilterOk);
  if(S.search){const q=S.search.toLowerCase();emps=emps.filter(e=>(empName(e)+" "+(e.matricule||"")).toLowerCase().includes(q));}
  emps.sort(cmpEmp);
  let nCrit=0,nWarn=0,nOpen=0,nVal=0,nMiss=0;const A=computeAbs(ws),today=dKey(Date.now());
  const missToday=emps.filter(e=>A.missing.has(e.id)&&A.missing.get(e.id).has(today));
  const rows=emps.map(e=>{const an=getAn(e),pal=planAlertsFor(e,an,ws),al=[...weekAlerts(an,ws),...pal],w=an.weeks.get(dKey(ws)),mi=A.missing.get(e.id),nm=mi?mi.size:0;nMiss+=nm;
    const c=al.filter(a=>a.lvl==="crit").length+nm,wn=al.filter(a=>a.lvl==="warn").length,op=al.filter(a=>a.code==="open").length;
    nCrit+=c;nWarn+=wn;nOpen+=op;const v=S.val[e.id];if(v)nVal++;return {e,an,w,c,wn,v,mi,pal,ab:A.abs.get(e.id)};}).filter(r=>!S.onlyAlerts||r.c||r.wn);
  const head=dks.map(k=>{const d=parseDay(k),f=ferie(k);return `<th class="c ${d.getDay()===0?"sun":""}">${JC[d.getDay()]} ${d.getDate()}${f?`<span class="fer">${esc(f)}</span>`:""}</th>`;}).join("");
  const body=rows.length?rows.map(({e,an,w,c,wn,v,mi,ab,pal})=>{
    const extra=e.regime==="partiel"?(w&&(w.hc10+w.hc25)>0?"HC "+fmtShort(w.hc10+w.hc25):"–"):e.regime==="forfait"?(w?fmtJ(w.daysWorked):"–"):(w&&w.hs>0?"HS "+fmtShort(w.hs):"–");
    const vs=v?(modifiedAfter(e.id,ws,v.at)?`<span class="chip warn">Modifiée après validation</span>`:`<span class="chip ok">Validée</span>`):`<span class="chip">À valider</span>`;
    return `<tr class="clickable" data-a="detail" data-id="${esc(e.id)}" tabindex="0"><td class="name"><b>${esc(dispName(e))}</b><span>${esc(e.equipe||"Sans équipe")}, ${esc(REG[e.regime]||"")}</span></td>
      ${dks.map(k=>`<td class="c">${cellFor(an,k,mi,ab,pal.filter(a=>a.day===k),planCell(e.id,k),A.why.get(e.id+"|"+k))}</td>`).join("")}
      <td class="c"><b>${w?(e.regime==="forfait"?fmtJ(w.daysWorked):fmtShort(w.work)):"–"}</b></td><td class="c">${extra}</td>
      <td class="c">${c?`<span class="chip crit">${c}</span> `:""}${wn?`<span class="chip warn">${wn}</span>`:""}${!c&&!wn?"–":""}</td><td class="c">${vs}</td></tr>`;
  }).join(""):`<tr><td colspan="12" class="muted" style="padding:24px">${emps.length?"Aucune alerte cette semaine pour cette sélection.":"Aucun salarié dans cette sélection."}</td></tr>`;
  return `<h1>Pointages des équipes</h1>
   <div class="toolbar"><div class="weeknav"><button class="btn" data-a="wk" data-d="-7" aria-label="Semaine précédente">‹</button><span class="wl">${weekLabel(ws)}</span><button class="btn" data-a="wk" data-d="7" aria-label="Semaine suivante">›</button><button class="btn" data-a="wk" data-d="0">Cette semaine</button></div>
   ${teamPick()}
   <label class="f">Rechercher<input id="q" type="search" placeholder="Nom ou matricule" value="${esc(S.search)}"></label>${sortCtl()}
   <label class="row-flex" style="padding-bottom:10px"><input id="onlyAlerts" type="checkbox" ${S.onlyAlerts?"checked":""}> Seulement avec alertes</label></div>
   ${S.pstale?`<div class="notice warn">Les pointages ne sont pas encore accessibles : les données affichées peuvent être incomplètes.</div>`:""}
   ${S.perr?`<div class="notice crit">Impossible de lire les pointages (${esc(S.perr)}).</div>`:""}
   ${corrBanner()}
   ${missToday.length&&dKey(ws)===dKey(weekStart(new Date()))?`<div class="notice crit" role="alert"><strong>${missToday.length} salarié${missToday.length>1?"s":""} sans pointage aujourd’hui alors que leur équipe travaille : absence possible.</strong> Vérifiez puis justifiez l’absence dans la fiche.<div class="misslist">${missToday.map(e=>`<button data-a="detail" data-id="${esc(e.id)}">${esc(empName(e))}, ${esc(e.equipe)}</button>`).join("")}</div></div>`:""}
   <div class="stats"><div class="stat crit"><b>${nMiss}</b>absences à justifier</div><div class="stat crit"><b>${nCrit}</b>alertes bloquantes</div><div class="stat warn"><b>${nWarn}</b>points à vérifier</div><div class="stat"><b>${nOpen}</b>sorties non pointées</div><div class="stat"><b>${nVal} / ${emps.length}</b>semaines validées</div></div>
   <div class="tablewrap"><table class="wide"><thead><tr><th>Salarié</th>${head}<th class="c">Total</th><th class="c">HS, HC ou jours</th><th class="c">Alertes</th><th class="c">Validation</th></tr></thead><tbody>${S.ploading&&!S.pointages.size?`<tr><td colspan="12" class="muted" style="padding:24px">Chargement des pointages…</td></tr>`:body}</tbody></table></div>
   <p class="small muted" style="margin-top:10px">Ouvrez une ligne pour voir le détail, corriger un pointage et valider la semaine. Rouge : règle non respectée. Orange : point à vérifier ou à justifier. « absent ? » : aucun pointage alors qu’au moins la moitié de l’équipe a pointé ce jour-là (hors forfaits jours et équipes d’une seule personne).</p>`;
}
function detailHtml(){
  const e=S.employees.get(S.detail);if(!e)return `<div class="dlg-body"><p>Salarié introuvable.</p></div>`;
  const ws=S.week,an=getAn(e),w=an.weeks.get(dKey(ws)),v=S.val[e.id],all=punchesIn(S.pointages,e.id),A=computeAbs(ws),miss=[...(A.missing.get(e.id)||[])].sort();
  const al=[...miss.map(k=>({lvl:"crit",day:k,msg:A.why.get(e.id+"|"+k)||"Absence à justifier"})),...weekAlerts(an,ws),...planAlertsFor(e,an,ws)];
  const days=[0,1,2,3,4,5,6].map(i=>{const k=dKey(addDays(ws,i)),d=an.days.get(k),a=+parseDay(k),b=+addDays(parseDay(k),1);
    const ps=all.filter(p=>p.ts>=a&&p.ts<b).sort((x,y)=>x.ts-y.ts);
    const sh=d?d.shifts.filter(s=>s.punches.some(p=>p.ts<a||p.ts>=b)):[];
    if(!ps.length&&!(d&&d.shifts.length)&&!planCell(e.id,k))return "";
    return `<div class="day"><div class="day-h"><b>${longDay(k)}</b>${planCell(e.id,k)?` <span class="chip">Prévu : ${esc(planLabel(planCell(e.id,k)))}</span>`:""}${ferie(k)?`<span class="chip warn">${esc(ferie(k))}</span>`:""}<span class="spacer"></span><span>${d?(d.val!=null?fmtJ(d.val):fmtDur(d.work)):""}${d&&d.night?`, dont nuit ${fmtDur(d.night)}`:""}${d&&d.shifts.some(s=>s.counted)?`, compté à partir de ${hhmm(d.shifts.find(s=>s.counted).counted)} (arrivée anticipée non retenue)`:""}</span></div>
     ${ps.map(p=>`<div class="punch ${p.x?"x":""}"><span class="t">${p.t==="abs"?"":hhmm(p.ts)}</span><span class="lbl">${p.t==="abs"?"Absence : "+esc(ABS[p.cat]||"")+(p.heures?" ("+String(p.heures).replace(".",",")+" h)":""):T[p.t]+(p.bn?" ("+esc(p.bn)+")":"")+(p.src==="correction"?" · correction":"")}</span>${p.t==="abs"&&p.file?`<a href="#" data-a="openFile" data-path="${esc(p.file.id)}">📎 ${esc(p.file.name||"Justificatif")}</a>`:""}${p.t==="abs"&&!p.file&&!p.x&&S.assets?`<label class="btn link">Joindre un justificatif<input type="file" accept="image/*,application/pdf,text/plain" data-attach="${esc(p.id)}" data-ts="${p.ts}" hidden></label>`:""}
       <span class="small muted">${p.src==="manuel"?`ajouté par ${uname(p.by)}${p.motif?` : ${esc(p.motif)}`:""}`:p.src==="poste"?"depuis son poste":"tablette"}${DECL(p.t)&&p.repos11!=null?`, repos de 11 h : ${p.repos11?"oui":"non"}`:""}${p.x?`, annulé par ${uname(p.x.by)} : ${esc(p.x.motif||"")}`:""}</span><span class="spacer"></span>
       ${!p.x?(S.cancelId===p.id?`<input id="cm_${esc(p.id)}" type="text" placeholder="Motif de l’annulation" style="min-width:220px"><button class="btn danger" data-a="cancelGo" data-id="${esc(p.id)}" data-ts="${p.ts}">Confirmer</button><button class="btn" data-a="cancelAsk" data-id="">Garder</button>`:`<button class="btn link" data-a="cancelAsk" data-id="${esc(p.id)}">Annuler ce pointage</button>`):""}</div>`).join("")}
     ${sh.length?`<p class="small muted">Poste commencé ou terminé un autre jour : voir le jour voisin.</p>`:""}</div>`;}).join("");
  const logs=[];for(const d of S.pointages.values())if(d.emp===e.id)for(const l of (d.log||[]))logs.push(l);logs.sort((a,b)=>b.at-a.at);
  const sum=w&&e.regime==="forfait"?[["Jours travaillés dans la semaine",fmtJ(w.daysWorked)]]:w?[["Total",fmtDur(w.work)],e.regime==="partiel"?["Heures compl. +10 %",fmtDur(w.hc10)]:e.regime==="forfait"?["Jours travaillés",w.daysWorked+" j"]:["HS 125 %",fmtDur(w.hs25||0)],e.regime==="annualise"?["HS 150 %",fmtDur(w.hs50||0)]:null,
    e.regime==="partiel"?["Heures compl. +25 %",fmtDur(w.hc25)]:null,["Nuit ("+S.settings.nuitDebut+" h – "+S.settings.nuitFin+" h)",fmtDur(w.night)],["Dimanche",fmtDur(w.sun)],["Jours fériés",fmtDur(w.fer)],w.mai1?["1er mai",fmtDur(w.mai1)]:null,w.avg12!=null?["Moyenne 12 semaines",fmtDur(w.avg12)]:null].filter(Boolean):[];
  const today=new Date(),defDay=today>=ws&&today<addDays(ws,7)?dKey(today):dKey(ws);
  return `<div class="dlg-head"><div><h2>${esc(empName(e))}</h2><p class="muted small">Matricule ${esc(e.matricule||"–")}, ${esc(e.equipe||"sans équipe")}, ${esc(REG[e.regime]||"")}${e.regime==="partiel"?` (${esc(e.heuresContrat)} h par semaine)`:""}${ageAt(e.naissance,Date.now())<18?", salarié mineur":""}</p></div><span class="spacer"></span>
    <div class="weeknav"><button class="btn" data-a="wk" data-d="-7" aria-label="Semaine précédente">‹</button><span class="small"><b>${weekLabel(ws)}</b></span><button class="btn" data-a="wk" data-d="7" aria-label="Semaine suivante">›</button></div><button class="btn" data-a="close" aria-label="Fermer">Fermer</button></div>
   <div class="dlg-body">
    ${sum.length?`<div class="stats">${sum.map(([l,x])=>`<div class="stat"><b>${x}</b>${l}</div>`).join("")}</div>`:`<p class="muted">Aucun pointage cette semaine.</p>`}
    ${al.length?`<h3>Alertes</h3><ul class="alist">${al.map(a=>`<li class="${a.lvl}">${a.day?`<b>${shortDay(a.day)}</b> : `:""}${esc(a.msg)}</li>`).join("")}</ul>`:""}
    <h3>Pointages</h3>${days||`<p class="muted">Aucun pointage.</p>`}
    <div class="panel" style="margin-top:12px"><b>Ajouter un pointage oublié</b>
     <div class="grid-form" style="margin-top:10px"><label class="f">Jour<input id="ad_day" type="date" value="${defDay}"></label><label class="f">Heure<input id="ad_time" type="time"></label>
     <label class="f">Type<select id="ad_t">${Object.entries(T).filter(([k])=>k!=="abs"&&(e.regime==="forfait"?DECL(k):!DECL(k))).map(([k,l])=>`<option value="${k}">${l}</option>`).join("")}</select></label><label class="f">Motif (obligatoire)<input id="ad_m" type="text" placeholder="Ex. oubli signalé par le salarié"></label></div>
     <p style="margin-top:12px"><button class="btn primary" data-a="addPunch">Ajouter le pointage</button></p></div>
    <div class="panel" style="margin-top:12px"><b>Justifier une absence</b>
     <div class="grid-form" style="margin-top:10px"><label class="f">Jour<input id="ab_day" type="date" value="${miss[0]||defDay}"></label>
     <label class="f">Motif<select id="ab_c">${ABS_LIST.map(([k,l])=>`<option value="${k}">${l}</option>`).join("")}</select></label><label class="f">Commentaire<input id="ab_m" type="text" placeholder="Facultatif"></label><label class="f">Nombre d’heures<input id="ab_h" type="number" min="0" max="24" step="0.25" placeholder="Journée entière"><span class="h">Pour une absence partielle, un retard ou des heures de délégation</span></label>
     ${S.assets?`<label class="f">Justificatif (photo ou PDF)<input id="ab_f" type="file" accept="image/*,application/pdf,text/plain"><span class="h">${S.absFile?"Fichier choisi : "+esc(S.absFile.name):"20 Mo maximum"}</span></label>`:`<p class="small muted" style="align-self:end">Le dépôt de justificatif n’est pas ouvert à votre compte : les RH peuvent l’ajouter.</p>`}</div>
     <p style="margin-top:12px"><button class="btn primary" data-a="absAdd">Enregistrer l’absence</button></p></div>
    <h3>Validation de la semaine</h3>
    ${v?`<p><span class="chip ok">Validée</span> le ${new Date(v.at).toLocaleString("fr-FR",{dateStyle:"short",timeStyle:"short"})} par ${uname(v.by)}${v.comment?` : ${esc(v.comment)}`:""}</p>${modifiedAfter(e.id,ws,v.at)?`<div class="notice warn">Des pointages ont été modifiés après la validation. Revalidez la semaine.</div>`:""}`:""}
    <div class="row-flex"><input id="val_c" type="text" placeholder="Commentaire (facultatif)" style="flex:1;min-width:220px"><button class="btn primary" data-a="validate">${v?"Revalider":"Valider la semaine"}</button>${v?`<button class="btn" data-a="unvalidate">Retirer la validation</button>`:""}</div>
    ${al.some(a=>a.lvl==="crit")?`<p class="small muted" style="margin-top:8px">La validation reste possible avec des alertes : indiquez en commentaire comment la situation a été traitée.</p>`:""}
    ${logs.length?`<h3>Journal des corrections</h3><ul class="small">${logs.slice(0,40).map(l=>`<li>${new Date(l.at).toLocaleString("fr-FR",{dateStyle:"short",timeStyle:"short"})} : ${esc(l.action)} ${esc(l.detail)} par ${uname(l.by)}${l.motif?`, motif : ${esc(l.motif)}`:""}</li>`).join("")}</ul>`:""}
   </div>`;
}
