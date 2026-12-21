"use strict";
// Relevés mensuels et préparation de l'export de paie.
/* ---------- Fiches de temps mensuelles ---------- */
async function buildFiches(m,emps){
  const [y,mo]=m.split("-").map(Number),first=new Date(y,mo-1,1),last=new Date(y,mo,0);
  await loadPlans(addDays(first,-7),last);const map=await loadMonths(monthsBetween(addDays(first,-7),last));
  const absE=absForRange(map,dKey(first),dKey(addDays(last,1))),st=S.settings,mois=MOIS[mo-1]+" "+y,pages=[];
  for(const e of emps){const an=analyze(e,punchesIn(map,e.id)),bd=dayBreakdown(e,an),ab=absE.get(e.id)||new Map(),pt=e.regime==="partiel",fj=e.regime==="forfait";
    const T0={work:0,pause:0,hn:0,hs25:0,hs50:0,hc10:0,hc25:0,night:0,dimfer:0};let jours=0;const rows=[];const v=x=>x?fmtShort(x):"";
    for(let d=new Date(first);d<=last;d=addDays(d,1)){const k=dKey(d),day=an.days.get(k),r=bd.get(k),a=ab.get(k),lab=a?esc(ABS[a.cat]||"")+(a.h?" ("+String(a.h).replace(".",",")+" h)":""):(ferie(k)?esc(ferie(k)):""),we=d.getDay()===0?' class="we"':"";
      if(fj){const val=day&&day.val!=null?day.val:0;jours+=val;rows.push(`<tr${we}><td>${JC[d.getDay()]} ${d.getDate()}</td><td>${val?(val===1?"Journée":"Demi-journée"):""}</td><td>${day&&day.decl&&day.decl.repos11!=null?(day.decl.repos11?"oui":"non"):""}</td><td>${lab}</td></tr>`);continue;}
      if(r)for(const c in T0)T0[c]+=r[c]||0;
      rows.push(`<tr${we}><td>${JC[d.getDay()]} ${d.getDate()}</td><td>${r?hhmm(r.first)+" – "+(r.open?"?":hhmm(r.last)):""}</td><td>${r?v(r.pause):""}</td><td><b>${r?v(r.work):""}</b></td><td>${r?v(r.hn):""}</td><td>${r?v(pt?r.hc10:r.hs25):""}</td><td>${r?v(pt?r.hc25:r.hs50):""}</td><td>${r?v(r.night):""}</td><td>${r?v(r.dimfer):""}</td><td style="text-align:left">${lab}</td></tr>`);}
    const head=`<div class="hd"><div style="display:flex;gap:12px;align-items:center"><img src="${GE_LOGO}" alt="GE Fungy Family" style="height:64px"><div><h1>Relevé mensuel du temps de travail</h1><p><b>GE Fungy Family</b></p></div></div><div class="id"><b>${esc((e.nom||"").toUpperCase()+" "+(e.prenom||""))}</b><br>Matricule ${esc(e.matricule||"")}<br>${esc(e.equipe||"")}, ${esc(REG[e.regime]||"")}${pt?" "+esc(e.heuresContrat)+" h":""}<br><b style="text-transform:capitalize">${mois}</b></div></div>`;
    const table=fj?`<table><thead><tr><th>Jour</th><th>Déclaration</th><th>Repos de 11 h respecté</th><th>Absence ou férié</th></tr></thead><tbody>${rows.join("")}<tr class="tot"><td>Total</td><td>${fmtJ(jours)}</td><td></td><td></td></tr></tbody></table>`:
      `<table><thead><tr><th>Jour</th><th>Horaires</th><th>Pauses</th><th>Travaillé</th><th>Normales</th><th>${pt?"HC +10 %":"HS 125 %"}</th><th>${pt?"HC +25 %":"HS 150 %"}</th><th>Nuit +${st.tauxNuit} %</th><th>Dim. et fériés +${st.tauxDimFer} %</th><th>Absence ou férié</th></tr></thead>
       <tbody>${rows.join("")}<tr class="tot"><td>Total</td><td></td><td>${v(T0.pause)}</td><td>${v(T0.work)}</td><td>${v(T0.hn)}</td><td>${v(pt?T0.hc10:T0.hs25)}</td><td>${v(pt?T0.hc25:T0.hs50)}</td><td>${v(T0.night)}</td><td>${v(T0.dimfer)}</td><td></td></tr></tbody></table>`;
    pages.push(`<section class="page">${head}${table}<p class="note">Heures supplémentaires calculées par semaine civile (au-delà de ${st.seuilHN} h, puis de ${st.seuilHS50} h) et affectées jour par jour. Édité le ${new Date().toLocaleDateString("fr-FR")}.</p><div class="sig"><div>Signature du salarié</div><div>Signature de l’employeur</div></div></section>`);}
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Relevés ${mois}, GE Fungy Family</title><style>
   @page{size:A4;margin:10mm}body{font-family:Arial,Helvetica,sans-serif;font-size:10.5px;color:#111;margin:0}
   .page{page-break-after:always;padding:4px}.page:last-child{page-break-after:auto}
   .hd{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px}.hd h1{font-size:16px;margin:0}.hd p{margin:2px 0 0;color:#555}.id{text-align:right;line-height:1.4}
   table{border-collapse:collapse;width:100%}th,td{border:1px solid #999;padding:2px 4px;text-align:center}th{background:#e8ece8;font-size:10px}td:first-child{text-align:left;white-space:nowrap}
   tr.we td{background:#f2f2f2}tr.tot td{font-weight:bold;background:#e8ece8}.note{color:#555;margin:6px 0}
   .sig{display:flex;gap:40px;margin-top:28px}.sig div{flex:1;border-top:1px solid #111;padding-top:4px;height:50px}
  </style></head><body>${pages.join("")}</body></html>`;}
function ficheCtl(){const emps=[...S.employees.values()].filter(e=>e.actif!==false).sort(cmpEmp),d=new Date(),pm=mKey(new Date(d.getFullYear(),d.getMonth()-1,1));
  return `<div class="panel" style="margin-top:16px"><b>Relevés mensuels par salarié</b> <span class="muted small">(à imprimer, à faire signer ou à joindre au bulletin)</span>
   <div class="toolbar"><label class="f">Mois<input id="ft_m" type="month" value="${pm}"></label>
   <label class="f">Salarié<select id="ft_e"><option value="">Tous les salariés${S.hTeam?" de l’équipe "+esc(S.hTeam):""}</option>${emps.map(e=>`<option value="${esc(e.id)}">${esc(dispName(e))}</option>`).join("")}</select></label>
   <button class="btn" data-a="ftPreview" style="align-self:flex-end">Aperçu et impression</button><button class="btn" data-a="ftDownload" style="align-self:flex-end">Télécharger</button></div>
   ${S.ftMsg?`<p class="muted small">${esc(S.ftMsg)}</p>`:""}</div>`;}
function ficheEmps(){const id=$("#ft_e").value;return id?[S.employees.get(id)]:[...S.employees.values()].filter(e=>e.actif!==false&&(!S.hTeam||e.equipe===S.hTeam)).sort(cmpEmp);}

/* ---------- Format de l’export paie ---------- */
const XK=[["jours","Jours travaillés"],["work","Heures travaillées"],["hn","Heures normales"],["hs25","HS 125 %"],["hs50","HS 150 %"],["hc10","HC +10 %"],["hc25","HC +25 %"],["night","Heures de nuit"],["dimfer","Heures dimanche et fériés"],["mai1","Heures 1er mai"]];
const XABS=[["cp","Congés payés (j)"],["rtt","RTT (j)"],["exc","Congés exceptionnels (j)"],["ss","Sans solde (j)"],["mal","Maladie (j)"],["at","AT et trajet (j)"],["inj","Absences injustifiées (j)"],["sanc","Sanctions (j)"],["aut","Autres absences (j)"]];
function xfmt(){const f=S.xfmt||{};return {mode:f.mode||"large",sep:f.sep||";",dec:f.dec||",",codes:f.codes||{}};}
function absMonthVals(e,m){const o={absh:0};if(!m)return o;const cpK=[];for(const x of m.values()){const f=famOf(x.cat);if(x.h){o.absh+=x.h;continue;}if(f==="cp")cpK.push(x.k);else o[f]=(o[f]||0)+1;}o.cp=cpCount(e,cpK.sort());return o;}
function exportFmtHtml(){const F=xfmt(),sepL={";":"Point-virgule",",":"Virgule","\t":"Tabulation"};
  return `<div class="panel" style="margin-top:16px"><b>Format du fichier pour votre logiciel de paie</b>
   <div class="grid-form" style="margin-top:10px"><label class="f">Présentation<select id="ex_mode"><option value="large" ${F.mode!=="lignes"?"selected":""}>Une ligne par salarié, une colonne par élément</option><option value="lignes" ${F.mode==="lignes"?"selected":""}>Une ligne par élément : matricule ; rubrique ; quantité</option></select></label>
   <label class="f">Séparateur<select id="ex_sep">${Object.entries(sepL).map(([k,l])=>`<option value="${k==="\t"?"tab":k}" ${F.sep===k?"selected":""}>${l}</option>`).join("")}</select></label>
   <label class="f">Décimales<select id="ex_dec"><option value="," ${F.dec!=="."?"selected":""}>Virgule (7,50)</option><option value="." ${F.dec==="."?"selected":""}>Point (7.50)</option></select></label></div>
   <p class="small muted" style="margin-top:10px">Codes rubriques (présentation « une ligne par élément ») : seuls les éléments ayant un code sont exportés. Reprenez les codes de votre logiciel de paie.</p>
   <div class="grid-form">${[...XK,...XABS.map(([k,l])=>["abs_"+k,l]),["absh","Absences en heures"]].map(([k,l])=>`<label class="f">${esc(l)}<input id="exc_${k}" type="text" value="${esc(F.codes[k]||"")}" placeholder="Code"></label>`).join("")}</div>
   ${S.isRH?`<p style="margin-top:12px"><button class="btn primary" data-a="exSave">Enregistrer le format</button></p>`:""}</div>`;}
async function exportLignes(m){S.exportMsg="Lecture des pointages…";renderAll();
  try{const F=xfmt(),[y,mo]=m.split("-").map(Number),first=new Date(y,mo-1,1),last=new Date(y,mo,0);
    S.plansX=new Map();await loadPlans(new Date(y,mo-4,1),last);const map=await loadMonths(monthsBetween(new Date(y,mo-4,1),last));const absE=absForRange(map,dKey(first),dKey(addDays(last,1)));
    const num=v=>(Math.round(v*100)/100).toFixed(2).replace(".",F.dec),rows=[["Matricule","Rubrique","Quantité","Libellé","Nom","Prénom"]];
    for(const e of [...S.employees.values()].sort(cmpEmp)){const an=analyze(e,punchesIn(map,e.id)),bd=dayBreakdown(e,an),V={jours:0,work:0,hn:0,hs25:0,hs50:0,hc10:0,hc25:0,night:0,dimfer:0,mai1:0};
      for(const [k,d] of an.days){if(!k.startsWith(m))continue;V.jours+=dayVal(d);V.work+=d.work/H;V.night+=d.night/H;V.dimfer+=(d.dimfer||0)/H;V.mai1+=d.mai1/H;const b=bd.get(k);if(b){V.hn+=b.hn/H;V.hs25+=b.hs25/H;V.hs50+=b.hs50/H;V.hc10+=b.hc10/H;V.hc25+=b.hc25/H;}}
      const A=absMonthVals(e,absE.get(e.id));for(const [k] of XABS)V["abs_"+k]=A[k]||0;V.absh=A.absh||0;
      if(!V.jours&&!V.absh&&!XABS.some(([k])=>A[k])&&e.actif===false)continue;
      for(const [k,l] of [...XK,...XABS.map(([k,l])=>["abs_"+k,l]),["absh","Absences en heures"]]){const code=(F.codes[k]||"").trim();if(!code||!V[k])continue;rows.push([e.matricule,code,num(V[k]),l,e.nom,e.prenom]);}}
    S.exportMsg="Fichier prêt : "+(rows.length-1)+" lignes.";renderAll();await saveCsv("paie-"+m+".csv",rows,F.sep);}
  catch(err){S.exportMsg="Échec de la lecture : "+(err.message||err.code);renderAll();}}

/* ---------- Statistiques ---------- */
function statRange(){const v=S.statPer||"mois",n=new Date(),y=n.getFullYear(),m=n.getMonth();
  if(v==="moisPrec")return {from:new Date(y,m-1,1),to:new Date(y,m,1),label:"Mois de "+MOIS[(m+11)%12]+" "+(m?y:y-1)};
  if(v==="trim")return {from:new Date(y,m-2,1),to:new Date(y,m+1,1),label:"Trois derniers mois"};
  if(v==="cp"){const b=cpBounds(0);return {from:b.start,to:b.end,label:"Période de congés en cours"};}
  if(v==="annee")return {from:new Date(y,0,1),to:new Date(y+1,0,1),label:"Année "+y};
  if(v==="perso"&&S.statFrom&&S.statTo&&S.statTo>=S.statFrom)return {from:parseDay(S.statFrom),to:addDays(parseDay(S.statTo),1),label:"Du "+frDate(S.statFrom)+" au "+frDate(S.statTo)};
  return {from:new Date(y,m,1),to:new Date(y,m+1,1),label:"Mois de "+MOIS[m]+" "+y};}
const pct=(a,b)=>b?(Math.round(a/b*1000)/10).toString().replace(".",",")+" %":"–";
const hTxt=ms=>fmtShort(ms),jTxt=j=>fmtJ(j);
function bars(rows,cls){if(!rows.length)return `<p class="muted">Aucune donnée sur la période.</p>`;const max=Math.max(...rows.map(r=>r.v),0)||1;
  return `<div class="bars">${rows.map(r=>`<div class="bar"><span class="bl" title="${esc(r.l)}">${esc(r.l)}</span><span class="bt"><i class="${r.cls||cls||""}" style="width:${r.v>0?Math.max(2,r.v/max*100):0}%"></i></span><span class="bv">${r.txt}</span></div>`).join("")}</div>`;}
function tbl(cols,rows){if(!rows.length)return `<p class="muted">Aucune donnée sur la période.</p>`;
  return `<div class="tablewrap"><table><thead><tr>${cols.map((c,i)=>`<th class="${i?"c":""}">${esc(c)}</th>`).join("")}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map((c,i)=>`<td class="${i?"c":""}">${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;}
function alertType(m){return /Repos quotidien/.test(m)?"Repos quotidien insuffisant":/Repos hebdomadaire/.test(m)?"Repos hebdomadaire insuffisant":/Pause/.test(m)?"Pause non prise":/Moyenne de/.test(m)?"Moyenne hebdomadaire dépassée":/sur la semaine : maximum/.test(m)?"Durée hebdomadaire dépassée":/travaillées : |dérogation/.test(m)?"Durée journalière dépassée":/consécutif|d’affilée/.test(m)?"Jours travaillés d’affilée":/dimanche/.test(m)?"Dimanches travaillés":/Sortie non pointée/.test(m)?"Sortie non pointée":/complémentaires|temps partiel/.test(m)?"Temps partiel":/mineur/.test(m)?"Salariés mineurs":/Quota/.test(m)?"Quota du forfait jours":/Repos de 11 h non respecté/.test(m)?"Repos déclaré non respecté (forfait)":/incohérent/.test(m)?"Pointage incohérent":"Autres";}
function workdaysIn(e,fromK,toK){let n=0,d=parseDay(fromK);const end=parseDay(toK);while(d<end){const k=dKey(d),w=d.getDay();if(w!==0&&w!==6&&!ferie(k)&&(!e.entree||e.entree<=k)&&(!e.sortie||e.sortie>k))n++;d=addDays(d,1);}return n;}
