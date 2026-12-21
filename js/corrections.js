"use strict";
// Oublis de pointage signalés par les salariés (tablette, téléphone) : avis du responsable, validation RH, correction tracée.
/* ---------- Oublis de pointage signalés par les salariés ---------- */
const CORR_T=["in","pb","pe","out"];
function ensureCorrSub(){if(S.corrSub||!S.db||!(S.isRH||S.role))return;S.corrSub=true;
  S.db.collection("corrections").onSnapshot(sn=>{const m=new Map();sn.docs.forEach(d=>m.set(d.id,{id:d.id,...d.data()}));S.corrs=m;renderAll();},()=>{});}
function corrVisible(c){const e=S.employees.get(c.emp);if(!e)return false;return S.isRH||!!(S.role&&canPlan(e));}
function corrPending(){if(!S.corrs)return [];return [...S.corrs.values()].filter(c=>c.status==="attente"&&corrVisible(c)).sort((a,b)=>(a.at||0)-(b.at||0));}
function corrPendingCount(){return corrPending().filter(c=>S.isRH||!c.avis).length;}
function corrItemsTxt(c){return (c.items||[]).map(i=>T[i.t]+" à "+hhmm(i.ts)).join(", ");}
function corrSrc(c){return {mobile:"depuis son téléphone",tablette:"sur la tablette",poste:"depuis son poste"}[c.src]||"";}
function corrBanner(){const L=corrPending();if(!L.length)return "";
  return `<div class="notice warn"><strong>${L.length} oubli${L.length>1?"s":""} de pointage signalé${L.length>1?"s":""} par ${L.length>1?"des salariés":"un salarié"}.</strong> ${S.isRH?"Vérifiez puis acceptez : le pointage est alors ajouté et la correction tracée.":"Donnez votre avis ; les RH valident ensuite."}
   <div class="misslist">${L.map(c=>{const e=S.employees.get(c.emp);return `<button data-a="corrOpen" data-id="${esc(c.id)}">${esc(empName(e))}, ${esc(shortDay(c.day||dKey((c.items||[{}])[0].ts||Date.now())))} : ${esc(corrItemsTxt(c))}${c.avis?` (avis ${c.avis.ok?"favorable":"défavorable"})`:""}</button>`;}).join("")}</div></div>`;}
function corrOpenDlg(){const c=S.corrs&&S.corrs.get(S.corrId);if(!c)return `<div class="dlg-body"><p>Signalement introuvable.</p></div>`;
  const e=S.employees.get(c.emp)||{},st=DEM_ST[c.status]||["",""],canAvis=c.status==="attente"&&S.role&&canPlan(e)&&!S.isRH,canDecide=c.status==="attente"&&S.isRH;
  return `<div class="dlg-head"><div><h2>${esc(empName(e))}</h2><p class="muted small">${esc(e.equipe||"")}, oubli de pointage signalé</p></div><span class="spacer"></span><span class="chip ${st[1]}">${st[0]}</span><button class="btn" data-a="close">Fermer</button></div>
   <div class="dlg-body">
    <table><thead><tr><th>Pointage oublié</th><th>Jour</th><th>Heure</th></tr></thead><tbody>${(c.items||[]).map((i,n)=>`<tr><td>${esc(T[i.t]||i.t)}</td><td>${esc(longDay(dKey(i.ts)))}</td><td>${canDecide?`<input id="corr_h${n}" type="time" value="${hhmm(i.ts)}" aria-label="Heure retenue">`:hhmm(i.ts)}</td></tr>`).join("")}</tbody></table>
    ${c.motif?`<p>Explication du salarié : ${esc(c.motif)}</p>`:""}
    <p class="small muted">Signalé le ${c.at?new Date(c.at).toLocaleString("fr-FR",{dateStyle:"short",timeStyle:"short"}):""}, ${esc(corrSrc(c))}.</p>
    <p class="row-flex"><button class="btn link" data-a="detail" data-id="${esc(c.emp)}">Voir les pointages du salarié</button></p>
    ${c.avis?`<p>Avis du responsable : <span class="chip ${c.avis.ok?"ok":"crit"}">${c.avis.ok?"Favorable":"Défavorable"}</span> ${uname(c.avis.by)}${c.avis.comment?" : "+esc(c.avis.comment):""}</p>`:""}
    ${c.decision?`<p>Décision RH : ${c.decision.ok?"acceptée":"refusée"} par ${uname(c.decision.by)} le ${new Date(c.decision.at).toLocaleDateString("fr-FR")}${c.decision.comment?" : "+esc(c.decision.comment):""}</p>`:""}
    ${canAvis||canDecide?`<label class="f" style="margin-top:12px">Commentaire<input id="corr_c" type="text" placeholder="Facultatif, visible par le salarié"></label>`:""}
    ${canAvis?`<p class="row-flex" style="margin-top:12px"><button class="btn primary" data-a="corrAvis" data-ok="1">Avis favorable</button><button class="btn danger" data-a="corrAvis" data-ok="0">Avis défavorable</button></p>`:""}
    ${canDecide?`<p class="small muted" style="margin-top:12px">Vous pouvez ajuster l’heure avant d’accepter. Le pointage ajouté porte la mention « correction » et l’opération est inscrite dans l’historique du mois.</p><p class="row-flex"><button class="btn primary" data-a="corrDecide" data-ok="1">Accepter et corriger le pointage</button><button class="btn danger" data-a="corrDecide" data-ok="0">Refuser</button></p>`:""}
   </div>`;}
async function corrAccept(c,comment){const applied=(c.items||[]).map((i,n)=>{const el=$("#corr_h"+n),k=dKey(i.ts);return {t:i.t,ts:el&&el.value?tsAt(k,el.value):i.ts};});
  const byMonth=new Map();for(const i of applied){const m=mKey(i.ts);if(!byMonth.has(m))byMonth.set(m,[]);byMonth.get(m).push(i);}
  const motif="Oubli signalé par le salarié"+(c.motif?" : "+c.motif:"");
  for(const [m,L] of byMonth)await mutateMonth(c.emp,m,d=>{for(const i of L){d.p.push({id:rid(),t:i.t,ts:i.ts,src:"correction",corr:c.id,by:S.uid,at:Date.now(),motif});d.log.push({at:Date.now(),by:S.uid,action:"Correction",detail:T[i.t]+" du "+shortDay(dKey(i.ts))+" à "+hhmm(i.ts)+" (oubli signalé par le salarié)",motif:c.motif||""});}});
  await S.db.doc("corrections/"+c.id).update({status:"acceptee",decision:{by:S.uid,at:Date.now(),ok:true,comment,items:applied}});}
/* Tablette : formulaire de signalement */
function corrDelai(){return +S.settings.corrDelaiH||24;}
function corrForm(e){const now=new Date(),today=dKey(now),hier=dKey(addDays(now,-1));
  return `<p class="state"><b>Signaler un oubli de pointage</b></p>
   <label class="f">Pointage oublié<select id="kr_t">${CORR_T.map(t=>`<option value="${t}">${T[t]}</option>`).join("")}</select></label>
   <div class="row-flex"><label class="f">Jour<select id="kr_d"><option value="${today}">Aujourd’hui</option><option value="${hier}">Hier</option></select></label><label class="f">Heure<input id="kr_h" type="time"></label></div>
   <label class="f">Explication (facultatif)<input id="kr_m" maxlength="300" style="min-height:44px"></label>
   <p class="small muted">Possible jusqu’à ${corrDelai()} h après l’heure oubliée. Votre responsable puis les RH valident la correction.</p>
   <div class="actions" style="margin-top:10px"><button class="big in" data-a="corrSend" ${S.k.busy?"disabled":""}>Envoyer</button></div>
   <p style="margin-top:12px;text-align:center"><button class="btn" data-a="corrBack">Revenir</button></p>`;}
async function corrSave(e,items,motif,src){const c={emp:e.id,day:dKey(items[0].ts),items,motif:(motif||"").slice(0,300),status:"attente",at:Date.now(),src,...(S.uid?{by:S.uid}:{}),...(S.borneId?{borne:S.borneId}:{})};
  const ref=S.db.collection("corrections").doc();await ref.set(c);return {...c,id:ref.id};}
