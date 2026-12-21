"use strict";
// Espace salarié sur téléphone : connexion par matricule et date de naissance, planning, congés, demandes d’absence, dossier.
const ABS={"cp": "Congés payés", "maladie": "Arrêt maladie", "parental": "Congé parental", "rtt": "RTT", "da_sanction": "Départ anticipé - Sanction", "da_employeur": "Départ anticipé - Décision de l’employeur", "da_volontaire": "Départ anticipé - Volontaire", "css": "Congé sans solde", "aaj_ss": "Absence autorisée et justifiée (sans solde)", "aaj_cp": "Absence autorisée et justifiée (CP)", "aa_ss": "Absence autorisée (sans solde)", "evenementiel": "Congé évènementiel", "trajet": "Accident de trajet", "at": "Accident du travail", "injustifiee": "Absence injustifiée (h)", "at_h": "Absences accident travail (h)", "paternite": "Congé paternité", "mariage": "Mariage ou PACS", "mariage_enfant": "Mariage d’un enfant", "deces_enfant": "Décès d’un enfant", "deces_famille": "Décès d’un membre de la famille", "handicap_enfant": "Congé pour l’annonce d’un handicap chez un enfant", "jdc": "Appel de préparation à la défense (JDC)", "naissance": "Congé de naissance", "enfant_malade": "Congé pour enfant malade de moins de 16 ans", "deuil": "Congé de deuil pour les salariés ayant un enfant de moins de 25 ans à charge", "hospit_enfant": "Congé pour hospitalisation d’un enfant de moins de 16 ans", "cfess": "Congé de formation économique, sociale et syndicale", "maternite": "Congé maternité", "map_disc": "Mise à pied disciplinaire", "map_cons": "Mise à pied disciplinaire à titre conservatoire", "tpt": "Temps partiel thérapeutique 50 %", "delegation": "Heures de délégation", "recup_nuit": "Récupération travail de nuit", "naissance_supp": "Congé supplémentaire de naissance (au 01/07/2026)", "preavis": "Préavis non effectué payé", "tom": "Présent TOM D’AQUI", "retard": "Absence injustifiée - Retard", "repos": "Repos prévu au planning", "autorisee": "Absence autorisée", "autre": "Autre"};
const ASK=["cp", "maladie", "parental", "rtt", "da_sanction", "da_employeur", "da_volontaire", "css", "aaj_ss", "aaj_cp", "aa_ss", "evenementiel", "trajet", "at", "injustifiee", "at_h", "paternite", "mariage", "mariage_enfant", "deces_enfant", "deces_famille", "handicap_enfant", "jdc", "naissance", "enfant_malade", "deuil", "hospit_enfant", "cfess", "maternite", "map_disc", "map_cons", "tpt", "delegation", "recup_nuit", "naissance_supp", "preavis", "tom", "retard"];
const FAM=[["cp","Congés payés","tc1"],["rtt","RTT","tc3"],["exc","Congés exceptionnels","tc4"],["ss","Sans solde","tc6"],["mal","Maladie","tc5"],["at","Accident","tc2"],["sanc","Sanction","f-sanc"],["inj","Injustifiée","f-inj"],["aut","Autre","f-autre"]];
const CATFAM={cp:"cp",aaj_cp:"cp",rtt:"rtt",evenementiel:"exc",mariage:"exc",mariage_enfant:"exc",deces_enfant:"exc",deces_famille:"exc",handicap_enfant:"exc",naissance:"exc",naissance_supp:"exc",paternite:"exc",jdc:"exc",enfant_malade:"exc",deuil:"exc",hospit_enfant:"exc",
 css:"ss",aaj_ss:"ss",aa_ss:"ss",parental:"ss",maladie:"mal",maternite:"mal",tpt:"mal",at:"at",at_h:"at",trajet:"at",map_disc:"sanc",map_cons:"sanc",da_sanction:"sanc",injustifiee:"inj",retard:"inj"};
const famOf=c=>CATFAM[c]||"aut",famInfo=f=>FAM.find(x=>x[0]===f)||FAM[FAM.length-1];
const ST={attente:["En attente","warn"],acceptee:["Acceptée","ok"],refusee:["Refusée","crit"],annulee:["Annulée",""]};
const MOIS=["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"],JC=["dim.","lun.","mar.","mer.","jeu.","ven.","sam."],MON=["L","M","M","J","V","S","D"];
const $=s=>document.querySelector(s),esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pad=n=>String(n).padStart(2,"0"),dKey=d=>{d=new Date(d);return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());};
const parseDay=k=>{const [y,m,d]=k.split("-").map(Number);return new Date(y,m-1,d);},addDays=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x;};
const weekStart=d=>{const x=new Date(d);x.setHours(0,0,0,0);x.setDate(x.getDate()-((x.getDay()+6)%7));return x;};
const frDate=k=>{const d=parseDay(k);return pad(d.getDate())+"/"+pad(d.getMonth()+1)+"/"+d.getFullYear();};
const fmtJ=n=>String(Math.round(n*10)/10).replace(".",",")+" j";
function easter(y){const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),mo=Math.floor((h+l-7*m+114)/31),da=((h+l-7*m+114)%31)+1;return new Date(y,mo-1,da);}
const FC={};function ferie(k){const y=+k.slice(0,4);if(!FC[y]){const e=easter(y),m={},add=(d,n)=>{m[dKey(d)]=n;};add(new Date(y,0,1),"Jour de l’an");add(addDays(e,1),"Lundi de Pâques");add(new Date(y,4,1),"1er mai");add(new Date(y,4,8),"8 mai");add(addDays(e,39),"Ascension");add(addDays(e,50),"Lundi de Pentecôte");add(new Date(y,6,14),"14 juillet");add(new Date(y,7,15),"Assomption");add(new Date(y,10,1),"Toussaint");add(new Date(y,10,11),"11 novembre");add(new Date(y,11,25),"Noël");FC[y]=m;}return FC[y][k];}
function toast(m){const t=$("#toast");t.textContent=m;t.classList.add("on");clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove("on"),3500);}

const S={sb:null,token:null,data:null,view:"home",month:null,busy:false,hm:new Date(new Date().getFullYear(),new Date().getMonth(),1),hp:null,news:[]};
const store={get(){try{return localStorage.getItem("cc-token");}catch(e){return null;}},set(v){try{v?localStorage.setItem("cc-token",v):localStorage.removeItem("cc-token");}catch(e){}}};

/* ----- calculs ----- */
function cpBounds(){const [mm,dd]=String((S.data.settings||{}).debutCP||"06-01").split("-").map(Number),d=new Date();let st=new Date(d.getFullYear(),mm-1,dd);if(st>d)st=new Date(d.getFullYear()-1,mm-1,dd);return {start:st,end:new Date(st.getFullYear()+1,mm-1,dd)};}
const cpM=()=>(S.data.settings||{}).cpMode||"ouvrables",ouvrables=()=>cpM()==="ouvrables";
function cells(){const m=new Map();for(const w of S.data.plannings||[])for(const [k,v] of Object.entries(w.cells||{}))if(v&&v.t&&v.t!=="0")m.set(k,{...v,pub:w.status==="publie"});return m;}
function entries(){const today=dKey(Date.now()),m=new Map(),C=cells();
  for(const a of S.data.absences||[]){if(a.cat==="repos")continue;const k=dKey(a.ts);m.set(k,{k,cat:a.cat,h:+a.h||0,src:"justifiée"});}
  for(const [k,v] of C)if(v.t==="a"&&v.cat!=="repos"&&!m.has(k))m.set(k,{k,cat:v.cat,h:+v.h||0,src:k>today?"planifiée":"prévue"});
  return m;}
function cpCount(keys){const set=new Set(keys),C=cells();let n=0;for(const k of keys){const d=parseDay(k),w=d.getDay();if(ferie(k)||(cpM()!=="calendaires"&&(w===0||(w===6&&cpM()==="ouvres"))))continue;n++;
  if(ouvrables()&&w===5){const sat=dKey(addDays(d,1));if(!set.has(sat)&&!ferie(sat)){const v=C.get(sat);if(!v||v.t!=="w")n++;}}}return n;}
function daysOf(from,to){const out=[];if(!from)return out;let x=parseDay(from);const end=parseDay(to||from);while(x<=end){const k=dKey(x),w=x.getDay();if(!ferie(k)&&(cpM()==="calendaires"||(w!==0&&!(w===6&&cpM()==="ouvres"))))out.push(k);x=addDays(x,1);}return out;}
function stats(){const b=cpBounds(),fk=dKey(b.start),tk=dKey(b.end),today=dKey(Date.now()),past=[],fut=[],fam={},famH={};
  for(const x of entries().values()){if(x.k<fk||x.k>=tk)continue;const f=famOf(x.cat);if(f==="cp"){(x.k<=today?past:fut).push(x.k);continue;}if(x.h)famH[f]=(famH[f]||0)+x.h;else fam[f]=(fam[f]||0)+1;}
  past.sort();fut.sort();const e=S.data.emp||{},droits=e.cp&&e.cp.debut===fk?(+e.cp.droits||0)+(+e.cp.n1||0)+(e.cp.mvts||[]).reduce((t,m)=>t+(+m.j||0),0):null,pris=cpCount(past),plan=cpCount(fut);
  return {droits,pris,plan,solde:droits==null?null:droits-pris,fam,famH,b};}

/* ----- Mes heures ----- */
const M_=60000,H_=3600000,TT={in:"Arrivée",pb:"Début de pause",pe:"Fin de pause",out:"Départ"};
const hm=ts=>{const d=new Date(ts);return pad(d.getHours())+":"+pad(d.getMinutes());};
const fmtD=ms=>{const neg=ms<0,m=Math.round(Math.abs(ms)/M_);return (neg?"−":"")+Math.floor(m/60)+" h "+pad(m%60);};
const tsAt=(k,h)=>{const [a,b]=String(h||"0:0").split(":").map(Number),d=parseDay(k);d.setHours(a,b,0,0);return d.getTime();};
const sset=()=>S.data.settings||{};
function cellBr(v){return v&&(Array.isArray(v.br)&&v.br.length?v.br:((S.data.tplBr||{})[v.c]||null));}
function cellWorkMs(v){let d=tsAt("2000-01-01",v.e)-tsAt("2000-01-01",v.s);if(d<=0)d+=24*H_;return Math.max(0,d-(+v.p||0)*M_);}
function heuresCalc(punches,y,mo){const st=sset(),C=cells(),now=Date.now(),oubli=(+st.oubliSortieH||16)*H_;
  const L=punches.filter(p=>TT[p.t]).sort((a,b)=>a.ts-b.ts),shifts=[];let cur=null;
  for(const p of L){if(p.t==="in"){if(cur){cur.open=true;shifts.push(cur);}cur={start:p.ts,segs:[],breaks:[],ss:p.ts,ob:null,ps:[p]};continue;}
    if(!cur)continue;cur.ps.push(p);
    if(p.t==="pb"&&cur.ob==null&&cur.ss!=null){cur.segs.push([cur.ss,p.ts]);cur.ob=p;cur.ss=null;}
    else if(p.t==="pe"&&cur.ob){cur.breaks.push({a:cur.ob.ts,b:p.ts,n:cur.ob.bn||null});cur.ob=null;cur.ss=p.ts;}
    else if(p.t==="out"){if(cur.ob){cur.breaks.push({a:cur.ob.ts,b:p.ts,n:cur.ob.bn||null});cur.ob=null;}else if(cur.ss!=null)cur.segs.push([cur.ss,p.ts]);cur.end=p.ts;shifts.push(cur);cur=null;}}
  if(cur){if(now-cur.start<oubli){cur.live=true;if(cur.ss!=null)cur.segs.push([cur.ss,now]);}else cur.open=true;shifts.push(cur);}
  const days=new Map();
  for(const s of shifts){const k=dKey(s.start);let d=days.get(k);if(!d){d={k,shifts:[],work:0,ded:0,notes:[]};days.set(k,d);}d.shifts.push(s);
    const v=C.get(k);if(st.toleranceZero!==false&&v&&v.t==="w"&&d.shifts.length===1){const a=tsAt(k,v.s);if(s.start<a&&a-s.start<=(+st.embaucheFenetreH||2)*H_)s.segs=s.segs.map(([x,y])=>[Math.max(x,a),y]).filter(([x,y])=>y>x);}
    for(const [a,b] of s.segs)d.work+=b-a;}
  for(const d of days.values()){const v=C.get(d.k);if(d.shifts.some(s=>s.open))d.notes.push("Départ non pointé : signalez l’oubli ou voyez votre responsable");
    const br=v&&v.t==="w"?cellBr(v):null,taken=d.shifts.flatMap(s=>s.breaks),done=!d.shifts.some(s=>s.live||s.open);
    if(br&&br.length){const left=br.map(x=>({x,used:null}));
      for(const t of taken){let j=t.n?left.findIndex(o=>!o.used&&o.x.n===t.n):-1;if(j<0)j=left.findIndex(o=>!o.used);if(j>=0)left[j].used=t;}
      for(const o of left)if(!o.used&&done&&sset().pauseDeduire!==false&&o.x.d){const ded=Math.min(o.x.d*M_,d.work);d.work-=ded;d.ded+=ded;d.notes.push(o.x.n+" non pointée : "+o.x.d+" min déduites");}}
    d.plan=v&&v.t==="w"?cellWorkMs(v):null;d.live=d.shifts.some(s=>s.live);}
  const keys=[];for(let i=1;i<=new Date(y,mo+1,0).getDate();i++)keys.push(dKey(new Date(y,mo,i)));
  return {keys,days,C};}
function heuresHtml(){const m=S.hm,y=m.getFullYear(),mo=m.getMonth(),today=dKey(Date.now());
  if(!S.hp||S.hp.key!==dKey(m))return `<div class="card"><h2><img src="${IMG.m3||IMG.m1}" alt="">Mes heures</h2><p class="muted">Chargement de vos pointages…</p></div>`;
  const {keys,days,C}=heuresCalc(S.hp.punches,y,mo);let rows="",tw=0,tp=0,wk=null,ww=0,wp=0;
  const flush=()=>{if(wk!=null&&ww)rows+=`<div class="hw"><span>Semaine du ${frDate(wk)}</span><b>${fmtD(ww)}</b></div>`;ww=0;wp=0;};
  for(const k of keys){if(k>today)break;const w=dKey(weekStart(parseDay(k)));if(w!==wk){flush();wk=w;}
    const d=days.get(k),v=C.get(k),plan=d?d.plan:(v&&v.t==="w"?cellWorkMs(v):null);if(!d)continue;
    if(d&&d.live){rows+=`<div class="hd"><div class="t"><b>${JC[parseDay(k).getDay()]} ${parseDay(k).getDate()}</b> <span class="small muted">${esc(d.shifts.map(s=>s.ps.map(p=>`${p.t==="in"?"":p.t==="pb"?" · pause ":p.t==="pe"?"–":" → "}${hm(p.ts)}`).join("")).join(" / "))}</span></div><div class="n"><b>En cours</b></div></div>`;continue;}
    const work=d?d.work:0,diff=plan!=null?work-plan:null;tw+=work;ww+=work;if(plan){tp+=plan;wp+=plan;}
    const pts=d?d.shifts.map(s=>s.ps.map(p=>`${p.t==="in"?"":p.t==="pb"?" · pause ":p.t==="pe"?"–":" → "}${hm(p.ts)}${p.src==="correction"?"*":""}`).join("")).join(" / "):"";
    const canSig=Date.now()-parseDay(k).getTime()<((+sset().corrDelaiH||24)+24)*H_;
    rows+=`<div class="hd"><div class="t"><b>${JC[parseDay(k).getDay()]} ${parseDay(k).getDate()}</b> <span class="small muted">${esc(pts)}</span>${d&&d.notes.length?`<br><span class="small" style="color:var(--gold)">${d.notes.map(esc).join(" · ")}</span>`:""}${canSig?`<br><button class="link small" data-a="sig" data-k="${k}">Signaler un oubli</button>`:""}</div>
      <div class="n"><b>${fmtD(work)}</b></div></div>`;}
  flush();
  return `<div class="card"><h2><img src="${IMG.m3||IMG.m1}" alt="">Mes heures</h2>
   <div class="mnav"><button data-a="hm" data-d="-1" aria-label="Mois précédent">‹</button><b>${MOIS[mo]} ${y}</b><button data-a="hm" data-d="1" aria-label="Mois suivant" ${y===new Date().getFullYear()&&mo===new Date().getMonth()?"disabled":""}>›</button></div>
   <div class="grid"><div><b>${fmtD(tw)}</b>travaillées ce mois</div></div>
   <div style="margin-top:10px">${rows||`<p class="muted">Aucun pointage ce mois-ci.</p>`}</div>
   <p class="small muted" style="margin:10px 0 0"><b>Décompte indicatif.</b> Les heures retenues pour la paie restent celles validées par les RH.<br>Pauses non payées déduites. * : pointage ajouté après correction.</p></div>
   ${corrListHtml()}`;}
function corrListHtml(){const L=(S.data.corrections||[]).filter(c=>c.status!=="annulee").slice(0,10);if(!L.length)return "";
  return `<div class="card"><h2><img src="${IMG.l1}" alt="">Mes signalements d’oubli</h2>${L.map(c=>{const st=ST[c.status]||["",""],it=(c.decision&&c.decision.ok&&c.decision.items)||c.items||[];
    return `<div class="dem"><div class="t"><b>${it.map(i=>esc(TT[i.t]||i.t)+" à "+hm(i.ts)).join(", ")}</b><span class="small muted">${frDate(c.day||dKey(it[0].ts))}${c.motif?" · "+esc(c.motif):""}</span>${c.decision&&c.decision.comment?`<br><span class="small">${esc(c.decision.comment)}</span>`:""}</div>
     <div style="text-align:right"><span class="chip ${st[1]}">${st[0]}</span>${c.status==="attente"?`<br><button class="link small" data-a="sigCancel" data-id="${esc(c.id)}">Annuler</button>`:""}</div></div>`;}).join("")}</div>`;}
function sigHtml(){const k=S.sigDay||dKey(Date.now()),dl=+sset().corrDelaiH||24;
  return `<div class="card"><h2><img src="${IMG.l3}" alt="">Signaler un oubli de pointage</h2>
   <label>Pointage oublié<select id="sg_t">${Object.entries(TT).map(([t,l])=>`<option value="${t}">${l}</option>`).join("")}</select></label>
   <div class="row2"><label>Jour<input id="sg_d" type="date" value="${k}" max="${dKey(Date.now())}"></label><label>Heure<input id="sg_h" type="time"></label></div>
   <label>Explication (facultatif)<input id="sg_m" maxlength="300"></label>
   <div class="notice warn">Possible jusqu’à ${dl} h après l’heure oubliée. Votre responsable puis les RH valident ; le pointage est alors corrigé.</div>
   <button class="btn primary" data-a="sigSend" ${S.busy?"disabled":""}>Envoyer le signalement</button>
   <button class="btn" data-a="back" style="margin-top:10px">Revenir</button></div>`;}
async function loadHeures(){const m=S.hm,key=dKey(m);try{const r=await rpc("emp_heures",{p_token:S.token,p_month:key.slice(0,7)});S.hp={key,punches:r.punches||[]};}catch(e){if(!e.silent)S.hp={key,punches:[]};}render();}
/* ----- Avis au salarié ----- */
function planLab(v){return v.t==="w"?v.s+" – "+v.e:v.t==="r"?"Repos":v.t==="a"?(ABS[v.cat]||"Absence"):v.t==="j"?(v.v===0.5?"Demi-journée":"Journée"):"";}
function seenSnap(){const today=dKey(Date.now()),pl={},weeks=[];
  for(const w of S.data.plannings||[]){if(dKey(addDays(parseDay(w.week),6))<today)continue;weeks.push(w.week);for(const [k,v] of Object.entries(w.cells||{}))if(k>=today&&v&&v.t&&v.t!=="0")pl[k]=planLab(v);}
  const st=L=>Object.fromEntries((L||[]).map(x=>[x.id,x.status]));return {pl,weeks,dem:st(S.data.demandes),corr:st(S.data.corrections)};}
const seenKey=()=>"cc-seen-"+((S.data&&S.data.emp&&S.data.emp.id)||"");
function seenGet(){try{return JSON.parse(localStorage.getItem(seenKey())||"null");}catch(e){return null;}}
function seenSet(v){try{localStorage.setItem(seenKey(),JSON.stringify(v));}catch(e){}}
function newsList(){const prev=seenGet(),cur=seenSnap();if(!prev){seenSet(cur);return [];}const out=[],today=dKey(Date.now()),pw=new Set(prev.weeks||[]);
  for(const w of cur.weeks)if(!pw.has(w))out.push("Planning publié pour la semaine du "+frDate(w)+".");
  for(const [k,l] of Object.entries(cur.pl)){if(k<today||!pw.has(dKey(weekStart(parseDay(k)))))continue;const o=(prev.pl||{})[k];if(o!==l)out.push("Planning modifié le "+JC[parseDay(k).getDay()]+" "+frDate(k)+" : "+l+(o?" (avant : "+o+")":"")+".");}
  for(const [k,o] of Object.entries(prev.pl||{}))if(k>=today&&!(k in cur.pl)&&cur.weeks.includes(dKey(weekStart(parseDay(k)))))out.push("Planning modifié le "+JC[parseDay(k).getDay()]+" "+frDate(k)+" : poste retiré (avant : "+o+").");
  for(const d of S.data.demandes||[]){const o=(prev.dem||{})[d.id];if(o&&o!==d.status&&(d.status==="acceptee"||d.status==="refusee"))out.push("Votre demande « "+(ABS[d.cat]||d.cat)+" » du "+frDate(d.from)+" a été "+(d.status==="acceptee"?"acceptée":"refusée")+"."+(d.decision&&d.decision.comment?" "+d.decision.comment:""));}
  for(const c of S.data.corrections||[]){const o=(prev.corr||{})[c.id];if(o&&o!==c.status&&(c.status==="acceptee"||c.status==="refusee"))out.push("Votre signalement d’oubli du "+frDate(c.day)+" a été "+(c.status==="acceptee"?"accepté : votre pointage est corrigé":"refusé")+"."+(c.decision&&c.decision.comment?" "+c.decision.comment:""));}
  return out;}
function newsHtml(){const L=S.news||[];if(!L.length)return "";
  return `<div class="notice news" role="status"><b>Nouveau pour vous</b><ul>${L.map(x=>`<li>${esc(x)}</li>`).join("")}</ul><button class="link small" data-a="seen">J’ai vu</button></div>`;}
/* ----- rendu ----- */
function render(){const a=$("#app");
  if(!S.token)return a.innerHTML=loginHtml();
  if(!S.data)return a.innerHTML=`<p class="muted" style="text-align:center;margin-top:40vh">Chargement de vos informations…</p>`;
  if(S.view==="new")return a.innerHTML=head()+newHtml();
  if(S.view==="sig")return a.innerHTML=head()+sigHtml();
  if(S.view==="maj")return a.innerHTML=head()+majHtml();
  a.innerHTML=head()+homeHtml();}
function head(){const e=S.data.emp||{};return `<header><img class="lg-l" src="${IMG.logo}" alt="Cabane &amp; Cie"><img class="lg-d" src="${IMG.logoinv}" alt="Cabane &amp; Cie"><span class="sp"></span><button class="link" data-a="logout">Se déconnecter</button></header>
  <h1>Bonjour ${esc(e.prenom||"")}</h1><p class="muted" style="margin:0 0 16px">${esc(e.equipe||"")}</p>`;}
function loginHtml(){return `<div class="login"><div class="hero"><img class="logo lg-l" src="${IMG.logo}" alt="Cabane &amp; Cie" style="margin:0 auto"><img class="logo lg-d" src="${IMG.logoinv}" alt="Cabane &amp; Cie" style="margin:0 auto">
  <div class="deco" aria-hidden="true"><img src="${IMG.m1}" alt=""><img src="${IMG.l2}" alt=""><img src="${IMG.m3}" alt=""></div><h1 style="text-align:center">Mes congés</h1><p class="muted">Connectez-vous avec votre matricule et votre date de naissance.</p></div>
  <form id="lf" class="card"><label>Matricule<input id="lm" inputmode="numeric" pattern="[0-9]{5}" maxlength="5" autocomplete="username" required></label>
  <label>Date de naissance<input id="lc" type="date" required></label>
  <div class="err" id="le" role="alert"></div><button class="btn primary" type="submit">Se connecter</button></form>
  <p class="small muted" style="text-align:center">Connexion impossible ? Adressez-vous aux RH.</p></div>`;}
function homeHtml(){const x=stats(),today=dKey(Date.now()),dem=(S.data.demandes||[]).filter(d=>d.status!=="annulee"||(d.to||d.from)>=today).slice(0,20),C=cells();
  const up=[];for(let i=0;i<14;i++){const k=dKey(addDays(new Date(),i)),v=C.get(k);if(v&&v.pub)up.push([k,v]);}
  const lab=v=>v.t==="w"?`<span class="pchip tc1">${esc(v.s)} – ${esc(v.e)}</span>`:v.t==="r"?`<span class="pchip tc6">Repos</span>`:v.t==="a"?`<span class="pchip ${famInfo(famOf(v.cat))[2]}">${esc(ABS[v.cat]||"Absence")}</span>`:v.t==="j"?`<span class="pchip tc1">${v.v===0.5?"Demi-journée":"Journée"}</span>`:"";
  const others=FAM.filter(f=>f[0]!=="cp"&&(x.fam[f[0]]||x.famH[f[0]]));
  return `${newsHtml()}${S.msg?`<div class="notice">${esc(S.msg)}</div>`:""}
  <div class="card"><h2><img src="${IMG.l1}" alt="">Congés payés</h2>
   ${x.droits==null?`<p class="muted">Votre solde s’affichera dès que les RH auront saisi vos droits.</p><div class="grid"><div><b>${fmtJ(x.pris)}</b>pris</div><div><b>${fmtJ(x.plan)}</b>planifiés</div></div>`:
   `<div class="solde"><b style="${x.solde<0?"color:var(--red)":""}">${fmtJ(x.solde)}</b><span class="muted">à prendre</span></div>
    <div class="grid"><div><b>${fmtJ(x.droits)}</b>droits au ${frDate(dKey(x.b.start))}</div><div><b>${fmtJ(x.pris)}</b>déjà pris</div><div><b>${fmtJ(x.plan)}</b>planifiés</div><div><b>${fmtJ(x.solde-x.plan)}</b>restant après</div></div>`}
   <p class="small muted" style="margin:10px 0 0">Jours ${({ouvrables:"ouvrables",ouvres:"ouvrés",calendaires:"calendaires"})[cpM()]||"ouvrables"}, du ${frDate(dKey(x.b.start))} au ${frDate(dKey(addDays(x.b.end,-1)))}.</p></div>
  <button class="btn primary" data-a="new" style="margin-bottom:14px">Demander une absence</button>
  <div class="card"><h2><img src="${IMG.m2}" alt="">Mes demandes</h2>${dem.length?dem.map(d=>{const st=ST[d.status]||["",""],n=daysOf(d.from,d.to).length;
    return `<div class="dem"><div class="t"><b>${esc(ABS[d.cat]||d.cat)}</b><span class="small muted">du ${frDate(d.from)}${d.to&&d.to!==d.from?" au "+frDate(d.to):""}, ${demDur(d)}</span><br><span class="small">${d.file?"📎 Justificatif joint":justifReq(d.cat)?`<b style="color:var(--red)">Justificatif manquant</b>`:""}${!d.file&&(d.status==="attente"||d.status==="acceptee")?` <label class="link small" style="display:inline;color:var(--muted);text-decoration:underline;cursor:pointer">Joindre<input type="file" accept="image/*,application/pdf" data-jid="${esc(d.id)}" hidden></label>`:""}</span>${d.decision&&d.decision.comment?`<br><span class="small">${esc(d.decision.comment)}</span>`:""}</div>
     <div style="text-align:right"><span class="chip ${st[1]}">${st[0]}</span>${d.status==="attente"?`<br><button class="link small" data-a="cancel" data-id="${esc(d.id)}">Annuler</button>`:""}</div></div>`;}).join(""):`<p class="muted">Aucune demande pour l’instant.</p>`}</div>
  <div class="card"><h2><img src="${IMG.l2}" alt="">Mon planning, 14 prochains jours</h2>${up.length?up.map(([k,v])=>{const d=parseDay(k);return `<div class="pl"><span class="d">${JC[d.getDay()]} ${d.getDate()} ${["janv.","févr.","mars","avr.","mai","juin","juil.","août","sept.","oct.","nov.","déc."][d.getMonth()]}</span>${lab(v)}</div>`;}).join(""):`<p class="muted">Pas encore de planning publié pour les prochains jours.</p>`}</div>
  ${(S.data.emp||{}).regime==="forfait"?"":heuresHtml()}
  <div class="card"><h2><img src="${IMG.m1}" alt="">Mes absences</h2>${monthHtml()}
   ${others.length?`<div class="grid">${others.map(f=>`<div><b>${[x.fam[f[0]]?fmtJ(x.fam[f[0]]):"",x.famH[f[0]]?String(x.famH[f[0]]).replace(".",",")+" h":""].filter(Boolean).join(" + ")}</b>${esc(f[1])}</div>`).join("")}</div>`:""}</div>
  ${dosHtml()}
  <p class="small muted" style="text-align:center">En cas de question, adressez-vous à votre responsable ou aux RH.</p>`;}
/* ----- Mon dossier ----- */
const MAJ_F=[["nomUsage","Nom d’usage"],["adresse","Adresse"],["cp","Code postal"],["ville","Ville"],["tel","Téléphone"],["email","E-mail personnel"],["urgence","Personne à prévenir"],["iban","IBAN"],["bic","BIC"]];
const MAJ_ST={attente:["En attente de validation","warn"],acceptee:["Prise en compte","ok"],refusee:["Refusée","crit"]};
const CONTRAT_T=["Contrat de travail","Avenant"],BUL_T="Bulletin de salaire";
function moisTxt(m){if(!m)return "";const [y,mo]=m.split("-").map(Number);return MOIS[mo-1]+" "+y;}
function docBtn(path,name,bucket){return `<button class="link" data-a="dosDoc" data-p="${esc(path)}"${bucket?` data-b="${bucket}"`:""}>${esc(name)}</button>`;}
function dosHtml(){const d=S.dos||{},F=S.fiche||{},I=d.identite||{},C=d.contrat||{},Z=d.sensible||{},docs=(d.docs||[]).filter(x=>x.salarie!==false);
  const m=v=>S.dosShow?esc(v):esc(String(v).slice(0,4))+" •••• "+esc(String(v).slice(-3));
  const row=(a,b)=>b?`<div class="pl"><span class="d">${a}</span><span>${b}</span></div>`:"";
  const pend=(S.majs||[]).find(x=>x.status==="attente"),last=(S.majs||[])[0];
  const info=`<div class="card"><h2><img src="${IMG.l3}" alt="">Mes informations</h2>
   ${row("Nom",esc([F.nom,F.prenom].filter(Boolean).join(" ")))}${row("Nom d’usage",esc(I.nomUsage||""))}${row("Matricule",esc(F.matricule||""))}
   ${row("Né(e) le",F.naissance?frDate(F.naissance)+(I.lieuNaissance?" à "+esc(I.lieuNaissance):""):"")}${row("Nationalité",esc(I.nationalite||""))}
   ${row("Adresse",esc([I.adresse,[I.cp,I.ville].filter(Boolean).join(" ")].filter(Boolean).join(", ")))}${row("Téléphone",esc(I.tel||""))}${row("E-mail",esc(I.email||""))}${row("Personne à prévenir",esc(I.urgence||""))}
   ${row("N° de sécurité sociale",Z.nir?m(Z.nir):"")}${row("IBAN",Z.iban?m(Z.iban):"")}${row("BIC",esc(Z.bic||""))}
   ${Z.nir||Z.iban?`<p style="margin:6px 0 0"><button class="link small" data-a="dosShow">${S.dosShow?"Masquer":"Afficher"} les numéros</button></p>`:""}
   ${pend?`<div class="notice warn" style="margin-top:10px">Modification envoyée le ${new Date(pend.at).toLocaleDateString("fr-FR")}, en attente de validation par les RH.</div>`:
     last&&last.status==="refusee"?`<div class="notice crit" style="margin-top:10px">Votre dernière demande de modification a été refusée${last.comment?" : "+esc(last.comment):"."}</div>`:""}
   <button class="btn" data-a="maj" style="margin-top:10px">Signaler un changement</button></div>`;
  const cdocs=docs.filter(x=>CONTRAT_T.includes(x.type)).sort((a,b)=>(b.at||0)-(a.at||0));
  const contrat=`<div class="card"><h2><img src="${IMG.l1}" alt="">Mon contrat</h2>
   ${row("Entré(e) le",F.entree?frDate(F.entree):"")}${row("Contrat",esc(C.type||""))}${row("Emploi",esc(C.emploi||""))}${row("Classification",esc(C.classification||""))}
   ${row("Depuis le",C.debut?frDate(C.debut):"")}${row("Jusqu’au",C.fin?frDate(C.fin):"")}${row("Fin de période d’essai",C.essaiFin?frDate(C.essaiFin):"")}
   ${row("Durée du travail",esc(C.duree||""))}${row("Rémunération brute",esc(C.salaire||""))}
   ${cdocs.length?`<p class="small muted" style="margin:10px 0 4px">Documents</p>${cdocs.map(x=>row(esc(x.type),docBtn(x.path,x.name))).join("")}`:""}</div>`;
  const bul=docs.filter(x=>x.type===BUL_T).sort((a,b)=>(b.mois||"").localeCompare(a.mois||"")||(b.at||0)-(a.at||0));
  const yrs=[...new Set(bul.map(x=>(x.mois||"").slice(0,4)))],yr=S.bulYear&&yrs.includes(S.bulYear)?S.bulYear:yrs[0];
  const bulletins=`<div class="card"><h2><img src="${IMG.m2}" alt="">Mes bulletins de salaire</h2>
   ${bul.length?`${yrs.length>1?`<div class="yrs">${yrs.map(y=>`<button class="chip ${y===yr?"ok":""}" data-a="bulYear" data-y="${esc(y)}">${esc(y||"Sans date")}</button>`).join("")}</div>`:""}
     ${bul.filter(x=>(x.mois||"").slice(0,4)===yr).map(x=>row(esc(x.mois?moisTxt(x.mois):new Date(x.at).toLocaleDateString("fr-FR")),docBtn(x.path,"Ouvrir le bulletin"))).join("")}`:`<p class="muted">Aucun bulletin déposé pour l’instant.</p>`}</div>`;
  const J=S.justifs||[];
  const justifs=`<div class="card"><h2><img src="${IMG.m1}" alt="">Mes justificatifs d’absence</h2>
   ${J.length?J.slice(0,S.jAll?999:8).map(j=>row(frDate(j.from)+(j.to&&j.to!==j.from?" – "+frDate(j.to):""),`<span class="small">${esc(ABS[j.cat]||j.cat||"")}</span><br>${docBtn(j.file.id,"📎 "+(j.file.name||"Justificatif"),"justificatifs")}`)).join("")+(J.length>8&&!S.jAll?`<p><button class="link small" data-a="jAll">Voir les ${J.length} justificatifs</button></p>`:""):`<p class="muted">Aucun justificatif enregistré.</p>`}</div>`;
  const autres=docs.filter(x=>!CONTRAT_T.includes(x.type)&&x.type!==BUL_T).sort((a,b)=>(b.at||0)-(a.at||0));
  const other=autres.length?`<div class="card"><h2><img src="${IMG.l2}" alt="">Mes autres documents</h2>${autres.map(x=>row(esc(x.type),docBtn(x.path,x.name))).join("")}</div>`:"";
  return info+contrat+bulletins+justifs+other;}
function majHtml(){const d=S.dos||{},I=d.identite||{},Z=d.sensible||{};
  return `<div class="card"><h2><img src="${IMG.l3}" alt="">Signaler un changement</h2>
   <p class="small muted" style="margin-top:0">Modifiez seulement ce qui a changé. Les RH vérifient puis enregistrent la modification dans votre dossier.</p>
   ${MAJ_F.map(([k,l])=>`<label>${l}<input id="mj_${k}" value="${esc(k==="iban"||k==="bic"?"":(I[k]||""))}" ${k==="iban"?`placeholder="${Z.iban?"Nouvel IBAN (laisser vide si inchangé)":"FR76 …"}" autocomplete="off"`:k==="bic"?`placeholder="${Z.bic?"Nouveau BIC (laisser vide si inchangé)":""}" autocomplete="off"`:""} ${k==="cp"?'inputmode="numeric" maxlength="5"':k==="tel"?'type="tel"':k==="email"?'type="email"':""}></label>`).join("")}
   <label>Justificatif <b style="color:var(--red)">(obligatoire)</b> : RIB pour un changement de compte, justificatif de domicile, pièce d’identité…<input id="mj_file" type="file" accept="image/*,application/pdf" style="min-height:0;padding:8px"></label>
   <button class="btn primary" data-a="majSend" ${S.busy?"disabled":""}>Envoyer aux RH</button>
   <button class="btn" data-a="back" style="margin-top:10px">Revenir</button></div>`;}
function monthHtml(){const m=S.month||new Date(new Date().getFullYear(),new Date().getMonth(),1);S.month=m;const y=m.getFullYear(),mo=m.getMonth(),n=new Date(y,mo+1,0).getDate(),off=(new Date(y,mo,1).getDay()+6)%7,E=entries(),today=dKey(Date.now());
  let h=MON.map(j=>`<span class="h">${j}</span>`).join("")+"<span></span>".repeat(off);
  for(let d=1;d<=n;d++){const k=dKey(new Date(y,mo,d)),w=new Date(y,mo,d).getDay(),x=E.get(k),f=x?famInfo(famOf(x.cat)):null;
    h+=`<span class="${f?f[2]:""} ${x&&x.src==="planifiée"?"plan":""} ${!x&&(w===0||w===6)?"we":""} ${ferie(k)?"fe":""} ${k===today?"td":""}" title="${esc(x?ABS[x.cat]||"":ferie(k)||"")}">${d}</span>`;}
  return `<div class="mnav"><button data-a="m" data-d="-1" aria-label="Mois précédent">‹</button><b>${MOIS[mo]} ${y}</b><button data-a="m" data-d="1" aria-label="Mois suivant">›</button></div><div class="mgrid">${h}</div>
   <div class="legend">${FAM.slice(0,6).map(f=>`<span><i class="${f[2]}"></i>${f[1]}</span>`).join("")}<span><i class="tc1 plan"></i>À venir</span></div>`;}
function newHtml(){const t=dKey(addDays(new Date(),1)),x=stats();
  return `<div class="card"><h2><img src="${IMG.l3}" alt="">Demander une absence</h2>
   <label>Motif<select id="nc">${(()=>{const set=new Set(((S.data.settings||{}).motifsSalaries)||ASK);return ASK.filter(c=>set.has(c));})().map(c=>`<option value="${c}">${esc(ABS[c]||c)}</option>`).join("")}</select></label>
   <div class="row2"><label>Du<input id="nf" type="date" value="${t}"></label><label>Au (inclus)<input id="nt" type="date" value="${t}"></label></div>
   <label style="flex-direction:row;align-items:center;gap:10px;color:var(--ink)"><input id="np" type="checkbox" style="width:22px;min-height:22px"> Quelques heures seulement (sur une journée)</label>
   <div class="row2" id="nhrs" style="display:none"><label>De<input id="nhd" type="time"></label><label>À<input id="nhf" type="time"></label></div>
   <label>Justificatif <span id="njr"></span><input id="nfile" type="file" accept="image/*,application/pdf" style="min-height:0;padding:8px"></label>
   <label>Précision (facultatif)<input id="nm" maxlength="300"></label>
   <div class="notice warn" id="ncount"></div>
   <button class="btn primary" data-a="send" ${S.busy?"disabled":""}>Envoyer la demande</button>
   <button class="btn" data-a="back" style="margin-top:10px">Revenir</button></div>
   <p class="small muted">Votre demande est transmise à votre responsable, puis validée par les RH. Vous suivez sa réponse sur cette page.${x.solde!=null?"":""}</p>`;}
function justifReq(c){return (((S.data.settings||{}).justifRequis)||[]).includes(c);}
function dayStdH(){const e=S.data.emp||{};return e.regime==="partiel"?(+e.heuresContrat||0)/5:(+((S.data.settings||{}).seuilHN)||35)/5;}
function readForm(){const p=$("#np")&&$("#np").checked,f=$("#nf").value;return {cat:$("#nc").value,from:f,to:p?f:($("#nt").value||f),partiel:p,hd:$("#nhd").value,hf:$("#nhf").value,motif:$("#nm").value.trim(),file:($("#nfile").files||[])[0]||null};}
function compute(F){const r={jours:0,heures:0};if(!F.from)return r;if(F.partiel){if(F.hd&&F.hf&&F.hf>F.hd){const [a,b]=[F.hd,F.hf].map(x=>{const [h,m]=x.split(":").map(Number);return h*60+m;});r.heures=Math.round((b-a)/60*100)/100;}return r;}
  r.jours=daysOf(F.from,F.to).length;const C=cells();
  for(let d=parseDay(F.from);d<=parseDay(F.to);d=addDays(d,1)){const k=dKey(d),v=C.get(k),w=d.getDay();
    if(v&&v.t==="w"){const [h1,m1]=v.s.split(":").map(Number),[h2,m2]=v.e.split(":").map(Number);let mn=(h2*60+m2)-(h1*60+m1);if(mn<=0)mn+=1440;r.heures+=(mn-(+v.p||0))/60;}
    else if(v&&v.t==="r")continue;else if(!ferie(k)&&w!==0&&w!==6)r.heures+=dayStdH();}
  r.heures=Math.round(r.heures*100)/100;return r;}
function updCount(){const el=$("#ncount");if(!el)return;const F=readForm();$("#nhrs").style.display=F.partiel?"":"none";$("#nt").disabled=F.partiel;
  $("#njr").innerHTML=justifReq(F.cat)?'<b style="color:var(--red)">(obligatoire)</b>':"(facultatif)";
  if(!F.from){el.textContent="";return;}if(!F.partiel&&F.to<F.from){el.textContent="La date de fin précède la date de début.";return;}
  const r=compute(F),x=stats();
  if(F.partiel){el.textContent=r.heures?"Durée : "+String(r.heures).replace(".",",")+" h le "+frDate(F.from)+".":"Indiquez l’heure de début et de fin.";return;}
  let txt="Durée : "+fmtJ(r.jours)+" "+({ouvrables:"ouvrables",ouvres:"ouvrés",calendaires:"calendaires"})[cpM()]+" (hors fériés), soit "+String(r.heures).replace(".",",")+" h.";
  if(famOf(F.cat)==="cp"&&x.solde!=null){const rr=x.solde-x.plan-r.jours;txt+=" Solde après cette demande : "+fmtJ(rr)+(rr<0?", au-delà de vos droits.":".");}
  el.textContent=txt;}
async function uploadJustif(file){if(file.size>20*1024*1024){toast("Fichier trop lourd : 20 Mo maximum.");return null;}
  const type=file.type||(/\.pdf$/i.test(file.name)?"application/pdf":"image/jpeg");
  const {data,error}=await S.sb.functions.invoke("justif-upload",{body:{token:S.token,name:file.name,type,size:file.size}});
  if(error||!data||!data.path){toast(data&&data.error==="type"?"Format non accepté : photo (JPG, PNG) ou PDF.":"Envoi du justificatif impossible.");return null;}
  const up=await S.sb.storage.from("justificatifs").uploadToSignedUrl(data.path,data.token,file,{contentType:type});
  if(up.error){toast("Envoi du justificatif impossible.");return null;}return {id:data.path,name:file.name,type,size:file.size};}
function demDur(d){if(d.partiel)return String(d.heures||0).replace(".",",")+" h"+(d.hd?" ("+d.hd+" – "+d.hf+")":"");const n=d.jours!=null?d.jours:daysOf(d.from,d.to).length;return fmtJ(n)+(d.heures?" ("+String(d.heures).replace(".",",")+" h)":"");}
function ibanOk(v){if(!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(v))return false;const r=(v.slice(4)+v.slice(0,4)).replace(/[A-Z]/g,c=>c.charCodeAt(0)-55);let m=0;for(const c of r)m=(m*10+(+c))%97;return m===1;}
/* ----- serveur ----- */
async function rpc(fn,args){const {data,error}=await S.sb.rpc(fn,args);if(error)throw error;if(data&&data.error==="session"){logoutLocal("Votre session a expiré, reconnectez-vous.");throw {silent:true};}return data;}
async function load(){try{S.data=await rpc("emp_me",{p_token:S.token});S.news=newsList();if((S.data.emp||{}).regime!=="forfait")setTimeout(loadHeures,0);try{const d=await rpc("emp_dossier",{p_token:S.token});S.dos=(d&&d.dossier)||{};S.fiche=(d&&d.fiche)||{};S.justifs=(d&&d.justifs)||[];S.majs=(d&&d.majs)||[];}catch(e){S.dos={};}}catch(e){if(!e.silent)toast("Connexion impossible. Vérifiez le réseau.");}render();}
function logoutLocal(msg){S.token=null;S.data=null;store.set(null);render();if(msg)setTimeout(()=>{const el=$("#le");if(el)el.textContent=msg;},0);}

document.addEventListener("submit",async e=>{if(e.target.id!=="lf")return;e.preventDefault();const b=e.target.querySelector("button");b.disabled=true;$("#le").textContent="";
  try{const r=await rpc("emp_login",{p_matricule:$("#lm").value.trim(),p_naissance:$("#lc").value});
    if(r.error){$("#le").textContent=r.error==="locked"?"Trop d’essais : réessayez dans 15 minutes.":"Matricule ou date de naissance incorrects.";b.disabled=false;return;}
    S.token=r.token;store.set(r.token);S.data=null;render();load();}
  catch(err){$("#le").textContent="Connexion impossible. Vérifiez le réseau.";b.disabled=false;}});
document.addEventListener("input",e=>{if(["nf","nt","nc","np","nhd","nhf","nfile"].includes(e.target.id)){if(e.target.id==="nf"&&$("#nt").value<e.target.value)$("#nt").value=e.target.value;updCount();}});
document.addEventListener("change",async e=>{if(["nc","np","nfile"].includes(e.target.id))updCount();
  if(e.target.dataset&&e.target.dataset.jid){const f=e.target.files[0];if(!f)return;toast("Envoi du justificatif…");const file=await uploadJustif(f);if(!file)return;
    try{const r=await rpc("emp_demande_justif",{p_token:S.token,p_id:e.target.dataset.jid,p_file:file});toast(r.ok?"Justificatif ajouté.":"Impossible d’ajouter le justificatif.");await load();}catch(err){if(!err.silent)toast("Échec, réessayez.");}}});
document.addEventListener("click",async e=>{const b=e.target.closest("[data-a]");if(!b)return;const a=b.dataset.a;
  if(a==="new"){S.view="new";S.msg="";render();updCount();window.scrollTo(0,0);}
  else if(a==="back"){S.view="home";render();}
  else if(a==="hm"){S.hm=new Date(S.hm.getFullYear(),S.hm.getMonth()+(+b.dataset.d),1);S.hp=null;render();loadHeures();}
  else if(a==="bulYear"){S.bulYear=b.dataset.y;render();}
  else if(a==="jAll"){S.jAll=true;render();}
  else if(a==="maj"){S.view="maj";S.msg="";render();window.scrollTo(0,0);}
  else if(a==="majSend"){const d=S.dos||{},I=d.identite||{},out={};
    for(const [k] of MAJ_F){let v=($("#mj_"+k).value||"").trim();if(k==="iban"||k==="bic"){v=v.replace(/\s/g,"").toUpperCase();if(v)out[k]=v;}else if(v!==(I[k]||""))out[k]=v;}
    if(out.iban&&!ibanOk(out.iban)){toast("IBAN invalide : vérifiez la saisie.");return;}
    const f=($("#mj_file").files||[])[0];if(!Object.keys(out).length){toast("Aucun changement à envoyer.");return;}if(!f){toast("Joignez une pièce justificative.");return;}
    S.busy=true;b.disabled=true;
    try{toast("Envoi du justificatif…");const file=await uploadJustif(f);if(!file)throw {silent:true};
      const r=await rpc("emp_maj",{p_token:S.token,p_data:out,p_file:file});
      if(r.error)toast(r.error==="iban"?"IBAN invalide : vérifiez la saisie.":r.error==="justificatif"?"Joignez une pièce justificative.":"Envoi refusé, vérifiez les informations.");
      else{S.view="home";S.msg="Votre demande de modification est envoyée aux RH. Elle sera enregistrée après vérification.";await load();window.scrollTo(0,0);}}
    catch(err){if(!err.silent)toast("Envoi impossible. Vérifiez le réseau.");}
    S.busy=false;if(b.isConnected)b.disabled=false;}
  else if(a==="seen"){seenSet(seenSnap());S.news=[];render();}
  else if(a==="sig"){S.view="sig";S.sigDay=b.dataset.k||dKey(Date.now());S.msg="";render();window.scrollTo(0,0);}
  else if(a==="sigCancel"){if(!confirm("Annuler ce signalement ?"))return;try{const r=await rpc("emp_correction_annuler",{p_token:S.token,p_id:b.dataset.id});toast(r.ok?"Signalement annulé.":"Ce signalement ne peut plus être annulé.");await load();}catch(err){if(!err.silent)toast("Échec, réessayez.");}}
  else if(a==="sigSend"){const t=$("#sg_t").value,k=$("#sg_d").value,h=$("#sg_h").value,m=$("#sg_m").value.trim();
    if(!k||!h){toast("Indiquez le jour et l’heure du pointage oublié.");return;}const ts=tsAt(k,h);
    S.busy=true;b.disabled=true;
    try{const r=await rpc("emp_correction",{p_token:S.token,p_t:t,p_ts:ts,p_motif:m});
      if(r.error)toast(r.error==="delai"?"Délai dépassé ("+(r.h||24)+" h) : adressez-vous à votre responsable.":r.error==="futur"?"Cette heure n’est pas encore passée.":r.error==="trop"?"Vous avez déjà trop de signalements en attente.":"Signalement refusé.");
      else{S.view="home";S.msg="Votre signalement ("+TT[t]+" le "+frDate(k)+" à "+h+") est transmis à votre responsable et aux RH.";await load();window.scrollTo(0,0);}}
    catch(err){if(!err.silent)toast("Envoi impossible. Vérifiez le réseau.");}
    S.busy=false;if(b.isConnected)b.disabled=false;}
  else if(a==="dosShow"){S.dosShow=!S.dosShow;render();}
  else if(a==="dosDoc"){const w=window.open("","_blank");try{const {data,error}=await S.sb.functions.invoke("dossier-doc",{body:{token:S.token,path:b.dataset.p,...(b.dataset.b?{bucket:b.dataset.b}:{})}});if(error||!data||!data.url)throw error||new Error();if(w)w.location=data.url;else location.href=data.url;}catch(err){if(w)w.close();toast("Ouverture impossible, réessayez.");}}
  else if(a==="m"){S.month=new Date(S.month.getFullYear(),S.month.getMonth()+(+b.dataset.d),1);render();}
  else if(a==="logout"){if(!confirm("Se déconnecter de cet appareil ?"))return;try{await S.sb.rpc("emp_logout",{p_token:S.token});}catch(err){}logoutLocal();}
  else if(a==="cancel"){if(!confirm("Annuler cette demande ?"))return;try{const r=await rpc("emp_annuler",{p_token:S.token,p_id:b.dataset.id});toast(r.ok?"Demande annulée.":"Cette demande ne peut plus être annulée.");await load();}catch(err){if(!err.silent)toast("Échec, réessayez.");}}
  else if(a==="send"){const F=readForm();
    if(!F.from||(!F.partiel&&F.to<F.from)){toast("Vérifiez les dates.");return;}if(F.partiel&&(!F.hd||!F.hf||F.hf<=F.hd)){toast("Indiquez l’heure de début et de fin.");return;}
    if(justifReq(F.cat)&&!F.file){toast("Un justificatif est obligatoire pour ce motif.");return;}
    const r0=compute(F);if(!F.partiel&&!r0.jours){toast("Aucun jour décompté sur cette période.");return;}
    S.busy=true;b.disabled=true;
    try{let file=null;if(F.file){toast("Envoi du justificatif…");file=await uploadJustif(F.file);if(!file)throw {silent:true};}
      const r=await rpc("emp_demande",{p_token:S.token,p_cat:F.cat,p_from:F.from,p_to:F.to,p_motif:F.motif,p_partiel:F.partiel,p_hd:F.partiel?F.hd:null,p_hf:F.partiel?F.hf:null,p_jours:F.partiel?0:r0.jours,p_heures:r0.heures||null,p_file:file});
      if(r.error){toast(r.error==="dates"?"Dates non acceptées.":r.error==="trop"?"Vous avez déjà trop de demandes en attente.":r.error==="justificatif"?"Un justificatif est obligatoire pour ce motif.":r.error==="heures"?"Vérifiez les heures.":"Demande refusée.");}
      else{S.view="home";S.msg="Votre demande ("+ABS[F.cat]+" du "+frDate(F.from)+(F.to!==F.from?" au "+frDate(F.to):"")+") est envoyée.";await load();window.scrollTo(0,0);}}
    catch(err){if(!err.silent)toast("Envoi impossible. Vérifiez le réseau.");}
    S.busy=false;if(b.isConnected)b.disabled=false;}});
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&S.token)load();});

(function init(){if(!window.supabase){$("#app").innerHTML=`<p class="muted" style="margin-top:30vh;text-align:center">Connexion impossible. Vérifiez le réseau puis rechargez la page.</p>`;return;}
  S.sb=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
  S.token=store.get();render();if(S.token)load();})();
