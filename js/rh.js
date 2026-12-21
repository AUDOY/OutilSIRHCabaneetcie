"use strict";
// Onglets Ressources humaines : heures, comptes, salariés, intégration, historique, responsables, règles, export de paie, cumuls.
/* ---------- Vue RH ---------- */
function viewRH(){
  const tabs=[["comptes","Comptes"],["stats","Statistiques"],["salaries","Salariés"],["heures","Heures"],["absences","Absences"],["import","Intégration"],["historique","Historique des équipes"],["responsables","Responsables"],["parametres","Règles"],["export","Export paie"],["compteurs","Cumuls de la période"]];tabs.sort((a,b)=>a[1].localeCompare(b[1],"fr",{sensitivity:"base"}));
  let body="";if(S.rhTab==="tableau")return `<h1>Ressources humaines</h1><div class="tabs" role="tablist">${tabs.map(([k,l])=>`<button role="tab" aria-selected="${S.rhTab===k}" data-a="rhtab" data-t="${k}">${l}</button>`).join("")}</div>`+rhTableau();
  if(S.rhTab==="comptes")body=rhComptes();else if(S.rhTab==="salaries")body=rhSalaries();else if(S.rhTab==="heures")body=rhHours();else if(S.rhTab==="stats")body=rhStats();else if(S.rhTab==="absences")body=rhAbsences();else if(S.rhTab==="import")body=rhImport();else if(S.rhTab==="historique")body=rhHisto();else if(S.rhTab==="responsables")body=rhResp();else if(S.rhTab==="parametres")body=rhParams();else if(S.rhTab==="export")body=rhExport();else body=rhPeriod();
  return `<h1>Ressources humaines</h1>${typeof majBanner==="function"?majBanner():""}${S.rhTab==="salaries"||S.rhTab==="compteurs"||S.rhTab==="absences"?`<div style="margin:8px 0">${sortCtl()}</div>`:""}<div class="tabs" role="tablist">${tabs.map(([k,l])=>`<button role="tab" aria-selected="${S.rhTab===k}" data-a="rhtab" data-t="${k}">${l}</button>`).join("")}</div>${body}`;
}
function rhHours(){
  const st=S.settings,P=S.hrs||{},ws=weekStart(new Date()),from=P.from||dKey(ws),to=P.to||dKey(addDays(ws,6)),teams=teamsList();let tbl="";
  if(P.rows){
    let rows=P.rows.slice().sort((a,b)=>cmpEmp(a.e,b.e)||(a.k<b.k?-1:a.k>b.k?1:0));if(S.hTeam)rows=rows.filter(r=>r.e.equipe===S.hTeam);
    if(S.hq){const q=S.hq.toLowerCase();rows=rows.filter(r=>(empName(r.e)+" "+(r.e.matricule||"")).toLowerCase().includes(q));}
    const hasHC=rows.some(r=>r.hc10||r.hc25);
    const cols=[["hn","Normales"],["hs25","HS 125 %"],["hs50","HS 150 %"],...(hasHC?[["hc10","HC +10 %"],["hc25","HC +25 %"]]:[]),["night","Nuit +"+st.tauxNuit+" %"],["dimfer","Dim. et fériés +"+st.tauxDimFer+" %"],["mai1","1er mai"]];
    S.hrsView={rows,cols};
    const v=x=>x?fmtShort(x):"",z=()=>{const o={work:0,pause:0};cols.forEach(([c])=>o[c]=0);return o;};
    let html="",cur=null,sub=null;const tot=z();
    const line=(label,o,cls)=>`<tr class="${cls}"><td colspan="3">${label}</td><td class="c">${v(o.pause)}</td><td class="c">${v(o.work)}</td>${cols.map(([c])=>`<td class="c">${v(o[c])}</td>`).join("")}</tr>`;
    for(const r of rows){
      if(cur!==r.e){if(sub)html+=line("Total "+esc(empName(cur)),sub,"subtot");cur=r.e;sub=z();}
      for(const o of [sub,tot]){o.work+=r.work;o.pause+=r.pause;cols.forEach(([c])=>o[c]+=r[c]);}
      html+=`<tr><td>${shortDay(r.k)}${ferie(r.k)?` <span class="chip warn">${esc(ferie(r.k))}</span>`:""}</td><td class="name"><b>${esc(dispName(r.e))}</b><span>${esc(r.e.equipe||"")}</span></td>
        <td>${hhmm(r.first)} – ${r.live?"en cours":hhmm(r.last)}${r.counted?` <span class="small muted">(compté dès ${hhmm(r.counted)})</span>`:""}${r.open?` <span class="chip crit">sortie manquante</span>`:""}</td><td class="c">${v(r.pause)}</td><td class="c"><b>${v(r.work)}</b></td>${cols.map(([c])=>`<td class="c">${v(r[c])}</td>`).join("")}</tr>`;}
    if(sub)html+=line("Total "+esc(empName(cur)),sub,"subtot");
    tbl=rows.length?`<div class="tablewrap" style="margin-top:14px"><table class="wide"><thead><tr><th>Jour</th><th>Salarié</th><th>Horaires</th><th class="c">Pauses</th><th class="c">Travaillé</th>${cols.map(([,l])=>`<th class="c">${l}</th>`).join("")}</tr></thead><tbody>${html}${line("Total de la sélection",tot,"subtot grand")}</tbody></table></div>
      <p style="margin-top:12px"><button class="btn" data-a="hoursCsv">Télécharger en CSV</button></p>`:`<p class="muted" style="margin-top:14px">Aucune heure pointée sur cette période pour cette sélection.</p>`;
  }
  return `<div class="panel"><p>Heures pointées par salarié et par jour de travail. Les seuils s’appliquent à la semaine civile : heures normales jusqu’à ${st.seuilHN} h, heures supplémentaires à 125 % jusqu’à ${st.seuilHS50} h, à 150 % au-delà. Les heures sont affectées aux jours dans l’ordre de la semaine.</p>
   <div class="toolbar"><label class="f">Du<input id="h_from" type="date" value="${from}"></label><label class="f">Au<input id="h_to" type="date" value="${to}"></label><button class="btn primary" data-a="hoursGo" style="align-self:flex-end">Afficher les heures</button>
   <label class="f">Équipe<select id="h_team"><option value="">Toutes les équipes</option>${teams.map(t=>`<option ${S.hTeam===t?"selected":""}>${esc(t)}</option>`).join("")}</select></label>
   <label class="f">Rechercher<input id="h_q" type="search" placeholder="Nom ou matricule" value="${esc(S.hq||"")}"></label>${sortCtl()}</div>
   ${P.msg?`<p class="muted">${esc(P.msg)}</p>`:""}
   ${ficheCtl()}
   <p class="small muted">Forfaits jours exclus. Temps partiels : heures complémentaires au-delà du contrat (+10 % jusqu’à 10 % du contrat, +25 % au-delà). Un dimanche férié est compté une seule fois ; le 1er mai est isolé. Les majorations de nuit et de dimanche s’ajoutent aux heures normales ou supplémentaires.</p></div>${tbl}`;
}
async function loadMembers(){S.membersLoaded=true;const {data}=await SB.client.from("members").select("user_id,email,name,level").order("name");S.members=data||[];renderAll();}
function rhComptes(){if(!S.membersLoaded)loadMembers();const L=S.members||[];
  return `<div class="notice">Espace salariés sur téléphone : <b>${esc(location.origin+location.pathname.replace(/[^/]*$/,""))}salarie.html</b>. Chaque salarié s’y connecte avec son matricule et sa date de naissance, sans compte à créer.</div><p class="muted">Chaque personne se connecte avec son propre compte. Créez d’abord le compte dans Supabase (Authentication &gt; Users &gt; Add user), puis donnez-lui ici un niveau d’accès.</p>
   <div class="tablewrap" style="margin:12px 0 18px"><table><thead><tr><th>Nom</th><th>Adresse e-mail</th><th>Accès</th><th></th></tr></thead><tbody>
   ${L.length?L.map(m=>`<tr><td>${esc(m.name||"–")}</td><td>${esc(m.email)}</td><td><select id="lvl_${esc(m.user_id)}" ${m.user_id===S.uid?"disabled":""}>${Object.entries(LEVELS).map(([k,l])=>`<option value="${k}" ${m.level===k?"selected":""}>${l}</option>`).join("")}</select></td>
     <td>${m.user_id===S.uid?`<span class="small muted">vous</span>`:`<button class="btn link" data-a="memberDel" data-id="${esc(m.user_id)}">Retirer</button>`}</td></tr>`).join(""):`<tr><td colspan="4" class="muted" style="padding:20px">Chargement…</td></tr>`}</tbody></table></div>
   <div class="panel"><b>Donner accès à un compte</b><div class="grid-form" style="margin-top:10px">
    <label class="f">Adresse e-mail du compte<input id="cm_email" type="email"></label><label class="f">Nom affiché<input id="cm_name" type="text" placeholder="Ex. Tablette accueil, Julie Martin"></label>
    <label class="f">Accès<select id="cm_lvl"><option value="interact">Saisie</option><option value="admin">RH</option><option value="read">Lecture</option></select></label></div>
    <p style="margin-top:12px"><button class="btn primary" data-a="memberAdd">Enregistrer l’accès</button></p>
    <p class="small muted">RH : tout l’outil. Saisie : pointer, corriger et valider les pointages, faire les plannings (tablette, chefs d’équipe, forfaits jours). Lecture : consultation seule.</p></div>`;}
function rhSalaries(){
  const emps=[...S.employees.values()].sort(cmpEmp);
  return `<div class="row-flex" style="margin-bottom:14px"><button class="btn primary" data-a="empNew">Ajouter un salarié</button><span class="muted">${emps.filter(e=>e.actif!==false).length} actifs, ${emps.filter(e=>e.actif===false).length} sortis</span></div>
   <div class="tablewrap"><table><thead><tr><th>Matricule</th><th>Salarié</th><th>Équipe</th><th>Régime</th><th>Entrée</th><th>Statut</th><th></th></tr></thead><tbody>
   ${emps.length?emps.map(e=>`<tr><td>${esc(e.matricule)}</td><td>${esc(dispName(e))}${ageAt(e.naissance,Date.now())<18?` <span class="chip warn">mineur</span>`:""}</td><td>${esc(e.equipe)}</td><td>${esc(REG[e.regime]||"")}${e.regime==="partiel"?` ${esc(e.heuresContrat)} h`:""}</td><td>${frDate(e.entree)}</td>
     <td>${e.actif===false?`<span class="chip">Sorti${e.sortie?" le "+frDate(e.sortie):""}</span>`:`<span class="chip ok">Actif</span>`}</td>
     <td class="row-flex"><button class="btn link" data-a="empEdit" data-id="${esc(e.id)}">Modifier</button><button class="btn link" data-a="dosOpen" data-id="${esc(e.id)}">Dossier</button><button class="btn link" data-a="empToggle" data-id="${esc(e.id)}">${e.actif===false?"Réactiver":"Marquer sorti"}</button></td></tr>`).join(""):`<tr><td colspan="7" class="muted" style="padding:24px">Aucun salarié. Ajoutez-les un par un ou collez votre liste dans l’onglet Import.</td></tr>`}
   </tbody></table></div>`;
}
function empForm(e){
  e=e||{regime:"annualise"};const teams=teamsList();
  return `<div class="dlg-head"><h2>${e.id?"Modifier le salarié":"Ajouter un salarié"}</h2><span class="spacer"></span><button class="btn" data-a="close">Fermer</button></div><div class="dlg-body">
   <div class="grid-form"><label class="f">Matricule<input id="f_mat" type="text" value="${esc(e.matricule||"")}"></label><label class="f">Nom<input id="f_nom" type="text" value="${esc(e.nom||"")}"></label><label class="f">Prénom<input id="f_pre" type="text" value="${esc(e.prenom||"")}"></label>
   <label class="f">Équipe<input id="f_eq" type="text" list="eqlist" value="${esc(e.equipe||"")}"><datalist id="eqlist">${teams.map(t=>`<option value="${esc(t)}">`).join("")}</datalist></label>
   <label class="f">Régime<select id="f_reg">${Object.entries(REG).map(([k,l])=>`<option value="${k}" ${e.regime===k?"selected":""}>${l}</option>`).join("")}</select></label>
   <label class="f">Heures hebdo du contrat<input id="f_hc" type="number" min="0" max="34" step="0.5" value="${esc(e.heuresContrat||"")}"><span class="h">Temps partiel uniquement</span></label>
   <label class="f">Date de naissance<input id="f_nai" type="date" value="${esc(e.naissance||"")}"><span class="h">Sert à appliquer les règles des mineurs</span></label>
   <label class="f">Date d’entrée<input id="f_ent" type="date" value="${esc(e.entree||"")}"><span class="h">Sert au prorata du forfait jours</span></label>
   <label class="f">Jours du forfait<input id="f_jf" type="number" min="1" max="235" value="${esc(e.joursForfait||"")}"><span class="h">Forfait jours, vide = ${S.settings.joursForfait} j</span></label></div>
   <label class="row-flex" style="margin-top:14px"><input id="f_fer" type="checkbox" ${e.feries?"checked":""}> Travaille les jours fériés</label>
   <div class="grid-form" style="margin-top:14px"><label class="f">Compte de connexion pour déclarer depuis son poste<input id="f_us" type="search" placeholder="Nom ou adresse e-mail" autocomplete="off"><span class="h">Forfait jours uniquement</span></label></div>
   ${S.fhits&&S.fhits.length?`<div class="hits">${S.fhits.map(h=>`<button data-a="fPick" data-id="${esc(h.id)}">${esc(h.name)}</button>`).join("")}</div>`:""}
   <p class="small" style="margin-top:6px">${S.formUid?`Compte associé : <b>${uname(S.formUid,"compte associé")}</b> <button class="btn link" data-a="fUnpick">Retirer</button>`:`<span class="muted">Aucun compte associé</span>`}</p>
   <p style="margin-top:16px" class="row-flex"><button class="btn primary" data-a="empSave" data-id="${esc(e.id||"")}">${e.id?"Enregistrer":"Ajouter et créer le code"}</button></p></div>`;
}
function codeDlg(list){
  return `<div class="dlg-head"><h2>${list.length>1?"Codes personnels créés":"Code personnel"}</h2><span class="spacer"></span><button class="btn" data-a="close">Fermer</button></div><div class="dlg-body">
   <div class="notice warn">Ces codes ne seront plus affichés. Remettez-les en main propre ou téléchargez la liste maintenant.</div>
   ${list.length===1?`<p>${esc(list[0].name)}</p><div class="code-show">${list[0].code}</div>`:`<div class="tablewrap"><table><thead><tr><th>Matricule</th><th>Salarié</th><th>Code</th></tr></thead><tbody>${list.map(x=>`<tr><td>${esc(x.mat)}</td><td>${esc(x.name)}</td><td><b>${x.code}</b></td></tr>`).join("")}</tbody></table></div>`}
   <p style="margin-top:14px"><button class="btn" data-a="codesCsv">Télécharger la liste des codes</button></p></div>`;
}
function rhImport(){
  const X=S.imx||{};const wNow=isoWeekNo(new Date());
  return `${typeof bulPanel==="function"?bulPanel():""}<div class="panel" style="margin-bottom:16px"><h3 style="margin-top:0">Sauvegarde</h3>
   <p class="small muted">Télécharge toutes les données de l’outil dans un fichier (salariés, plannings, pointages, validations, demandes, historique des équipes, droits des chefs, réglages${typeof SB!=="undefined"?", dossiers salariés":""}). Rangez-le dans un dossier sécurisé (SharePoint RH) : il contient des données personnelles. Les fichiers joints (justificatifs, documents) n’y sont pas inclus.</p>
   <p style="margin:0"><button class="btn primary" data-a="backupGo">Exporter une sauvegarde</button>${S.bakMsg?` <span class="small">${esc(S.bakMsg)}</span>`:""}</p></div>
   <div class="panel"><h3 style="margin-top:0">Répartition des équipes et planning global (Excel)</h3>
   <p class="small muted">Met à jour, semaine par semaine, l’équipe, le poste et la présence de chaque salarié (historique), et crée les plannings à partir des horaires planifiés du planning global (cueille 1 à 8, référents, compost, nettoyage). Pour les personnes du nettoyage nommées dans le planning global, un jour sans horaire devient une récupération travail de nuit de 2 h, à ajuster ensuite (20 % du temps travaillé de la semaine). À refaire chaque semaine avec vos fichiers à jour.</p>
   <div class="grid-form">
    <label class="f">Répartition des équipes (.xlsx, onglet « Répartition »)<input id="imx_rep" type="file" accept=".xlsx,.xlsm,.xls"></label>
    <label class="f">Planning global (.xlsx, onglet « Global »)<input id="imx_plan" type="file" accept=".xlsx,.xlsm,.xls"></label>
    <label class="f">À partir de la semaine<input id="imx_from" type="number" min="1" max="53" value="${esc(X.from||45)}"></label>
    <label class="f">Jusqu’à la semaine<input id="imx_to" type="number" min="1" max="53" value="${esc(X.to||wNow)}"></label>
    <label class="f">Année de départ<input id="imx_year" type="number" min="2024" max="2030" value="${esc(X.year||2026)}"></label></div>
   <label class="row-flex" style="margin-top:10px"><input id="imx_cur" type="checkbox" ${X.cur===false?"":"checked"}> Mettre à jour l’équipe actuelle des salariés (semaine la plus récente importée)</label>
   <label class="row-flex"><input id="imx_over" type="checkbox" ${X.over===false?"":"checked"}> Remplacer les horaires déjà saisis pour ces salariés et ces semaines</label>
   <p style="margin-top:12px"><button class="btn" data-a="imxRead">Lire les fichiers</button> ${X.res?`<button class="btn primary" data-a="imxGo">Importer</button>`:""}</p>
   ${X.msg?`<p class="small">${X.msg}</p>`:""}
   ${X.res?imxSummary(X.res):""}</div>
   <div class="panel" style="margin-top:16px"><p>Collez votre liste, une ligne par salarié, champs séparés par un point-virgule ou une tabulation (copier-coller depuis Excel fonctionne) :</p>
   <p class="small"><code>matricule ; nom ; prénom ; équipe ; régime ; heures contrat ; date de naissance ; date d’entrée</code></p>
   <p class="small muted">Régime : annualisé, temps partiel ou forfait. Dates au format JJ/MM/AAAA. Un matricule déjà connu met à jour la fiche sans changer son code.</p>
   <textarea id="imp" placeholder="1024;MARTIN;Julie;Équipe 1;annualisé;;12/03/1990;01/09/2023"></textarea>
   <p style="margin-top:12px"><button class="btn primary" data-a="importGo">Importer et créer les codes</button></p></div>
   <div class="panel" style="margin-top:16px"><p><b>Droits à congés payés</b> au début de la période en cours (${frDate(dKey(cpBounds(0).start))}), un salarié par ligne :</p>
   <p class="small"><code>matricule ; droits en jours</code></p><p class="small muted">Reprenez le solde à prendre indiqué par votre logiciel de paie. Décompte en jours ${S.settings.cpMode==="ouvres"?"ouvrés":"ouvrables"} (réglable dans Règles).</p>
   <textarea id="impcp" placeholder="00123;30&#10;00456;12,5"></textarea>
   <p style="margin-top:12px"><button class="btn primary" data-a="importCp">Enregistrer les droits</button></p></div>
   <div class="panel" style="margin-top:16px"><p><b>Sorties de salariés</b>, une ligne par salarié :</p><p class="small"><code>matricule ; date de sortie (JJ/MM/AAAA)</code></p>
   <p class="small muted">Les fiches passent en « Sorti » : elles ne figurent plus sur la tablette ni dans les plannings, mais leurs pointages restent consultables. Les entrées se font avec l’import des salariés ci-dessus.</p>
   <textarea id="impout" placeholder="00123;30/11/2026"></textarea><p style="margin-top:12px"><button class="btn primary" data-a="importOut">Enregistrer les sorties</button></p></div>`;
}
function imxSummary(R){const wk=Object.keys(R.weeks).sort();
  return `<div class="tablewrap" style="margin-top:10px"><table><thead><tr><th>Semaine</th><th class="c">Salariés trouvés</th><th class="c">Présents</th><th class="c">Absents</th><th class="c">Cases de planning</th></tr></thead><tbody>
   ${wk.map(k=>{const W=R.weeks[k];return `<tr><td>S${W.n} · ${esc(frDate(k))}</td><td class="c">${Object.keys(W.rows).length}</td><td class="c">${W.pres}</td><td class="c">${W.abs}</td><td class="c">${W.cells}</td></tr>`;}).join("")}</tbody></table></div>
   ${R.unknown.length?`<p class="small" style="margin-top:8px"><b>${R.unknown.length} ligne(s) sans salarié correspondant</b> (matricule ou nom introuvable) : ${esc(R.unknown.slice(0,15).join(", "))}${R.unknown.length>15?"…":""}</p>`:""}
   ${R.noSched.length?`<p class="small muted">Équipes sans horaires dans le planning global (pas de cases créées) : ${esc(R.noSched.join(", "))}</p>`:""}
   ${R.teamChg?`<p class="small">Équipe actuelle modifiée pour ${R.teamChg} salarié(s) (semaine ${R.lastN}).</p>`:""}
   <p class="small muted">Les absences (maladie, CP…) sont enregistrées dans l’historique mais ne créent pas de case d’absence dans le planning, pour ne pas fausser les compteurs de congés.</p>`;}
function loadXLSX(){if(window.XLSX)return Promise.resolve(window.XLSX);return new Promise((res,rej)=>{const sc=document.createElement("script");sc.src="https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";sc.onload=()=>res(window.XLSX);sc.onerror=()=>rej(new Error("Bibliothèque Excel indisponible"));document.head.appendChild(sc);});}
function xNorm(x){return String(x==null?"":x).normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/\s+/g," ").trim();}
function xTime(v){if(v==null||v==="")return null;if(typeof v==="number"){const m=Math.round((v%1)*1440)%1440;return pad(Math.floor(m/60))+":"+pad(m%60);}const t=String(v).trim().match(/^(\d{1,2})[:hH](\d{2})/);return t?pad(+t[1])+":"+t[2]:null;}
function xDate(v){if(typeof v==="number"&&v>30000)return dKey(new Date(1899,11,30+Math.floor(v)));if(v instanceof Date)return dKey(v);return null;}
async function imxParse(){const X=S.imx;const XL=await loadXLSX();const R={weeks:{},unknown:[],noSched:[],sched:{},people:{}};
  const from=+X.from,to=+X.to,y0=+X.year;
  const weekKeyOf=n=>{const yr=(to<from&&n<from)?y0+1:y0;return dKey(isoMonday(yr,n));};
  const inRange=n=>from<=to?(n>=from&&n<=to):(n>=from||n<=to);
  const emps=[...S.employees.values()],byMat=new Map(),byName=new Map();
  for(const e of emps){if(e.matricule&&/^\d+$/.test(String(e.matricule).trim()))byMat.set(String(e.matricule).trim().padStart(5,"0"),e);byName.set(xNorm(e.nom+" "+e.prenom),e);}
  const teams=teamsList(),teamMap=new Map(teams.map(t=>[xNorm(t),t]));const canonT=t=>{const k=xNorm(t);return teamMap.get(k)||String(t||"").trim();};
  if(X.repFile){const wb=XL.read(await X.repFile.arrayBuffer(),{type:"array"});const ws=wb.Sheets["Répartition"]||wb.Sheets[wb.SheetNames.find(n=>/^r.partition$/i.test(n))];if(!ws)throw new Error("Onglet « Répartition » introuvable dans le fichier de répartition.");
    const rows=XL.utils.sheet_to_json(ws,{header:1,raw:true,defval:null});const hi=rows.findIndex(r=>r&&xNorm(r[0])==="semaines");if(hi<0)throw new Error("Ligne d’en-tête « Semaines » introuvable.");
    const H=rows[hi].map(xNorm),col=re=>H.findIndex(h=>re.test(h));const cW=0,cM=col(/^matricule/),cP=col(/^prenom/),cN=col(/^nom/),cPr=col(/^present/),cE=col(/^equipe$/),cPo=col(/^poste$/),cR=col(/^remarque/);
    for(const r of rows.slice(hi+1)){if(!r)continue;const n=+r[cW];if(!n||!inRange(n))continue;const wk=weekKeyOf(n);
      const mat=r[cM]!=null&&String(r[cM]).replace(/\D/g,"")!==""&&+String(r[cM]).replace(/\D/g,"")>0?String(r[cM]).replace(/\D/g,"").padStart(5,"0"):"";
      const e=(mat&&byMat.get(mat))||byName.get(xNorm((r[cN]||"")+" "+(r[cP]||"")));
      if(!e){const lab=((r[cN]||"")+" "+(r[cP]||"")).trim()||"?";if(lab!=="?"&&!R.unknown.includes(lab))R.unknown.push(lab);continue;}
      const W=R.weeks[wk]=R.weeks[wk]||{n,rows:{},pres:0,abs:0,cells:0};const pres=String(r[cPr]||"Présent").trim();
      W.rows[e.id]={eq:canonT(r[cE]||""),poste:String(r[cPo]||"").trim(),pres,rem:r[cR]==null?"":(r[cR] instanceof Date?frDate(dKey(r[cR])):String(typeof r[cR]==="number"&&r[cR]>30000?frDate(xDate(r[cR])):r[cR]).trim())};
      if(/absent/i.test(pres))W.abs++;else W.pres++;}}
  if(X.planFile){const wb=XL.read(await X.planFile.arrayBuffer(),{type:"array"});const ws=wb.Sheets["Global"];if(!ws)throw new Error("Onglet « Global » introuvable dans le planning global.");
    const rows=XL.utils.sheet_to_json(ws,{header:1,raw:true,defval:null});const dates=(rows[1]||[]).map(xDate);
    const set=(team,k,s,e)=>{if(!s||!e)return;(R.sched[team]=R.sched[team]||{})[k]={s,e};};
    const lab=(r,i)=>xNorm(rows[r]&&rows[r][i]);
    for(let r=0;r<rows.length;r++){const b=lab(r,1),c=lab(r,2);let m;
      if((m=b.match(/^cueille\/condi - (\d)/))){for(let j=3;j<dates.length;j++)if(dates[j])set("Cueille "+m[1],dates[j],xTime(rows[r][j]),xTime((rows[r+1]||[])[j]));}
      else if(b==="compost"){for(let j=3;j<dates.length;j++)if(dates[j])set("Compost",dates[j],xTime(rows[r][j]),xTime((rows[r+1]||[])[j]));}
      else if(b==="ecole"){for(let j=3;j<dates.length;j++)if(dates[j])set("Ecole",dates[j],xTime(rows[r][j]),xTime((rows[r+1]||[])[j]));}
      else if(b==="referents"){for(const off of [0,4])for(let j=3;j<dates.length;j++){if(!dates[j])continue;const ref=String(((rows[r+off+3]||[])[j])||"").match(/REF\s*(\d)/i);if(ref)set("Référent "+ref[1],dates[j],xTime((rows[r+off]||[])[j]),xTime((rows[r+off+1]||[])[j]));}}
      else if(b&&/^debut/.test(c)&&r>0&&rows.slice(Math.max(0,r-12),r).some(x=>x&&xNorm(x[1])==="nettoyage")){for(let j=3;j<dates.length;j++)if(dates[j]){const s=xTime(rows[r][j]),e=xTime((rows[r+1]||[])[j]);if(s&&e)(R.people[b]=R.people[b]||{})[dates[j]]={s,e};}}}}
  // cells
  const BR=[{n:"Pause 15'",d:15,t:"fl"},{n:"Pause repas",d:30,t:"fl"}],noS=new Set();R.cells=[];
  for(const [wk,W] of Object.entries(R.weeks)){const ws=parseDay(wk);
    for(const [id,a] of Object.entries(W.rows)){if(/absent/i.test(a.pres))continue;const e=S.employees.get(id);if(!e||e.regime==="forfait")continue;
      const pers=/nettoyage/i.test(a.eq)&&R.people[xNorm(e.prenom)]?R.people[xNorm(e.prenom)]:null,sc=pers||R.sched[a.eq];
      if(!sc){if(a.eq&&X.planFile)noS.add(a.eq);continue;}
      for(let d=0;d<7;d++){const k=dKey(addDays(ws,d)),x=sc[k];let v;
        if(x){const t=tpls().find(t=>t.s===x.s&&t.e===x.e&&+t.p===45);v=t?{t:"w",c:t.c,s:x.s,e:x.e,p:+t.p,br:t.br||BR}:{t:"w",c:"",s:x.s,e:x.e,p:45,br:BR};}else v=pers?{t:"a",cat:"recup_nuit",h:2}:{t:"r"};
        R.cells.push({e,k,v});W.cells++;}}}
  R.noSched=[...noS].sort();
  const wks=Object.keys(R.weeks).sort(),today=dKey(weekStart(new Date()));const last=[...wks].reverse().find(k=>k<=today)||wks[wks.length-1];
  R.last=last;R.lastN=last?R.weeks[last].n:"";return R;}
function rhHisto(){ensureAffSub();const A=[...(S.affs||new Map()).entries()].sort((a,b)=>a[0]<b[0]?-1:1);
  if(!A.length)return `<div class="panel"><p class="muted">Aucun historique pour l’instant. Importez votre fichier de répartition des équipes dans l’onglet « Intégration ».</p></div>`;
  const keys=A.map(([k])=>k),from=S.hFrom&&keys.includes(S.hFrom)?S.hFrom:keys[Math.max(0,keys.length-8)],to=S.hTo&&keys.includes(S.hTo)?S.hTo:keys[keys.length-1];
  const W=A.filter(([k])=>k>=from&&k<=to),T=msSel("hT"),q=xNorm(S.hQ||""),mode=S.hMode||"pers";
  const wkLab=([k,a])=>`S${a.n||isoWeekNo(parseDay(k))}`;
  S.plansX=S.plansX||new Map();if(!S.hPlansFor||S.hPlansFor!==from+to){S.hPlansFor=from+to;loadPlans(parseDay(from),addDays(parseDay(to),6)).then(()=>renderAll()).catch(()=>{});}
  const hrs=(e,k)=>{let m=0,any=false;for(let d=0;d<7;d++){const dk=dKey(addDays(parseDay(k),d)),v=planCell(e.id,dk)||planCell(e.id,dk,S.plansX);if(v&&v.t==="w"){m+=cellWork(v);any=true;}}return any?m:null;};
  const emps=[...S.employees.values()].filter(e=>W.some(([k,a])=>a.rows&&a.rows[e.id])).filter(e=>!q||xNorm(empName(e)+" "+(e.matricule||"")).includes(q)).filter(e=>!T.length||W.some(([k,a])=>a.rows[e.id]&&T.includes(a.rows[e.id].eq)));
  const absTag=p=>/absent/i.test(p||"")?`<span class="chip warn" title="${esc(p)}">${esc(p.replace(/^ABSENT\s*/i,"").toLowerCase()||"absent")}</span>`:"";
  const ctl=`<div class="row-flex" style="gap:12px;align-items:flex-end;margin-bottom:12px">
    <label class="f">Du<select id="h_from">${keys.map(k=>`<option value="${k}" ${k===from?"selected":""}>${wkLab([k,S.affs.get(k)])} · ${frDate(k)}</option>`).join("")}</select></label>
    <label class="f">Au<select id="h_to">${keys.map(k=>`<option value="${k}" ${k===to?"selected":""}>${wkLab([k,S.affs.get(k)])} · ${frDate(k)}</option>`).join("")}</select></label>
    <div class="f"><span>Équipes</span>${msel("hT",teamOpts(),"Toutes les équipes")}</div>
    <label class="f">Rechercher<input id="h_q" type="search" value="${esc(S.hQ||"")}" placeholder="Nom ou matricule"></label>
    <div class="seg" role="group" aria-label="Affichage"><button aria-pressed="${mode==="pers"}" data-a="hMode" data-v="pers">Par personne</button><button aria-pressed="${mode==="team"}" data-a="hMode" data-v="team">Par équipe</button></div>
    <button class="btn" data-a="hCsv">Exporter</button></div>`;
  if(mode==="pers"){
    return ctl+`<div class="tablewrap"><table class="htab"><thead><tr><th>Salarié</th>${W.map(w=>`<th class="c">${wkLab(w)}<br><span class="small muted">${frDate(w[0]).slice(0,5)}</span></th>`).join("")}</tr></thead><tbody>
     ${emps.sort(cmpEmp).map(e=>{let prev=null;return `<tr><td><b>${esc(dispName(e))}</b><br><span class="small muted">${esc(e.matricule||"")}</span></td>${W.map(([k,a])=>{const r=a.rows[e.id];if(!r){prev=null;return `<td class="c muted">–</td>`;}const chg=prev!==null&&prev!==r.eq;prev=r.eq;const h=hrs(e,k);
       return `<td class="c${chg?" hchg":""}" title="${esc([r.eq,r.poste,r.pres,r.rem].filter(Boolean).join(" · "))}"><b>${esc(r.eq||"?")}</b>${r.poste?`<br><span class="small muted">${esc(r.poste)}</span>`:""}${absTag(r.pres)?"<br>"+absTag(r.pres):""}${h!=null?`<br><span class="small">${fmtMin(h)}</span>`:""}</td>`;}).join("")}</tr>`;}).join("")}</tbody></table></div>
     <p class="small muted">Une case encadrée signale un changement d’équipe par rapport à la semaine précédente. Les heures sont celles du planning.</p>`;}
  const teamsIn=[...new Set(W.flatMap(([k,a])=>Object.values(a.rows||{}).map(r=>r.eq)))].filter(t=>t&&(!T.length||T.includes(t))).sort((a,b)=>a.localeCompare(b,"fr"));
  return ctl+teamsIn.map(t=>{const mem=emps.filter(e=>W.some(([k,a])=>a.rows[e.id]&&a.rows[e.id].eq===t)).sort(cmpEmp);
    const cnt=W.map(([k,a])=>{const rs=Object.entries(a.rows).filter(([id,r])=>r.eq===t);return {n:rs.length,ab:rs.filter(([id,r])=>/absent/i.test(r.pres)).length};});
    return `<details class="rotgrp"><summary><b>${esc(t)}</b> <span class="muted small">${cnt.map((c,i)=>wkLab(W[i])+" : "+c.n+(c.ab?" ("+c.ab+" abs.)":"")).join(" · ")}</span></summary>
     <div class="tablewrap" style="border:none"><table class="htab"><thead><tr><th>Salarié</th>${W.map(w=>`<th class="c">${wkLab(w)}</th>`).join("")}</tr></thead><tbody>
     ${mem.map(e=>`<tr><td>${esc(dispName(e))}</td>${W.map(([k,a])=>{const r=a.rows[e.id];if(!r)return `<td class="c muted">–</td>`;if(r.eq!==t)return `<td class="c small muted">${esc(r.eq)}</td>`;const h=hrs(e,k);return `<td class="c">${absTag(r.pres)||"✓"}${h!=null?`<br><span class="small">${fmtMin(h)}</span>`:""}</td>`;}).join("")}</tr>`).join("")}</tbody></table></div></details>`;}).join("");}
function rhResp(){
  const list=[...S.roles.entries()];const teams=teamsList();
  return `<p class="muted">Un responsable voit et valide les pointages des équipes qui lui sont attribuées. Il doit avoir l’accès « Saisie » (onglet Comptes). Les RH, avec l’accès « RH », voient toutes les équipes.</p>
   <div class="tablewrap" style="margin:12px 0 18px"><table><thead><tr><th>Responsable</th><th>Équipes</th><th></th></tr></thead><tbody>
   ${list.length?list.map(([id,r])=>`<tr><td>${uname(id,"Personne non identifiée")}</td><td>${esc((r.equipes||[]).join(", "))}</td><td><button class="btn link" data-a="roleDel" data-id="${esc(id)}">Retirer</button></td></tr>`).join(""):`<tr><td colspan="3" class="muted" style="padding:20px">Aucun responsable désigné.</td></tr>`}</tbody></table></div>
   <div class="panel"><b>Désigner un responsable</b>
    <div class="grid-form" style="margin-top:10px"><label class="f">Personne de l’organisation<input id="rsearch" type="search" placeholder="Nom ou adresse e-mail" autocomplete="off"></label></div>
    ${S.hits.length?`<div class="hits">${S.hits.map(h=>`<button data-a="pickUser" data-id="${esc(h.id)}">${esc(h.name)}</button>`).join("")}</div>`:""}
    ${S.pickUser?`<p style="margin-top:10px">Choisi : <b>${uname(S.pickUser)}</b></p><fieldset style="border:1px solid var(--line);border-radius:10px;padding:10px 14px"><legend class="small muted">Équipes</legend>${teams.length?teams.map((t,i)=>`<label class="row-flex" style="margin:4px 0"><input type="checkbox" id="rt_${i}" value="${esc(t)}" ${((S.roles.get(S.pickUser)||{}).equipes||[]).includes(t)?"checked":""}> ${esc(t)}</label>`).join(""):`<p class="muted small">Aucune équipe : ajoutez-les dans Règles ou sur les fiches salariés.</p>`}</fieldset>
    <p style="margin-top:12px"><button class="btn primary" data-a="roleSave">Enregistrer</button></p>`:""}</div>`;
}
const RULES=[
 {id:"affichage",t:"Affichage du planning",d:"Informations affichées sous l’horaire dans les cases du planning. Elles restent visibles au survol d’une case.",f:[
  ["affTemps","Temps travaillé de la journée","bool","",{src:"Ex. 06:00–13:45 · 7 h (pauses non payées déduites)"}],
  ["affNom","Nom du planning type","bool","",{src:"Ex. COMPOST : Vidage - Transfert - Remplissage"}],
  ["affPauses","Heures des pauses","bool","",{src:"Ex. P 08:00–10:00 · R 11:00–13:00"}],
  ["affLieu","Lieu","bool","",{src:"Lieu indiqué sur le planning type ou par « Modifier en masse »"}],
  ["lieux","Liste des lieux (un par ligne)","lines","",{src:"Proposés sur les plannings types et dans « Modifier en masse »"}]]},
 {id:"duree",t:"Durées maximales de travail",d:"Plafonds contrôlés au pointage et sur le planning. Au-delà, une alerte s’affiche.",f:[
  ["maxJour","Durée maximale par jour","num","h",{min:4,max:12,step:0.5,src:"C. rural L713-2 : 10 h"}],
  ["maxJourDerog","Maximum en surcroît d’activité","num","h",{min:8,max:12,step:0.5,src:"Accord 2025 : 12 h"}],
  ["derogAlerte","Dépassement des 10 h dans la limite dérogatoire","sel","",{opts:[["warn","Point à vérifier (orange)"],["crit","Alerte bloquante (rouge)"]]}],
  ["maxSemaine","Maximum absolu par semaine","num","h",{min:35,max:60,step:0.5,src:"C. rural L713-13 : 48 h"}],
  ["moyenne12","Moyenne maximale par semaine","num","h",{min:35,max:48,step:0.5,src:"Accord 2025 : 46 h"}],
  ["semMoyenne","… calculée sur","num","semaines",{min:4,max:16,step:1,src:"12 semaines consécutives"}]]},
 {id:"repos",t:"Repos et pauses",d:"Temps de repos minimum entre deux journées et dans la semaine.",f:[
  ["reposQuotidien","Repos quotidien minimum","num","h",{min:9,max:14,step:0.5,src:"C. trav. L3131-1 : 11 h"}],
  ["reposHebdo","Repos hebdomadaire consécutif","num","h",{min:24,max:72,step:1,src:"24 h + 11 h = 35 h"}],
  ["pauseApres","Pause obligatoire dès","num","h de travail",{min:4,max:8,step:0.5,src:"C. trav. L3121-16 : 6 h"}],
  ["pauseMin","Durée minimale de la pause","num","min",{min:15,max:120,step:5,src:"20 min"}],
  ["pauseAlerte","Pause pointée plus longue que prévu, hors de sa plage ou non pointée","sel","",{opts:[["warn","Point à vérifier (orange)"],["crit","Alerte (rouge)"],["off","Ne pas signaler"]],src:"Comparée aux pauses prévues au planning"}],
  ["pauseTol","Tolérance sur la durée et la plage des pauses","num","min",{min:0,max:30,step:1,src:"5 min"}],
  ["pauseDeduire","Retirer du temps travaillé une pause prévue non pointée (durée planifiée)","bool","",{src:"Pauses non payées. Une pause pointée est retirée pour sa durée réelle."}],
  ["maxConsec","Jours travaillés d’affilée maximum","num","jours",{min:3,max:6,step:1,src:"C. rural L714-1 : 6"}],
  ["maxDimConsec","Dimanches travaillés d’affilée maximum","num","dimanches",{min:1,max:6,step:1,src:"Accord : 1 dimanche de repos sur 4 = 3"}]]},
 {id:"heures",t:"Heures supplémentaires et majorations",d:"Décompte par semaine civile, utilisé pour les heures, les relevés et l’export paie.",f:[
  ["seuilHN","Heures normales jusqu’à","num","h par semaine",{min:20,max:39,step:0.5,src:"35 h"}],
  ["seuilHS50","Heures à 125 % jusqu’à","num","h par semaine",{min:36,max:48,step:0.5,src:"43 h, puis 150 %"}],
  ["contingent","Contingent annuel d’heures supplémentaires","num","h",{min:0,max:1000,step:10,src:"Accord 2025 : 400 h"}],
  ["tauxDimFer","Majoration dimanche et jours fériés (hors 1er mai)","num","%",{min:0,max:200,step:5,src:"50 %"}]]},
 {id:"nuit",t:"Travail de nuit",d:"Plage horaire de nuit et repérage des travailleurs de nuit.",f:[
  ["nuitDebut","Début de la plage de nuit","hour","",{src:"21 h"}],
  ["nuitFin","Fin de la plage de nuit","hour","",{src:"6 h"}],
  ["tauxNuit","Majoration des heures de nuit","num","%",{min:0,max:100,step:5,src:"20 %"}],
  ["nuitHeuresJour","Une nuit compte à partir de","num","h de nuit",{min:1,max:8,step:0.5,src:"3 h"}],
  ["nuitJoursSemaine","Signaler un travailleur de nuit dès","num","nuits par semaine",{min:1,max:7,step:1,src:"2 nuits"}]]},
 {id:"pointage",t:"Pointage et tolérances",d:"Comment les pointages sont décomptés et contrôlés.",f:[
  ["toleranceZero","Ne pas compter les minutes avant l’heure d’embauche prévue","bool","",{src:"Tolérance zéro"}],
  ["embaucheFenetreH","… si l’arrivée a lieu moins de","num","h avant le poste",{min:0.5,max:6,step:0.5,src:"Au-delà : changement d’horaire, rien n’est retranché"}],
  ["tolRetard","Alerte de retard à partir de","num","min",{min:0,max:60,step:1,src:"5 min"}],
  ["alerteRetard","Signaler les retards","bool","",{}],
  ["alerteDepart","Signaler les départs anticipés (même seuil)","bool","",{}],
  ["oubliSortieH","Sortie considérée comme oubliée après","num","h de présence",{min:8,max:24,step:1,src:"16 h"}],
  ["corrDelaiH","Signalement d’un oubli de pointage par le salarié jusqu’à","num","h après",{min:1,max:168,step:1,src:"24 h, depuis son téléphone"}]]},
 {id:"alertes",t:"Alertes de présence",d:"Surveillance des arrivées et des absences par rapport au planning et à l’équipe.",f:[
  ["alerteHorsPlan","Alerter quand un salarié pointe sans poste prévu","bool","",{src:"Message sur la tablette et alerte RH"}],
  ["alerteAbsence","Repérer les absences probables sans planning","bool","",{src:"Quand l’équipe travaille et pas le salarié"}],
  ["absRatio","… dès que cette part de l’équipe a pointé","num","%",{min:10,max:100,step:5,src:"50 %"}],
  ["prevenancePartiel","Délai de prévenance d’un changement de planning (temps partiel)","num","jours ouvrés",{min:0,max:15,step:1,src:"C. trav. L3123-11 : 7 jours"}]]},
 {id:"tablette",t:"Tablette de pointage",d:"Sécurité et confort de la borne partagée.",f:[
  ["kioskEssais","Codes faux avant blocage","num","essais",{min:3,max:10,step:1,src:"5"}],
  ["kioskBlocageS","Durée du blocage","num","secondes",{min:15,max:900,step:15,src:"60 s"}],
  ["kioskRetourS","Retour à l’écran du code après un pointage","num","secondes",{min:3,max:30,step:1,src:"7 s"}]]},
 {id:"conges",t:"Congés et demandes",d:"Décompte des congés payés et motifs ouverts aux demandes des salariés.",f:[
  ["cpMode","Décompte des congés payés","sel","",{opts:[["ouvrables","Jours ouvrables (2,5 j par mois)"],["ouvres","Jours ouvrés (2,08 j par mois)"],["calendaires","Jours calendaires (fériés exclus)"]],src:"C. trav. L3141-3"}],
  ["debutCP","Début de la période de congés","mmdd","",{src:"1er juin"}],
  ["motifsSalaries","Motifs proposés aux salariés (tablette et téléphone)","cats","",{}],
  ["justifRequis","Motifs pour lesquels un justificatif est obligatoire","cats","",{}]]},
 {id:"forfait",t:"Forfaits jours",d:"Règles propres aux salariés au forfait.",f:[
  ["joursForfait","Nombre de jours par défaut","num","jours",{min:100,max:235,step:1,src:"218 jours"}],
  ["maxConsecForfait","Jours travaillés d’affilée maximum","num","jours",{min:3,max:6,step:1,src:"5"}],
  ["maxDimMoisForfait","Dimanches travaillés par mois maximum","num","dimanches",{min:0,max:5,step:1,src:"2"}],
  ["debutPeriode","Début de période (contingent et quota de jours)","mmdd","",{src:"1er juin"}]]},
 {id:"equipes",t:"Équipes",d:"Liste des équipes proposées sur les fiches et dans les filtres.",f:[["equipes","Équipes, une par ligne","lines","",{}]]}
];
function ruleInput(k,type,unit,o,v){
  if(type==="bool")return `<label class="catl" style="font-size:15px;font-weight:600"><input id="p_${k}" type="checkbox" ${v!==false?"checked":""} style="width:22px;height:22px"> <span>${esc(o.label)}</span></label>`;
  if(type==="sel")return `<select id="p_${k}">${o.opts.map(([a,b])=>`<option value="${a}" ${String(v)===a?"selected":""}>${esc(b)}</option>`).join("")}</select>`;
  if(type==="hour")return `<select id="p_${k}">${[...Array(24)].map((_,h)=>`<option value="${h}" ${+v===h?"selected":""}>${h} h</option>`).join("")}</select>`;
  if(type==="mmdd"){const [m,d]=String(v||"06-01").split("-");return `<div class="row-flex"><select id="p_${k}_d" aria-label="Jour">${[...Array(31)].map((_,i)=>`<option ${+d===i+1?"selected":""}>${i+1}</option>`).join("")}</select><select id="p_${k}_m" aria-label="Mois">${MOIS.map((n,i)=>`<option value="${pad(i+1)}" ${+m===i+1?"selected":""}>${n}</option>`).join("")}</select></div>`;}
  if(type==="lines")return `<textarea id="p_${k}" style="min-height:160px">${esc((v||[]).join("\n"))}</textarea>`;
  if(type==="cats"){const sel=new Set(Array.isArray(v)?v:(DEF[k]||[]));return `<div class="catgrid">${ABS_LIST.filter(([c])=>c!=="repos").map(([c,l])=>`<label class="catl"><input type="checkbox" class="p_cat p_cat_${k}" value="${c}" ${sel.has(c)?"checked":""}> ${esc(l)}</label>`).join("")}</div>`;}
  return `<div class="row-flex" style="flex-wrap:nowrap"><input id="p_${k}" type="number" min="${o.min??""}" max="${o.max??""}" step="${o.step||1}" value="${esc(v)}" style="width:110px"><span class="muted small">${esc(unit)}</span></div>`;
}
function rhParams(){
  const RS=[...RULES].sort((a,b)=>a.t.localeCompare(b.t,"fr",{sensitivity:"base"})),s=S.settings,open=S.ruleOpen||RS[0].id;
  const nav=RS.map(r=>`<button aria-pressed="${open===r.id}" data-a="ruleTab" data-v="${r.id}">${esc(r.t)}</button>`).join("");
  const sec=RS.map(r=>`<section class="rulesec" ${open===r.id?"":"hidden"}><h3 style="margin-top:0">${esc(r.t)}</h3><p class="muted small">${esc(r.d)}</p>
    <div class="rulegrid">${r.f.map(([k,label,type,unit,o])=>{o={...o,label};const v=s[k]??DEF[k],dv=DEF[k],chg=JSON.stringify(v)!==JSON.stringify(dv);
      return `<div class="rule ${type==="cats"||type==="lines"?"wide":""}">${type==="bool"?"":`<label class="rl" for="p_${k}">${esc(label)}</label>`}${ruleInput(k,type,unit,o,v)}
        <span class="h">${o.src?"Repère : "+esc(o.src):""}${chg&&type!=="lines"?` <span class="chip warn" title="Valeur par défaut : ${esc(Array.isArray(dv)?dv.length+" motifs":type==="bool"?(dv?"activé":"désactivé"):dv)}">modifié</span>`:""}</span></div>`;}).join("")}</div>
    <p class="row-flex" style="margin-top:14px"><button class="btn primary" data-a="paramsSave">Enregistrer</button><button class="btn" data-a="ruleReset" data-v="${r.id}">Rétablir les valeurs par défaut de cette rubrique</button></p></section>`).join("");
  return `<p class="muted">Réglez ici le comportement de l’outil, rubrique par rubrique. Chaque réglage indique sa référence ou sa valeur habituelle ; la mention « modifié » signale un écart avec la valeur par défaut. Les règles des salariés mineurs (8 h par jour, 35 h par semaine, repos renforcés) restent fixes, car elles sont d’ordre public.</p>
   <div class="rulewrap"><nav class="rulenav" aria-label="Rubriques">${nav}</nav><div class="panel" style="flex:1;min-width:0">${sec}</div></div>`;
}

function rhExport(){
  const d=new Date();const pm=mKey(new Date(d.getFullYear(),d.getMonth()-1,1));
  return `<div class="panel"><p>Fichier mensuel pour la paie : heures travaillées, heures supplémentaires et complémentaires, nuit, dimanche, jours fériés, 1er mai, alertes et état de validation.</p>
   <p class="small muted">Les heures supplémentaires sont calculées par semaine civile puis affectées jour par jour, dans l’ordre de la semaine ; chaque jour est rattaché à son mois.</p>
   <div class="row-flex"><label class="f">Mois<input id="exm" type="month" value="${pm}"></label><button class="btn primary" data-a="exportGo" style="align-self:flex-end">Préparer le fichier</button></div>
   ${S.exportMsg?`<p class="muted" style="margin-top:10px">${esc(S.exportMsg)}</p>`:""}
   ${S.exportIssues?(()=>{const I=S.exportIssues;return `<div class="notice warn" style="margin-top:14px"><b>À vérifier avant l’export de ${esc(MOIS[+I.m.slice(5)-1])} ${I.m.slice(0,4)}</b> : ${I.issues.length} salarié${I.issues.length>1?"s":""} avec des pointages incomplets ou des alertes non traitées.</div>
     <div class="tablewrap"><table><thead><tr><th>Salarié</th><th>Équipe</th><th class="c">Pointages incomplets</th><th class="c">Alertes bloquantes</th><th class="c">Semaines non validées</th></tr></thead><tbody>${I.issues.map(x=>`<tr><td>${esc(dispName(x.e))}</td><td>${esc(x.e.equipe||"")}</td><td class="c">${x.op?`<span class="chip crit">${x.op}</span>`:"0"}</td><td class="c">${x.cr?`<span class="chip crit">${x.cr}</span>`:"0"}</td><td class="c">${x.nv||0}</td></tr>`).join("")}</tbody></table></div>
     <p class="row-flex" style="margin-top:10px"><button class="btn" data-a="goto" data-v="equipes">Corriger dans Équipes</button><button class="btn primary" data-a="exportForce">Exporter quand même</button></p>`;})():""}</div>${exportFmtHtml()}`;
}
function rhPeriod(){
  const P=S.period,st=S.settings;let tbl="";
  if(P&&P.rows){tbl=`<div class="tablewrap" style="margin-top:14px"><table><thead><tr><th>Salarié</th><th>Régime</th><th class="c">Heures travaillées</th><th class="c">HS 125 %</th><th class="c">HS 150 %</th><th class="c">Contingent utilisé</th><th class="c">HC</th><th class="c">Jours</th></tr></thead><tbody>
   ${P.rows.slice().sort((a,b)=>cmpEmp(a.e,b.e)).map(r=>{const fj=r.regime==="forfait",pt=r.regime==="partiel",pc=Math.round(r.c.hs/(st.contingent*H)*100);
     return `<tr><td>${esc(dispName(r.e))}</td><td>${esc(REG[r.regime]||"")}</td><td class="c">${fj?"–":fmtShort(r.c.work)}</td><td class="c">${fj||pt?"–":fmtShort(r.c.hs25)}</td><td class="c">${fj||pt?"–":fmtShort(r.c.hs50)}</td>
     <td class="c">${fj||pt?"–":`<span class="${pc>=100?"chip crit":pc>=80?"chip warn":""}">${fmtShort(r.c.hs)} (${pc} %)</span>`}</td><td class="c">${pt?fmtShort(r.c.hc):"–"}</td>
     <td class="c">${String(r.c.jours).replace(".",",")}${fj?` / ${r.c.cibleJ}`:""}${fj&&r.c.jours>r.c.cibleJ?` <span class="chip crit">dépassé</span>`:""}</td></tr>`;}).join("")}</tbody></table></div>
   <p style="margin-top:12px"><button class="btn" data-a="periodCsv">Télécharger en CSV</button></p>`;}
  return `<div class="panel"><p>Cumuls depuis le ${frDate(dKey(periodBounds(Date.now()).start))}, calculés à partir de tous les pointages.</p>
   <p class="small muted">Heures supplémentaires calculées chaque semaine civile : à 125 % de ${st.seuilHN} h à ${st.seuilHS50} h, à 150 % au-delà. Contingent annuel : ${st.contingent} h, signalé à 80 %. Forfaits jours : jours déclarés sur leur quota.</p>
   <button class="btn primary" data-a="periodGo">${P&&P.rows?"Recalculer":"Calculer les compteurs"}</button>${P&&P.msg?` <span class="muted">${esc(P.msg)}</span>`:""}</div>${tbl}`;
}
