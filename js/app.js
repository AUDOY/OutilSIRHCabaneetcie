"use strict";
// Démarrage de l'outil : écoute des clics et saisies, navigation, mises à jour périodiques. Doit rester le dernier fichier chargé.
document.addEventListener("click",e=>{if(S.msOpen&&!e.target.closest(".msel")){S.msOpen=null;if(!e.target.closest("[data-a]"))renderAll();}});
document.addEventListener("click",e=>{const b=e.target.closest("[data-a]");if(!b||b.disabled)return;const f=ACT[b.dataset.a];if(f){e.preventDefault();f(b,e);}});
document.addEventListener("keydown",e=>{if((e.key==="Enter"||e.key===" ")&&e.target.matches("tr[data-a]")){e.preventDefault();const f=ACT[e.target.dataset.a];if(f)f(e.target);}
  if(S.view==="pointage"&&S.k.phase==="code"&&/^[0-9]$/.test(e.key)&&!e.target.matches("input,textarea"))ACT.key({dataset:{k:e.key}});
  if(S.view==="pointage"&&S.k.phase==="code"&&e.key==="Backspace"&&!e.target.matches("input,textarea"))ACT.key({dataset:{k:"del"}});});
document.addEventListener("input",e=>{const id=e.target.id;
  if(id==="pc_s"||id==="pc_e"){pcWorkUpd();return;}
  if(id==="h_q"){S.hQ=e.target.value;clearTimeout(S.hQt);S.hQt=setTimeout(renderAll,300);return;}
  if(id.startsWith("msq_")){const k=id.slice(4),q=rotNorm(e.target.value).trim();S.msQ[k]=e.target.value;const P=e.target.closest(".msel-p");if(P)P.querySelectorAll(".msel-grp").forEach(g=>{let n=0;g.querySelectorAll(".msel-i").forEach(it=>{const ok=!q||it.dataset.q.includes(q);it.hidden=!ok;if(ok)n++;});g.hidden=!n;});return;}
  if(id==="rotQ"){const q=rotNorm(e.target.value).trim().split(/\s+/).filter(Boolean);let any=false;
    document.querySelectorAll(".rotgrp").forEach(g=>{let n=0;g.querySelectorAll(".rotitem").forEach(it=>{const ok=q.every(w=>it.dataset.q.includes(w));it.hidden=!ok;if(ok)n++;});g.hidden=!n;g.open=!!q.length&&n>0;if(n)any=true;});
    const no=$("#rotNone");if(no)no.hidden=any;return;}
  const fm=e.target.closest&&e.target.closest(".demform");if(fm){if(e.target.type==="file"){S.demFiles=S.demFiles||{};S.demFiles[fm.dataset.px]=e.target.files[0]||null;}const px=fm.dataset.px;demFormUpdate(px,px==="kc"?S.k.emp:S.employees.get(($("#dn_emp")||{}).value));}
  if(id==="q"){S.search=e.target.value;renderAll();}
  else if(id==="f_us"&&S.user){S.user.search(e.target.value).then(h=>{S.fhits=h||[];renderAll();});}
  else if(id==="re_name"&&S.rotDraft){S.rotDraft.name=e.target.value;}
  else if(/^tp_[clsep]_\d+$/.test(id)&&S.tplDraft){const m=id.match(/^tp_([clsep])_(\d+)$/);tplField(m[1],+m[2],e.target.value);}
  else if(id==="dem_q"){S.demQ=e.target.value;renderAll();}
  else if(id==="abs_q"){S.absQ=e.target.value;renderAll();}
  else if(/^bs_.+_\d$/.test(id)&&S.sug){const m=id.match(/^bs_(.+)_(\d)$/);(S.sug.grid[m[1]]=S.sug.grid[m[1]]||{})[m[2]]=Math.max(0,parseInt(e.target.value,10)||0);}
  else if(id==="h_q"){S.hq=e.target.value;renderAll();}
  else if(id==="rsearch"&&S.user){S.user.search(e.target.value).then(h=>{S.hits=h||[];renderAll();});}});
document.addEventListener("change",async e=>{const id=e.target.id;
  if(id==="dn_emp"){S.demNewEmp=e.target.value;demFormUpdate("dn",S.employees.get(e.target.value));return;}
  if(e.target.dataset&&e.target.dataset.demfile){const f=e.target.files[0],did=e.target.dataset.demfile;if(!f)return;toast("Envoi du justificatif…");const file=await uploadProof(f);if(!file)return;
    try{await S.db.doc("demandes/"+did).update({file});toast("Justificatif ajouté.");}catch(err){toast("Échec : "+(err.message||err.code));}return;}
  if(id.startsWith("lvl_")){const {error}=await SB.client.from("members").update({level:e.target.value}).eq("user_id",id.slice(4));toast(error?"Échec : "+error.message:"Niveau d’accès modifié.");loadMembers();return;}
  if(id==="statPer"){S.statPer=e.target.value;renderAll();return;}
  if(id==="statTeam"){S.statTeam=e.target.value;return;}
  if(id==="statFrom"){S.statFrom=e.target.value;return;}
  if(id==="statTo"){S.statTo=e.target.value;return;}
  if(id==="sg_team"&&S.sug){S.sug.team=e.target.value;S.sug.loading=true;renderAll();S.sug.grid=await loadBesoins(S.sug.team);S.sug.loading=false;renderAll();return;}
  if(id==="sg_keep"&&S.sug){S.sug.keep=e.target.checked;return;}
  if(id==="sg_rest"&&S.sug){S.sug.rest=e.target.checked;return;}
  if(id==="absMotif"){S.absMotif=e.target.value;renderAll();return;}
  if(id==="absSort"){S.absSort=e.target.value;renderAll();return;}
  if(id==="absGroup"){S.absGroup=e.target.checked;renderAll();return;}
  if(id==="absFrom"){S.absFrom=e.target.value;renderAll();return;}
  if(id==="absTo"){S.absTo=e.target.value;renderAll();return;}
  if(id==="planGroup"){S.planGroup=e.target.checked;renderAll();return;}
  if(id==="demTeam"){S.demTeam=e.target.value;renderAll();return;}
  if(id==="absOnly"){S.absOnly=e.target.checked;renderAll();return;}
  if(id==="absPer"){S.absPer=e.target.value;S.absData=null;renderAll();return;}
  if(id==="absTeam"){S.absTeam=e.target.value;renderAll();return;}
  if(id==="ro_id"){S.roSel=e.target.value;const r=rots().find(x=>x.id===S.roSel),el=$("#ro_prev");if(el)el.innerHTML=r?`<p class="small muted" style="margin:0 0 4px">${esc(rotSummary(r))}</p>`+rotPreview(r):"";return;}
  if(id==="brushTpl"){S.brush=e.target.value?{t:"w",x:e.target.value}:null;renderAll();return;}
  if(id==="brushAbs"){S.brush=e.target.value?{t:"a",x:e.target.value}:null;renderAll();return;}
  if(id==="re_n"&&S.rotDraft){const n=Math.min(8,Math.max(1,+e.target.value||1)),W=S.rotDraft.weeks;while(W.length<n)W.push(["","","","","","",""]);W.length=n;renderAll();return;}
  let m=id.match(/^re_(\d+)_(\d)$/);if(m&&S.rotDraft){S.rotDraft.weeks[+m[1]][+m[2]]=e.target.value;return;}
  {const mc=id.match(/^pcb_(\d)_([tdab])$/);if(mc&&S.pedit){S.pcBr=brSetGen(S.pcBr,+mc[1],mc[2],e.target.value);renderAll();pcWorkUpd();return;}}
  {const mb=id.match(/^tpb_(\d+)_(\d)_([tdab])$/);if(mb&&S.tplDraft){tplBrSet(+mb[1],+mb[2],mb[3],e.target.value);renderAll();return;}}
  m=id.match(/^tp_([clsepk])_(\d+)$/);if(m&&S.tplDraft){tplField(m[1],+m[2],e.target.value);renderAll();return;}
  if(id==="imx_rep"||id==="imx_plan"){S.imx=S.imx||{};S.imx[id==="imx_rep"?"repFile":"planFile"]=e.target.files[0]||null;S.imx.res=null;return;}
  if(id==="h_from"){S.hFrom=e.target.value;renderAll();return;}if(id==="h_to"){S.hTo=e.target.value;renderAll();return;}
  if(id==="ab_f"){S.absFile=e.target.files[0]||null;renderAll();return;}
  if(e.target.dataset&&e.target.dataset.attach){const f=e.target.files[0],pid=e.target.dataset.attach,ts=+e.target.dataset.ts;if(!f)return;toast("Envoi du justificatif…");
    const file=await uploadProof(f);if(!file)return;
    try{await mutateMonth(S.detail,mKey(ts),d=>{const p=d.p.find(x=>x.id===pid);if(p){p.file=file;d.log.push({at:Date.now(),by:S.uid,action:"Justificatif",detail:"ajouté à l’absence du "+shortDay(dKey(p.ts)),motif:file.name});}});toast("Justificatif ajouté.");}
    catch(err){toast("Échec : "+(err.message||err.code||"erreur"));}return;}if(id==="h_team"){S.hTeam=e.target.value;renderAll();}else if(id==="team"){S.team=e.target.value;renderAll();}else if(id==="onlyAlerts"){S.onlyAlerts=e.target.checked;renderAll();}});
document.addEventListener("focusin",e=>{if(e.target.id==="rsearch"&&S.user&&!e.target.value)S.user.search("").then(h=>{S.hits=h||[];renderAll();});});
$("#dlg").addEventListener("close",()=>{S.dos=null;S.absFile=null;S.dlgRender=null;S.detail=null;S.cancelId=null;});
function route(){const h=(location.hash||"").slice(1);S.view=["pointage","equipes","rh","journee","planning","conges","tableau"].includes(h)?h:"pointage";closeDlg();clearTimeout(S.k.idle);S.k={phase:"code",code:"",fails:S.k.fails||0,lockUntil:S.k.lockUntil||0};renderAll();
  if(S.pendingDetail){S.detail=S.pendingDetail;S.pendingDetail=null;openDlg(detailHtml);}
  if(S.pendingDem&&S.view==="conges"){S.demId=S.pendingDem;S.pendingDem=null;openDlg(demOpenDlg);}}
window.addEventListener("hashchange",route);
setInterval(()=>{const c=document.getElementById("clock");if(c)c.innerHTML=clockHtml();},1000);
setInterval(()=>{if(S.view==="equipes"){S.anCache=new Map();S.planAn=new Map();renderAll();}},60000);
setInterval(flushQueue,30000);

/* ---------- Démarrage ---------- */
(async function init(){
  S.week=weekStart(new Date());S.queueN=qRead().length;try{S.sortBy=localStorage.getItem("ffp-sort")||"nom";}catch(e){S.sortBy="nom";}
  try{S.borneId=localStorage.getItem("ffp-borne")||null;}catch(e){S.borneId=null;}
  if(S.borneId)S.borneKey=await borneHash(S.borneId);
  S.view=["pointage","equipes","rh","journee","planning","conges","tableau"].includes(location.hash.slice(1))?location.hash.slice(1):"pointage";
  renderAll();
  if(!(await sbLogin()))return;
  const [db,user,dl,assets]=await Promise.all([claude.use("db"),claude.use("user"),claude.use("downloads"),claude.use("assets")]);
  S.db=db;S.user=user;S.dl=dl;S.assets=assets;
  if(!db){S.fatal="Les données de pointage ne sont pas accessibles. Vérifiez la configuration Supabase.";renderAll();return;}
  if(user){S.uid=await user.id();S.isRH=await user.canEdit();S.canWrite=await user.can("data.write");}
  const t=setTimeout(()=>{S.empStale=true;renderAll();},10000);
  db.collection("employees").onSnapshot(s=>{if(!s.metadata.fromCache)clearTimeout(t);const m=new Map();s.docs.forEach(d=>m.set(d.id,{id:d.id,...d.data()}));S.employees=m;S.me=S.uid?[...m.values()].find(e=>e.uid===S.uid&&e.actif!==false)||null:null;if(S.me&&S.me.regime==="forfait"&&!location.hash&&S.view==="pointage")S.view="journee";if(S.k.emp&&m.get(S.k.emp.id))S.k.emp=S.k.self&&S.me?S.me:S.k.emp;S.empLoaded=true;S.empStale=false;S.anCache=new Map();S.planAn=new Map();renderAll();},err=>{clearTimeout(t);S.fatal="Lecture des salariés impossible ("+err.code+").";renderAll();});
  db.doc("config/export").onSnapshot(sn=>{S.xfmt=sn.exists?sn.data():null;renderAll();},()=>{});
  db.doc("config/bornes").onSnapshot(sn=>{S.bornes=(sn.exists&&sn.data().list)||{};S.isBorne=!!(S.borneKey&&S.bornes[S.borneKey]&&!S.bornes[S.borneKey].off);
    if(!S.isBorne&&S.view==="pointage"&&!location.hash.startsWith("#pointage"))S.view=defaultView();renderAll();},()=>{});
  db.doc("config/planning").onSnapshot(s=>{S.pcfg=s.exists?s.data():{};S.planAn=new Map();renderAll();},()=>{});
  db.doc("config/settings").onSnapshot(s=>{S.settings={...DEF,...(s.exists?s.data():{})};S.anCache=new Map();S.planAn=new Map();renderAll();},()=>{});
  db.collection("roles").onSnapshot(s=>{const m=new Map();s.docs.forEach(d=>m.set(d.id,d.data()));S.roles=m;S.role=S.uid?m.get(S.uid)||null:null;renderAll();},()=>{});
  flushQueue();
})();
