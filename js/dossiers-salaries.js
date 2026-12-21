"use strict";
// Dossiers salariés côté RH : dépôt en masse des bulletins de salaire (PDF unique de SILAE) et validation des changements de données demandés par les salariés.

/* ---------- Bulletins de salaire ---------- */
const BUL_TYPE="Bulletin de salaire";
function moisLabel(m){if(!m)return "";const [y,mo]=m.split("-").map(Number);return MOIS[mo-1]+" "+y;}
function loadScriptOnce(src,ready){if(ready())return Promise.resolve();return new Promise((res,rej)=>{const sc=document.createElement("script");sc.src=src;sc.onload=()=>res();sc.onerror=()=>rej(new Error("Bibliothèque PDF indisponible, vérifiez la connexion."));document.head.appendChild(sc);});}
async function loadPdfLibs(){
  await loadScriptOnce("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js",()=>!!window.pdfjsLib);
  window.pdfjsLib.GlobalWorkerOptions.workerSrc="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  await loadScriptOnce("https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js",()=>!!window.PDFLib);}
const bulNorm=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toUpperCase().replace(/[^A-Z0-9]+/g," ").trim();
function bulMatch(text){const emps=[...S.employees.values()],T=" "+bulNorm(text)+" ";
  const m=String(text).match(/matricule\s*(?:n°|no|nº)?\s*[:.\-]?\s*(\d{2,8})/i);
  if(m){const n=String(+m[1]);const e=emps.find(x=>String(+(x.matricule||"x"))===n);if(e)return {e,how:"matricule"};}
  const byName=emps.filter(x=>x.nom&&x.prenom&&T.includes(" "+bulNorm(x.nom)+" ")&&T.includes(" "+bulNorm(x.prenom).split(" ")[0]+" "));
  if(byName.length===1)return {e:byName[0],how:"nom"};
  return null;}
async function bulAnalyse(file,mois){await loadPdfLibs();const buf=await file.arrayBuffer();
  const pdf=await window.pdfjsLib.getDocument({data:new Uint8Array(buf.slice(0))}).promise,groups=[];
  for(let i=1;i<=pdf.numPages;i++){const pg=await pdf.getPage(i),tc=await pg.getTextContent(),txt=tc.items.map(x=>x.str).join(" "),r=bulMatch(txt),last=groups[groups.length-1];
    if(r&&last&&last.emp===r.e.id)last.pages.push(i);
    else if(r)groups.push({pages:[i],emp:r.e.id,how:r.how});
    else groups.push({pages:[i],emp:"",how:""});
    if(i%10===0){S.bul.msg="Lecture des pages : "+i+" / "+pdf.numPages+"…";renderAll();}}
  bulDup(groups);
  return {buf,groups,n:pdf.numPages,name:file.name,mois};}
function bulPanel(){const B=S.bul||{},d=new Date(),pm=mKey(new Date(d.getFullYear(),d.getMonth()-1,1));
  const emps=[...S.employees.values()].sort(cmpEmp),opt=v=>`<option value="">À attribuer…</option>${emps.map(e=>`<option value="${esc(e.id)}" ${e.id===v?"selected":""}>${esc(empName(e))} (${esc(e.matricule||"")})</option>`).join("")}`;
  let res="";
  if(B.groups){const ok=bulMerged(B.groups).length,ko=B.groups.filter(g=>!g.emp).length;
    res=`<div class="notice ${ko||B.groups.some(g=>g.dup)?"warn":""}" style="margin-top:12px">${B.n} page${B.n>1?"s":""} : ${ok} bulletin${ok>1?"s":""} attribué${ok>1?"s":""}${ko?`, <b>${ko} page${ko>1?"s":""} non reconnue${ko>1?"s":""}</b> (choisissez le salarié ; pour la suite d’un bulletin, choisissez le même salarié que la ligne du dessus)`:""}${B.groups.some(g=>g.dup)?", <b>des salariés apparaissent plusieurs fois</b> : vérifiez":""}. Bulletins de ${esc(moisLabel(B.mois))}.</div>
     <div class="tablewrap" style="max-height:420px"><table><thead><tr><th>Pages</th><th>Salarié</th><th>Reconnu par</th></tr></thead><tbody>${B.groups.map((g,i)=>`<tr${!g.emp||g.dup?' class="hl"':""}><td>${g.pages.length>1?g.pages[0]+" à "+g.pages[g.pages.length-1]:g.pages[0]}</td><td><select data-bulg="${i}">${opt(g.emp)}</select></td><td class="small">${g.how==="matricule"?"matricule":g.how==="nom"?"nom et prénom":g.emp?"choix RH":"<b>non reconnu</b>"}${g.dup?" · <b>en double</b>":""}</td></tr>`).join("")}</tbody></table></div>
     <label class="catl" style="margin-top:10px"><input id="bul_repl" type="checkbox" checked> Remplacer un bulletin déjà déposé pour ce mois</label>
     <p class="row-flex"><button class="btn primary" data-a="bulGo" ${B.busy||!ok?"disabled":""}>Déposer ${ok} bulletin${ok>1?"s":""} dans les dossiers</button><button class="btn link" data-a="bulReset">Annuler</button></p>`;}
  return `<div class="panel" style="margin-bottom:16px"><h3 style="margin-top:0">Bulletins de salaire</h3>
   <p class="small muted">Déposez le PDF de tous les bulletins du mois exporté de SILAE : l’outil le découpe et range chaque bulletin dans le dossier du salarié (repéré par son matricule, ou à défaut par son nom). Le salarié le retrouve dans son espace sur téléphone. Vérifiez la liste avant de déposer.</p>
   <div class="grid-form"><label class="f">Mois de paie<input id="bul_mois" type="month" value="${esc(B.mois||pm)}"></label>
    <label class="f">PDF des bulletins<input id="bul_file" type="file" accept="application/pdf"></label></div>
   <p class="row-flex"><button class="btn" data-a="bulRead" ${B.busy?"disabled":""}>Analyser le PDF</button>${B.msg?` <span class="small">${esc(B.msg)}</span>`:""}</p>${res}</div>`;}
async function bulDeposit(replace){const B=S.bul,{PDFDocument}=window.PDFLib,src=await PDFDocument.load(B.buf.slice(0)),todo=bulMerged(B.groups);let n=0,err=0;
  for(const g of todo){try{
      const out=await PDFDocument.create(),pages=await out.copyPages(src,g.pages.map(p=>p-1));pages.forEach(p=>out.addPage(p));const bytes=await out.save();
      const path=g.emp+"/bulletins/"+B.mois+"-"+rid()+".pdf";
      const {error}=await SB.client.storage.from("dossiers").upload(path,new Blob([bytes],{type:"application/pdf"}),{contentType:"application/pdf",upsert:false});if(error)throw error;
      const d=await dosLoad(g.emp),old=(d.docs||[]).filter(x=>x.type===BUL_TYPE&&x.mois===B.mois);
      if(replace&&old.length){d.docs=(d.docs||[]).filter(x=>!(x.type===BUL_TYPE&&x.mois===B.mois));try{await SB.client.storage.from("dossiers").remove(old.map(x=>x.path));}catch(e){}}
      d.docs=[...(d.docs||[]),{path,name:"Bulletin "+moisLabel(B.mois)+".pdf",type:BUL_TYPE,mois:B.mois,at:Date.now(),by:S.uid,salarie:true}];d.maj=Date.now();
      const r=await SB.client.from("dossiers").upsert({emp_id:g.emp,data:d,updated_at:new Date().toISOString(),updated_by:S.uid});if(r.error)throw r.error;n++;}
    catch(e){err++;console.error(e);}
    B.msg="Dépôt : "+(n+err)+" / "+todo.length+"…";renderAll();}
  return {n,err};}

function bulMerged(groups){const out=[];for(const g of groups){if(!g.emp)continue;const l=out[out.length-1];if(l&&l.emp===g.emp&&l.last===g.pages[0]-1){l.pages.push(...g.pages);l.last=g.pages[g.pages.length-1];}else out.push({emp:g.emp,pages:[...g.pages],last:g.pages[g.pages.length-1]});}return out;}
function bulDup(groups){const n=new Map();for(const m of bulMerged(groups))n.set(m.emp,(n.get(m.emp)||0)+1);for(const g of groups)g.dup=!!(g.emp&&n.get(g.emp)>1);}
/* ---------- Changements de données demandés par les salariés ---------- */
const MAJ_LBL={nomUsage:"Nom d’usage",adresse:"Adresse",cp:"Code postal",ville:"Ville",tel:"Téléphone",email:"E-mail personnel",urgence:"Personne à prévenir",iban:"IBAN",bic:"BIC"};
async function majLoad(){if(!S.isRH||typeof SB==="undefined"||!SB.client)return;try{const {data,error}=await SB.client.from("dossier_maj").select("*").eq("status","attente").order("created_at");if(!error){S.majs=data||[];renderAll();}}catch(e){}}
function ensureMaj(){if(S.majInit||!S.isRH)return;S.majInit=true;majLoad();setInterval(majLoad,120000);}
function majCount(){ensureMaj();return (S.majs||[]).length;}
function majBanner(){const L=S.majs||[];if(!L.length)return "";
  return `<div class="notice warn"><strong>${L.length} demande${L.length>1?"s":""} de changement de données personnelles</strong> envoyée${L.length>1?"s":""} par des salariés depuis leur téléphone. Vérifiez puis enregistrez.
   <div class="misslist">${L.map(m=>{const e=S.employees.get(m.emp_id);return `<button data-a="majOpen" data-id="${esc(m.id)}">${esc(e?empName(e):m.emp_id)} : ${esc(Object.keys(m.data||{}).map(k=>MAJ_LBL[k]||k).join(", "))}</button>`;}).join("")}</div></div>`;}
function majDlg(){const M=S.majCur;if(!M)return "";const m=M.m,e=S.employees.get(m.emp_id),d=M.dos||{},I=d.identite||{},Z=d.sensible||{};
  const cur=k=>k==="iban"||k==="bic"?(Z[k]||""):(I[k]||"");
  return `<div class="dlg-head"><div><h2>${esc(e?empName(e):"")}</h2><p class="muted small">Changement de données demandé le ${new Date(m.created_at).toLocaleString("fr-FR",{dateStyle:"short",timeStyle:"short"})}</p></div><span class="spacer"></span><button class="btn" data-a="close">Fermer</button></div>
   <div class="dlg-body">${M.loading?`<p class="muted">Lecture du dossier…</p>`:`
    <table><thead><tr><th>Donnée</th><th>Actuellement</th><th>Demandé</th></tr></thead><tbody>${Object.entries(m.data||{}).map(([k,v])=>`<tr><td>${esc(MAJ_LBL[k]||k)}</td><td class="muted">${esc(cur(k))||"–"}</td><td><b>${esc(v)||"(vide)"}</b>${k==="iban"&&v&&!ibanOk(String(v).replace(/\s/g,"").toUpperCase())?` <span class="chip crit">IBAN invalide</span>`:""}</td></tr>`).join("")}</tbody></table>
    <p>Justificatif : ${m.file?`<a href="#" data-a="openFile" data-path="${esc(m.file.id)}">📎 ${esc(m.file.name||"Justificatif")}</a>`:`<span class="chip crit">manquant</span>`}</p>
    <label class="f" style="margin-top:12px">Commentaire (visible par le salarié en cas de refus)<input id="mj_c" type="text"></label>
    <p class="row-flex" style="margin-top:12px"><button class="btn primary" data-a="majDecide" data-ok="1">Enregistrer dans le dossier</button><button class="btn danger" data-a="majDecide" data-ok="0">Refuser</button></p>`}</div>`;}
async function majApply(ok,comment){const M=S.majCur,m=M.m;
  if(ok){const d=await dosLoad(m.emp_id);d.identite=d.identite||{};d.sensible=d.sensible||{};
    for(const [k,v0] of Object.entries(m.data||{})){let v=String(v0||"").trim();if(k==="iban"||k==="bic"){v=v.replace(/\s/g,"").toUpperCase();if(k==="iban"&&v&&!ibanOk(v))throw {message:"IBAN invalide : refusez la demande ou corrigez-le dans le dossier."};d.sensible[k]=v;}else d.identite[k]=v;}
    d.maj=Date.now();const r=await SB.client.from("dossiers").upsert({emp_id:m.emp_id,data:d,updated_at:new Date().toISOString(),updated_by:S.uid});if(r.error)throw r.error;}
  const {error}=await SB.client.from("dossier_maj").update({status:ok?"acceptee":"refusee",decided_at:new Date().toISOString(),decided_by:S.uid,comment:comment||null}).eq("id",m.id);if(error)throw error;}
document.addEventListener("change",e=>{const i=e.target&&e.target.dataset?e.target.dataset.bulg:null;if(i==null||!S.bul||!S.bul.groups)return;const g=S.bul.groups[+i];if(!g)return;g.emp=e.target.value;g.how=g.emp?"rh":"";
  bulDup(S.bul.groups);renderAll();});
