"use strict";
// Constantes et fonctions partagées : motifs d'absence, dates, jours fériés, messages, noms.
const H=36e5,M=6e4,DAY=864e5;
const DEF={corrDelaiH:24,pauseAlerte:"warn",pauseTol:5,pauseDeduire:true,affTemps:true,affNom:false,affPauses:false,affLieu:false,lieux:["Compost","Chambres","Conditionnement","Frigo","Maintenance Site","Bureaux"],equipes:[],maxJour:10,maxJourDerog:12,maxSemaine:48,moyenne12:46,reposQuotidien:11,reposHebdo:35,maxConsec:6,seuilHS:39,cibleAnnuelle:1607,debutPeriode:"06-01",contingent:400,pauseApres:6,pauseMin:20,joursForfait:218,maxConsecForfait:5,maxDimMoisForfait:2,seuilHN:35,seuilHS50:43,tauxNuit:20,tauxDimFer:50,tolRetard:5,prevenancePartiel:7,cpMode:"ouvrables",debutCP:"06-01",nuitDebut:21,nuitFin:6,semMoyenne:12,maxDimConsec:3,nuitHeuresJour:3,nuitJoursSemaine:2,oubliSortieH:16,toleranceZero:true,embaucheFenetreH:2,kioskEssais:5,kioskBlocageS:60,kioskRetourS:7,alerteHorsPlan:true,alerteAbsence:true,absRatio:50,motifsSalaries:["cp", "maladie", "parental", "rtt", "da_sanction", "da_employeur", "da_volontaire", "css", "aaj_ss", "aaj_cp", "aa_ss", "evenementiel", "trajet", "at", "injustifiee", "at_h", "paternite", "mariage", "mariage_enfant", "deces_enfant", "deces_famille", "handicap_enfant", "jdc", "naissance", "enfant_malade", "deuil", "hospit_enfant", "cfess", "maternite", "map_disc", "map_cons", "tpt", "delegation", "recup_nuit", "naissance_supp", "preavis", "tom", "retard"],justifRequis:["maladie", "at", "trajet", "at_h", "evenementiel", "mariage", "mariage_enfant", "deces_enfant", "deces_famille", "deuil", "paternite", "maternite", "parental"],demandesTablette:true,derogAlerte:"warn"};
const T={in:"Arrivée",pb:"Début de pause",pe:"Fin de pause",out:"Départ",jt:"Journée travaillée",dj:"Demi-journée travaillée",abs:"Absence"};
const ABS_LIST=[["cp","Congés payés","CP"],["maladie","Arrêt maladie","Maladie"],["parental","Congé parental","Parental"],["rtt","RTT","RTT"],
  ["da_sanction","Départ anticipé - Sanction","DA sanct."],["da_employeur","Départ anticipé - Décision de l’employeur","DA empl."],["da_volontaire","Départ anticipé - Volontaire","DA vol."],
  ["css","Congé sans solde","CSS"],["aaj_ss","Absence autorisée et justifiée (sans solde)","AAJ SS"],["aaj_cp","Absence autorisée et justifiée (CP)","AAJ CP"],["aa_ss","Absence autorisée (sans solde)","AA SS"],
  ["evenementiel","Congé évènementiel","Évén."],["trajet","Accident de trajet","Trajet"],["at","Accident du travail","AT"],["injustifiee","Absence injustifiée (h)","Injust."],["at_h","Absences accident travail (h)","AT (h)"],
  ["paternite","Congé paternité","Patern."],["mariage","Mariage ou PACS","Mariage"],["mariage_enfant","Mariage d’un enfant","Mar. enf."],["deces_enfant","Décès d’un enfant","Décès"],["deces_famille","Décès d’un membre de la famille","Décès"],
  ["handicap_enfant","Congé pour l’annonce d’un handicap chez un enfant","Handicap"],["jdc","Appel de préparation à la défense (JDC)","JDC"],["naissance","Congé de naissance","Naiss."],
  ["enfant_malade","Congé pour enfant malade de moins de 16 ans","Enf. mal."],["deuil","Congé de deuil pour les salariés ayant un enfant de moins de 25 ans à charge","Deuil"],["hospit_enfant","Congé pour hospitalisation d’un enfant de moins de 16 ans","Hospit."],
  ["cfess","Congé de formation économique, sociale et syndicale","CFESS"],["maternite","Congé maternité","Matern."],["map_disc","Mise à pied disciplinaire","MAP"],["map_cons","Mise à pied disciplinaire à titre conservatoire","MAP cons."],
  ["tpt","Temps partiel thérapeutique 50 %","TPT"],["delegation","Heures de délégation","Délég."],["recup_nuit","Récupération travail de nuit","Récup."],["naissance_supp","Congé supplémentaire de naissance (au 01/07/2026)","Naiss. sup."],
  ["preavis","Préavis non effectué payé","Préavis"],["tom","Présent TOM D’AQUI","TOM"],["retard","Absence injustifiée - Retard","Retard"],["repos","Repos prévu au planning","Repos"]];
const ABS={autorisee:"Absence autorisée",autre:"Autre"};for(const [k,l] of ABS_LIST)ABS[k]=l;
const ABSC={autorisee:"Autorisée",autre:"Autre"};for(const [k,,c] of ABS_LIST)ABSC[k]=c;
function computeAbs(ws){
  const now=Date.now(),today=dKey(now),tol=(S.settings.tolRetard||10)*M,worked=new Map(),abs=new Map(),why=new Map();
  for(const doc of S.pointages.values())for(const p of (doc.p||[])){if(p.x)continue;const k=dKey(p.ts);
    if(p.t==="abs"){if(!abs.has(doc.emp))abs.set(doc.emp,new Map());abs.get(doc.emp).set(k,p);}
    else{if(!worked.has(doc.emp))worked.set(doc.emp,new Set());worked.get(doc.emp).add(k);}}
  const has=(e,k)=>worked.has(e.id)&&worked.get(e.id).has(k),hasAbs=(e,k)=>abs.has(e.id)&&abs.get(e.id).has(k);
  const byTeam={};for(const e of S.employees.values()){if(e.actif===false||e.regime==="forfait"||!e.equipe||/absence/i.test(e.equipe))continue;(byTeam[e.equipe]=byTeam[e.equipe]||[]).push(e);}
  const missing=new Map(),add=(e,k,m)=>{if(!missing.has(e.id))missing.set(e.id,new Set());missing.get(e.id).add(k);why.set(e.id+"|"+k,m);};
  for(let i=0;i<7;i++){const k=dKey(addDays(ws,i));if(k>today)break;
    for(const mem of Object.values(byTeam)){const free=[];
      for(const e of mem){if(e.entree&&e.entree>k)continue;const v=planCell(e.id,k);
        if(v&&v.t==="w"){if(!has(e,k)&&!hasAbs(e,k)&&tsAt(k,v.s)+tol<now)add(e,k,"Poste prévu "+v.s+" – "+v.e+" : aucun pointage");}
        else if(!v)free.push(e);}
      if(S.settings.alerteAbsence===false||free.length<2||free.filter(e=>has(e,k)).length/free.length<(+S.settings.absRatio||50)/100)continue;
      for(const e of free)if(!has(e,k)&&!hasAbs(e,k))add(e,k,"Aucun pointage alors que son équipe a travaillé : absence à justifier");}}
  return {missing,abs,why};
}
const DECL=t=>t==="jt"||t==="dj";
const dayVal=d=>d.val!=null?d.val:(d.shifts.length?1:0);
const fmtJ=n=>String(Math.round(n*10)/10).replace(".",",")+" j";
const REG={annualise:"Temps plein",partiel:"Temps partiel",forfait:"Forfait jours"};
const JC=["dim.","lun.","mar.","mer.","jeu.","ven.","sam."];
const JL=["dimanche","lundi","mardi","mercredi","jeudi","vendredi","samedi"];
const MOIS=["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"];
const TAB=Math.random().toString(36).slice(2);

const S={plans:new Map(),plansX:new Map(),planAn:new Map(),pcfg:{},brush:null,db:null,user:null,dl:null,uid:null,isRH:false,canWrite:null,role:null,fatal:null,
  employees:new Map(),empLoaded:false,empStale:false,roles:new Map(),settings:{...DEF},
  pointages:new Map(),subKey:null,unsubP:null,ploading:false,pstale:false,perr:null,
  val:{},valKey:null,unsubV:null,anCache:new Map(),names:{},
  view:"pointage",week:null,team:"",ms:{},msOpen:null,msQ:{},psel:new Set(),onlyAlerts:false,search:"",detail:null,cancelId:null,
  rhTab:"absences",k:{phase:"code",code:"",fails:0,lockUntil:0},queueN:0,
  hits:[],pickUser:null,period:null,dlgRender:null};

/* ---------- Utilitaires ---------- */
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const rid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const pad=n=>String(n).padStart(2,"0");
function dKey(d){d=new Date(d);return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());}
function mKey(d){d=new Date(d);return d.getFullYear()+"-"+pad(d.getMonth()+1);}
function parseDay(k){const [y,m,d]=k.split("-").map(Number);return new Date(y,m-1,d);}
function addDays(d,n){const x=new Date(d);x.setDate(x.getDate()+n);return x;}
function weekStart(d){const x=new Date(d);x.setHours(0,0,0,0);x.setDate(x.getDate()-((x.getDay()+6)%7));return x;}
function hhmm(ts){const d=new Date(ts);return pad(d.getHours())+":"+pad(d.getMinutes());}
function fmtDur(ms){if(ms==null||isNaN(ms))return "";const neg=ms<0;let m=Math.round(Math.abs(ms)/M);return (neg?"−":"")+Math.floor(m/60)+" h "+pad(m%60);}
function fmtShort(ms){let m=Math.round(ms/M);return Math.floor(m/60)+"h"+pad(m%60);}
function dec(ms){return (Math.round(ms/H*100)/100).toFixed(2).replace(".",",");}
function shortDay(k){const d=parseDay(k);return JC[d.getDay()]+" "+d.getDate()+"/"+pad(d.getMonth()+1);}
function longDay(k){const d=parseDay(k);return JL[d.getDay()]+" "+d.getDate()+" "+MOIS[d.getMonth()];}
function frDate(k){if(!k)return "";const d=parseDay(k);return pad(d.getDate())+"/"+pad(d.getMonth()+1)+"/"+d.getFullYear();}
function weekLabel(ws){const we=addDays(ws,6);const a=ws.getMonth()===we.getMonth()?ws.getDate():ws.getDate()+" "+MOIS[ws.getMonth()];return "Semaine du "+a+" au "+we.getDate()+" "+MOIS[we.getMonth()]+" "+we.getFullYear();}
function easter(y){const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),mo=Math.floor((h+l-7*m+114)/31),da=((h+l-7*m+114)%31)+1;return new Date(y,mo-1,da);}
const FC={};
function feries(y){if(FC[y])return FC[y];const e=easter(y),m={},add=(d,n)=>{m[dKey(d)]=n;};
  add(new Date(y,0,1),"Jour de l’an");add(addDays(e,1),"Lundi de Pâques");add(new Date(y,4,1),"1er mai");add(new Date(y,4,8),"8 mai");
  add(addDays(e,39),"Ascension");add(addDays(e,50),"Lundi de Pentecôte");add(new Date(y,6,14),"14 juillet");add(new Date(y,7,15),"Assomption");
  add(new Date(y,10,1),"Toussaint");add(new Date(y,10,11),"11 novembre");add(new Date(y,11,25),"Noël");return FC[y]=m;}
function ferie(k){return feries(+k.slice(0,4))[k];}
function eachDayPart(a,b,fn){let d=new Date(a);d.setHours(0,0,0,0);while(d.getTime()<b){const n=addDays(d,1);const s=Math.max(a,d.getTime()),e=Math.min(b,n.getTime());if(e>s)fn(dKey(d),s,e,d);d=n;}}
function nightMs(a,b){let t=0,d=new Date(a);d.setHours(0,0,0,0);d=addDays(d,-1);while(d.getTime()<b){const ns=new Date(d);const nd=+S.settings.nuitDebut,nf=+S.settings.nuitFin;ns.setHours(isNaN(nd)?21:nd,0,0,0);const ne=addDays(d,nd>nf?1:0);ne.setHours(isNaN(nf)?6:nf,0,0,0);const s=Math.max(a,ns.getTime()),e=Math.min(b,ne.getTime());if(e>s)t+=e-s;d=addDays(d,1);}return t;}
function ageAt(birth,ts){if(!birth)return 99;const b=parseDay(birth),d=new Date(ts);let a=d.getFullYear()-b.getFullYear();if(d.getMonth()<b.getMonth()||(d.getMonth()===b.getMonth()&&d.getDate()<b.getDate()))a--;return a;}
function monthsBetween(a,b){const out=[];let d=new Date(a.getFullYear(),a.getMonth(),1);while(d<=b){out.push(mKey(d));d=new Date(d.getFullYear(),d.getMonth()+1,1);}return out;}
function toast(msg){const t=$("#toast");t.textContent=msg;t.classList.add("on");clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove("on"),3500);}
function empName(e){return (e.prenom||"")+" "+(e.nom||"");}
function dispName(e){const n=(e.nom||"").toUpperCase(),p=e.prenom||"";return S.sortBy==="prenom"?p+" "+n:n+" "+p;}
function cmpEmp(a,b){const by=S.sortBy==="prenom"?["prenom","nom"]:["nom","prenom"],v=(o,k)=>String(o[k]||"").trim();
  return v(a,by[0]).localeCompare(v(b,by[0]),"fr",{sensitivity:"base",ignorePunctuation:true})||v(a,by[1]).localeCompare(v(b,by[1]),"fr",{sensitivity:"base",ignorePunctuation:true})||String(a.matricule||"").localeCompare(String(b.matricule||""));}
function sortCtl(){return `<div class="seg" role="group" aria-label="Trier les salariés par"><span>Trier par</span><button aria-pressed="${S.sortBy!=="prenom"}" data-a="sortBy" data-v="nom">Nom</button><button aria-pressed="${S.sortBy==="prenom"}" data-a="sortBy" data-v="prenom">Prénom</button></div>`;}
async function hashCode(c){const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode("fungy-pointage:"+c));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");}
