"use strict";
// Statistiques.
async function computeStats(){
  const rg=statRange(),fromK=dKey(rg.from),toK=dKey(rg.to),now=new Date(),cpb=cpBounds(0),pb=periodBounds(Date.now()),tol=(S.settings.tolRetard||10)*M;
  S.stats={loading:true,label:rg.label};renderAll();ensureDemSub();
  try{
    const start=addDays(new Date(Math.min(rg.from,cpb.start,pb.start)),-7),end=new Date(Math.max(rg.to,cpb.end,now));
    await loadPlans(start,end);const map=await loadMonths(monthsBetween(start,addDays(end,-1)));
    const absR=absForRange(map,fromK,toK),absCP=absForRange(map,dKey(cpb.start),dKey(cpb.end));
    const all=[...S.employees.values()].filter(e=>!S.statTeam||e.equipe===S.statTeam).sort(cmpEmp);
    const inRange=e=>(!e.entree||e.entree<toK)&&(!e.sortie||e.sortie>=fromK);
    const emps=all.filter(e=>(e.actif!==false||(e.sortie&&e.sortie>=fromK))&&inRange(e));
    const T=x=>x.equipe||"Sans équipe",byT={},addT=(t,k,v)=>{(byT[t]=byT[t]||{})[k]=(byT[t][k]||0)+v;};
    const per=[],alertsT={},today=dKey(Date.now());
    for(const e of emps){const t=T(e),fj=e.regime==="forfait",an=analyze(e,punchesIn(map,e.id)),bd=dayBreakdown(e,an),r={e,t,work:0,hs25:0,hs50:0,night:0,dimfer:0,plan:0,open:0,hp:0,ret:0,retMin:0,crit:0,warn:0,absJ:0,absH:0,fam:{},famH:{},cont:0,days:0};
      for(const [k,d] of an.days){if(k<fromK||k>=toK)continue;r.days+=dayVal(d);
        if(!fj){r.work+=d.work;r.night+=d.night;r.dimfer+=d.dimfer||0;const b=bd.get(k);if(b){r.hs25+=b.hs25;r.hs50+=b.hs50;}if(d.shifts.some(s=>s.open))r.open++;
          if(d.shifts.some(s=>s.punches.some(p=>p.horsPlan)))r.hp++;
          const v=planCellAny(e.id,k);if(v&&v.t==="w"&&d.shifts.length){const late=d.first-tsAt(k,v.s);if(late>=tol){r.ret++;r.retMin+=late/M;}}}
        for(const a of d.alerts){if(a.lvl==="info")continue;const ty=alertType(a.msg);const o=(alertsT[ty]=alertsT[ty]||{crit:0,warn:0});o[a.lvl]++;if(a.lvl==="crit")r.crit++;else r.warn++;}}
      for(const [wk,w] of an.weeks){if(wk<fromK||wk>=toK)continue;for(const a of w.alerts){if(a.lvl==="info")continue;const ty=alertType(a.msg);const o=(alertsT[ty]=alertsT[ty]||{crit:0,warn:0});o[a.lvl]++;if(a.lvl==="crit")r.crit++;else r.warn++;}}
      for(const [wk,w] of an.weeks){const ws=parseDay(wk);if(ws>=pb.start&&ws<pb.end)r.cont+=w.hs||0;}
      for(let d=parseDay(fromK);d<parseDay(toK);d=addDays(d,1)){const k=dKey(d),v=planCellAny(e.id,k);if(v&&v.t==="w"){const [a,b]=shiftBounds(k,v);r.plan+=b-a-(+v.p||0)*M;}}
      const ab=absR.get(e.id);if(ab)for(const x of ab.values()){const f=famOf(x.cat);if(x.h){r.famH[f]=(r.famH[f]||0)+x.h;if(["mal","at","inj","sanc"].includes(f))r.absH+=x.h;}else{r.fam[f]=(r.fam[f]||0)+1;if(["mal","at","inj","sanc"].includes(f))r.absJ++;}}
      r.theo=workdaysIn(e,fromK,toK);
      const ac=absCP.get(e.id),cpPast=[],cpFut=[];if(ac)for(const x of ac.values())if(famOf(x.cat)==="cp"&&!x.h)(x.k<=today?cpPast:cpFut).push(x.k);
      const dr=e.cp&&e.cp.debut===dKey(cpb.start)?+e.cp.droits:null;r.cpRest=dr==null?null:dr-cpCount(e,cpPast.sort())-cpCount(e,cpFut.sort());
      for(const k of ["work","hs25","hs50","night","dimfer","plan","open","hp","ret","retMin","crit","warn","absJ","theo"])addT(t,k,r[k]);addT(t,"n",1);
      per.push(r);}
    const teams=Object.keys(byT).sort((a,b)=>a.localeCompare(b,"fr"));
    const famRows=FAM.map(f=>{let j=0,h=0;for(const r of per){j+=r.fam[f[0]]||0;h+=r.famH[f[0]]||0;}return {f,j,h};}).filter(x=>x.j||x.h);
    // mois par mois (arrêts maladie)
    const months=monthsBetween(rg.from,addDays(rg.to,-1)),malM=months.map(m=>{let n=0;for(const r of per){const ab=absR.get(r.e.id);if(ab)for(const x of ab.values())if(famOf(x.cat)==="mal"&&x.k.startsWith(m)&&!x.h)n++;}return {m,n};});
    const dems=[...(S.dems||new Map()).values()].filter(d=>{const e=S.employees.get(d.emp);return e&&(!S.statTeam||e.equipe===S.statTeam)&&d.at&&dKey(d.at)>=fromK&&dKey(d.at)<toK;});
    const decd=dems.filter(d=>d.decision&&d.decision.at),delai=decd.length?decd.reduce((a,d)=>a+(d.decision.at-d.at),0)/decd.length/DAY:null;
    const srcL={rh:"Saisie RH",chef:"Saisie responsable",tablette:"Tablette",poste:"Poste (forfait)",mobile:"Téléphone"};
    const nm=r=>dispName(r.e);
    const TH=[
     {t:"Absences",items:[
      {t:"Absences par motif",d:"Jours d’absence enregistrés (justifiées ou au planning), par famille de motifs. Les absences en heures sont indiquées à part.",
       html:bars(famRows.map(x=>({l:x.f[1],v:x.j+x.h/7,txt:fmtD(x.j,x.h)}))),csv:[["Famille","Jours","Heures"],...famRows.map(x=>[x.f[1],x.j,x.h])]},
      {t:"Absentéisme par équipe",d:"Jours de maladie, d’accident, de sanction et d’absence injustifiée, rapportés aux jours ouvrés théoriques des salariés de l’équipe (hors congés et repos).",
       html:bars(teams.map(t=>{const a=per.filter(r=>r.t===t).reduce((s,r)=>s+r.absJ+r.absH/7,0);return {l:t,v:byT[t].theo?a/byT[t].theo:0,txt:pct(a,byT[t].theo)+" ("+fmtJ(Math.round(a*10)/10)+")",cls:"red"};}).sort((a,b)=>b.v-a.v)),
       csv:[["Équipe","Jours d’absence","Jours théoriques","Taux"],...teams.map(t=>{const a=per.filter(r=>r.t===t).reduce((s,r)=>s+r.absJ+r.absH/7,0);return [t,a,byT[t].theo,pct(a,byT[t].theo)];})]},
      {t:"Arrêts maladie par mois",d:"Jours d’arrêt maladie enregistrés chaque mois de la période.",
       html:bars(malM.map(x=>({l:MOIS[+x.m.slice(5)-1]+" "+x.m.slice(0,4),v:x.n,txt:fmtJ(x.n),cls:"red"}))),csv:[["Mois","Jours"],...malM.map(x=>[x.m,x.n])]},
      {t:"Salariés les plus absents",d:"Les dix salariés comptant le plus de jours de maladie, d’accident, de sanction ou d’absence injustifiée.",
       html:bars(per.filter(r=>r.absJ+r.absH).sort((a,b)=>(b.absJ+b.absH/7)-(a.absJ+a.absH/7)).slice(0,10).map(r=>({l:nm(r)+" ("+r.t+")",v:r.absJ+r.absH/7,txt:fmtD(r.absJ,r.absH),cls:"red"}))),
       csv:[["Salarié","Équipe","Jours","Heures"],...per.filter(r=>r.absJ+r.absH).map(r=>[nm(r),r.t,r.absJ,r.absH])]}]},
     {t:"Congés",items:[
      {t:"Congés payés restant à poser",d:"Pour la période de congés en cours : droits saisis moins congés pris et planifiés. Salariés dont les droits sont renseignés.",
       html:(()=>{const L=per.filter(r=>r.cpRest!=null),tot=L.reduce((a,r)=>a+r.cpRest,0);return `<div class="kpis"><div class="stat"><b>${fmtJ(tot)}</b>restant à poser au total</div><div class="stat"><b>${L.length}</b>salariés concernés</div><div class="stat"><b>${per.filter(r=>r.cpRest==null).length}</b>sans droits saisis</div></div>`+bars(L.filter(r=>r.cpRest>0).sort((a,b)=>b.cpRest-a.cpRest).slice(0,15).map(r=>({l:nm(r)+" ("+r.t+")",v:r.cpRest,txt:fmtJ(r.cpRest),cls:"gold"})));})(),
       csv:[["Salarié","Équipe","Jours restant à poser"],...per.filter(r=>r.cpRest!=null).map(r=>[nm(r),r.t,r.cpRest])]},
      {t:"Demandes de congés",d:"Demandes déposées sur la période : statut, origine et délai moyen de réponse des RH.",
       html:`<div class="kpis"><div class="stat"><b>${dems.length}</b>demandes</div><div class="stat"><b>${delai==null?"–":String(Math.round(delai*10)/10).replace(".",",")+" j"}</b>délai moyen de réponse</div></div>`+
         bars(Object.entries(DEM_ST).map(([k,v])=>({l:v[0],v:dems.filter(d=>d.status===k).length,txt:String(dems.filter(d=>d.status===k).length)})).filter(x=>x.v))+
         `<p class="small muted" style="margin:10px 0 4px">Origine des demandes</p>`+bars(Object.entries(srcL).map(([k,l])=>({l,v:dems.filter(d=>d.src===k).length,txt:String(dems.filter(d=>d.src===k).length),cls:"brown"})).filter(x=>x.v)),
       csv:[["Salarié","Nature","Du","Au","Statut","Origine"],...dems.map(d=>{const e=S.employees.get(d.emp);return [dispName(e),ABS[d.cat]||d.cat,d.from,d.to,(DEM_ST[d.status]||[""])[0],srcL[d.src]||""];})]}]},
     {t:"Effectifs",items:[
      {t:"Effectif par équipe",d:"Salariés actifs à ce jour.",
       html:bars(teams.map(t=>({l:t,v:per.filter(r=>r.t===t&&r.e.actif!==false).length,txt:String(per.filter(r=>r.t===t&&r.e.actif!==false).length),cls:"brown"})).filter(x=>x.v).sort((a,b)=>b.v-a.v)),
       csv:[["Équipe","Salariés actifs"],...teams.map(t=>[t,per.filter(r=>r.t===t&&r.e.actif!==false).length])]},
      {t:"Entrées et sorties",d:"Salariés entrés ou sortis pendant la période (dates des fiches).",
       html:(()=>{const ent=all.filter(e=>e.entree&&e.entree>=fromK&&e.entree<toK),so=all.filter(e=>e.sortie&&e.sortie>=fromK&&e.sortie<toK);
         return `<div class="kpis"><div class="stat"><b>${ent.length}</b>entrées</div><div class="stat"><b>${so.length}</b>sorties</div></div>`+tbl(["Salarié","Équipe","Mouvement","Date"],[...ent.map(e=>[esc(dispName(e)),esc(e.equipe||""),"Entrée",frDate(e.entree)]),...so.map(e=>[esc(dispName(e)),esc(e.equipe||""),"Sortie",frDate(e.sortie)])]);})(),
       csv:[["Salarié","Équipe","Mouvement","Date"],...all.filter(e=>e.entree&&e.entree>=fromK&&e.entree<toK).map(e=>[dispName(e),e.equipe,"Entrée",e.entree]),...all.filter(e=>e.sortie&&e.sortie>=fromK&&e.sortie<toK).map(e=>[dispName(e),e.equipe,"Sortie",e.sortie])]},
      {t:"Répartition par régime de travail",d:"Salariés actifs selon leur régime.",
       html:bars(Object.entries(REG).map(([k,l])=>({l,v:per.filter(r=>r.e.regime===k&&r.e.actif!==false).length,txt:String(per.filter(r=>r.e.regime===k&&r.e.actif!==false).length),cls:"brown"})).filter(x=>x.v)),
       csv:[["Régime","Salariés"],...Object.entries(REG).map(([k,l])=>[l,per.filter(r=>r.e.regime===k&&r.e.actif!==false).length])]}]},
     {t:"Heures",items:[
      {t:"Heures planifiées et réalisées par équipe",d:"Heures prévues au planning comparées aux heures pointées (hors forfaits jours).",
       html:tbl(["Équipe","Planifiées","Réalisées","Écart"],teams.filter(t=>byT[t].plan||byT[t].work).map(t=>[esc(t),hTxt(byT[t].plan),hTxt(byT[t].work),byT[t].plan?`<span class="${byT[t].work-byT[t].plan>0?"chip warn":"chip"}">${(byT[t].work>=byT[t].plan?"+":"")+pct(byT[t].work-byT[t].plan,byT[t].plan)}</span>`:"–"])),
       csv:[["Équipe","Planifiées (h)","Réalisées (h)"],...teams.map(t=>[t,dec(byT[t].plan),dec(byT[t].work)])]},
      {t:"Heures supplémentaires par équipe",d:"Heures à 125 % et à 150 % sur la période.",
       html:bars(teams.map(t=>({l:t,v:byT[t].hs25+byT[t].hs50,txt:hTxt(byT[t].hs25+byT[t].hs50)+` <span class="muted small">(${hTxt(byT[t].hs25)} + ${hTxt(byT[t].hs50)})</span>`,cls:"gold"})).filter(x=>x.v).sort((a,b)=>b.v-a.v)),
       csv:[["Équipe","HS 125 % (h)","HS 150 % (h)"],...teams.map(t=>[t,dec(byT[t].hs25),dec(byT[t].hs50)])]},
      {t:"Heures supplémentaires par salarié",d:"Les quinze salariés ayant effectué le plus d’heures supplémentaires sur la période.",
       html:bars(per.filter(r=>r.hs25+r.hs50).sort((a,b)=>(b.hs25+b.hs50)-(a.hs25+a.hs50)).slice(0,15).map(r=>({l:nm(r)+" ("+r.t+")",v:r.hs25+r.hs50,txt:hTxt(r.hs25+r.hs50),cls:"gold"}))),
       csv:[["Salarié","Équipe","HS 125 % (h)","HS 150 % (h)"],...per.filter(r=>r.hs25+r.hs50).map(r=>[nm(r),r.t,dec(r.hs25),dec(r.hs50)])]},
      {t:"Nuit, dimanches et jours fériés par équipe",d:"Heures majorées effectuées la nuit, le dimanche ou un jour férié.",
       html:tbl(["Équipe","Nuit","Dimanches et fériés"],teams.filter(t=>byT[t].night||byT[t].dimfer).map(t=>[esc(t),hTxt(byT[t].night),hTxt(byT[t].dimfer)])),
       csv:[["Équipe","Nuit (h)","Dimanches et fériés (h)"],...teams.map(t=>[t,dec(byT[t].night),dec(byT[t].dimfer)])]},
      {t:"Proximité du contingent annuel",d:"Heures supplémentaires cumulées depuis le "+frDate(dKey(pb.start))+", rapportées au contingent de "+S.settings.contingent+" h. Salariés au-delà de la moitié.",
       html:bars(per.filter(r=>r.cont>=S.settings.contingent*H/2).sort((a,b)=>b.cont-a.cont).map(r=>({l:nm(r)+" ("+r.t+")",v:r.cont,txt:hTxt(r.cont)+" ("+pct(r.cont,S.settings.contingent*H)+")",cls:r.cont>=S.settings.contingent*H*.8?"red":"gold"}))),
       csv:[["Salarié","Équipe","HS cumulées (h)","Part du contingent"],...per.map(r=>[nm(r),r.t,dec(r.cont),pct(r.cont,S.settings.contingent*H)])]}]},
     {t:"Ponctualité et présence",items:[
      {t:"Arrivées sans poste prévu",d:"Arrivées pointées un jour sans poste au planning, par équipe.",
       html:bars(teams.map(t=>({l:t,v:byT[t].hp,txt:String(byT[t].hp),cls:"red"})).filter(x=>x.v).sort((a,b)=>b.v-a.v)),csv:[["Équipe","Arrivées"],...teams.map(t=>[t,byT[t].hp])]},
      {t:"Retards par équipe",d:"Arrivées après l’heure prévue au planning, au-delà de "+(S.settings.tolRetard||10)+" min.",
       html:bars(teams.map(t=>({l:t,v:byT[t].ret,txt:byT[t].ret+" retard"+(byT[t].ret>1?"s":"")+` <span class="muted small">(${Math.round(byT[t].retMin)} min)</span>`,cls:"gold"})).filter(x=>x.v).sort((a,b)=>b.v-a.v)),
       csv:[["Équipe","Retards","Minutes"],...teams.map(t=>[t,byT[t].ret,Math.round(byT[t].retMin)])]},
      {t:"Retards par salarié",d:"Les dix salariés les plus souvent en retard.",
       html:bars(per.filter(r=>r.ret).sort((a,b)=>b.ret-a.ret||b.retMin-a.retMin).slice(0,10).map(r=>({l:nm(r)+" ("+r.t+")",v:r.ret,txt:r.ret+` <span class="muted small">(${Math.round(r.retMin)} min)</span>`,cls:"gold"}))),
       csv:[["Salarié","Équipe","Retards","Minutes"],...per.filter(r=>r.ret).map(r=>[nm(r),r.t,r.ret,Math.round(r.retMin)])]},
      {t:"Sorties non pointées",d:"Journées dont le départ n’a pas été pointé, par équipe.",
       html:bars(teams.map(t=>({l:t,v:byT[t].open,txt:String(byT[t].open),cls:"red"})).filter(x=>x.v).sort((a,b)=>b.v-a.v)),csv:[["Équipe","Journées"],...teams.map(t=>[t,byT[t].open])]}]},
     {t:"Respect des règles",items:[
      {t:"Alertes par équipe",d:"Alertes bloquantes et points à vérifier relevés sur la période.",
       html:tbl(["Équipe","Bloquantes","À vérifier"],teams.filter(t=>byT[t].crit||byT[t].warn).sort((a,b)=>byT[b].crit-byT[a].crit).map(t=>[esc(t),byT[t].crit?`<span class="chip crit">${byT[t].crit}</span>`:"0",byT[t].warn?`<span class="chip warn">${byT[t].warn}</span>`:"0"])),
       csv:[["Équipe","Bloquantes","À vérifier"],...teams.map(t=>[t,byT[t].crit,byT[t].warn])]},
      {t:"Alertes par type de règle",d:"Nature des écarts relevés : repos, pauses, durées maximales, dimanches…",
       html:bars(Object.entries(alertsT).sort((a,b)=>(b[1].crit+b[1].warn)-(a[1].crit+a[1].warn)).map(([k,o])=>({l:k,v:o.crit+o.warn,txt:o.crit+" bloquante"+(o.crit>1?"s":"")+(o.warn?`, ${o.warn} à vérifier`:""),cls:o.crit?"red":"gold"}))),
       csv:[["Type","Bloquantes","À vérifier"],...Object.entries(alertsT).map(([k,o])=>[k,o.crit,o.warn])]}]}
    ];
    for(const th of TH)th.items.sort((a,b)=>a.t.localeCompare(b.t,"fr",{sensitivity:"base"}));
    TH.sort((a,b)=>a.t.localeCompare(b.t,"fr",{sensitivity:"base"}));
    S.stats={label:rg.label,team:S.statTeam||"",at:Date.now(),themes:TH,n:emps.length};}
  catch(err){S.stats={label:rg.label,err:err.message||err.code||"erreur"};}
  renderAll();}
function rhStats(){
  const st=S.stats,teams=teamsList(),v=S.statPer||"mois";
  const bar=`<div class="toolbar"><label class="f">Période<select id="statPer">${[["mois","Mois en cours"],["moisPrec","Mois précédent"],["trim","Trois derniers mois"],["cp","Période de congés en cours"],["annee","Année civile"],["perso","Dates au choix"]].map(([k,l])=>`<option value="${k}" ${v===k?"selected":""}>${l}</option>`).join("")}</select></label>
    ${v==="perso"?`<label class="f">Du<input id="statFrom" type="date" value="${esc(S.statFrom||"")}"></label><label class="f">Au<input id="statTo" type="date" value="${esc(S.statTo||"")}"></label>`:""}
    <label class="f">Équipe<select id="statTeam"><option value="">Toutes les équipes</option>${teams.map(t=>`<option ${S.statTeam===t?"selected":""}>${esc(t)}</option>`).join("")}</select></label>
    <button class="btn primary" data-a="statRun" style="align-self:flex-end">${st&&st.themes?"Recalculer":"Calculer les statistiques"}</button>${st&&st.themes?`<button class="btn" data-a="statCsv" style="align-self:flex-end">Exporter (CSV)</button>`:""}</div>`;
  if(!st)return bar+`<div class="panel"><p>Choisissez une période et une équipe, puis lancez le calcul. Les statistiques sont regroupées par thème : absences, congés, effectifs, heures, ponctualité et respect des règles.</p></div>`;
  if(st.loading)return bar+`<p class="muted">Calcul en cours : lecture des pointages, des plannings et des absences…</p>`;
  if(st.err)return bar+`<div class="notice crit">Calcul impossible : ${esc(st.err)}</div>`;
  const open=S.statTheme&&st.themes.some(t=>t.t===S.statTheme)?S.statTheme:st.themes[0].t,th=st.themes.find(t=>t.t===open);
  return bar+`<p class="muted">${esc(st.label)}${st.team?", équipe "+esc(st.team):", toutes les équipes"} : ${st.n} salariés, calculé à ${hhmm(st.at)}.</p>
   <div class="rulewrap"><nav class="rulenav" aria-label="Thèmes">${st.themes.map(t=>`<button aria-pressed="${t.t===open}" data-a="statTheme" data-v="${esc(t.t)}">${esc(t.t)}</button>`).join("")}</nav>
   <div style="flex:1;min-width:0">${th.items.map(it=>`<div class="statcard"><h3>${esc(it.t)}</h3><p class="muted small">${esc(it.d)}</p>${it.html}</div>`).join("")}</div></div>
   <p class="small muted">Statistiques nominatives réservées aux RH ; pour une diffusion, privilégiez les vues par équipe.</p>`;
}
