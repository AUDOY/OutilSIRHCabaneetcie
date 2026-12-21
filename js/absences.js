"use strict";
// Absences : calendrier, filtres, compteurs de congés payés.
/* ---------- Absences ---------- */
const FAM=[["cp","Congés payés","CP","tc1"],["rtt","RTT","RTT","tc3"],["exc","Congés exceptionnels et familiaux","Exc.","tc4"],["ss","Sans solde et congé parental","SS","tc6"],
  ["mal","Maladie, maternité, mi-temps thérapeutique","Mal.","tc5"],["at","Accident du travail ou de trajet","AT","tc2"],["sanc","Sanctions (mise à pied, départ)","Sanc.","f-sanc"],
  ["inj","Absences injustifiées et retards","Inj.","f-inj"],["aut","Autres (délégation, récupération, préavis…)","Autre","f-autre"]];
const CATFAM={cp:"cp",aaj_cp:"cp",rtt:"rtt",evenementiel:"exc",mariage:"exc",mariage_enfant:"exc",deces_enfant:"exc",deces_famille:"exc",handicap_enfant:"exc",naissance:"exc",naissance_supp:"exc",paternite:"exc",jdc:"exc",enfant_malade:"exc",deuil:"exc",hospit_enfant:"exc",
  css:"ss",aaj_ss:"ss",aa_ss:"ss",parental:"ss",maladie:"mal",maternite:"mal",tpt:"mal",at:"at",at_h:"at",trajet:"at",map_disc:"sanc",map_cons:"sanc",da_sanction:"sanc",injustifiee:"inj",retard:"inj"};
const famOf=c=>CATFAM[c]||"aut",famInfo=f=>FAM.find(x=>x[0]===f)||FAM[FAM.length-1];
function cpBounds(off){const [mm,dd]=String(S.settings.debutCP||"06-01").split("-").map(Number),d=new Date();let start=new Date(d.getFullYear(),mm-1,dd);if(start>d)start=new Date(d.getFullYear()-1,mm-1,dd);
  start=new Date(start.getFullYear()+(off||0),mm-1,dd);return {start,end:new Date(start.getFullYear()+1,mm-1,dd)};}
function absPeriod(){const v=S.absPer||"cp";if(v==="civil"){const y=new Date().getFullYear();return {key:"civil"+y,from:new Date(y,0,1),to:new Date(y+1,0,1),label:"Année "+y};}
  const b=cpBounds(v==="cpPrev"?-1:0);return {key:v+dKey(b.start),from:b.start,to:b.end,label:"Du "+frDate(dKey(b.start))+" au "+frDate(dKey(addDays(b.end,-1)))};}
function planCellAny(id,k){return planCell(id,k)||planCell(id,k,S.plansX);}
function demFileFor(emp,k){for(const d of (S.dems||new Map()).values())if(d.emp===emp&&d.status==="acceptee"&&d.file&&d.from<=k&&(d.to||d.from)>=k)return d.file;return null;}
function absForRange(map,fromK,toK){const today=dKey(Date.now()),ent=new Map(),put=(emp,k,o)=>{if(!ent.has(emp))ent.set(emp,new Map());ent.get(emp).set(k,o);},has=(emp,k)=>ent.has(emp)&&ent.get(emp).has(k);
  for(const d of map.values())for(const p of (d.p||[])){if(p.x||p.t!=="abs"||p.cat==="repos")continue;const k=dKey(p.ts);if(k<fromK||k>=toK)continue;
    put(d.emp,k,{k,cat:p.cat,h:+p.heures||0,src:"justifiée",motif:p.motif||"",file:p.file||null});}
  for(const pl of [S.plans,S.plansX])for(const doc of pl.values()){for(const [emp,days] of Object.entries(doc.cells||{}))for(const [k,v] of Object.entries(days||{})){
    if(!v||v.t!=="a"||v.cat==="repos"||k<fromK||k>=toK||has(emp,k))continue;put(emp,k,{k,cat:v.cat,h:+v.h||0,src:k>today?"planifiée":"prévue au planning",motif:"",file:demFileFor(emp,k)});}}
  return ent;}
async function loadAbsences(per){
  S.absLoading=true;
  try{const fromK=dKey(per.from),toK=dKey(per.to);
    const map=await loadMonths(monthsBetween(per.from,addDays(per.to,-1)));await loadPlans(per.from,addDays(per.to,-1));
    S.absData={key:per.key,ent:absForRange(map,fromK,toK)};}
  catch(e){S.absData={key:per.key,ent:new Map(),err:e.message||e.code};}
  S.absLoading=false;renderAll();
}
function cpCount(e,keys){const set=new Set(keys);let n=0;const ouvr=cpMode()==="ouvrables";
  for(const k of keys){const d=parseDay(k),w=d.getDay();if(!dayCounts(k))continue;n++;
    if(ouvr&&w===5){const sat=dKey(addDays(d,1));if(!set.has(sat)&&!ferie(sat)){const pv=planCellAny(e.id,sat);if(!pv||pv.t!=="w")n++;}}}
  return n;}
function absStats(e){const per=absPeriod(),list=[...((S.absData&&S.absData.ent.get(e.id))||new Map()).values()].sort((a,b)=>a.k<b.k?-1:1),today=dKey(Date.now());
  const fam={},famH={},cpPast=[],cpFut=[];
  for(const x of list){const f=famOf(x.cat);if(f==="cp"){(x.k<=today?cpPast:cpFut).push(x.k);continue;}if(x.h)famH[f]=(famH[f]||0)+x.h;else fam[f]=(fam[f]||0)+1;}
  const cpPris=cpCount(e,cpPast),cpPlan=cpCount(e,cpFut),b=cpBounds(0),cur=(S.absPer||"cp")==="cp";
  const droits=e.cp&&e.cp.debut===dKey(b.start)?(+e.cp.droits||0)+(+e.cp.n1||0)+(e.cp.mvts||[]).reduce((a,m)=>a+(+m.j||0),0):null;
  const ouvr=(S.settings.cpMode||"ouvrables")!=="ouvres",rate=ouvr?2.5:25/12,cap=ouvr?30:25;
  const st=e.entree&&parseDay(e.entree)>b.start?parseDay(e.entree):b.start,now=new Date();
  let mois=(now.getFullYear()-st.getFullYear())*12+now.getMonth()-st.getMonth();if(now.getDate()<st.getDate())mois--;mois=Math.max(0,mois);
  const acquis=Math.min(cap,Math.ceil(mois*rate*2)/2);
  return {list,fam,famH,cpPris,cpPlan,droits:cur?droits:null,solde:cur&&droits!=null?droits-cpPris:null,acquis:cur?acquis:null,per};}
const fmtD=(j,h)=>{const a=[];if(j)a.push(fmtJ(j));if(h)a.push(String(Math.round(h*100)/100).replace(".",",")+" h");return a.join(" + ")||"–";};
function absEmps(){let emps=[...S.employees.values()].filter(e=>e.actif!==false);if(S.absTeam)emps=emps.filter(e=>e.equipe===S.absTeam);
  if(S.absQ){const q=S.absQ.toLowerCase();emps=emps.filter(e=>(empName(e)+" "+(e.matricule||"")).toLowerCase().includes(q));}return emps.sort(cmpEmp);}
function legendHtml(){return `<div class="legend">${FAM.map(f=>`<span><i class="${f[3]}"></i>${esc(f[1])}</span>`).join("")}<span><i class="tc1 plan"></i>Planifiée (à venir)</span></div>`;}
function rhAbsences(){
  const per=absPeriod(),A=S.absData,teams=teamsList(),u=(S.settings.cpMode||"ouvrables")!=="ouvres"?"ouvrables":"ouvrés";
  const bar=`<div class="toolbar"><label class="f">Période<select id="absPer"><option value="cp" ${(S.absPer||"cp")==="cp"?"selected":""}>Congés payés en cours</option><option value="cpPrev" ${S.absPer==="cpPrev"?"selected":""}>Période de congés précédente</option><option value="civil" ${S.absPer==="civil"?"selected":""}>Année civile ${new Date().getFullYear()}</option></select></label>
    <label class="f">Équipe<select id="absTeam"><option value="">Toutes les équipes</option>${teams.map(t=>`<option ${S.absTeam===t?"selected":""}>${esc(t)}</option>`).join("")}</select></label>
    <label class="f">Rechercher<input id="abs_q" type="search" placeholder="Nom ou matricule" value="${esc(S.absQ||"")}"></label>
    <div class="seg" role="group" aria-label="Affichage"><span>Vue</span><button aria-pressed="${S.absView!=="cal"&&S.absView!=="list"}" data-a="absView" data-v="cpt">Compteurs</button><button aria-pressed="${S.absView==="cal"}" data-a="absView" data-v="cal">Calendrier</button><button aria-pressed="${S.absView==="list"}" data-a="absView" data-v="list">Liste</button></div>
    <button class="btn" data-a="absReload" style="align-self:flex-end">Actualiser</button></div><p class="muted small">${per.label}. Congés payés en jours ${u}. Sources : absences justifiées dans les pointages et absences saisies au planning.</p>`;
  if(!A||A.key!==per.key){if(!S.absLoading){S.absLoading=true;setTimeout(()=>loadAbsences(per),0);}return bar+`<p class="muted">Lecture des absences…</p>`;}
  if(A.err)return bar+`<div class="notice crit">Lecture impossible : ${esc(A.err)}</div>`;
  const emps=absEmps();
  if(S.absView==="cal")return bar+absFilters()+legendHtml()+absMonthHtml(emps,per);
  if(S.absView==="list")return bar+absFilters(true)+absListHtml(emps);
  const cur=(S.absPer||"cp")==="cp";
  const rows=emps.map(e=>{const x=absStats(e),f=k=>fmtD(x.fam[k],x.famH[k]);
    return `<tr class="clickable" data-a="absDetail" data-id="${esc(e.id)}" tabindex="0"><td class="name"><b>${esc(dispName(e))}</b><span>${esc(e.equipe||"")}</span></td>
     ${cur?`<td class="c">${x.droits==null?`<span class="muted">à saisir</span>`:fmtJ(x.droits)}</td>`:""}<td class="c">${x.cpPris?fmtJ(x.cpPris):"–"}</td><td class="c">${x.cpPlan?fmtJ(x.cpPlan):"–"}</td>
     ${cur?`<td class="c">${x.solde==null?"–":`<b class="${x.solde<0?"chip crit":""}">${fmtJ(x.solde)}</b>`}</td><td class="c small muted">${fmtJ(x.acquis)}</td>`:""}
     <td class="c">${f("rtt")}</td><td class="c">${f("exc")}</td><td class="c">${f("ss")}</td><td class="c">${f("mal")}</td><td class="c">${f("at")}</td><td class="c">${f("inj")}</td><td class="c">${fmtD((x.fam.sanc||0)+(x.fam.aut||0),(x.famH.sanc||0)+(x.famH.aut||0))}</td></tr>`;}).join("");
  return bar+`<div class="row-flex" style="margin-bottom:10px">${cur?`<button class="btn" data-a="cpBulk">Saisir les droits CP</button>`:""}<button class="btn" data-a="absCsv">Exporter les compteurs</button></div>
   <div class="tablewrap"><table class="wide"><thead><tr><th>Salarié</th>${cur?`<th class="c">CP : droits</th>`:""}<th class="c">CP pris</th><th class="c">CP planifiés</th>${cur?`<th class="c">CP : solde</th><th class="c">CP en cours d’acquisition</th>`:""}
   <th class="c">RTT</th><th class="c">Exceptionnels</th><th class="c">Sans solde</th><th class="c">Maladie</th><th class="c">AT, trajet</th><th class="c">Injustifiées</th><th class="c">Autres</th></tr></thead>
   <tbody>${rows||`<tr><td colspan="13" class="muted" style="padding:24px">Aucun salarié dans cette sélection.</td></tr>`}</tbody></table></div>
   <p class="small muted" style="margin-top:10px">Droits : solde à prendre au début de la période, saisi par les RH. Solde = droits − pris. « En cours d’acquisition » est une estimation (${S.settings.cpMode==="ouvres"?"2,08":"2,5"} j par mois depuis le début de période ou l’entrée), hors absences non assimilées à du travail effectif. Ouvrez une ligne pour le calendrier et le détail.</p>`;
}
function absMatch(x){const f=S.absMotif||"";if(!f)return true;if(f.startsWith("fam:"))return famOf(x.cat)===f.slice(4);return x.cat===f;}
function absFiltered(id){const m=(S.absData&&S.absData.ent.get(id))||new Map();if(!S.absMotif)return m;const o=new Map();for(const [k,x] of m)if(absMatch(x))o.set(k,x);return o;}
function absSortEmps(emps){const by=S.absSort||"nom",cnt=e=>absFiltered(e.id).size;const L=emps.slice();
  L.sort((a,b)=>(S.absGroup?(a.equipe||"").localeCompare(b.equipe||"","fr"):0)||(by==="nb"?cnt(b)-cnt(a):by==="equipe"?(a.equipe||"").localeCompare(b.equipe||"","fr"):0)||cmpEmp(a,b));return L;}
function absFilters(list){const m=S.absMotif||"";
  return `<div class="toolbar" style="margin-top:0"><label class="f">Motif<select id="absMotif"><option value="">Tous les motifs</option><optgroup label="Familles">${FAM.map(f=>`<option value="fam:${f[0]}" ${m==="fam:"+f[0]?"selected":""}>${esc(f[1])}</option>`).join("")}</optgroup>
   <optgroup label="Motifs">${ABS_LIST.filter(([c])=>c!=="repos").map(([c,l])=>`<option value="${c}" ${m===c?"selected":""}>${esc(l)}</option>`).join("")}</optgroup></select></label>
   ${list?`<label class="f">Du<input id="absFrom" type="date" value="${esc(S.absFrom||"")}"></label><label class="f">Au<input id="absTo" type="date" value="${esc(S.absTo||"")}"></label>`:
   `<label class="f">Classer par<select id="absSort">${[["nom","Salarié (nom ou prénom)"],["equipe","Équipe"],["nb","Nombre d’absences"]].map(([v,l])=>`<option value="${v}" ${(S.absSort||"nom")===v?"selected":""}>${l}</option>`).join("")}</select></label>
   <label class="row-flex" style="padding-bottom:10px"><input id="absGroup" type="checkbox" ${S.absGroup?"checked":""}> Regrouper par équipe</label>`}
   ${S.absMotif||S.absFrom||S.absTo?`<button class="btn link" data-a="absClear" style="align-self:flex-end">Effacer les filtres</button>`:""}</div>`;}
function absListRows(emps){const rows=[];for(const e of emps){for(const x of absFiltered(e.id).values()){if(S.absFrom&&x.k<S.absFrom)continue;if(S.absTo&&x.k>S.absTo)continue;rows.push({e,x});}}
  const c=S.absCol||"date",dir=S.absDir===-1?-1:1,L=(a,b)=>String(a||"").localeCompare(String(b||""),"fr",{sensitivity:"base"});
  rows.sort((a,b)=>dir*(c==="date"?(a.x.k<b.x.k?-1:a.x.k>b.x.k?1:0):c==="salarie"?cmpEmp(a.e,b.e):c==="equipe"?L(a.e.equipe,b.e.equipe):c==="motif"?L(ABS[a.x.cat],ABS[b.x.cat]):c==="statut"?L(a.x.src,b.x.src):0)||(a.x.k<b.x.k?-1:1)||cmpEmp(a.e,b.e));return rows;}
function absListHtml(emps){const rows=absListRows(emps),c=S.absCol||"date",dir=S.absDir===-1?-1:1;
  const th=(k,l)=>`<th><button class="btn link" data-a="absCol" data-v="${k}" style="padding:0;color:var(--ink);text-decoration:none;font-weight:700">${l}${c===k?(dir>0?" ▲":" ▼"):""}</button></th>`;
  const tot={};for(const r of rows){const f=famOf(r.x.cat);tot[f]=(tot[f]||0)+1;}
  return `<p class="muted small">${rows.length} absence${rows.length>1?"s":""} ; cliquez sur un en-tête de colonne pour trier.</p>
   ${rows.length?`<div class="legend">${FAM.filter(f=>tot[f[0]]).map(f=>`<span><i class="${f[3]}"></i>${esc(f[1])} : ${tot[f[0]]}</span>`).join("")}</div>`:""}
   <div class="tablewrap"><table class="wide"><thead><tr>${th("date","Date")}${th("salarie","Salarié")}${th("equipe","Équipe")}${th("motif","Motif")}<th class="c">Durée</th>${th("statut","Statut")}<th>Commentaire</th><th>Justificatif</th></tr></thead>
   <tbody>${rows.slice(0,1500).map(({e,x})=>{const f=famInfo(famOf(x.cat));return `<tr class="clickable" data-a="absDetail" data-id="${esc(e.id)}"><td>${shortDay(x.k)} ${x.k.slice(0,4)}</td><td>${esc(dispName(e))}</td><td>${esc(e.equipe||"")}</td><td><span class="pchip ${f[3]}">${esc(f[2])}</span> ${esc(ABS[x.cat]||x.cat)}</td><td class="c">${x.h?String(x.h).replace(".",",")+" h":"1 j"}</td><td>${esc(x.src)}</td><td>${esc(x.motif||"")}</td><td>${x.file?"📎":""}</td></tr>`;}).join("")||`<tr><td colspan="8" class="muted" style="padding:20px">Aucune absence pour ces critères.</td></tr>`}</tbody></table></div>
   ${rows.length?`<p style="margin-top:10px"><button class="btn" data-a="absListCsv">Exporter la liste (CSV)</button></p>`:""}`;}
function absMonthHtml(emps,per){
  let m0=S.absMonth;if(!m0||m0<new Date(per.from.getFullYear(),per.from.getMonth(),1)||m0>=per.to){const t=new Date();m0=t>=per.from&&t<per.to?new Date(t.getFullYear(),t.getMonth(),1):new Date(per.from.getFullYear(),per.from.getMonth(),1);S.absMonth=m0;}
  const y=m0.getFullYear(),mo=m0.getMonth(),n=new Date(y,mo+1,0).getDate(),today=dKey(Date.now()),ks=[...Array(n)].map((_,i)=>dKey(new Date(y,mo,i+1)));
  const prevOk=new Date(y,mo-1,1)>=new Date(per.from.getFullYear(),per.from.getMonth(),1),nextOk=new Date(y,mo+1,1)<per.to;
  const cnt=ks.map(()=>0);
  emps=absSortEmps(emps);let curT=null;
  const body=emps.map(e=>{const m=absFiltered(e.id);let any=false;
    const tds=ks.map((k,i)=>{const d=parseDay(k),we=d.getDay()===0||d.getDay()===6,x=m.get(k);if(!x)return `<td class="${we?"we":""}"></td>`;any=true;cnt[i]++;const f=famInfo(famOf(x.cat));
      return `<td class="${we?"we":""}"><span class="pchip ${f[3]} ${x.src==="planifiée"?"plan":""}" title="${esc(frDate(k)+" : "+(ABS[x.cat]||"")+(x.h?" ("+x.h+" h)":"")+", "+x.src)}">${esc(f[2])}</span></td>`;}).join("");
    if(!(any||!S.absOnly))return "";let h="";if(S.absGroup&&e.equipe!==curT){curT=e.equipe;h=`<tr class="team-h"><td class="nm" colspan="${n+1}"><b>${esc(curT||"Sans équipe")}</b></td></tr>`;}
    return h+`<tr class="clickable" data-a="absDetail" data-id="${esc(e.id)}"><td class="nm"><b>${esc(dispName(e))}</b>${S.absGroup?"":`<br><span class="small muted">${esc(e.equipe||"")}</span>`}</td>${tds}</tr>`;}).join("");
  return `<div class="row-flex" style="margin-bottom:10px"><button class="btn" data-a="absM" data-d="-1" ${prevOk?"":"disabled"} aria-label="Mois précédent">‹</button><b style="min-width:150px;text-align:center;text-transform:capitalize">${MOIS[mo]} ${y}</b><button class="btn" data-a="absM" data-d="1" ${nextOk?"":"disabled"} aria-label="Mois suivant">›</button>
    <label class="row-flex"><input type="checkbox" id="absOnly" ${S.absOnly?"checked":""}> Seulement les salariés absents ce mois-ci</label></div>
   <div class="tablewrap"><table class="mtab"><thead><tr><th class="nm">Salarié</th>${ks.map(k=>{const d=parseDay(k);return `<th class="${k===today?"td":""}" style="${d.getDay()===0||d.getDay()===6?"color:var(--muted)":""}">${JC[d.getDay()].slice(0,1).toUpperCase()}<br>${d.getDate()}${ferie(k)?"*":""}</th>`;}).join("")}</tr></thead>
   <tbody>${body}<tr><td class="nm small muted">Absents</td>${cnt.map(c=>`<td class="small">${c||""}</td>`).join("")}</tr></tbody></table></div><p class="small muted" style="margin-top:8px">* jour férié. Cliquez sur un salarié pour son détail.</p>`;
}
function miniMonth(y,mo,m,today){const first=new Date(y,mo,1),n=new Date(y,mo+1,0).getDate(),off=(first.getDay()+6)%7;let h=MON.map(j=>`<span class="h">${j.slice(0,1).toUpperCase()}</span>`).join("")+"<span></span>".repeat(off);
  for(let d=1;d<=n;d++){const k=dKey(new Date(y,mo,d)),dt=parseDay(k),we=dt.getDay()===0||dt.getDay()===6,x=m.get(k),f=x?famInfo(famOf(x.cat)):null;
    h+=`<span class="${f?f[3]:""} ${x&&x.src==="planifiée"?"plan":""} ${!x&&we?"we":""} ${ferie(k)?"fe":""} ${k===today?"td":""}" title="${esc(frDate(k)+(x?" : "+(ABS[x.cat]||"")+(x.h?" ("+x.h+" h)":""):"")+(ferie(k)?" ("+ferie(k)+")":""))}">${d}</span>`;}
  return `<div class="mcal"><b>${MOIS[mo]} ${y}</b><div class="mgrid">${h}</div></div>`;}
function cpLedger(e,list){const b=cpBounds(0),k0=dKey(b.start);if(!e.cp||e.cp.debut!==k0)return null;
  let n1=+e.cp.n1||0,n=+e.cp.droits||0;const rows=[],today=dKey(Date.now());
  rows.push({d:k0,l:"Reliquat N-1 au "+frDate(k0),a:n1,b:0,n1,n:0});rows.push({d:k0,l:"Droits N au "+frDate(k0),a:0,b:n,n1,n});
  const ev=[];for(const m of (e.cp.mvts||[]))ev.push({d:m.d||k0,t:"adj",j:+m.j||0,l:"Ajustement"+(m.motif?" : "+m.motif:""),cible:m.cible||"n"});
  const cps=list.filter(x=>famOf(x.cat)==="cp"&&!x.h).map(x=>x.k).sort();let prev=0;
  for(let i=0;i<cps.length;i++){const c=cpCount(e,cps.slice(0,i+1)),w=c-prev;prev=c;if(w)ev.push({d:cps[i],t:"cp",j:w,l:(cps[i]>today?"Congé planifié le ":"Congé pris le ")+frDate(cps[i])});}
  ev.sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:0);
  for(const x of ev){let a=0,bb=0;if(x.t==="adj"){if(x.cible==="n1")a=x.j;else bb=x.j;}else{const u=Math.min(Math.max(n1,0),x.j);a=-u;bb=-(x.j-u);}n1+=a;n+=bb;rows.push({d:x.d,l:x.l,a,b:bb,n1,n});}
  return rows;}
function absDetailDlg(){const e=S.employees.get(S.absDet);if(!e)return "";const x=absStats(e),per=x.per,m=new Map(x.list.map(a=>[a.k,a])),today=dKey(Date.now()),cur=(S.absPer||"cp")==="cp";
  let cals="";for(let d=new Date(per.from.getFullYear(),per.from.getMonth(),1);d<per.to;d=new Date(d.getFullYear(),d.getMonth()+1,1))cals+=miniMonth(d.getFullYear(),d.getMonth(),m,today);
  const byCat={};for(const a of x.list){const c=byCat[a.cat]||(byCat[a.cat]={j:0,h:0});if(a.h)c.h+=a.h;else c.j++;}
  const famCards=FAM.filter(f=>f[0]!=="cp"&&(x.fam[f[0]]||x.famH[f[0]])).map(f=>`<div class="stat"><b>${fmtD(x.fam[f[0]],x.famH[f[0]])}</b>${esc(f[1])}</div>`).join("");
  return `<div class="dlg-head"><div><h2>${esc(empName(e))}</h2><p class="muted small">${esc(e.equipe||"")}, ${esc(REG[e.regime]||"")}, ${per.label.toLowerCase()}</p></div><span class="spacer"></span><button class="btn" data-a="close">Fermer</button></div>
   <div class="dlg-body">
    <h3 style="margin-top:0">Congés payés (jours ${cpUnit()})</h3>
    <div class="cards">${cur?`<div class="stat"><b>${x.droits==null?"à saisir":fmtJ(x.droits)}</b>Droits totaux (N, N-1 et ajustements)</div>`:""}<div class="stat"><b>${fmtJ(x.cpPris)}</b>Pris</div><div class="stat"><b>${fmtJ(x.cpPlan)}</b>Planifiés</div>
     ${cur&&x.solde!=null?`<div class="stat big"><b style="${x.solde<0?"color:var(--red)":""}">${fmtJ(x.solde)}</b>Solde à prendre</div><div class="stat"><b>${fmtJ(x.solde-x.cpPlan)}</b>Solde après congés planifiés</div>`:""}
     ${cur?`<div class="stat"><b>${fmtJ(x.acquis)}</b>En cours d’acquisition (estimation)</div>`:""}</div>
    ${cur&&S.isRH?`<div class="row-flex" style="margin-bottom:10px"><label class="f">Droits N au ${frDate(dKey(per.from))}<input id="abs_cp" type="number" step="0.5" min="0" value="${e.cp&&e.cp.debut===dKey(per.from)?e.cp.droits:""}"></label><button class="btn primary" data-a="absCpSave" style="align-self:flex-end">Enregistrer</button></div>`:""}
    ${cur?(()=>{const L=cpLedger(e,x.list),sg=v=>v?(v>0?"+":"−")+String(Math.abs(Math.round(v*100)/100)).replace(".",","):"";
      return `<h3>Compteurs CP N et N-1, mouvement par mouvement</h3>${L?`<div class="tablewrap"><table><thead><tr><th>Date</th><th>Mouvement</th><th class="c">N-1</th><th class="c">N</th><th class="c">Solde N-1</th><th class="c">Solde N</th></tr></thead><tbody>${L.map(r=>`<tr><td>${frDate(r.d)}</td><td>${esc(r.l)}</td><td class="c">${sg(r.a)}</td><td class="c">${sg(r.b)}</td><td class="c">${fmtJ(r.n1)}</td><td class="c"><b>${fmtJ(r.n)}</b></td></tr>`).join("")}</tbody></table></div><p class="small muted">Les congés pris consomment d’abord le reliquat N-1, puis les droits N.</p>`:`<p class="muted">Saisissez les droits au ${frDate(dKey(per.from))} pour suivre les compteurs.</p>`}
      ${S.isRH?`<div class="row-flex" style="margin-top:10px"><label class="f">Reliquat N-1<input id="abs_n1" type="number" step="0.5" min="0" value="${e.cp&&e.cp.debut===dKey(per.from)&&e.cp.n1!=null?e.cp.n1:""}"></label><button class="btn" data-a="absN1Save" style="align-self:flex-end">Enregistrer</button></div>
       <div class="row-flex" style="margin-top:8px"><label class="f">Ajustement (jours, + ou −)<input id="adj_j" type="number" step="0.5"></label><label class="f">Sur<select id="adj_c"><option value="n">N</option><option value="n1">N-1</option></select></label><label class="f">Date<input id="adj_d" type="date" value="${dKey(Date.now())}"></label><label class="f" style="flex:1">Motif<input id="adj_m" type="text" placeholder="Ex. régularisation, fractionnement"></label><button class="btn" data-a="cpAdj" style="align-self:flex-end">Ajouter le mouvement</button></div>`:""}`;})():""}
    ${famCards?`<h3>Autres absences</h3><div class="cards">${famCards}</div>`:""}
    <h3>Calendrier</h3>${legendHtml()}<div class="mcals">${cals}</div>
    <h3>Détail par nature</h3>${Object.keys(byCat).length?`<ul class="small">${Object.entries(byCat).sort((a,b)=>(ABS[a[0]]||"").localeCompare(ABS[b[0]]||"","fr")).map(([c,v])=>`<li><b>${esc(ABS[c]||c)}</b> : ${fmtD(v.j,v.h)} <span class="muted">(${esc(famInfo(famOf(c))[1])})</span></li>`).join("")}</ul>`:`<p class="muted">Aucune absence sur la période.</p>`}
    ${x.list.length?`<h3>Liste des absences</h3><div class="tablewrap"><table><thead><tr><th>Date</th><th>Nature</th><th class="c">Durée</th><th>Statut</th><th>Commentaire</th><th>Justificatif</th></tr></thead><tbody>
     ${x.list.map(a=>`<tr><td>${shortDay(a.k)} ${parseDay(a.k).getFullYear()}</td><td><span class="pchip ${famInfo(famOf(a.cat))[3]}">${esc(famInfo(famOf(a.cat))[2])}</span> ${esc(ABS[a.cat]||a.cat)}</td><td class="c">${a.h?String(a.h).replace(".",",")+" h":"1 j"}</td><td>${esc(a.src)}</td><td>${esc(a.motif||"")}</td>
       <td>${a.file?`<a href="#" data-a="openFile" data-path="${esc(a.file.id)}">📎 ${esc(a.file.name||"Justificatif")}</a>`:""}</td></tr>`).join("")}</tbody></table></div>`:""}
   </div>`;}
function cpBulkDlg(){const b=cpBounds(0),k=dKey(b.start),emps=absEmps();
  return `<div class="dlg-head"><h2>Droits à congés payés au ${frDate(k)}</h2><span class="spacer"></span><button class="btn" data-a="close">Fermer</button></div><div class="dlg-body">
   <p class="muted">Solde à prendre au début de la période, en jours ${cpUnit()}. Laissez vide pour ne pas modifier.</p>
   <div class="tablewrap"><table><thead><tr><th>Salarié</th><th>Équipe</th><th class="c">Droits</th></tr></thead><tbody>${emps.map(e=>`<tr><td>${esc(dispName(e))}</td><td>${esc(e.equipe||"")}</td><td class="c"><input id="cpb_${esc(e.id)}" type="number" step="0.5" min="0" style="width:100px" value="${e.cp&&e.cp.debut===k?esc(e.cp.droits):""}"></td></tr>`).join("")}</tbody></table></div>
   <p style="margin-top:12px"><button class="btn primary" data-a="cpBulkSave">Enregistrer</button></p></div>`;}
function openFileLink(id){return id;}
