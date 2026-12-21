"use strict";
// Proposition automatique de planning.
/* ---------- Proposition de planning ---------- */
const slugT=t=>String(t||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")||"equipe";
async function loadBesoins(team){try{const sn=await S.db.doc("plannings/besoins_"+slugT(team)).get();return sn.exists?JSON.parse(JSON.stringify(sn.data().grid||{})):{};}catch(e){return {};}}
function sugMembers(team){return [...S.employees.values()].filter(e=>e.actif!==false&&e.equipe===team&&e.regime!=="forfait").sort(cmpEmp);}
function sugWorked(o,k,dks){const i=dks.indexOf(k);if(i>=0){const v=o.cells.get(k);return !!(v&&v.t==="w");}const d=o.an.days.get(k);return !!(d&&(d.shifts.length||d.val!=null));}
function sugCanTake(o,i,k,v,a,b,dur,dks){const st=S.settings,e=o.e;
  if(o.hours+dur>o.max)return false;
  if(o.minor&&(dur>8*H||nightMs(a,b)>0))return false;
  const rest=(o.minor?12:st.reposQuotidien)*H;
  let prevEnd=null;if(i>0){const pv=o.cells.get(dks[i-1]);if(pv&&pv.t==="w")prevEnd=shiftBounds(dks[i-1],pv)[1];}else{const d=o.an.days.get(dKey(addDays(parseDay(k),-1)));if(d&&d.shifts.length)prevEnd=d.last;}
  if(prevEnd!=null&&a-prevEnd<rest)return false;
  if(i<6){const nv=o.cells.get(dks[i+1]);if(nv&&nv.t==="w"&&shiftBounds(dks[i+1],nv)[0]-b<rest)return false;}
  let n=1;for(let j=1;j<=7;j++){const kk=dKey(addDays(parseDay(k),-j));if(sugWorked(o,kk,dks))n++;else break;}
  for(let j=1;j<=6&&i+j<7;j++){if(sugWorked(o,dks[i+j],dks))n++;else break;}
  if(n>(st.maxConsec||6))return false;
  if(parseDay(k).getDay()===0){const nD=Math.max(1,+st.maxDimConsec||3);let all=true;for(let j=1;j<=nD;j++){if(!sugWorked(o,dKey(addDays(parseDay(k),-7*j)),dks)){all=false;break;}}if(all)return false;}
  return true;}
function sugSimAlerts(o,dks){const e=o.e,src=S.pointages,act=punchesIn(src,e.id).filter(p=>p.t!=="abs"),done=new Set(act.filter(p=>!p.x&&(p.t==="in"||DECL(p.t))).map(p=>dKey(p.ts))),syn=[],wk=new Set(dks);
  for(const doc of S.plans.values()){const c=doc.cells&&doc.cells[e.id];if(!c)continue;for(const [k,v] of Object.entries(c))if(v&&v.t&&!done.has(k)&&!wk.has(k))syn.push(...synth(k,v));}
  for(const [k,v] of o.cells)if(v.t==="w"&&!done.has(k))syn.push(...synth(k,v));
  const an=analyze(e,[...act,...syn],Date.now(),{all:true}),out=[];
  for(const k of dks){const d=an.days.get(k);if(d)for(const a of d.alerts)if(a.lvl!=="info"&&a.code!=="open")out.push({...a,day:k});}
  const w=an.weeks.get(dks[0]);if(w)for(const a of w.alerts)if(a.lvl!=="info")out.push(a);
  return {alerts:out,work:w?w.work:0};}
function buildSuggestion(team,grid,keep,rest){
  const st=S.settings,ws=S.week,dks=[0,1,2,3,4,5,6].map(i=>dKey(addDays(ws,i))),T=tpls(),info=[];
  for(const e of sugMembers(team)){const pt=e.regime==="partiel",c=+e.heuresContrat||0;
    const o={e,an:planAn(e),cells:new Map(),fixed:new Set(),hours:0,target:(pt?c:st.seuilHN)*H,max:(pt?Math.min(c*4/3,34.98):st.maxSemaine)*H,minor:ageAt(e.naissance,+ws)<18,we:0,weW:0,prev:new Map()};
    if(o.minor)o.max=Math.min(o.max,35*H);
    for(let j=1;j<=28;j++){const k=dKey(addDays(ws,-j)),d=o.an.days.get(k);if(d&&d.shifts.length){const w=parseDay(k).getDay();if(w===0)o.we+=1.5;else if(w===6)o.we+=1;}}
    for(let j=0;j<7;j++){const pv=planCell(e.id,dKey(addDays(ws,j-7)));if(pv&&pv.t==="w")o.prev.set(j,pv.c);}
    for(let j=0;j<7;j++){const k=dks[j],v=planCell(e.id,k);if(!v)continue;if(v.t==="a"||(keep&&(v.t==="w"||v.t==="r"||v.t==="j"))){o.cells.set(k,v);o.fixed.add(k);if(v.t==="w"){const [a,b]=shiftBounds(k,v);o.hours+=b-a-(+v.p||0)*M;}}}
    info.push(o);}
  const cover={},slots=[],short=[];
  for(let i=0;i<7;i++)for(const t of T){const need=+((grid[t.c]||{})[i]||0);if(!need)continue;let have=0;for(const o of info){const v=o.cells.get(dks[i]);if(v&&v.t==="w"&&v.c===t.c)have++;}
    cover[t.c+"|"+i]={need,have,fixed:have};for(let n=have;n<need;n++)slots.push({i,t});}
  slots.sort((x,y)=>{const wx=parseDay(dks[x.i]).getDay(),wy=parseDay(dks[y.i]).getDay(),px=wx===0?0:wx===6?1:2,py=wy===0?0:wy===6?1:2;return px-py||x.i-y.i;});
  for(const sl of slots){const k=dks[sl.i],t=sl.t,v={t:"w",c:t.c,s:t.s,e:t.e,p:+t.p||0,br:t.br||null},[a,b]=shiftBounds(k,v),dur=b-a-v.p*M,wd=parseDay(k).getDay();let best=null,bs=Infinity;
    for(const o of info){if(o.cells.has(k)||(o.e.entree&&o.e.entree>k)||(o.e.sortie&&o.e.sortie<=k))continue;if(!sugCanTake(o,sl.i,k,v,a,b,dur,dks))continue;
      let sc=0;const after=o.hours+dur;if(after>o.target)sc+=1000+(after-o.target)/H*100;
      if(wd===0||wd===6)sc+=40*(o.we+o.weW*1.5)+(wd===0?20:0)*o.we;
      sc+=o.hours/H*2;if(o.prev.get(sl.i)===t.c)sc-=5;
      let n=0;for(let j=1;j<=6;j++){if(sugWorked(o,dKey(addDays(parseDay(k),-j)),dks))n++;else break;}sc+=3*n;
      if(sc<bs){bs=sc;best=o;}}
    if(!best){short.push(sl);continue;}
    best.cells.set(k,v);best.hours+=dur;if(wd===0||wd===6)best.weW++;cover[t.c+"|"+sl.i].have++;}
  if(rest)for(const o of info)for(const k of dks)if(!o.cells.has(k)&&!(o.e.entree&&o.e.entree>k))o.cells.set(k,{t:"r"});
  let alerts=0;for(const o of info){const r=sugSimAlerts(o,dks);o.alerts=r.alerts;alerts+=r.alerts.filter(a=>a.lvl==="crit").length;}
  return {team,dks,info,cover,short,keep,alerts,T};}
function sugDlg(){const P=S.sug;if(!P)return "";if(P.res)return sugResultHtml();
  const ws=S.week,dks=[0,1,2,3,4,5,6].map(i=>dKey(addDays(ws,i))),teams=myTeams(),T=tpls(),mem=P.team?sugMembers(P.team):[];
  const absN=mem.reduce((n,e)=>n+dks.filter(k=>{const v=planCell(e.id,k);return v&&v.t==="a";}).length,0);
  return `<div class="dlg-head"><div><h2>Proposer un planning</h2><p class="muted small">${weekLabel(ws)}</p></div><span class="spacer"></span><button class="btn" data-a="close">Fermer</button></div><div class="dlg-body">
   <div class="toolbar" style="margin-top:0"><label class="f">Équipe<select id="sg_team">${teams.map(t=>`<option ${P.team===t?"selected":""}>${esc(t)}</option>`).join("")}</select></label>
    <p class="muted small" style="align-self:flex-end;margin:0 0 10px">${mem.length} salarié${mem.length>1?"s":""} disponibles à planifier${absN?", "+absN+" jour"+(absN>1?"s":"")+" d’absence déjà prévus":""}. Forfaits jours exclus.</p></div>
   <p class="muted small">Nombre de personnes nécessaires sur chaque horaire, chaque jour. Les valeurs viennent du modèle de l’équipe : ajustez-les pour cette semaine si besoin.</p>
   ${P.loading?`<p class="muted">Chargement du modèle de l’équipe…</p>`:`<div class="tablewrap"><table><thead><tr><th>Horaire</th>${dks.map(k=>{const d=parseDay(k);return `<th class="c">${JC[d.getDay()]} ${d.getDate()}${ferie(k)?`<span class="fer">${esc(ferie(k))}</span>`:""}</th>`;}).join("")}<th class="c">Heures</th></tr></thead>
    <tbody>${T.map(t=>{const per=(()=>{const [a,b]=shiftBounds(dks[0],t);return b-a-(+t.p||0)*M;})(),tot=[0,1,2,3,4,5,6].reduce((s,d)=>s+(+((P.grid[t.c]||{})[d]||0)),0);
      return `<tr><td><span class="pchip tc${t.k}"><b>${esc(t.c)}</b> ${esc(t.s)}–${esc(t.e)}</span></td>${[0,1,2,3,4,5,6].map(d=>`<td class="c"><input id="bs_${esc(t.c)}_${d}" data-fresh type="number" min="0" max="99" inputmode="numeric" value="${(P.grid[t.c]||{})[d]||""}" placeholder="0" style="width:62px;text-align:center"></td>`).join("")}<td class="c small muted">${tot?fmtShort(tot*per):""}</td></tr>`;}).join("")}</tbody></table></div>`}
   <div style="margin-top:12px;display:flex;flex-direction:column;gap:8px">
    <label class="catl"><input id="sg_keep" type="checkbox" ${P.keep!==false?"checked":""}> Garder ce qui est déjà saisi cette semaine (rotations, horaires, repos) ; les absences sont toujours conservées</label>
    <label class="catl"><input id="sg_rest" type="checkbox" ${P.rest!==false?"checked":""}> Marquer en repos les jours non travaillés</label></div>
   <p class="row-flex" style="margin-top:14px"><button class="btn primary" data-a="sugRun" ${P.loading?"disabled":""}>Calculer la proposition</button><button class="btn" data-a="sugSave" ${P.loading?"disabled":""}>Enregistrer comme modèle de l’équipe</button></p>
   <p class="small muted">Ordre de priorité : limiter les heures supplémentaires, puis répartir équitablement heures supplémentaires et week-ends, respecter les rotations déjà saisies, et enfin garder les horaires de la semaine précédente. Chaque affectation respecte le repos quotidien, les jours d’affilée, les dimanches, les plafonds hebdomadaires et les règles des mineurs.</p></div>`;}
function sugResultHtml(){const P=S.sug,R=P.res,dks=R.dks,today=dKey(Date.now());
  const need=Object.values(R.cover).reduce((a,c)=>a+c.need,0),done=Object.values(R.cover).reduce((a,c)=>a+Math.min(c.have,c.need),0);
  const hs=R.info.reduce((a,o)=>a+Math.max(0,o.hours-o.target),0),under=R.info.filter(o=>o.hours<o.target-0.5*H);
  const codes=R.T.filter(t=>dks.some((k,i)=>R.cover[t.c+"|"+i]));
  const cov=codes.map(t=>`<tr><td><span class="pchip tc${t.k}"><b>${esc(t.c)}</b> ${esc(t.s)}–${esc(t.e)}</span></td>${dks.map((k,i)=>{const c=R.cover[t.c+"|"+i];if(!c)return `<td class="c muted">–</td>`;const ok=c.have>=c.need;return `<td class="c"><span class="chip ${ok?"ok":"crit"}">${Math.min(c.have,c.need)} / ${c.need}</span></td>`;}).join("")}</tr>`).join("");
  const rows=R.info.map(o=>{const c=o.alerts.filter(a=>a.lvl==="crit").length,w=o.alerts.filter(a=>a.lvl==="warn").length,hsx=Math.max(0,o.hours-o.target);
    return `<tr><td class="name"><b>${esc(dispName(o.e))}</b><span>${esc(REG[o.e.regime]||"")}${o.e.regime==="partiel"?" "+esc(o.e.heuresContrat)+" h":""}</span></td>${dks.map(k=>{const v=o.cells.get(k),fx=o.fixed.has(k);return `<td class="c" style="${fx?"opacity:.6":""}" title="${fx?"Déjà saisi":"Proposé"}">${v?chipFor(v):""}</td>`;}).join("")}
      <td class="c"><b>${fmtShort(o.hours)}</b>${hsx>0?`<br><span class="small" style="color:var(--amber)">dont HS ${fmtShort(hsx)}</span>`:o.hours<o.target-0.5*H?`<br><span class="small muted">sous ${fmtShort(o.target)}</span>`:""}</td>
      <td class="c" title="${esc(o.alerts.map(a=>(a.day?shortDay(a.day)+" : ":"")+a.msg).join("\n"))}">${c?`<span class="chip crit">${c}</span> `:""}${w?`<span class="chip warn">${w}</span>`:""}${!c&&!w?"–":""}</td></tr>`;}).join("");
  return `<div class="dlg-head"><div><h2>Proposition : ${esc(R.team)}</h2><p class="muted small">${weekLabel(S.week)}</p></div><span class="spacer"></span><button class="btn" data-a="close">Fermer</button></div><div class="dlg-body">
   <div class="kpis"><div class="stat ${done<need?"crit":""}"><b>${done} / ${need}</b>postes pourvus</div><div class="stat"><b>${fmtShort(R.info.reduce((a,o)=>a+o.hours,0))}</b>heures planifiées</div>
    <div class="stat ${hs?"warn":""}"><b>${fmtShort(hs)}</b>heures supplémentaires</div><div class="stat"><b>${under.length}</b>salariés sous leur durée</div><div class="stat ${R.alerts?"crit":""}"><b>${R.alerts}</b>alertes bloquantes</div></div>
   ${R.short.length?`<div class="notice crit">${R.short.length} poste${R.short.length>1?"s":""} impossible${R.short.length>1?"s":""} à pourvoir sans enfreindre une règle ou dépasser les plafonds : renfort, intérim ou ajustement du besoin à prévoir.</div>`:""}
   <h3 style="margin-top:0">Couverture des besoins</h3><div class="tablewrap"><table><thead><tr><th>Horaire</th>${dks.map(k=>{const d=parseDay(k);return `<th class="c">${JC[d.getDay()]} ${d.getDate()}</th>`;}).join("")}</tr></thead><tbody>${cov||`<tr><td colspan="8" class="muted">Aucun besoin saisi.</td></tr>`}</tbody></table></div>
   <h3>Planning proposé</h3><div class="tablewrap"><table class="wide"><thead><tr><th>Salarié</th>${dks.map(k=>{const d=parseDay(k);return `<th class="c">${JC[d.getDay()]} ${d.getDate()}</th>`;}).join("")}<th class="c">Heures</th><th class="c">Alertes</th></tr></thead><tbody>${rows}</tbody></table></div>
   <p class="small muted">Les cases atténuées étaient déjà saisies et sont conservées. Rien n’est enregistré tant que vous n’appliquez pas la proposition ; vous pourrez ensuite tout ajuster à la main.</p>
   <p class="row-flex" style="margin-top:12px"><button class="btn primary" data-a="sugApply">Appliquer au planning</button><button class="btn" data-a="sugBack">Modifier les besoins</button></p></div>`;}
