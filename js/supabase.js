"use strict";
// Accès aux données Supabase (lecture, écriture, temps réel, connexion des comptes RH et chefs).
/* ---------- Couche d’accès Supabase (remplace l’environnement claude.ai) ---------- */
const SB={client:null,uid:null,email:null,name:null,level:null,listeners:new Set(),chan:null};
const LEVELS={admin:"RH",interact:"Saisie",read:"Lecture"};
function sbErr(e){if(!e)return e;const m=(e.message||"")+"";
  if(/not_found/.test(m))return {code:"invalid_argument",message:"Document introuvable"};
  if(e.code==="42501"||/row-level security|permission/i.test(m))return {code:"permission_denied",message:"Accès refusé pour votre niveau de compte"};
  if(/mime|type/i.test(m)&&/not supported|invalid/i.test(m))return {code:"unsupported_type",message:m};
  return {code:e.code||"error",message:m||"Erreur"};}
function sbChannel(){if(SB.chan)return;
  SB.chan=SB.client.channel("docs-all").on("postgres_changes",{event:"*",schema:"public",table:"docs"},pl=>{for(const l of SB.listeners){try{l(pl);}catch(e){console.error(e);}}}).subscribe();}
function sbSnap(rows){return {docs:rows.map(r=>({id:r.id,exists:true,data:()=>r.data})),metadata:{fromCache:false}};}
class SbQuery{
  constructor(col,filters){this.col=col;this.filters=filters||[];}
  where(f,op,v){return new SbQuery(this.col,[...this.filters,{f,op,v}]);}
  doc(id){return new SbDoc(this.col,id||(Date.now().toString(36)+Math.random().toString(36).slice(2,10)));}
  matches(row){if(!row||row.collection!==this.col)return false;
    for(const {f,op,v} of this.filters){const x=row.data?row.data[f]:undefined;if(op==="=="&&x!==v)return false;if(op==="in"&&!v.includes(x))return false;}return true;}
  async rows(){let all=[];
    for(let from=0;;from+=1000){let q=SB.client.from("docs").select("id,data").eq("collection",this.col);
      for(const {f,op,v} of this.filters){if(op==="==")q=q.eq("data->>"+f,String(v));else if(op==="in")q=q.in("data->>"+f,v.map(String));}
      const {data,error}=await q.order("id").range(from,from+999);if(error)throw sbErr(error);all=all.concat(data||[]);if(!data||data.length<1000)break;}
    return all;}
  async get(){return sbSnap(await this.rows());}
  onSnapshot(cb,err){let map=null,alive=true;const pending=[];
    const emit=()=>{if(alive&&map)cb(sbSnap([...map.values()]));};
    const apply=pl=>{if(pl.eventType==="DELETE"){const o=pl.old;if(o&&o.collection===this.col&&map.delete(o.id))return true;return false;}
      const r=pl.new;if(!r||r.collection!==this.col)return false;if(this.matches(r)){map.set(r.id,{id:r.id,data:r.data});return true;}return map.delete(r.id);};
    const l=pl=>{if(!map){pending.push(pl);return;}if(apply(pl))emit();};
    sbChannel();SB.listeners.add(l);
    this.rows().then(rows=>{map=new Map(rows.map(r=>[r.id,r]));for(const pl of pending)apply(pl);emit();}).catch(e=>{if(err)err(e);});
    return ()=>{alive=false;SB.listeners.delete(l);};}
}
class SbDoc{
  constructor(col,id){this.col=col;this.id=id;}
  async get(){const {data,error}=await SB.client.from("docs").select("data").eq("collection",this.col).eq("id",this.id).maybeSingle();
    if(error)throw sbErr(error);return {exists:!!data,id:this.id,data:()=>data?data.data:undefined};}
  async set(d){const {error}=await SB.client.from("docs").upsert({collection:this.col,id:this.id,data:d,updated_at:new Date().toISOString()});if(error)throw sbErr(error);}
  async update(p){const {error}=await SB.client.rpc("doc_update",{p_collection:this.col,p_id:this.id,p_patch:p});if(error)throw sbErr(error);}
  async delete(){const {error}=await SB.client.from("docs").delete().eq("collection",this.col).eq("id",this.id);if(error)throw sbErr(error);}
  async acquire(o){const {data,error}=await SB.client.rpc("doc_acquire",{p_collection:this.col,p_id:this.id,p_holder:o.holder,p_ttl_ms:o.ttlMs||5000});if(error)throw sbErr(error);return {acquired:!!data};}
  onSnapshot(cb,err){let cur,ready=false,alive=true;
    const emit=()=>{if(alive&&ready)cb({exists:cur!=null,id:this.id,data:()=>cur==null?undefined:cur});};
    const l=pl=>{if(pl.eventType==="DELETE"){const o=pl.old;if(o&&o.collection===this.col&&o.id===this.id){cur=null;emit();}return;}
      const r=pl.new;if(r&&r.collection===this.col&&r.id===this.id){cur=r.data;emit();}};
    sbChannel();SB.listeners.add(l);
    this.get().then(s=>{if(!ready){cur=s.exists?s.data():null;ready=true;emit();}}).catch(e=>{if(err)err(e);});
    return ()=>{alive=false;SB.listeners.delete(l);};}
}
const sbDb={collection:c=>new SbQuery(c),doc:path=>{const i=path.indexOf("/");return new SbDoc(path.slice(0,i),path.slice(i+1));}};
const sbUser={
  id:async()=>SB.uid,canEdit:async()=>SB.level==="admin",
  can:async p=>p==="data.write"?(SB.level==="admin"||SB.level==="interact"):true,
  profiles:async ids=>{const o={};if(!ids.length)return o;const {data}=await SB.client.from("members").select("user_id,name,email").in("user_id",ids);
    (data||[]).forEach(m=>{o[m.user_id]={name:m.name||m.email};});return o;},
  search:async q=>{q=String(q||"").replace(/[,()%*]/g," ").trim();let r=SB.client.from("members").select("user_id,name,email").order("name").limit(20);
    if(q)r=r.or("name.ilike.%"+q+"%,email.ilike.%"+q+"%");const {data}=await r;
    return (data||[]).map(m=>({id:m.user_id,name:(m.name||m.email)+(m.name?" ("+m.email+")":"")}));}
};
const sbDownloads={save:async({filename,data})=>{const blob=data instanceof Blob?data:new Blob([data],{type:/\.csv$/i.test(filename)?"text/csv;charset=utf-8":"text/plain;charset=utf-8"});
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=filename;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1000);return {saved:true};}};
const sbAssets={
  upload:async(file,opt)=>{const type=(opt&&opt.type)||file.type||"application/octet-stream";
    if(!/^(image\/(jpeg|png|gif|webp)|application\/pdf|text\/plain)$/.test(type))throw {code:"unsupported_type",message:type};
    const safe=(file.name||"fichier").normalize("NFD").replace(/[^\w.\-]+/g,"_").slice(-80);
    const path=(crypto.randomUUID?crypto.randomUUID():Date.now().toString(36))+"-"+safe;
    const {error}=await SB.client.storage.from("justificatifs").upload(path,file,{contentType:type,upsert:false});if(error)throw sbErr(error);
    return {id:path,contentType:type,sizeBytes:file.size};},
  url:async path=>{const {data,error}=await SB.client.storage.from("justificatifs").createSignedUrl(path,300);if(error)throw sbErr(error);return data.signedUrl;}
};
async function openProof(path){const w=window.open("","_blank");try{const u=await sbAssets.url(path);if(w)w.location=u;else location.href=u;}catch(e){if(w)w.close();alert("Ouverture impossible : "+(e.message||e.code));}}

/* ---------- Connexion ---------- */
function sbLoginHtml(msg,mode){const recov=mode==="recovery";
  return `<div class="center"><div class="panel" style="width:min(420px,100%)"><h1 style="margin-bottom:12px">${recov?"Nouveau mot de passe":"Connexion"}</h1>
   ${msg?`<div class="notice ${/envoy|modifi/.test(msg)?"":"crit"}">${msg}</div>`:""}
   <form id="sbForm" style="display:grid;gap:12px">
    ${recov?"":`<label class="f">Adresse e-mail<input id="sbEmail" type="email" autocomplete="username" required></label>`}
    <label class="f">${recov?"Nouveau mot de passe (8 caractères minimum)":"Mot de passe"}<input id="sbPass" type="password" autocomplete="${recov?"new-password":"current-password"}" ${recov?'minlength="8"':""} required></label>
    <button class="btn primary" type="submit">${recov?"Enregistrer":"Se connecter"}</button>
   </form>
   ${recov?"":`<p style="margin-top:12px"><button class="btn link" id="sbForgot" type="button">Mot de passe oublié</button></p>`}</div></div>`;}
function sbLoginForm(msg,mode){return new Promise(res=>{
  document.getElementById("app").innerHTML=sbLoginHtml(msg,mode);
  const f=document.getElementById("sbForm");
  f.onsubmit=async ev=>{ev.preventDefault();const b=f.querySelector("button");b.disabled=true;
    if(mode==="recovery"){const {error}=await SB.client.auth.updateUser({password:document.getElementById("sbPass").value});
      if(error){b.disabled=false;sbLoginForm("Échec : "+error.message,"recovery").then(res);return;}
      const {data}=await SB.client.auth.getSession();res(data.session);return;}
    const {data,error}=await SB.client.auth.signInWithPassword({email:document.getElementById("sbEmail").value.trim(),password:document.getElementById("sbPass").value});
    if(error){sbLoginForm("Identifiants incorrects ou compte inexistant.").then(res);return;}res(data.session);};
  const fg=document.getElementById("sbForgot");
  if(fg)fg.onclick=async()=>{const em=(document.getElementById("sbEmail").value||"").trim();if(!em){alert("Saisissez d’abord votre adresse e-mail.");return;}
    await SB.client.auth.resetPasswordForEmail(em,{redirectTo:location.origin+location.pathname});
    sbLoginForm("Si ce compte existe, un e-mail de réinitialisation vient d’être envoyé.").then(res);};
});}
async function sbLogin(){
  if(!window.supabase||/VOTRE-PROJET/.test(SUPABASE_URL)){S.fatal="Configuration manquante : renseignez SUPABASE_URL et SUPABASE_ANON_KEY en haut du fichier index.html.";renderAll();return false;}
  SB.client=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  let recovery=/type=recovery/.test(location.hash);
  SB.client.auth.onAuthStateChange(ev=>{if(ev==="PASSWORD_RECOVERY")recovery=true;if(ev==="SIGNED_OUT")location.reload();});
  let {data:{session}}=await SB.client.auth.getSession();
  if(session&&recovery){session=await sbLoginForm("","recovery");history.replaceState(null,"",location.pathname);}
  while(!session)session=await sbLoginForm("");
  SB.uid=session.user.id;SB.email=session.user.email;
  const {data:m,error}=await SB.client.from("members").select("level,name").eq("user_id",SB.uid).maybeSingle();
  sbWho();
  if(error||!m){S.fatal="Votre compte ("+SB.email+") n’a pas encore accès à l’outil. Demandez aux RH de vous ajouter dans Ressources humaines > Comptes.";renderAll();return false;}
  SB.level=m.level;SB.name=m.name;sbWho();
  window.claude={use:async n=>n==="db"?sbDb:n==="user"?sbUser:n==="downloads"?sbDownloads:n==="assets"?sbAssets:null};
  return true;}
function sbWho(){const w=document.getElementById("who");if(!w)return;
  w.innerHTML=`<span class="small muted">${(SB.name||SB.email||"").replace(/[&<>]/g,"")}${SB.level?" ("+LEVELS[SB.level]+")":""}</span> <button class="btn link" id="sbOut" type="button">Déconnexion</button>`;
  document.getElementById("sbOut").onclick=async()=>{if(await askOk("Se déconnecter ? Sur la tablette, il faudra se reconnecter pour pointer."))await SB.client.auth.signOut();};}
