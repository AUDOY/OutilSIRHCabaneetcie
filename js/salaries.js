"use strict";
// Tablettes de pointage, dossiers salariés (NIR, IBAN, documents), utilitaires d'import et d'export.
/* ---------- Bornes de pointage ---------- */
async function borneHash(id){const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(id));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");}
function defaultView(){if(S.isBorne)return "pointage";if(S.me&&S.me.regime==="forfait")return "journee";if(S.isRH)return "tableau";if(S.role)return "planning";return "pointage";}
function viewNotBorne(){const L=Object.entries(S.bornes||{}).filter(([,b])=>!b.off).sort((a,b)=>(a[1].name||"").localeCompare(b[1].name||"","fr"));
  return `<div class="center"><div class="panel" style="max-width:620px;text-align:left"><h2>Pointage réservé à la tablette de l’entreprise</h2>
   <p>Cet appareil n’est pas une borne de pointage : il n’est pas possible de pointer depuis un téléphone ou un ordinateur personnel. Les salariés pointent sur la tablette installée sur le site.</p>
   ${S.isRH?`<div class="notice" style="margin-top:14px"><b>Réservé aux RH :</b> pour faire de cet appareil une borne, à faire une seule fois sur la tablette de l’entreprise.</div>
    <div class="row-flex"><label class="f" style="flex:1">Nom de la borne<input id="borneName" type="text" placeholder="Ex. Tablette entrée atelier"></label><button class="btn primary" data-a="borneAdd" style="align-self:flex-end">Déclarer cet appareil comme borne</button></div>
    ${L.length?`<h3>Bornes enregistrées</h3><ul>${L.map(([id,b])=>`<li>${esc(b.name||"Borne")} <span class="muted small">(depuis le ${new Date(b.at).toLocaleDateString("fr-FR")})</span> <button class="btn link" data-a="borneDel" data-id="${esc(id)}">Retirer</button></li>`).join("")}</ul>`:`<p class="muted small" style="margin-top:10px">Aucune borne enregistrée pour l’instant.</p>`}`:""}</div></div>`;}

/* ---------- Dossiers salariés (RH uniquement) ---------- */
function nirOk(v){v=String(v||"").replace(/\s/g,"").toUpperCase();if(!/^[12378][0-9]{2}[0-9]{2}([0-9]{2}|2A|2B)[0-9]{6}[0-9]{2}$/.test(v))return false;const n=v.slice(0,13).replace("2A","19").replace("2B","18");return 97-Number(BigInt(n)%97n)===+v.slice(13);}
function ibanOk(v){v=String(v||"").replace(/\s/g,"").toUpperCase();if(!/^[A-Z]{2}[0-9]{2}[A-Z0-9]{10,30}$/.test(v))return false;const r=(v.slice(4)+v.slice(0,4)).replace(/[A-Z]/g,c=>c.charCodeAt(0)-55);return BigInt(r)%97n===1n;}
const mask=v=>{v=String(v||"");return v?v.slice(0,4)+" •••• •••• "+v.slice(-3):"";};
const DOS_ID=[["nomUsage","Nom d’usage"],["lieuNaissance","Lieu de naissance"],["nationalite","Nationalité"],["adresse","Adresse"],["cp","Code postal"],["ville","Ville"],["tel","Téléphone"],["email","E-mail personnel"],["urgence","Personne à prévenir"]];
const DOS_CT=[["type","Type de contrat"],["debut","Date de début","date"],["fin","Date de fin","date"],["emploi","Emploi"],["classification","Classification (palier, coefficient)"],["duree","Durée du travail"],["salaire","Rémunération brute"],["essaiFin","Fin de période d’essai","date"]];
async function dosLoad(id){const {data,error}=await SB.client.from("dossiers").select("data").eq("emp_id",id).maybeSingle();if(error)throw error;return (data&&data.data)||{};}
function dosDlg(){const D=S.dos;if(!D)return "";const e=S.employees.get(D.id),d=D.data||{},I=d.identite||{},C=d.contrat||{},Z=d.sensible||{},docs=d.docs||[],tab=D.tab||"id";
  const f=(g,[k,l,t])=>`<label class="f">${esc(l)}<input id="ds_${g}_${k}" type="${t||"text"}" value="${esc((g==="i"?I:C)[k]||"")}"></label>`;
  const tabs=[["id","Identité"],["ct","Contrat"],["sens","Données sensibles"],["docs","Documents ("+docs.length+")"]];
  let body="";
  if(D.loading)body=`<p class="muted">Lecture du dossier…</p>`;
  else if(tab==="id")body=`<p class="small muted">Nom, prénom, matricule, date de naissance et équipe se modifient depuis la fiche salarié.</p><div class="grid-form">${DOS_ID.map(x=>f("i",x)).join("")}</div>`;
  else if(tab==="ct")body=`<div class="grid-form">${DOS_CT.map(x=>f("c",x)).join("")}</div>`;
  else if(tab==="sens")body=`<div class="notice warn">Données réservées aux RH et au salarié lui-même. Elles ne sont ni affichées aux chefs d’équipe ni exportées.</div>
    <div class="grid-form"><label class="f">N° de sécurité sociale (15 chiffres)<input id="ds_s_nir" type="${D.show?"text":"password"}" autocomplete="off" value="${esc(Z.nir||"")}"></label>
    <label class="f">IBAN<input id="ds_s_iban" type="${D.show?"text":"password"}" autocomplete="off" value="${esc(Z.iban||"")}"></label><label class="f">BIC<input id="ds_s_bic" type="text" autocomplete="off" value="${esc(Z.bic||"")}"></label></div>
    <p><button class="btn link" data-a="dosShow">${D.show?"Masquer":"Afficher"} les numéros</button></p>`;
  else body=`<div class="row-flex"><label class="f" style="flex:1">Type de document<select id="ds_dt">${["Contrat de travail","Avenant","Bulletin de salaire","Pièce d’identité","Titre de séjour","Carte Vitale","RIB","Diplôme ou attestation","Visite médicale","Autre"].map(x=>`<option>${x}</option>`).join("")}</select></label>
    <label class="f">Mois (bulletin)<input id="ds_mois" type="month"></label><label class="f">Fichier (PDF ou photo)<input id="ds_file" type="file" accept="application/pdf,image/jpeg,image/png,image/webp"></label>
    <label class="catl" style="align-self:flex-end;padding-bottom:12px"><input id="ds_vis" type="checkbox" checked> Visible par le salarié</label>
    <button class="btn primary" data-a="dosUpload" style="align-self:flex-end">Ajouter</button></div>
    ${docs.length?`<div class="tablewrap" style="margin-top:12px"><table><thead><tr><th>Document</th><th>Période</th><th>Fichier</th><th>Ajouté le</th><th>Visible salarié</th><th></th></tr></thead><tbody>${docs.map((x,i)=>`<tr><td>${esc(x.type)}</td><td>${x.mois?esc(moisLabel(x.mois)):""}</td><td><a href="#" data-a="dosView" data-i="${i}">${esc(x.name)}</a></td><td>${new Date(x.at).toLocaleDateString("fr-FR")}</td><td>${x.salarie===false?"Non":"Oui"}</td><td><button class="btn link" data-a="dosDel" data-i="${i}">Supprimer</button></td></tr>`).join("")}</tbody></table></div>`:`<p class="muted" style="margin-top:10px">Aucun document.</p>`}`;
  return `<div class="dlg-head"><div><h2>Dossier de ${esc(empName(e))}</h2><p class="muted small">Matricule ${esc(e.matricule||"")}, ${esc(e.equipe||"")}</p></div><span class="spacer"></span><button class="btn" data-a="close">Fermer</button></div>
   <div class="dlg-body"><div class="tabs" role="tablist">${tabs.map(([k,l])=>`<button role="tab" aria-selected="${tab===k}" data-a="dosTab" data-v="${k}">${l}</button>`).join("")}</div>${body}
   ${tab!=="docs"&&!D.loading?`<p style="margin-top:14px"><button class="btn primary" data-a="dosSave">Enregistrer</button></p>`:""}
   ${d.maj?`<p class="small muted">Dernière modification le ${new Date(d.maj).toLocaleString("fr-FR",{dateStyle:"short",timeStyle:"short"})}.</p>`:""}</div>`;}
function dosCollect(){const D=S.dos,d=D.data,g=id=>{const el=$("#"+id);return el?el.value.trim():null;};
  if(D.tab==="id"||!D.tab){d.identite=d.identite||{};for(const [k] of DOS_ID){const v=g("ds_i_"+k);if(v!=null)d.identite[k]=v;}}
  if(D.tab==="ct"){d.contrat=d.contrat||{};for(const [k] of DOS_CT){const v=g("ds_c_"+k);if(v!=null)d.contrat[k]=v;}}
  if(D.tab==="sens"){d.sensible=d.sensible||{};const n=(g("ds_s_nir")||"").replace(/\s/g,"").toUpperCase(),i=(g("ds_s_iban")||"").replace(/\s/g,"").toUpperCase();
    if(n&&!nirOk(n))return "Numéro de sécurité sociale invalide (15 caractères, clé de contrôle).";if(i&&!ibanOk(i))return "IBAN invalide (clé de contrôle incorrecte).";
    d.sensible.nir=n;d.sensible.iban=i;d.sensible.bic=(g("ds_s_bic")||"").toUpperCase();}
  return null;}
async function dosWrite(){const D=S.dos;D.data.maj=Date.now();const {error}=await SB.client.from("dossiers").upsert({emp_id:D.id,data:D.data,updated_at:new Date().toISOString(),updated_by:S.uid});if(error)throw error;}

/* ---------- Actions ---------- */
async function uploadProof(f){
  if(!S.assets){toast("Le dépôt de fichiers n’est pas disponible pour votre compte.");return null;}
  if(f.size>20*1024*1024){toast("Fichier trop lourd : 20 Mo maximum.");return null;}
  const ext=(f.name.split(".").pop()||"").toLowerCase(),map={pdf:"application/pdf",jpg:"image/jpeg",jpeg:"image/jpeg",png:"image/png",gif:"image/gif",webp:"image/webp",txt:"text/plain"};
  const type=map[ext]||f.type;
  try{const r=await S.assets.upload(f,type?{type}:undefined);return {id:r.id,name:f.name,type:r.contentType,size:r.sizeBytes};}
  catch(e){toast(e&&e.code==="unsupported_type"?"Format non accepté : envoyez une photo (JPG, PNG) ou un PDF.":"Échec de l’envoi du fichier ("+((e&&e.code)||"erreur")+").");return null;}
}
async function newCode(extra){const used=new Set([...S.employees.values()].map(e=>e.pinHash));for(const h of (extra||[]))used.add(h);
  for(;;){const n=crypto.getRandomValues(new Uint32Array(1))[0]%1000000,c=String(n).padStart(6,"0");if(/^(\d)\1{5}$/.test(c)||c==="123456"||c==="654321")continue;const h=await hashCode(c);if(!used.has(h))return {c,h};}}
function parseDate(s){s=(s||"").trim();if(!s)return "";let m=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);if(m)return m[3]+"-"+pad(m[2])+"-"+pad(m[1]);m=s.match(/^\d{4}-\d{2}-\d{2}$/);return m?s:"";}
function parseReg(s){s=(s||"").toLowerCase();return s.includes("part")?"partiel":s.includes("forfait")?"forfait":"annualise";}
async function saveCsv(name,rows,sep){sep=sep||";";
  const csv="\uFEFF"+rows.map(r=>r.map(v=>{const s=String(v??"");return (s.includes(sep)||/["\n]/.test(s))?'"'+s.replace(/"/g,'""')+'"':s;}).join(sep)).join("\r\n");
  if(S.dl){try{await S.dl.save({filename:name,data:csv});return;}catch(e){if(e&&e.code==="declined")return;}}
  openDlg(()=>`<div class="dlg-head"><h2>Fichier ${esc(name)}</h2><span class="spacer"></span><button class="btn" data-a="close">Fermer</button></div><div class="dlg-body"><p>Le téléchargement n’est pas disponible ici. Copiez le contenu ci-dessous dans un fichier .csv.</p><textarea style="min-height:300px">${esc(csv)}</textarea></div>`);
}
async function loadMonths(months){const m=new Map();for(let i=0;i<months.length;i+=10){const snap=await S.db.collection("pointages").where("month","in",months.slice(i,i+10)).get();snap.docs.forEach(d=>m.set(d.id,d.data()));}return m;}
