"use strict";
// Tableau de bord RH.
/* ---------- Tableau de bord RH ---------- */
async function loadDash(){S.dashLoading=true;
  try{const now=new Date(),first=new Date(now.getFullYear(),now.getMonth(),1),m=mKey(now);
    await loadPlans(addDays(first,-7),now);const map=await loadMonths(monthsBetween(addDays(first,-7),now));
    const rows=[];let open=0;
    for(const e of S.employees.values()){if(e.actif===false||e.regime==="forfait")continue;const an=analyze(e,punchesIn(map,e.id)),bd=dayBreakdown(e,an);const r={e,work:0,hs25:0,hs50:0,hc:0};
      for(const [k,x] of bd){if(!k.startsWith(m))continue;r.work+=x.work;r.hs25+=x.hs25;r.hs50+=x.hs50;r.hc+=x.hc10+x.hc25;}
      for(const [k,d] of an.days)if(k.startsWith(m)&&d.shifts.some(s=>s.open))open++;
      if(r.work)rows.push(r);}
    S.dash={m,at:Date.now(),rows,open};}
  catch(err){S.dash={m:mKey(Date.now()),at:Date.now(),rows:[],open:0,err:err.message||err.code};}
  S.dashLoading=false;renderAll();}
function rhTableau(){
  ensureAlertSub();ensureDemSub();
  if((!S.dash||Date.now()-S.dash.at>10*60e3)&&!S.dashLoading){S.dashLoading=true;setTimeout(loadDash,0);}
  const today=dKey(Date.now()),now=Date.now(),docs=S.todayDocs||new Map(),pt=S.planToday||new Map(),tol=(S.settings.tolRetard||10)*M;
  const pres=new Set(),paus=new Set(),came=new Set(),absJ=new Map();
  for(const d of docs.values()){const v=(d.p||[]).filter(p=>!p.x&&dKey(p.ts)===today).sort((a,b)=>a.ts-b.ts);
    for(const p of v){if(p.t==="abs")absJ.set(d.emp,p);else came.add(d.emp);}
    const w=v.filter(p=>p.t!=="abs"),last=w[w.length-1];if(!last)continue;
    if(last.t==="in"||last.t==="pe"||DECL(last.t))pres.add(d.emp);else if(last.t==="pb")paus.add(d.emp);}
  let attendus=0;const absents=[],manq=[];
  for(const e of S.employees.values()){if(e.actif===false)continue;const v=planCell(e.id,today,pt);
    if(absJ.has(e.id)){absents.push({e,cat:absJ.get(e.id).cat,src:"justifiée"});continue;}
    if(v&&v.t==="a"){absents.push({e,cat:v.cat,src:"prévue"});continue;}
    if(v&&v.t==="w"){attendus++;if(!came.has(e.id)&&tsAt(today,v.s)+tol<now)manq.push({e,v});}}
  const hp=horsPlanToday(),dems=[...(S.dems||new Map()).values()].filter(d=>d.status==="attente").sort((a,b)=>a.from<b.from?-1:1);
  const D=S.dash,tot=D?D.rows.reduce((a,r)=>({work:a.work+r.work,hs25:a.hs25+r.hs25,hs50:a.hs50+r.hs50}),{work:0,hs25:0,hs50:0}):null;
  const top=D?D.rows.filter(r=>r.hs25+r.hs50>0).sort((a,b)=>(b.hs25+b.hs50)-(a.hs25+a.hs50)).slice(0,10):[];
  const card=(v,l,cls,go)=>`<div class="stat ${cls||""} ${go?"go":""}" ${go?`data-a="goto" data-v="${go}"`:""}><b>${v}</b>${l}</div>`;
  const li=(arr,f,empty)=>arr.length?`<ul>${arr.map(f).join("")}</ul>`:`<p class="muted">${empty}</p>`;
  return `<p class="muted">${longDay(today)} : données en temps réel pour la journée, cumuls du mois ${D?"calculés à "+hhmm(D.at):"en cours de calcul"}. <button class="btn link" data-a="dashReload">Actualiser</button></p>
   <div class="dash">${card(pres.size,"présents en ce moment"+(paus.size?`, dont ${paus.size} en pause`:""))}${card(attendus,"attendus au planning aujourd’hui")}${card(absents.length,"absents aujourd’hui")}
    ${card(manq.length,"sans pointage alors qu’un poste est prévu",manq.length?"crit":"","equipes")}${card(hp.length,"arrivées sans poste prévu",hp.length?"crit":"","equipes")}${card(dems.length,"demandes de congé en attente",dems.length?"warn":"","conges")}
    ${card(tot?fmtShort(tot.work):"…","heures travaillées ce mois")}${card(tot?fmtShort(tot.hs25):"…","HS à 125 % ce mois")}${card(tot?fmtShort(tot.hs50):"…","HS à 150 % ce mois")}${card(D?D.open:"…","sorties non pointées ce mois",D&&D.open?"warn":"","equipes")}</div>
   <div class="dash2">
    <div class="panel"><h3>Absents aujourd’hui</h3>${li(absents.sort((a,b)=>cmpEmp(a.e,b.e)),a=>`<li>${esc(dispName(a.e))} <span class="muted">(${esc(a.e.equipe||"")})</span> : ${esc(ABS[a.cat]||"")}, ${a.src}</li>`,"Aucune absence enregistrée.")}</div>
    <div class="panel"><h3>Sans pointage, poste prévu</h3>${li(manq.sort((a,b)=>cmpEmp(a.e,b.e)),x=>`<li>${esc(dispName(x.e))} <span class="muted">(${esc(x.e.equipe||"")})</span> : prévu ${esc(x.v.s)} – ${esc(x.v.e)}</li>`,"Personne.")}</div>
    <div class="panel"><h3>Demandes de congé en attente</h3>${li(dems.slice(0,8),d=>{const e=S.employees.get(d.emp);return e?`<li><button class="btn link" data-a="demGo" data-id="${esc(d.id)}">${esc(dispName(e))}</button> : ${esc(ABS[d.cat]||"")}, ${frDate(d.from)}${d.to&&d.to!==d.from?" au "+frDate(d.to):""}</li>`:"";},"Aucune demande en attente.")}</div>
    <div class="panel"><h3>Heures supplémentaires du mois</h3>${D&&D.err?`<p class="muted">Calcul impossible : ${esc(D.err)}</p>`:li(top,r=>`<li>${esc(dispName(r.e))} : <b>${fmtShort(r.hs25+r.hs50)}</b> <span class="muted">(125 % : ${fmtShort(r.hs25)}, 150 % : ${fmtShort(r.hs50)})</span></li>`,D?"Aucune heure supplémentaire ce mois-ci.":"Calcul en cours…")}</div>
   </div>`;
}
