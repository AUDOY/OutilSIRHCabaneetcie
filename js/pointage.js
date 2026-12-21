"use strict";
// Page de pointage sur la tablette et journée en cours.
const BOUQUET=[["l4",150,-6,40,-38],["l2",112,215,18,20],["l1",116,52,0,-14],["l3",124,168,2,18],["m2",112,114,56,-4],["m4",90,196,100,16],["m1",102,40,112,-12],["m3",80,176,156,10],["m5",100,104,158,-3]];
function viewKiosk(){
  const k=S.k,d=new Date();
  const left=`<div><div class="clock" id="clock">${clockHtml()}</div><div class="kdate">${JL[d.getDay()]} ${d.getDate()} ${MOIS[d.getMonth()]} ${d.getFullYear()}</div><div class="cueille" aria-hidden="true">${BOUQUET.map(([n,w,x,y,r])=>`<img src="${BRAND[n]}" alt="" style="width:${w}px;left:${x}px;top:${y}px;--r:${r}deg">`).join("")}</div></div>`;
  if(!S.empLoaded)return `<div class="kiosk">${left}<div class="panel"><p class="muted">${S.empStale?"La liste des salariés n’est pas encore accessible. Vérifiez la connexion de la tablette.":"Chargement de la liste des salariés…"}</p></div></div>`;
  if(![...S.employees.values()].some(e=>e.actif!==false))return `<div class="kiosk">${left}<div class="panel"><h2>Aucun salarié enregistré</h2><p>Les RH ajoutent les salariés et leur code personnel dans l’onglet Ressources humaines.</p></div></div>`;
  if(S.canWrite===false)return `<div class="kiosk">${left}<div class="panel"><h2>Pointage non autorisé sur ce compte</h2><p>Ce compte peut seulement consulter l’outil. Les RH doivent lui donner l’accès « Saisie » (Ressources humaines > Comptes) pour enregistrer des pointages.</p></div></div>`;
  return `<div class="kiosk">${left}${kioskPanel()}</div>`;
}
function kioskPanel(){
  const k=S.k;let right="";
  if(k.phase==="code"){
    const locked=Date.now()<k.lockUntil;
    right=`<div class="panel"><p class="ktitle">Tapez votre matricule</p>
      <div class="dots" aria-label="${k.code.length} chiffres saisis sur 5">${[0,1,2,3,4].map(i=>`<span class="${i<k.code.length?"on":""}"></span>`).join("")}</div>
      <div class="pad">${[1,2,3,4,5,6,7,8,9].map(n=>`<button data-a="key" data-k="${n}" ${locked?"disabled":""}>${n}</button>`).join("")}
      <button class="fn" data-a="key" data-k="clr">Effacer</button><button data-a="key" data-k="0" ${locked?"disabled":""}>0</button><button class="fn" data-a="key" data-k="del" aria-label="Supprimer le dernier chiffre">⌫</button></div>
      <div class="kmsg" role="alert">${esc(k.msg||"")}</div></div>`;
  }else if(k.phase==="emp"){
    const e=k.emp;let body;
    if(k.loading)body=`<p class="state muted">Lecture de vos pointages…</p>`;
    else{
      if(e.regime==="forfait"&&k.pendingT){
        body=`<p class="state"><b>${T[k.pendingT]}</b></p><p class="state">Avez-vous bénéficié de votre repos de 11 heures depuis votre dernière journée ?</p>
          <div class="actions"><button class="big in" data-a="declGo" data-r="1" ${k.busy?"disabled":""}>Oui</button><button class="big pause" data-a="declGo" data-r="0" ${k.busy?"disabled":""}>Non</button></div>
          <p style="margin-top:12px;text-align:center"><button class="btn" data-a="declBack">Revenir</button></p>`;
      }else if(e.regime==="forfait"){const today=dKey(Date.now()),decl=(k.punches||[]).filter(p=>!p.x&&DECL(p.t)&&dKey(p.ts)===today).sort((a,b)=>(b.at||b.ts)-(a.at||a.ts))[0],opts=["jt","dj"].filter(t=>!decl||decl.t!==t);
        body=`<p class="state">${decl?"Déjà déclaré aujourd’hui : "+T[decl.t].toLowerCase()+". Vous pouvez corriger votre déclaration.":"Déclarez votre journée d’aujourd’hui."}</p>${k.offline?`<div class="notice warn">Réseau indisponible : l’état affiché peut être incomplet.</div>`:""}<div class="actions">${opts.map(t=>`<button class="big ${t==="jt"?"in":"pause"}" data-a="declAsk" data-t="${t}" ${k.busy?"disabled":""}>${T[t]}</button>`).join("")}</div>`;
      }else{
      const s=empState(k.punches||[]);const acts=s.st==="off"?["in"]:s.st==="on"?["pb","out"]:["pe","out"];
      const line=s.st==="on"?"Vous êtes en poste depuis "+hhmm(s.since)+".":s.st==="pause"?"Vous êtes en pause depuis "+hhmm(s.since)+".":"Vous n’êtes pas en poste.";
      const td=dKey(Date.now()),pv=planCell(e.id,td)||planCell(e.id,td,S.plansX),noPlan=S.plansOk&&s.st==="off"&&(!pv||pv.t!=="w");
      body=`<p class="state">${line}</p>${noPlan?`<div class="notice crit" role="alert"><strong>${pv?(pv.t==="r"?"Vous êtes prévu en repos aujourd’hui.":"Une absence est prévue pour vous aujourd’hui ("+esc(ABS[pv.cat]||"")+")."):"Aucun poste n’est prévu pour vous aujourd’hui au planning."}</strong> Si vous pointez votre arrivée, votre responsable et les RH seront alertés.</div>`:""}${s.forgot?`<div class="notice warn">Votre dernier départ n’a pas été pointé. Signalez l’oubli depuis votre téléphone (espace salarié) ou prévenez votre responsable.</div>`:""}
        ${k.offline?`<div class="notice warn">Réseau indisponible : l’état affiché peut être incomplet.</div>`:""}
        <div class="actions">${acts.map(t=>`<button class="big ${t==="in"?"in":t==="out"?"out":"pause"}" data-a="punch" data-t="${t}" ${k.busy?"disabled":""}>${T[t]}</button>`).join("")}</div>`;
      }
    }
    if(k.corr&&!k.loading)body=corrForm(e);
    else if(k.conge&&!k.loading)body=congeForm(e);else if(!k.loading){if(k.corrMsg)body+=`<div class="notice" style="margin-top:14px">${esc(k.corrMsg)}</div>`;
      const bc=!!k.self,br=false;
      if(bc||br)body+=`${k.congeMsg?`<div class="notice" style="margin-top:14px">${esc(k.congeMsg)}</div>`:""}<p class="row-flex" style="margin-top:14px;justify-content:center">${bc?`<button class="btn" data-a="kConge">Demander un congé</button>`:""}${br?`<button class="btn" data-a="kCorr">Signaler un oubli de pointage</button>`:""}</p>`;}
    const back=!k.loading&&k.punches&&e.regime!=="forfait"&&empState(k.punches).st!=="off";
    right=`<div class="panel"><p class="hello">${back?"":"Bonjour "}${esc(e.prenom||e.nom)}</p>${body}${k.self||k.conge||k.corr?"":`<p style="margin-top:18px;text-align:center"><button class="btn" data-a="kreset">Ce n’est pas moi</button></p>`}</div>`;
  }else{
    const r=k.result;
    right=`<div class="panel"><div class="done-mark"><img src="${BRAND.m2}" alt=""><svg width="44" height="44" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
      <p class="hello">${T[r.t]} enregistré${["in","pe","jt","dj"].includes(r.t)?"e":""} à ${hhmm(r.ts)}</p><p class="cheer">${({in:"Bonne journée !",out:"Bonne fin de journée, à bientôt !",pb:"Bonne pause !",pe:"Bon retour parmi nous !",jt:"Merci, bonne journée !",dj:"Merci, bonne journée !"})[r.t]||""}</p><p class="muted">${esc(empName(k.emp))}</p>
      ${r.horsPlan?`<div class="notice crit" role="alert"><strong>${r.hpv?(r.hpv.t==="r"?"Vous étiez prévu en repos aujourd’hui.":"Une absence était prévue pour vous aujourd’hui."):"Aucun poste n’est prévu pour vous aujourd’hui au planning."}</strong> Votre arrivée est enregistrée et une alerte a été envoyée à votre responsable et aux RH. Présentez-vous à votre responsable.</div>`:""}
      <div class="totals"><div>Aujourd’hui<strong>${r.forfait?fmtJ(r.dayVal):fmtDur(r.day)}</strong></div><div>Cette semaine<strong>${r.forfait?fmtJ(r.weekDays):fmtDur(r.week)}</strong></div>${r.forfait&&r.quota?`<div>Depuis le début de période<strong>${fmtJ(r.cumul)} / ${r.quota}</strong></div>`:""}</div>
      ${r.queued?`<div class="notice warn">Réseau indisponible : votre pointage est gardé sur cet appareil et sera envoyé automatiquement.</div>`:""}
      ${r.alerts.length?`<div class="notice crit"><strong>À signaler à votre responsable</strong><ul class="empalerts">${r.alerts.map(a=>`<li>${esc(a.msg)}</li>`).join("")}</ul></div>`:""}
      <p style="text-align:center;margin-top:16px"><button class="btn primary" data-a="kreset">Terminer</button></p></div>`;
  }
  return right;
}
function viewJournee(){
  const me=S.me;
  if(!S.empLoaded)return `<div class="center"><p class="muted">Chargement…</p></div>`;
  if(!me||me.regime!=="forfait")return `<div class="center"><div class="panel" style="max-width:540px"><h2>Aucune fiche associée à votre compte</h2><p>Demandez aux RH d’associer votre compte à votre fiche au forfait jours. En attendant, vous pouvez déclarer votre journée sur la tablette avec votre code.</p></div></div>`;
  const k=S.k;if(k.emp!==me){setTimeout(startSelf,0);return `<div class="center"><p class="muted">Lecture de vos déclarations…</p></div>`;}
  let info="";
  if(k.punches){const an=analyze(me,k.punches),now=Date.now(),wk=an.weeks.get(dKey(weekStart(new Date()))),m=dKey(now).slice(0,7);
    let cumul=0;for(const [kk,d] of an.days)if(parseDay(kk)>=periodBounds(now).start)cumul+=d.val;
    const sund=[...an.days.keys()].filter(kk=>kk.startsWith(m)&&parseDay(kk).getDay()===0).length,q=quotaFor(me,now);
    info=`<div class="totals"><div>Cette semaine<strong>${fmtJ(wk?wk.daysWorked:0)}</strong></div><div>Depuis le ${frDate(dKey(periodBounds(now).start))}<strong>${fmtJ(cumul)} / ${q}</strong></div><div>Dimanches ce mois<strong>${sund} / ${S.settings.maxDimMoisForfait}</strong></div></div>`;}
  return `<div class="kiosk"><div><h1>Ma journée</h1><p class="muted">${esc(empName(me))}, forfait jours</p>${info}<p class="small muted">Maximum ${S.settings.maxConsecForfait} jours travaillés d’affilée et ${S.settings.maxDimMoisForfait} dimanches par mois.</p></div>${kioskPanel()}</div>`;
}
async function startSelf(){const me=S.me;if(!me||S.k.emp===me)return;
  Object.assign(S.k,{phase:"emp",emp:me,self:true,loading:true,punches:null,offline:false,busy:false,pendingT:null});renderAll();
  try{const ps=await loadEmpPunches(me.id);if(S.k.emp!==me)return;S.k.punches=ps;}catch(e){if(S.k.emp!==me)return;S.k.punches=queuedFor(me.id);S.k.offline=true;}
  S.k.loading=false;renderAll();}
function empState(ps){const v=ps.filter(p=>!p.x&&p.t!=="abs").slice().sort((a,b)=>a.ts-b.ts),last=v[v.length-1];if(!last||last.t==="out")return {st:"off"};
  let lin=null;for(let i=v.length-1;i>=0;i--)if(v[i].t==="in"){lin=v[i].ts;break;}
  if(lin==null||Date.now()-lin>(+S.settings.oubliSortieH||16)*H)return {st:"off",forgot:true};
  return {st:last.t==="pb"?"pause":"on",since:last.t==="pb"?last.ts:lin};}
function armIdle(ms){clearTimeout(S.k.idle);S.k.idle=setTimeout(kreset,ms);}
function kreset(){clearTimeout(S.k.idle);const self=S.k.self;S.k={phase:"code",code:"",fails:S.k.fails||0,lockUntil:S.k.lockUntil||0};if(self&&S.view==="journee")startSelf();else renderAll();}
function planStart(id,k){const v=planCell(id,k)||planCell(id,k,S.plansX);return v&&v.t==="w"?tsAt(k,v.s):null;}
async function loadPlans(from,to){const weeks=[];for(let d=weekStart(from);d<=to;d=addDays(d,7)){const wk=dKey(d);if(!S.plans.has(wk)&&!S.plansX.has(wk))weeks.push(wk);}
  for(let i=0;i<weeks.length;i+=30){const sn=await S.db.collection("plannings").where("week","in",weeks.slice(i,i+30)).get();sn.docs.forEach(d=>S.plansX.set(d.id,d.data()));}}
async function loadEmpPunches(empId){const now=new Date(),out=[],e=S.employees.get(empId);
  try{S.plansX=new Map();await loadPlans(addDays(now,-7),now);S.plansOk=true;}catch(err){S.plansOk=false;}
  let from=addDays(now,-40);if(e&&e.regime==="forfait"){const ps=addDays(periodBounds(now.getTime()).start,-7);if(ps<from)from=ps;}
  for(const m of monthsBetween(from,now)){const s=await S.db.doc("pointages/"+empId+"_"+m).get();if(s.exists)out.push(...(s.data().p||[]));}
  for(const p of queuedFor(empId))if(!out.some(x=>x.id===p.id))out.push(p);return out;}
async function identify(code){if(!S.isBorne)return;
  const k=S.k;
  const emp=[...S.employees.values()].find(e=>String(e.matricule||"").trim()===code&&e.actif!==false);
  if(!emp){k.fails=(k.fails||0)+1;if(k.fails>=(+S.settings.kioskEssais||5)){const sec=+S.settings.kioskBlocageS||60;k.lockUntil=Date.now()+sec*1000;k.fails=0;k.msg="Trop d’essais. Réessayez dans "+(sec>=60?Math.round(sec/60)+" min":sec+" s")+".";setTimeout(renderAll,sec*1000+100);}else k.msg="Matricule inconnu. Vérifiez et recommencez.";renderAll();return;}
  k.fails=0;Object.assign(k,{phase:"emp",emp,loading:true,punches:null,offline:false,busy:false,pendingT:null,self:false});renderAll();armIdle(30000);
  try{const ps=await loadEmpPunches(emp.id);if(S.k.emp!==emp)return;k.punches=ps;}catch(e){if(S.k.emp!==emp)return;k.punches=queuedFor(emp.id);k.offline=true;}
  k.loading=false;renderAll();
}
async function punch(t,extra){if(!S.isBorne&&!S.k.self){toast("Pointage réservé à la tablette de l’entreprise.");return;}
  const k=S.k;if(k.busy||!k.emp)return;k.busy=true;k.pendingT=null;k.pauseAsk=false;renderAll();
  const emp=k.emp,ts=Date.now(),p={id:rid(),t,ts,src:k.self?"poste":"tablette",...(k.self?{}:{borne:S.borneId}),...(extra||{})};let queued=false,hpv=null;
  if(t==="in"&&emp.regime!=="forfait"&&S.plansOk&&S.settings.alerteHorsPlan!==false){const td=dKey(ts);hpv=planCell(emp.id,td)||planCell(emp.id,td,S.plansX);if(!hpv||hpv.t!=="w")p.horsPlan=true;}
  const same=q=>DECL(t)&&!q.x&&DECL(q.t)&&dKey(q.ts)===dKey(ts);
  try{await mutateMonth(emp.id,mKey(ts),d=>{for(const q of d.p)if(same(q))q.x={by:null,at:ts,motif:"Remplacée par une nouvelle déclaration du salarié"};d.p.push(p);});}catch(e){queuePush(emp.id,p);queued=true;}
  const an=analyze(emp,[...(k.punches||[]).map(q=>same(q)?{...q,x:{}}:q),p],ts+1000);
  const sh=an.shifts.find(s=>s.punches.includes(p));const dk=sh?sh.day:dKey(ts);const day=an.days.get(dk);const wk=an.weeks.get(dKey(weekStart(parseDay(dk))));
  let alerts=(day?day.alerts:[]).filter(a=>a.lvl!=="info"&&a.code!=="open");
  if((t==="out"||DECL(t))&&wk)alerts=alerts.concat(wk.alerts.filter(a=>a.lvl==="crit"));
  k.result={t,ts,queued,horsPlan:!!p.horsPlan,hpv,day:day?day.work:0,week:wk?wk.work:0,alerts,forfait:emp.regime==="forfait",dayVal:day?dayVal(day):0,weekDays:wk?wk.daysWorked:0,cumul:day?day.cumul:0,quota:day?day.quota:0};k.phase="done";k.busy=false;renderAll();
if(!k.self)armIdle(alerts.length||p.horsPlan?25000:(+S.settings.kioskRetourS||7)*1000);
}
