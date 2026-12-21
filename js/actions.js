"use strict";
// Actions déclenchées par les boutons (ACT).
const ACT={
  async dosOpen(b){S.dos={id:b.dataset.id,tab:"id",loading:true,data:{}};openDlg(dosDlg);try{S.dos.data=await dosLoad(b.dataset.id);}catch(e){toast("Lecture impossible : "+(e.message||e.code));}S.dos.loading=false;renderAll();},
  dosTab(b){const err=dosCollect();if(err){toast(err);return;}S.dos.tab=b.dataset.v;S.dos.show=false;renderAll();},
  dosShow(){dosCollect();S.dos.show=!S.dos.show;renderAll();},
  async dosSave(){const err=dosCollect();if(err){toast(err);return;}try{await dosWrite();toast("Dossier enregistré.");renderAll();}catch(e){toast("Échec : "+(e.message||e.code));}},
  async dosUpload(b){const f=($("#ds_file").files||[])[0];if(!f){toast("Choisissez un fichier.");return;}if(f.size>20*1024*1024){toast("20 Mo maximum.");return;}
    const D=S.dos,safe=(f.name||"fichier").normalize("NFD").replace(/[^\w.\-]+/g,"_").slice(-80),path=D.id+"/"+Date.now().toString(36)+"-"+safe;b.disabled=true;
    try{const {error}=await SB.client.storage.from("dossiers").upload(path,f,{contentType:f.type||"application/pdf",upsert:false});if(error)throw error;
      const mois=$("#ds_mois")&&$("#ds_mois").value;D.data.docs=[...(D.data.docs||[]),{path,name:f.name,type:$("#ds_dt").value,...(mois?{mois}:{}),at:Date.now(),by:S.uid,salarie:$("#ds_vis").checked}];await dosWrite();toast("Document ajouté.");renderAll();}
    catch(e){toast("Échec : "+(e.message||e.code));}b.disabled=false;},
  async bulRead(b){const f=($("#bul_file").files||[])[0],mois=$("#bul_mois").value;if(!mois){toast("Indiquez le mois de paie.");return;}if(!f){toast("Choisissez le PDF des bulletins.");return;}
    S.bul={busy:true,mois,msg:"Lecture du PDF…"};renderAll();
    try{const r=await bulAnalyse(f,mois);Object.assign(S.bul,r,{busy:false,msg:""});}catch(e){S.bul={mois,msg:"Lecture impossible : "+(e.message||e)};}renderAll();},
  bulReset(){S.bul=null;renderAll();},
  async bulGo(b){const B=S.bul;if(!B||!B.groups)return;const n=bulMerged(B.groups).length;if(B.groups.some(g=>g.dup)&&!await askOk("Certains salariés ont plusieurs bulletins dans la liste. Déposer quand même ?"))return;
    if(!await askOk("Déposer "+n+" bulletin"+(n>1?"s":"")+" de "+moisLabel(B.mois)+" dans les dossiers ? Les salariés pourront les consulter sur leur téléphone."))return;
    B.busy=true;renderAll();try{const r=await bulDeposit(!$("#bul_repl")||$("#bul_repl").checked);S.bul={mois:B.mois,msg:r.n+" bulletin"+(r.n>1?"s":"")+" déposé"+(r.n>1?"s":"")+(r.err?", "+r.err+" en échec (réessayez pour ceux-là)":"")+"."};}
    catch(e){B.busy=false;B.msg="Échec : "+(e.message||e.code);}renderAll();},
  async majOpen(b){const m=(S.majs||[]).find(x=>x.id===b.dataset.id);if(!m)return;S.majCur={m,loading:true};openDlg(majDlg);try{S.majCur.dos=await dosLoad(m.emp_id);}catch(e){S.majCur.dos={};}S.majCur.loading=false;renderAll();},
  async majDecide(b){const ok=b.dataset.ok==="1",c=(($("#mj_c")||{}).value||"").trim();b.disabled=true;
    try{await majApply(ok,c);toast(ok?"Dossier mis à jour.":"Demande refusée.");closeDlg();await majLoad();}catch(e){toast("Échec : "+(e.message||e.code));b.disabled=false;}},
  async dosView(b){const x=S.dos.data.docs[+b.dataset.i];const w=window.open("","_blank");try{const {data,error}=await SB.client.storage.from("dossiers").createSignedUrl(x.path,120);if(error)throw error;if(w)w.location=data.signedUrl;else location.href=data.signedUrl;}catch(e){if(w)w.close();toast("Ouverture impossible : "+(e.message||e.code));}},
  async dosDel(b){const i=+b.dataset.i,x=S.dos.data.docs[i];if(!await askOk("Supprimer définitivement « "+x.name+" » ?"))return;
    try{await SB.client.storage.from("dossiers").remove([x.path]);S.dos.data.docs.splice(i,1);await dosWrite();toast("Document supprimé.");renderAll();}catch(e){toast("Échec : "+(e.message||e.code));}},
  absCol(b){const v=b.dataset.v;if(S.absCol===v)S.absDir=S.absDir===-1?1:-1;else{S.absCol=v;S.absDir=1;}renderAll();},
  absClear(){S.absMotif="";S.absFrom="";S.absTo="";renderAll();},
  absListCsv(){const rows=absListRows(absEmps());saveCsv("absences-liste.csv",[["Date","Matricule","Nom","Prénom","Équipe","Famille","Motif","Durée","Statut","Commentaire"],...rows.map(({e,x})=>[frDate(x.k),e.matricule,e.nom,e.prenom,e.equipe,famInfo(famOf(x.cat))[1],ABS[x.cat]||x.cat,x.h?String(x.h).replace(".",",")+" h":"1 j",x.src,x.motif||""])]);},
  exportForce(){const I=S.exportIssues;if(!I)return;S.exportForce=I.m;S.exportIssues=null;S.exportMsg="Fichier prêt : "+(I.rows.length-1)+" salariés (avec points à vérifier).";renderAll();saveCsv("pointages-"+I.m+".csv",I.rows,xfmt().sep);},
  congView(b){S.congView=b.dataset.v;renderAll();},
  congM(b){const m=S.congMonth;S.congMonth=new Date(m.getFullYear(),m.getMonth()+(+b.dataset.d),1);renderAll();},
  async absN1Save(){const v=$("#abs_n1").value.trim(),e=S.employees.get(S.absDet),k=dKey(cpBounds(0).start);if(!e.cp||e.cp.debut!==k){toast("Saisissez d’abord les droits N.");return;}
    try{await S.db.doc("employees/"+e.id).update({cp:{...e.cp,n1:v===""?0:+v.replace(",",".")}});toast("Reliquat N-1 enregistré.");}catch(err){toast("Échec : "+(err.message||err.code));}},
  async cpAdj(){const e=S.employees.get(S.absDet),k=dKey(cpBounds(0).start),j=parseFloat(($("#adj_j").value||"").replace(",","."));if(!e.cp||e.cp.debut!==k){toast("Saisissez d’abord les droits N.");return;}
    if(!j){toast("Indiquez le nombre de jours.");return;}const m=$("#adj_m").value.trim();if(!m){toast("Indiquez le motif de l’ajustement.");return;}
    try{await S.db.doc("employees/"+e.id).update({cp:{...e.cp,mvts:[...(e.cp.mvts||[]),{d:$("#adj_d").value||dKey(Date.now()),j,cible:$("#adj_c").value,motif:m,by:S.uid,at:Date.now()}]}});toast("Mouvement ajouté.");}catch(err){toast("Échec : "+(err.message||err.code));}},
  async borneAdd(){const name=($("#borneName").value||"").trim()||"Tablette de pointage";if(!await askOk("Faire de cet appareil une borne de pointage ? Faites-le uniquement sur la tablette de l’entreprise."))return;
    const id=rid()+rid()+rid(),key=await borneHash(id);try{const ref=S.db.doc("config/bornes"),sn=await ref.get(),list=(sn.exists&&sn.data().list)||{};list[key]={name,at:Date.now(),by:S.uid};await ref.set({list});
      try{localStorage.setItem("ffp-borne",id);}catch(e){}S.borneId=id;S.borneKey=key;S.isBorne=true;S.view="pointage";location.hash="pointage";toast("Cet appareil est maintenant une borne de pointage.");renderAll();}
    catch(e){toast("Échec : "+(e.message||e.code));}},
  async borneDel(b){if(!await askOk("Retirer cette borne ? Plus aucun pointage ne pourra s’y faire."))return;
    try{const ref=S.db.doc("config/bornes"),sn=await ref.get(),list=(sn.exists&&sn.data().list)||{};delete list[b.dataset.id];await ref.set({list});toast("Borne retirée.");}catch(e){toast("Échec : "+(e.message||e.code));}},
  openFile(b){openProof(b.dataset.path);},
  async memberAdd(){const em=($("#cm_email").value||"").trim(),nm=($("#cm_name").value||"").trim(),lv=$("#cm_lvl").value;if(!em){toast("Indiquez l’adresse e-mail.");return;}
    const {error}=await SB.client.rpc("add_member",{p_email:em,p_name:nm,p_level:lv});
    if(error){toast(/user_not_found/.test(error.message)?"Aucun compte avec cette adresse : créez-le d’abord dans Supabase (Authentication > Users).":"Échec : "+error.message);return;}
    $("#cm_email").value="";$("#cm_name").value="";toast("Accès enregistré.");loadMembers();},
  async memberDel(b){if(!await askOk("Retirer l’accès de ce compte ?"))return;const {error}=await SB.client.from("members").delete().eq("user_id",b.dataset.id);if(error){toast("Échec : "+error.message);return;}loadMembers();},
  async sugOpen(){const teams=myTeams();if(!teams.length){toast("Aucune équipe à planifier.");return;}const team=msSel("team").find(t=>teams.includes(t))||teams[0];
    S.sug={team,grid:{},keep:true,rest:true,loading:true};openDlg(sugDlg);S.sug.grid=await loadBesoins(team);S.sug.loading=false;renderAll();},
  sugBack(){S.sug.res=null;renderAll();},
  sugRun(){const P=S.sug;if(!Object.values(P.grid).some(r=>Object.values(r||{}).some(v=>+v>0))){toast("Indiquez au moins un besoin.");return;}
    P.keep=$("#sg_keep").checked;P.rest=$("#sg_rest").checked;try{P.res=buildSuggestion(P.team,P.grid,P.keep,P.rest);}catch(err){console.error(err);toast("Calcul impossible : "+(err.message||err));return;}renderAll();},
  async sugSave(){const P=S.sug;try{await S.db.doc("plannings/besoins_"+slugT(P.team)).set({kind:"besoins",team:P.team,grid:P.grid,at:Date.now(),by:S.uid});toast("Modèle de l’équipe enregistré.");}catch(err){toast("Échec : "+(err.message||err.code));}},
  async sugApply(b){const P=S.sug,R=P.res,list=[];
    for(const o of R.info)for(const k of R.dks){if(o.fixed.has(k))continue;const v=o.cells.get(k),cur=planCell(o.e.id,k);
      if(v)list.push({e:o.e,k,v:{...v}});else if(!R.keep&&cur&&cur.t!=="a")list.push({e:o.e,k,v:null});}
    if(!list.length){toast("Rien à appliquer.");return;}b.disabled=true;
    try{await setCells(list);closeDlg();toast("Proposition appliquée au planning ("+list.length+" cases).");renderAll();}catch(err){toast("Échec : "+(err.message||err.code||"erreur"));b.disabled=false;}},
  statRun(){computeStats();},
  statTheme(b){S.statTheme=b.dataset.v;renderAll();},
  statCsv(){const st=S.stats;if(!st||!st.themes)return;const rows=[["Statistiques",st.label,st.team||"Toutes les équipes"]];
    for(const th of st.themes)for(const it of th.items){rows.push([]);rows.push([th.t+" : "+it.t]);for(const r of it.csv)rows.push(r.map(v=>typeof v==="number"?String(Math.round(v*100)/100).replace(".",","):v));}
    saveCsv("statistiques-"+dKey(Date.now())+".csv",rows);},
  goto(b){location.hash=b.dataset.v;},
  dashReload(){S.dash=null;renderAll();},
  demGo(b){S.demId=b.dataset.id;S.pendingDem=b.dataset.id;location.hash="conges";},
  demF(b){S.demF=b.dataset.v;renderAll();},
  demNew(){S.demNewEmp=null;S.demFiles={};openDlg(demNewDlg);},
  demOpen(b){S.demId=b.dataset.id;openDlg(demOpenDlg);},
  async demCreate(b){const e=S.employees.get($("#dn_emp").value);if(!e){toast("Choisissez le salarié.");return;}if(!demFormCheck("dn",e))return;b.disabled=true;
    try{const d=await demFormSave("dn",e,S.isRH?"rh":"chef");if(!d){b.disabled=false;return;}if(S.isRH&&$("#dn_ok")&&$("#dn_ok").checked)await demAccept(d,"");closeDlg();toast("Demande enregistrée.");renderAll();}
    catch(err){toast("Échec : "+(err.message||err.code||"erreur"));}b.disabled=false;},
  async demAvis(b){const ok=b.dataset.ok==="1",c=($("#do_c")||{}).value||"";
    try{await S.db.doc("demandes/"+S.demId).update({avis:{by:S.uid,at:Date.now(),ok,comment:c.trim()}});toast("Avis enregistré.");}catch(err){toast("Échec : "+(err.message||err.code));}},
  async demDecide(b){const ok=b.dataset.ok==="1",c=(($("#do_c")||{}).value||"").trim(),d=S.dems.get(S.demId);b.disabled=true;
    try{if(ok)await demAccept(d,c);else await S.db.doc("demandes/"+d.id).update({status:"refusee",decision:{by:S.uid,at:Date.now(),ok:false,comment:c}});toast(ok?"Demande acceptée et inscrite au planning.":"Demande refusée.");}
    catch(err){toast("Échec : "+(err.message||err.code||"erreur"));}b.disabled=false;},
  async demCancel(){const d=S.dems.get(S.demId);if(!await askOk(d.status==="acceptee"?"Annuler cette demande et retirer l’absence du planning ?":"Annuler cette demande ?"))return;
    try{if(d.status==="acceptee"){const e=S.employees.get(d.emp),days=d.heures?[d.from]:demDays(d),pl=new Map(S.plans);
        for(const wk of new Set(days.map(k=>dKey(weekStart(parseDay(k)))))){if(!pl.has(wk)){const sn=await S.db.doc("plannings/"+wk).get();if(sn.exists)pl.set(wk,sn.data());}}
        const list=days.filter(k=>{const v=planCell(e.id,k,pl);return v&&v.t==="a"&&v.cat===d.cat;}).map(k=>({e,k,v:null}));if(list.length)await setCells(list,pl);}
      await S.db.doc("demandes/"+d.id).update({status:"annulee",annulation:{by:S.uid,at:Date.now()}});toast("Demande annulée.");}catch(err){toast("Échec : "+(err.message||err.code));}},
  kConge(){S.demFiles={};ensureDemSub();S.k.conge=true;S.k.congeMsg="";if(!S.k.self)armIdle(120000);renderAll();},
  kCongeBack(){S.k.conge=false;if(!S.k.self)armIdle(30000);renderAll();},
  async kCongeGo(b){const k=S.k,e=k.emp;if(!demFormCheck("kc",e))return;b.disabled=true;
    try{const d=await demFormSave("kc",e,k.self?"poste":"tablette");if(!d){b.disabled=false;return;}
      k.conge=false;k.congeMsg="Votre demande ("+(ABS[d.cat]||"")+" du "+frDate(d.from)+(d.to!==d.from?" au "+frDate(d.to):"")+", "+demLabel(d)+") est transmise à votre responsable et aux RH.";}
    catch(err){toast("Échec de l’envoi : "+(err.message||err.code||"erreur"));}
    k.busy=false;renderAll();if(!k.self)armIdle(10000);},
  async ftPreview(b){const m=$("#ft_m").value;if(!m)return;const emps=ficheEmps();if(!emps.length)return;b.disabled=true;S.ftMsg="Préparation des relevés…";renderAll();
    try{const html=await buildFiches(m,emps);S.ftMsg="";S.ftHtml=html;
      openDlg(()=>`<div class="dlg-head"><h2>Relevés de ${esc(MOIS[+m.slice(5)-1])} ${m.slice(0,4)}</h2><span class="spacer"></span><button class="btn primary" data-a="ftPrint">Imprimer</button><button class="btn" data-a="close">Fermer</button></div><div class="dlg-body"><iframe class="fiche" id="ftFrame" title="Aperçu des relevés"></iframe></div>`);
      const fr=document.getElementById("ftFrame");if(fr)fr.srcdoc=html;}
    catch(err){S.ftMsg="Échec : "+(err.message||err.code);}b.disabled=false;renderAll();},
  ftPrint(){const fr=document.getElementById("ftFrame");try{fr.contentWindow.focus();fr.contentWindow.print();}catch(e){toast("Impression impossible ici : utilisez « Télécharger ».");}},
  async ftDownload(b){const m=$("#ft_m").value;if(!m)return;const emps=ficheEmps();if(!emps.length)return;b.disabled=true;S.ftMsg="Préparation des relevés…";renderAll();
    try{const html=await buildFiches(m,emps);S.ftMsg="";const name="releves-"+m+(emps.length===1?"-"+emps[0].matricule:"")+".html";
      if(S.dl){try{await S.dl.save({filename:name,data:html});}catch(e){}}else toast("Téléchargement indisponible ici.");}
    catch(err){S.ftMsg="Échec : "+(err.message||err.code);}b.disabled=false;renderAll();},
  async exSave(){const codes={};for(const el of document.querySelectorAll("input[id^=exc_]")){const v=el.value.trim();if(v)codes[el.id.slice(4)]=v;}
    const sep=$("#ex_sep").value==="tab"?"\t":$("#ex_sep").value;
    try{await S.db.doc("config/export").set({mode:$("#ex_mode").value,sep,dec:$("#ex_dec").value,codes});toast("Format d’export enregistré.");}catch(err){toast("Échec : "+(err.message||err.code));}},
  async importOut(b){const lines=$("#impout").value.split(/\r?\n/).map(l=>l.trim()).filter(Boolean);let n=0,miss=0;b.disabled=true;
    for(const l of lines){const c=l.split(/\t|;/).map(x=>x.trim());if(/matricule/i.test(c[0]))continue;const e=[...S.employees.values()].find(x=>x.matricule===c[0]),dt=parseDate(c[1]);
      if(!e||!dt){miss++;continue;}try{await S.db.doc("employees/"+e.id).update({actif:false,sortie:dt});n++;}catch(err){toast("Échec : "+(err.message||err.code));break;}}
    b.disabled=false;toast(n+" sortie(s) enregistrée(s)"+(miss?", "+miss+" ligne(s) ignorée(s)":"")+".");},
  absView(b){S.absView=b.dataset.v;renderAll();},
  absReload(){S.absData=null;S.plansX=new Map();renderAll();},
  absM(b){const m=S.absMonth;S.absMonth=new Date(m.getFullYear(),m.getMonth()+(+b.dataset.d),1);renderAll();},
  absOnly(b){S.absOnly=b.checked;renderAll();},
  absDetail(b){S.absDet=b.dataset.id;openDlg(absDetailDlg);},
  cpBulk(){openDlg(cpBulkDlg);},
  async absCpSave(){const v=$("#abs_cp").value.trim(),e=S.employees.get(S.absDet),k=dKey(cpBounds(0).start),keep=e.cp&&e.cp.debut===k?e.cp:{};
    try{await S.db.doc("employees/"+e.id).update({cp:v===""?null:{...keep,debut:k,droits:+String(v).replace(",",".")}});toast("Droits enregistrés.");}catch(err){toast("Échec : "+(err.message||err.code));}},
  async cpBulkSave(b){const k=dKey(cpBounds(0).start);let n=0;b.disabled=true;
    for(const el of document.querySelectorAll("input[id^=cpb_]")){const id=el.id.slice(4),e=S.employees.get(id),v=el.value.trim();if(v==="")continue;const num=+v.replace(",",".");
      if(e.cp&&e.cp.debut===k&&+e.cp.droits===num)continue;try{await S.db.doc("employees/"+id).update({cp:{debut:k,droits:num}});n++;}catch(err){toast("Échec : "+(err.message||err.code));break;}}
    b.disabled=false;closeDlg();toast(n+" droit(s) enregistré(s).");renderAll();},
  async importCp(b){const k=dKey(cpBounds(0).start),lines=$("#impcp").value.split(/\r?\n/).map(l=>l.trim()).filter(Boolean);let n=0,miss=0;b.disabled=true;
    for(const l of lines){const c=l.split(/\t|;/).map(x=>x.trim());if(/matricule/i.test(c[0]))continue;const e=[...S.employees.values()].find(x=>x.matricule===c[0]),num=parseFloat(String(c[1]||"").replace(",","."));
      if(!e||isNaN(num)){miss++;continue;}try{await S.db.doc("employees/"+e.id).update({cp:{debut:k,droits:num}});n++;}catch(err){toast("Échec : "+(err.message||err.code));break;}}
    b.disabled=false;toast(n+" droit(s) enregistré(s)"+(miss?", "+miss+" ligne(s) ignorée(s)":"")+".");},
  absCsv(){const per=absPeriod(),cur=(S.absPer||"cp")==="cp";const head=["Matricule","Nom","Prénom","Équipe",...(cur?["CP droits"]:[]),"CP pris","CP planifiés",...(cur?["CP solde","CP en cours d’acquisition"]:[]),...FAM.filter(f=>f[0]!=="cp").flatMap(f=>[f[1]+" (j)",f[1]+" (h)"])];
    const rows=[head];for(const e of absEmps()){const x=absStats(e),d=v=>v==null?"":String(v).replace(".",",");
      rows.push([e.matricule,e.nom,e.prenom,e.equipe,...(cur?[d(x.droits)]:[]),d(x.cpPris),d(x.cpPlan),...(cur?[d(x.solde),d(x.acquis)]:[]),...FAM.filter(f=>f[0]!=="cp").flatMap(f=>[d(x.fam[f[0]]||0),d(x.famH[f[0]]||0)])]);}
    saveCsv("absences-"+per.key+".csv",rows);},
  sortBy(b){S.sortBy=b.dataset.v;try{localStorage.setItem("ffp-sort",S.sortBy);}catch(e){}renderAll();},
  hpOpen(b){S.week=weekStart(new Date());if(S.view!=="equipes"){S.pendingDetail=b.dataset.id;location.hash="equipes";}else{S.detail=b.dataset.id;openDlg(detailHtml);}},
  hpHide(){S.hpHide=new Set(horsPlanToday().map(x=>x.p.id));renderAll();},
  brush(b){const t=b.dataset.t;S.brush=t?{t,x:b.dataset.x}:null;renderAll();},
  pcell(b){const e=S.employees.get(b.dataset.e),k=b.dataset.k;if(!e||!canPlan(e))return;S.pcBrKey=null;S.pedit={e:e.id,k};openDlg(pcellDlg);},
  async pset(b){const e=S.employees.get(S.pedit.e),k=S.pedit.k,x=b.dataset.x;let v=null;
    if(x==="tpl"){const t=tplByCode(b.dataset.c);if(!t)return;v=e.regime==="forfait"?{t:"j",v:1}:{t:"w",c:t.c,s:t.s,e:t.e,p:+t.p||0,br:t.br||null};}
    else if(x==="custom"){const st=$("#pc_s").value,en=$("#pc_e").value,brN=S.pcBr||[],pz=brN.reduce((a,x)=>a+(+x.d||0),0);
      for(const x of brN){if(!(+x.d>0)){toast("Indiquez la durée de chaque pause.");return;}if(x.t==="sf"&&(!x.a||!x.b)){toast("Indiquez la plage de la "+x.n.toLowerCase()+".");return;}if(x.t==="fx"&&!x.a){toast("Indiquez l’heure de la "+x.n.toLowerCase()+".");return;}}if(!st||!en){toast("Indiquez le début et la fin.");return;}const cur=planCell(e.id,k);v={t:"w",c:"",s:st,e:en,p:pz};v.br=brN.length?brN:null;if(cur&&cur.t==="w"){if(cur.rot)v.rot=cur.rot;if(cur.lieu)v.lieu=cur.lieu;}}
    else if(x==="r")v={t:"r"};
    else if(x==="a"){const c=$("#pc_a").value;if(!c){toast("Choisissez le motif d’absence.");return;}const hh=parseFloat(String(($("#pc_ah")||{}).value||"").replace(",","."));v={t:"a",cat:c};if(hh>0)v.h=hh;}
    else if(x==="j")v={t:"j",v:+b.dataset.v};
    const rp=($("#pc_rep")||{}).value||"1",ws=weekStart(parseDay(k)),idx=(parseDay(k).getDay()+6)%7;let ix=[idx];
    if(rp==="rest")ix=[...Array(7-idx)].map((_,i)=>idx+i);else if(rp==="lv")ix=[0,1,2,3,4];else if(rp==="ls")ix=[0,1,2,3,4,5];else if(rp==="all")ix=[0,1,2,3,4,5,6];
    const list=[];let skip=0;for(const i of ix){const kk=dKey(addDays(ws,i)),cur=planCell(e.id,kk);if(kk!==k&&cur&&cur.t==="a"&&(!v||v.t!=="a")){skip++;continue;}list.push({e,k:kk,v:v?{...v}:null});}
    try{await setCells(list);closeDlg();renderAll();if(skip)toast(skip+" jour(s) d’absence déjà planifiés ont été conservés.");}catch(err){toast("Échec : "+(err.message||err.code||"erreur"));}},
  async planPub(b){const n=Math.max(1,+(($("#pubN")||{}).value||1)),weeks=[...Array(n)].map((_,i)=>dKey(addDays(S.week,7*i)));
    const first=weekLabel(S.week).toLowerCase();if(!await askOk(n>1?"Publier "+n+" semaines à partir de la "+first+" ? Les salariés verront leur planning sur la tablette et sur leur téléphone.":"Publier le planning de la "+first+" ? Les salariés le verront sur la tablette et sur leur téléphone."))return;
    b.disabled=true;let done=0,empty=0;
    try{for(const wk of weeks){let doc=S.plans.get(wk);if(!doc){const sn=await S.db.doc("plannings/"+wk).get();doc=sn.exists?sn.data():null;}
        const snap=pubSnapshot(doc);if(!Object.keys(snap).length){empty++;continue;}
        await S.db.doc("plannings/"+wk).set({...JSON.parse(JSON.stringify(doc)),week:wk,status:"publie",pubAt:Date.now(),pubBy:S.uid,pub:snap});done++;}
      toast(done?(done>1?done+" semaines publiées":"Planning publié")+" : les salariés y ont accès."+(empty?" "+empty+" semaine(s) vide(s) ignorée(s).":""):"Rien à publier : planning vide.");}
    catch(e){toast("Échec : "+(e.message||e.code));}b.disabled=false;},
  async planUnpub(){if(!await askOk("Retirer la publication ? Les salariés ne verront plus le planning de cette semaine."))return;
    try{const wk=dKey(S.week),doc=S.plans.get(wk)||{};await S.db.doc("plannings/"+wk).set({...JSON.parse(JSON.stringify(doc)),week:wk,status:"brouillon",pub:null,pubAt:null});toast("Publication retirée : le planning n’est plus visible des salariés.");}
    catch(e){toast("Échec : "+(e.message||e.code));}},
  async planCopy(){const prev=S.plans.get(dKey(addDays(S.week,-7)));if(!prev||!prev.cells){toast("Aucun planning la semaine précédente.");return;}
    const list=[];for(const e of planEmps()){const c=prev.cells[e.id];if(!c)continue;
      for(const [k,v] of Object.entries(c)){if(!v||!v.t||v.t==="0"||v.t==="a")continue;const nk=dKey(addDays(parseDay(k),7));if(planCell(e.id,nk))continue;list.push({e,k:nk,v:cleanCell(v)});}}
    if(!list.length){toast("Rien à copier : les cases sont déjà remplies.");return;}
    try{await setCells(list);toast(list.length+" cases copiées depuis la semaine précédente.");}catch(e){toast("Échec : "+(e.message||e.code));}},
  planCsv(){const dks=[0,1,2,3,4,5,6].map(i=>dKey(addDays(S.week,i)));const rows=[["Matricule","Nom","Prénom","Équipe",...dks.map(shortDay),"Heures prévues"]];
    for(const e of planEmps()){let tot=0;const cells=dks.map(k=>{const v=planCell(e.id,k);if(v&&v.t==="w"){const [a,b]=shiftBounds(k,v);tot+=b-a-(+v.p||0)*M;}return planLabel(v);});rows.push([e.matricule,e.nom,e.prenom,e.equipe,...cells,dec(tot)]);}
    saveCsv("planning-"+dKey(S.week)+".csv",rows);},
  rotOpen(){S.rotDraft=null;S.msOpen=null;const P=[...S.psel].filter(id=>S.employees.has(id));if(P.length){S.ms.roE=P;S.ms.roT=[];}else{S.ms.roE=[];S.ms.roT=[...msSel("team")];}openDlg(rotDlg);},
  massOpen(){S.msOpen=null;const P=[...S.psel].filter(id=>S.employees.has(id));if(P.length){S.ms.mxE=P;S.ms.mxT=[];}else{S.ms.mxE=[];S.ms.mxT=[...msSel("team")];}openDlg(massDlg);},
  async massApply(b){const L=msTargets("mxT","mxE");if(!L.length){toast("Choisissez des équipes ou des salariés.");return;}
    const from=$("#mx_from").value,to=$("#mx_to").value;if(!from||!to||to<from){toast("Indiquez une période valide.");return;}
    const days=[0,1,2,3,4,5,6].filter(d=>$("#mx_d"+d).checked);if(!days.length){toast("Cochez au moins un jour.");return;}
    const fc=$("#mx_fc").value,fs=$("#mx_fs").value,sm=$("#mx_sm").value,em=$("#mx_em").value,pm=$("#mx_pm").value,lm=$("#mx_lm").value,lv=($("#mx_lv").value||"").trim();if(lm==="="&&!lv){toast("Indiquez le lieu.");return;}
    const sv=$("#mx_sv").value,sd=parseInt($("#mx_sd").value,10)||0,ev=$("#mx_ev").value,ed=parseInt($("#mx_ed").value,10)||0,pv=$("#mx_pv").value;
    if(sm==="="&&!sv||em==="="&&!ev){toast("Indiquez l’heure à appliquer.");return;}if((sm==="+"&&!sd)||(em==="+"&&!ed)){toast("Indiquez le décalage en minutes.");return;}
    if(pm==="="&&pv===""){toast("Indiquez la durée de pause.");return;}
    if(sm==="0"&&em==="0"&&pm==="0"&&lm==="0"){toast("Choisissez au moins une modification.");return;}
    b.disabled=true;
    try{const pl=new Map(S.plans);for(let w=weekStart(parseDay(from));dKey(w)<=to;w=addDays(w,7)){const wk=dKey(w);if(!pl.has(wk)){const sn=await S.db.doc("plannings/"+wk).get();if(sn.exists)pl.set(wk,sn.data());}}
      const list=[],who=new Set();
      for(const e of L)for(let d=parseDay(from);dKey(d)<=to;d=addDays(d,1)){const k=dKey(d);if(!days.includes((d.getDay()+6)%7))continue;
        const v=planCell(e.id,k,pl);if(!v||v.t!=="w")continue;if(fc&&v.c!==fc)continue;if(fs&&v.s!==fs)continue;
        const nv=cleanCell(v);if(nv.br&&sm==="+"&&em==="+"&&sd===ed)nv.br=nv.br.map(x=>x.a?{...x,a:addMin(x.a,sd),b:addMin(x.b,sd)}:x);if(pm==="=")delete nv.br;if(sm==="=")nv.s=sv;else if(sm==="+")nv.s=addMin(v.s,sd);if(em==="=")nv.e=ev;else if(em==="+")nv.e=addMin(v.e,ed);if(pm==="=")nv.p=Math.max(0,+pv||0);
        if(lm==="=")nv.lieu=lv;else if(lm==="x")delete nv.lieu;
        if(nv.s===nv.e)continue;if(nv.s===v.s&&nv.e===v.e&&(+nv.p||0)===(+v.p||0)&&(nv.lieu||"")===(v.lieu||""))continue;
        const t=tpls().find(x=>x.s===nv.s&&x.e===nv.e&&(+x.p||0)===(+nv.p||0)&&(!nv.br||JSON.stringify(x.br||null)===JSON.stringify(nv.br)));nv.c=t?t.c:"";if(t&&t.br)nv.br=t.br;list.push({e,k,v:nv});who.add(e.id);}
      if(!list.length){toast("Aucun poste ne correspond à ces critères.");b.disabled=false;return;}
      if(!await askOk(list.length+" poste(s) de "+who.size+" salarié(s) vont être modifiés. Continuer ?")){b.disabled=false;return;}
      await setCells(list,pl);closeDlg();toast(list.length+" postes modifiés.");}
    catch(e){toast("Échec : "+(e.message||e.code||"erreur"));}b.disabled=false;},
  async imxRead(b){S.imx={...(S.imx||{}),from:+$("#imx_from").value||45,to:+$("#imx_to").value||isoWeekNo(new Date()),year:+$("#imx_year").value||2026,cur:$("#imx_cur").checked,over:$("#imx_over").checked,res:null,msg:""};
    if(!S.imx.repFile&&!S.imx.planFile){S.imx.msg="Choisissez au moins un fichier.";renderAll();return;}
    S.imx.msg="Lecture en cours…";renderAll();
    try{S.imx.res=await imxParse();S.imx.msg="Fichiers lus. Vérifiez le résumé puis cliquez sur « Importer ».";}catch(err){S.imx.msg="Échec : "+esc(err.message||String(err));}renderAll();},
  async imxGo(b){const X=S.imx,R=X&&X.res;if(!R)return;X.cur=$("#imx_cur").checked;X.over=$("#imx_over").checked;
    const nW=Object.keys(R.weeks).length;if(!await askOk("Importer "+nW+" semaine(s) d’affectations et "+R.cells.length+" cases de planning ?"))return;
    b.disabled=true;X.msg="Import en cours…";renderAll();
    try{for(const [wk,W] of Object.entries(R.weeks))await S.db.doc("affectations/"+wk).set({week:wk,n:W.n,rows:W.rows,src:"Répartition des équipes",at:Date.now()});
      let list=R.cells;const pl=new Map(S.plans);for(const wk of Object.keys(R.weeks)){if(!pl.has(wk)){const sn=await S.db.doc("plannings/"+wk).get();if(sn.exists)pl.set(wk,sn.data());}}
      if(!X.over)list=list.filter(({e,k})=>!planCell(e.id,k,pl));
      if(list.length)await setCells(list,pl);
      let chg=0;if(X.cur&&R.last){for(const [id,a] of Object.entries(R.weeks[R.last].rows)){const e=S.employees.get(id);if(e&&a.eq&&e.equipe!==a.eq){await S.db.doc("employees/"+id).update({equipe:a.eq});chg++;}}}
      R.teamChg=chg;X.msg="Import terminé : "+nW+" semaine(s), "+list.length+" cases de planning"+(chg?", "+chg+" équipe(s) mise(s) à jour":"")+".";toast("Import terminé.");}
    catch(err){X.msg="Échec de l’import : "+esc(err.message||err.code||String(err));}
    b.disabled=false;renderAll();},
  async backupGo(b){if(!S.isRH){toast("Réservé aux RH.");return;}b.disabled=true;S.bakMsg="Export en cours…";renderAll();
    try{const out={outil:"Pointage et planning, Cabane & Cie",version:1,exporte_le:new Date().toISOString(),collections:{}};let n=0;
      for(const c of ["employees","plannings","pointages","validations","demandes","affectations","roles","config"]){const sn=await S.db.collection(c).get();out.collections[c]=Object.fromEntries(sn.docs.map(d=>[d.id,d.data()]));n+=sn.docs.length;}
      if(typeof SB!=="undefined"&&SB.client){for(const t of ["dossiers","members"]){const {data,error}=await SB.client.from(t).select("*");if(!error&&data){out[t]=data;n+=data.length;}}}
      const name="sauvegarde-sirh-"+dKey(new Date())+".json",txt=JSON.stringify(out);
      if(S.dl){await S.dl.save({filename:name,data:txt});}else{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([txt],{type:"application/json"}));a.download=name;document.body.appendChild(a);a.click();a.remove();}
      S.bakMsg="Sauvegarde exportée : "+n+" éléments ("+name+").";}
    catch(e){S.bakMsg=e&&e.code==="declined"?"Export annulé.":"Échec de l’export : "+(e.message||e.code||e);}
    b.disabled=false;renderAll();},
  hMode(b){S.hMode=b.dataset.v;renderAll();},
  async hCsv(){const A=[...(S.affs||new Map()).entries()].sort((a,b)=>a[0]<b[0]?-1:1);const rows=[["Semaine","Lundi","Matricule","Nom","Prénom","Équipe","Poste","Présence","Remarque","Heures planifiées"]];
    for(const [k,a] of A){if(S.hFrom&&k<S.hFrom||S.hTo&&k>S.hTo)continue;for(const [id,r] of Object.entries(a.rows||{})){const e=S.employees.get(id);if(!e)continue;let m=0;for(let d=0;d<7;d++){const dk=dKey(addDays(parseDay(k),d)),v=planCell(e.id,dk)||planCell(e.id,dk,S.plansX);if(v&&v.t==="w")m+=cellWork(v);}
      rows.push(["S"+(a.n||""),frDate(k),e.matricule||"",e.nom||"",e.prenom||"",r.eq||"",r.poste||"",r.pres||"",r.rem||"",m?(m/60).toFixed(2).replace(".",","):""]);}}
    await saveCsv("historique-equipes.csv",rows,";");},
  msToggle(b){const k=b.dataset.k;S.msOpen=S.msOpen===k?null:k;renderAll();},
  msAll(b){const k=b.dataset.k,q=rotNorm(S.msQ[k]||"").trim();S.ms[k]=[...new Set([...msSel(k),...msOptsFor(k).filter(o=>!q||rotNorm(o.l+" "+o.g).includes(q)).map(o=>o.v)])];renderAll();},
  msNone(b){S.ms[b.dataset.k]=[];renderAll();},
  msItem(b){const k=b.dataset.k,v=b.dataset.v,L=msSel(k),i=L.indexOf(v);if(i<0)L.push(v);else L.splice(i,1);renderAll();},
  msGroup(b){const k=b.dataset.k,g=b.dataset.g,vs=msOptsFor(k).filter(o=>o.g===g).map(o=>o.v),L=msSel(k),all=vs.every(v=>L.includes(v));S.ms[k]=all?L.filter(v=>!vs.includes(v)):[...new Set([...L,...vs])];renderAll();},
  pselE(b){const id=b.dataset.id;if(S.psel.has(id))S.psel.delete(id);else S.psel.add(id);renderAll();},
  pselT(b){const wk=dKey(S.week),ids=planEmps().filter(e=>(teamAt(e,wk)||"Sans équipe")===b.dataset.t).map(e=>e.id),all=ids.every(id=>S.psel.has(id));ids.forEach(id=>all?S.psel.delete(id):S.psel.add(id));renderAll();},
  pselNone(){S.psel.clear();renderAll();},
  rotNew(){S.rotDraft={id:"",name:"",g:"",weeks:[["","","","","","",""]]};openDlg(rotEditDlg);},
  rotLib(){ACT.rotOpen();setTimeout(()=>{const h=document.getElementById("rotLib");if(h){h.scrollIntoView({block:"start"});let c=h.parentElement;while(c&&c.scrollHeight<=c.clientHeight)c=c.parentElement;if(c)c.scrollTop-=12;}},50);},
  rotUse(b){S.roSel=b.dataset.id;openDlg(rotDlg);const a=document.getElementById("roApply");if(a)a.scrollIntoView({behavior:"smooth",block:"start"});},
  rotEdit(b){const r=rots().find(x=>x.id===b.dataset.id);S.rotDraft=JSON.parse(JSON.stringify(r));openDlg(rotEditDlg);},
  async rotDel(b){if(!await askOk("Supprimer cette rotation ? Les plannings déjà générés ne changent pas."))return;
    try{await S.db.doc("config/planning").set({templates:tpls(),rotations:rots().filter(x=>x.id!==b.dataset.id)});toast("Rotation supprimée.");}catch(e){toast("Échec : "+(e.message||e.code));}},
  async rotSave(){const D=S.rotDraft;D.name=($("#re_name").value||"").trim();if(!D.name){toast("Donnez un nom à la rotation.");return;}
    if(!D.weeks.some(w=>w.some(Boolean))){toast("La rotation est vide.");return;}
    const r={id:D.id||rid(),name:D.name,g:(($("#re_g")||{}).value||"").trim(),weeks:D.weeks};if(D.src)r.src=D.src;const lieu=(($("#re_lieu")||{}).value||"").trim();if(lieu)r.lieu=lieu;const col=+(($("#re_col")||{}).value||0);if(col)r.col=col;
    if(col){const dup=rots().find(x=>x.id!==r.id&&rotGroup(x)===rotGroup(r)&&rotCol(x)===col);if(dup){toast("Cette couleur est déjà prise par « "+rotLabel(dup)+" » dans le même service.");return;}}const list=rots().filter(x=>x.id!==r.id).concat([r]);
    try{await S.db.doc("config/planning").set({templates:tpls(),rotations:list});S.rotDraft=null;toast("Rotation enregistrée.");openDlg(rotDlg);}catch(e){toast("Échec : "+(e.message||e.code));}},
  async rotApply(b){const r=rots().find(x=>x.id===$("#ro_id").value);if(!r){toast("Choisissez une rotation.");return;}
    const start=weekStart(parseDay($("#ro_start").value||dKey(S.week))),n=Math.min(52,Math.max(1,+$("#ro_n").value||1)),ph=Math.max(1,+$("#ro_ph").value||1)-1,stag=$("#ro_stag").checked,over=$("#ro_over").checked;
    const targets=msTargets("roT","roE");
    if(!targets.length){toast("Choisissez des équipes ou des salariés.");return;}
    if(!await askOk("Appliquer « "+rotLabel(r)+" » à "+targets.length+" salarié(s) sur "+n+" semaine(s) ?"))return;
    b.disabled=true;
    try{const pl=new Map(S.plans);for(let i=0;i<n;i++){const wk=dKey(addDays(start,7*i));if(!pl.has(wk)){const sn=await S.db.doc("plannings/"+wk).get();if(sn.exists)pl.set(wk,sn.data());}}
      const L=r.weeks.length,list=[];
      targets.forEach((e,j)=>{for(let i=0;i<n;i++){const wsI=addDays(start,7*i),pat=r.weeks[(ph+i+(stag?j:0))%L];
        for(let d=0;d<7;d++){const code=pat[d];if(!code)continue;const k=dKey(addDays(wsI,d));if(e.entree&&k<e.entree)continue;
          const cur=planCell(e.id,k,pl);if(cur&&cur.t==="a"&&!over)continue;
          let v;if(code==="R")v={t:"r"};else{const t=tplByCode(code);if(!t)continue;v=e.regime==="forfait"?{t:"j",v:1}:{t:"w",c:t.c,s:t.s,e:t.e,p:+t.p||0,br:t.br||null,rot:r.id,lieu:r.lieu||null};}
          list.push({e,k,v});}}});
      await setCells(list,pl);closeDlg();toast(list.length+" cases planifiées.");}
    catch(e){toast("Échec : "+(e.message||e.code||"erreur"));}b.disabled=false;},
  tplOpen(){S.tplDraft=JSON.parse(JSON.stringify(tpls()));S.tplDraft.forEach(t=>{if(!Array.isArray(t.br))t.br=+t.p>0?[{n:"Pause repas",d:+t.p,t:"fl"}]:[];});S.tplDraft.forEach(t=>{if(tplGeneric(t.l))t.l=tplName(t);});S.tplDraft.sort((a,b)=>a.l.localeCompare(b.l,"fr")||a.s.localeCompare(b.s));openDlg(tplDlg);},
  tplAdd(){const used=new Set(S.tplDraft.map(t=>+t.k));S.tplDraft.unshift({c:"",l:"",s:"08:00",e:"16:45",p:45,br:[{n:"Pause 15'",d:15,t:"sf",a:"10:00",b:"11:00"},{n:"Pause repas",d:30,t:"sf",a:"12:00",b:"14:00"}],k:[1,2,3,4,5,6].find(n=>!used.has(n))||6});renderAll();},
  tplDel(b){S.tplDraft.splice(+b.dataset.i,1);renderAll();},
  async tplSave(){const D=S.tplDraft,codes=new Set();
    let nx=1;const taken=new Set(D.map(t=>(t.c||"").trim().toUpperCase()));for(const t of D){if(!(t.c||"").trim()){while(taken.has("H"+String(nx).padStart(2,"0")))nx++;t.c="H"+String(nx).padStart(2,"0");taken.add(t.c);}}
    for(const t of D){t.c=(t.c||"").trim().toUpperCase();if(!t.c||t.c==="R"){toast("Code interne invalide.");return;}if(!(t.l||"").trim()){toast("Donnez un nom à chaque horaire.");return;}if(codes.has(t.c)){toast("Deux horaires ont le même code interne.");return;}codes.add(t.c);
      if(!/^\d{2}:\d{2}$/.test(t.s)||!/^\d{2}:\d{2}$/.test(t.e)){toast("Horaires incomplets pour « "+t.l+" ».");return;}
      for(const b of (t.br||[])){if(!(+b.d>0)){toast("Durée de pause manquante pour « "+t.l+" ».");return;}if(b.t==="sf"&&(!b.a||!b.b)){toast("Indiquez la plage de la "+b.n.toLowerCase()+" pour « "+t.l+" ».");return;}if(b.t==="fx"&&!b.a){toast("Indiquez l’heure de la "+b.n.toLowerCase()+" pour « "+t.l+" ».");return;}}
      if(t.br)t.p=t.br.reduce((a,x)=>a+(+x.d||0),0);t.p=+t.p||0;t.k=+t.k||6;t.l=(t.l||"").trim()||t.c;}
    try{await S.db.doc("config/planning").set({templates:D,rotations:rots()});closeDlg();toast("Horaires types enregistrés.");}catch(e){toast("Échec : "+(e.message||e.code));}},
  key(b){const k=S.k;if(Date.now()<k.lockUntil)return;const v=b.dataset.k;
    if(v==="del")k.code=k.code.slice(0,-1);else if(v==="clr")k.code="";else if(k.code.length<5)k.code+=v;k.msg="";renderAll();
    if(k.code.length===5){const c=k.code;k.code="";identify(c);}},
  punch(b){punch(b.dataset.t,b.dataset.bn?{bn:b.dataset.bn,...(+b.dataset.bd?{bd:+b.dataset.bd}:{})}:undefined);},
  kCorr(){S.k.corr=true;S.k.corrMsg="";if(!S.k.self)armIdle(120000);renderAll();},
  kCorrBack(){S.k.corr=false;if(!S.k.self)armIdle(30000);renderAll();},
  corrBack(){ACT.kCorrBack();},
  async corrSend(b){const k=S.k,e=k.emp,t=$("#kr_t").value,day=$("#kr_d").value,h=$("#kr_h").value,motif=$("#kr_m").value.trim();
    if(!h){toast("Indiquez l’heure du pointage oublié.");return;}const ts=tsAt(day,h),now=Date.now();
    if(ts>now+5*M){toast("Cette heure n’est pas encore passée.");return;}if(now-ts>corrDelai()*H){toast("Délai dépassé : signalez cet oubli à votre responsable.");return;}
    b.disabled=true;k.busy=true;try{await corrSave(e,[{t,ts}],motif,k.self?"poste":"tablette");k.corr=false;k.corrMsg="Votre signalement ("+T[t]+" le "+shortDay(day)+" à "+h+") est transmis à votre responsable et aux RH.";}
    catch(err){toast("Échec de l’envoi : "+(err.message||err.code||"erreur"));}k.busy=false;renderAll();if(!k.self)armIdle(10000);},
  corrOpen(b){S.corrId=b.dataset.id;openDlg(corrOpenDlg);},
  async corrAvis(b){const ok=b.dataset.ok==="1",c=(($("#corr_c")||{}).value||"").trim();
    try{await S.db.doc("corrections/"+S.corrId).update({avis:{by:S.uid,at:Date.now(),ok,comment:c}});toast("Avis enregistré.");}catch(err){toast("Échec : "+(err.message||err.code));}},
  async corrDecide(b){const ok=b.dataset.ok==="1",cm=(($("#corr_c")||{}).value||"").trim(),c=S.corrs.get(S.corrId);b.disabled=true;
    try{if(ok)await corrAccept(c,cm);else await S.db.doc("corrections/"+c.id).update({status:"refusee",decision:{by:S.uid,at:Date.now(),ok:false,comment:cm}});toast(ok?"Pointage corrigé.":"Signalement refusé.");S.anCache=new Map();}
    catch(err){toast("Échec : "+(err.message||err.code||"erreur"));}b.disabled=false;},

  declAsk(b){S.k.pendingT=b.dataset.t;if(!S.k.self)armIdle(30000);renderAll();},
  declBack(){S.k.pendingT=null;renderAll();},
  declGo(b){punch(S.k.pendingT,{repos11:b.dataset.r==="1"});},
  kreset(){kreset();},
  wk(b){const d=+b.dataset.d;S.week=d===0?weekStart(new Date()):addDays(S.week,d);S.cancelId=null;renderAll();},
  detail(b){S.detail=b.dataset.id;S.cancelId=null;openDlg(detailHtml);},
  close(){closeDlg();renderAll();},
  cancelAsk(b){S.cancelId=b.dataset.id||null;renderAll();const el=document.getElementById("cm_"+S.cancelId);if(el)el.focus();},
  async cancelGo(b){const id=b.dataset.id,ts=+b.dataset.ts,motif=(document.getElementById("cm_"+id)||{}).value||"";
    if(!motif.trim()){toast("Indiquez le motif de l’annulation.");return;}
    try{await mutateMonth(S.detail,mKey(ts),d=>{const p=d.p.find(x=>x.id===id);if(p&&!p.x){p.x={by:S.uid,at:Date.now(),motif:motif.trim()};d.log.push({at:Date.now(),by:S.uid,action:"Annulation",detail:T[p.t]+" du "+shortDay(dKey(p.ts))+" à "+hhmm(p.ts),motif:motif.trim()});}});S.cancelId=null;toast("Pointage annulé.");}
    catch(e){toast("Échec de l’annulation : "+(e.message||e.code||"erreur"));}},
  async absAdd(b){const day=$("#ab_day").value,cat=$("#ab_c").value,motif=$("#ab_m").value.trim();if(!day){toast("Indiquez le jour.");return;}
    const hrs=parseFloat(($("#ab_h")||{}).value);let file=null;if(S.absFile){b.disabled=true;toast("Envoi du justificatif…");file=await uploadProof(S.absFile);b.disabled=false;if(!file)return;}
    const dt=parseDay(day);dt.setHours(12,0,0,0);const ts=dt.getTime();
    try{await mutateMonth(S.detail,mKey(ts),d=>{for(const q of d.p)if(q.t==="abs"&&!q.x&&dKey(q.ts)===day)q.x={by:S.uid,at:Date.now(),motif:"Remplacée par une nouvelle justification"};d.p.push({id:rid(),t:"abs",ts,cat,motif,src:"manuel",by:S.uid,at:Date.now(),...(file?{file}:{}),...(hrs>0?{heures:hrs}:{})});d.log.push({at:Date.now(),by:S.uid,action:"Absence",detail:ABS[cat]+" le "+shortDay(day),motif});});
      $("#ab_m").value="";if($("#ab_h"))$("#ab_h").value="";S.absFile=null;toast("Absence enregistrée.");renderAll();}catch(e){toast("Échec : "+(e.message||e.code||"erreur"));}},
  async addPunch(){let day=$("#ad_day").value,tm=$("#ad_time").value,t=$("#ad_t").value,motif=$("#ad_m").value.trim();if(DECL(t)&&!tm)tm="12:00";
    if(!day||!tm){toast("Indiquez le jour et l’heure.");return;}if(!motif){toast("Indiquez le motif de l’ajout.");return;}
    const [h,mi]=tm.split(":").map(Number),dt=parseDay(day);dt.setHours(h,mi,0,0);const ts=dt.getTime();
    if(ts>Date.now()+5*M){toast("Un pointage ne peut pas être dans le futur.");return;}
    try{await mutateMonth(S.detail,mKey(ts),d=>{d.p.push({id:rid(),t,ts,src:"manuel",by:S.uid,at:Date.now(),motif});d.log.push({at:Date.now(),by:S.uid,action:"Ajout",detail:T[t]+" du "+shortDay(day)+" à "+tm,motif});});
      $("#ad_time").value="";$("#ad_m").value="";toast("Pointage ajouté.");}catch(e){toast("Échec de l’ajout : "+(e.message||e.code||"erreur"));}},
  async validate(){const wk=dKey(S.week),entry={by:S.uid,at:Date.now(),comment:($("#val_c").value||"").trim()},ref=S.db.doc("validations/"+wk);
    try{try{await ref.update({emps:{[S.detail]:entry}});}catch(e){if(e&&e.code==="invalid_argument"){const s=await ref.get();if(s.exists)await ref.update({emps:{[S.detail]:entry}});else await ref.set({week:wk,emps:{[S.detail]:entry}});}else throw e;}
      $("#val_c").value="";toast("Semaine validée.");}catch(e){toast("Échec de la validation : "+(e.message||e.code||"erreur"));}},
  async unvalidate(){try{await S.db.doc("validations/"+dKey(S.week)).update({emps:{[S.detail]:null}});toast("Validation retirée.");}catch(e){toast("Échec : "+(e.message||e.code));}},
  rhtab(b){S.rhTab=b.dataset.t;S.exportMsg="";renderAll();},
  empNew(){S.formUid=null;S.fhits=[];openDlg(()=>empForm(null));},
  empEdit(b){const e=S.employees.get(b.dataset.id);S.formUid=e.uid||null;S.fhits=[];openDlg(()=>empForm(e));},
  fPick(b){S.formUid=b.dataset.id;S.fhits=[];const i=$("#f_us");if(i)i.value="";renderAll();},
  fUnpick(){S.formUid=null;renderAll();},
  async empSave(b){
    const id=b.dataset.id,g=x=>$(x).value.trim();
    const data={matricule:g("#f_mat"),nom:g("#f_nom"),prenom:g("#f_pre"),equipe:g("#f_eq"),regime:g("#f_reg"),heuresContrat:g("#f_hc")?+g("#f_hc"):null,naissance:g("#f_nai"),entree:g("#f_ent"),joursForfait:g("#f_jf")?+g("#f_jf"):null,feries:$("#f_fer").checked,uid:S.formUid||null};
    if(data.uid&&[...S.employees.values()].some(e=>e.uid===data.uid&&e.id!==id)){toast("Ce compte est déjà associé à un autre salarié.");return;}
    if(!data.nom||!data.matricule){toast("Le matricule et le nom sont obligatoires.");return;}
    if(!/^\d{5}$/.test(data.matricule)){toast("Le matricule sert de code de pointage : il doit compter exactement 5 chiffres.");return;}
    if([...S.employees.values()].some(e=>e.matricule===data.matricule&&e.id!==id)){toast("Ce matricule existe déjà.");return;}
    if(data.regime==="partiel"&&!(data.heuresContrat>0&&data.heuresContrat<35)){toast("Indiquez la durée hebdomadaire du temps partiel (moins de 35 h).");return;}
    try{
      if(id){await S.db.doc("employees/"+id).update(data);closeDlg();toast("Fiche enregistrée.");}
      else{const {c,h}=await newCode();const ref=S.db.collection("employees").doc();await ref.set({...data,pinHash:h,actif:true,createdAt:Date.now()});
        S.codes=[{mat:data.matricule,name:data.prenom+" "+data.nom,code:c}];openDlg(()=>codeDlg(S.codes));}
    }catch(e){toast("Échec de l’enregistrement : "+(e.message||e.code));}
    renderAll();},
  async empCode(b){const e=S.employees.get(b.dataset.id);if(!await askOk("Créer un nouveau code pour "+empName(e)+" ? L’ancien ne fonctionnera plus."))return;
    try{const {c,h}=await newCode();await S.db.doc("employees/"+e.id).update({pinHash:h});S.codes=[{mat:e.matricule,name:empName(e),code:c}];openDlg(()=>codeDlg(S.codes));}catch(err){toast("Échec : "+(err.message||err.code));}},
  async empToggle(b){const e=S.employees.get(b.dataset.id);try{await S.db.doc("employees/"+e.id).update({actif:e.actif===false});}catch(err){toast("Échec : "+(err.message||err.code));}},
  codesCsv(){saveCsv("codes-pointage.csv",[["Matricule","Salarié","Code"],...(S.codes||[]).map(x=>[x.mat,x.name,x.code])]);},
  async importGo(b){
    const lines=$("#imp").value.split(/\r?\n/).map(l=>l.trim()).filter(Boolean);if(!lines.length){toast("Collez d’abord la liste.");return;}
    b.disabled=true;const codes=[],used=[];let upd=0,err=0;
    for(const l of lines){const c=l.split(/\t|;/).map(x=>x.trim());if(/matricule/i.test(c[0]))continue;
      const data={matricule:c[0]||"",nom:(c[1]||"").toUpperCase(),prenom:c[2]||"",equipe:c[3]||"",regime:parseReg(c[4]),heuresContrat:c[5]?+String(c[5]).replace(",","."):null,naissance:parseDate(c[6]),entree:parseDate(c[7])};
      if(!data.matricule||!data.nom){err++;continue;}
      try{const ex=[...S.employees.values()].find(e=>e.matricule===data.matricule);
        if(ex){await S.db.doc("employees/"+ex.id).update(data);upd++;}
        else{const {c:code,h}=await newCode(used);used.push(h);await S.db.collection("employees").doc().set({...data,pinHash:h,actif:true,createdAt:Date.now()});codes.push({mat:data.matricule,name:data.prenom+" "+data.nom,code});}
      }catch(e){err++;if(e&&e.code==="quota_exceeded"){toast("Capacité de stockage atteinte.");break;}}}
    b.disabled=false;toast(codes.length+" créés, "+upd+" mis à jour"+(err?", "+err+" lignes ignorées":"")+".");
    if(codes.length){S.codes=codes;openDlg(()=>codeDlg(codes));}},
  async pickUser(b){S.pickUser=b.dataset.id;S.hits=[];renderAll();},
  async roleSave(){const eq=[...document.querySelectorAll("input[id^=rt_]")].filter(i=>i.checked).map(i=>i.value);
    try{await S.db.doc("roles/"+S.pickUser).set({role:"chef",equipes:eq});S.pickUser=null;toast("Responsable enregistré.");renderAll();}catch(e){toast("Échec : "+(e.message||e.code));}},
  async roleDel(b){if(!await askOk("Retirer ce responsable ?"))return;try{await S.db.doc("roles/"+b.dataset.id).delete();}catch(e){toast("Échec : "+(e.message||e.code));}},
  ruleTab(b){S.ruleOpen=b.dataset.v;renderAll();},
  async ruleReset(b){const r=RULES.find(x=>x.id===b.dataset.v);if(!r||!await askOk("Rétablir les valeurs par défaut de « "+r.t+" » ? Pensez ensuite à enregistrer."))return;
    for(const [k,,type] of r.f){const v=DEF[k];if(type==="bool"){$("#p_"+k).checked=v!==false;}else if(type==="mmdd"){const [m,d]=v.split("-");$("#p_"+k+"_d").value=String(+d);$("#p_"+k+"_m").value=m;}
      else if(type==="cats"){document.querySelectorAll(".p_cat_"+k).forEach(c=>{c.checked=v.includes(c.value);});}else if(type==="lines"){}else{const el=$("#p_"+k);if(el)el.value=v;}}
    toast("Valeurs par défaut affichées : cliquez sur Enregistrer pour les appliquer.");},
  async paramsSave(){const n={};
    for(const r of RULES){if(!document.querySelector("#p_"+r.f[0][0])&&!document.querySelector("#p_"+r.f[0][0]+"_d")&&r.f[0][2]!=="cats")continue;
      for(const [k,label,type,,o] of r.f){
        if(type==="bool"){const el=$("#p_"+k);if(el)n[k]=el.checked;}
        else if(type==="sel"){const el=$("#p_"+k);if(el)n[k]=el.value;}
        else if(type==="hour"){const el=$("#p_"+k);if(el)n[k]=+el.value;}
        else if(type==="mmdd"){const d=$("#p_"+k+"_d"),m=$("#p_"+k+"_m");if(d&&m){const mm=+m.value,dd=+d.value,mx=new Date(2025,mm,0).getDate();if(dd>mx){toast(label+" : le "+dd+" n’existe pas dans ce mois.");return;}n[k]=pad(mm)+"-"+pad(dd);}}
        else if(type==="lines"){const el=$("#p_"+k);if(el)n[k]=el.value.split(/\n/).map(x=>x.trim()).filter(Boolean);}
        else if(type==="cats"){const c=[...document.querySelectorAll(".p_cat_"+k)];if(c.length){n[k]=c.filter(x=>x.checked).map(x=>x.value);if(k==="motifsSalaries"&&!n[k].length){toast("Gardez au moins un motif ouvert aux salariés.");return;}}}
        else{const el=$("#p_"+k);if(!el)continue;const v=parseFloat(String(el.value).replace(",","."));if(isNaN(v)){toast("Valeur manquante : "+label);return;}
          if(o.min!=null&&v<o.min||o.max!=null&&v>o.max){toast(label+" : entre "+o.min+" et "+o.max+".");return;}n[k]=v;}}}
    if(n.seuilHS50!=null&&n.seuilHN!=null&&n.seuilHS50<=n.seuilHN){toast("Le seuil des heures à 125 % doit dépasser celui des heures normales.");return;}
    if(n.maxJourDerog!=null&&n.maxJour!=null&&n.maxJourDerog<n.maxJour){toast("Le maximum dérogatoire doit être au moins égal à la durée maximale.");return;}
    if(n.nuitDebut!=null&&n.nuitDebut===n.nuitFin){toast("La plage de nuit doit avoir une durée.");return;}
    try{await S.db.doc("config/settings").set({...S.settings,...n});toast("Règles enregistrées.");}catch(e){toast("Échec : "+(e.message||e.code));}},
  async hoursGo(){const from=$("#h_from").value,to=$("#h_to").value;if(!from||!to||to<from){toast("Période invalide.");return;}
    if((parseDay(to)-parseDay(from))/DAY>62){toast("Choisissez une période de deux mois au plus.");return;}
    S.hrs={from,to,msg:"Lecture des pointages…"};renderAll();
    try{S.plansX=new Map();await loadPlans(parseDay(from),parseDay(to));const map=await loadMonths(monthsBetween(weekStart(parseDay(from)),addDays(parseDay(to),7)));const rows=[];
      const emps=[...S.employees.values()].filter(e=>e.regime!=="forfait").sort(cmpEmp);
      for(const e of emps){const ps=punchesIn(map,e.id);if(!ps.length)continue;const bd=dayBreakdown(e,analyze(e,ps));
        for(const k of [...bd.keys()].sort())if(k>=from&&k<=to)rows.push({...bd.get(k),e});}
      S.hrs={from,to,rows,msg:rows.length+" journées de travail sur la période"};}
    catch(err){S.hrs={from,to,msg:"Échec de la lecture : "+(err.message||err.code)};}
    renderAll();},
  hoursCsv(){const V=S.hrsView;if(!V||!S.hrs)return;
    saveCsv("heures-"+S.hrs.from+"-au-"+S.hrs.to+".csv",[["Date","Matricule","Nom","Prénom","Équipe","Arrivée","Départ","Pauses (h)","Travaillé (h)",...V.cols.map(([,l])=>l+" (h)")],
      ...V.rows.map(r=>[frDate(r.k),r.e.matricule,r.e.nom,r.e.prenom,r.e.equipe,hhmm(r.first),r.live||r.open?"":hhmm(r.last),dec(r.pause),dec(r.work),...V.cols.map(([c])=>dec(r[c]))])]);},
  async exportGo(){
    const m=$("#exm").value;if(!m)return;if(S.xfmt&&S.xfmt.mode==="lignes")return exportLignes(m);S.exportMsg="Lecture des pointages…";renderAll();
    try{const [y,mo]=m.split("-").map(Number),first=new Date(y,mo-1,1),last=new Date(y,mo,0);
      S.plansX=new Map();await loadPlans(new Date(y,mo-4,1),last);const map=await loadMonths(monthsBetween(new Date(y,mo-4,1),last));
      const wks=[];for(let d=weekStart(first);d<=last;d=addDays(d,7)){if(mKey(addDays(d,6))===m)wks.push(dKey(d));}
      const vals={};for(const wk of wks){const s=await S.db.doc("validations/"+wk).get();vals[wk]=(s.exists&&s.data().emps)||{};}
      const rows=[["Matricule","Nom","Prénom","Équipe","Régime","Jours travaillés","Heures planifiées","Heures travaillées","Heures normales","HS 125 %","HS 150 %","HC +10 %","HC +25 %","Heures de nuit (+"+S.settings.tauxNuit+" %)","Heures dimanche et fériés (+"+S.settings.tauxDimFer+" %)","Heures 1er mai",...XABS.map(([,l])=>l),"Absences en heures","Pointages incomplets","Alertes bloquantes","Semaines validées"]];const issues=[];const absE=absForRange(map,dKey(first),dKey(addDays(last,1)));
      const emps=[...S.employees.values()].sort(cmpEmp);
      for(const e of emps){const an=analyze(e,punchesIn(map,e.id)),bd=dayBreakdown(e,an);let jd=0,wo=0,ni=0,df=0,ma=0,hn=0,hs=0,h5=0,h1=0,h2=0,cr=0,vd=0,wn=0,op=0,pl=0;
        for(let d=new Date(first);d<=last;d=addDays(d,1)){const k=dKey(d),v=planCellAny(e.id,k);if(v&&v.t==="w"){const [a,b]=shiftBounds(k,v);pl+=b-a-(+v.p||0)*M;}}
        for(const [k,d] of an.days){if(!k.startsWith(m))continue;jd+=dayVal(d);wo+=d.work;ni+=d.night;df+=d.dimfer||0;ma+=d.mai1;const b=bd.get(k);if(b){hn+=b.hn;hs+=b.hs25;h5+=b.hs50;h1+=b.hc10;h2+=b.hc25;}cr+=d.alerts.filter(a=>a.lvl==="crit").length;if(d.shifts.some(s=>s.open))op++;}
        for(const wk of wks){const w=an.weeks.get(wk);if(!w||!w.daysWorked)continue;wn++;cr+=w.alerts.filter(a=>a.lvl==="crit").length;if(vals[wk][e.id])vd++;}
        if(!jd&&e.actif===false)continue;const F=xfmt(),N=v=>(Math.round(v/H*100)/100).toFixed(2).replace(".",F.dec),A=absMonthVals(e,absE.get(e.id));
        if(op||(cr&&vd<wn))issues.push({e,op,cr,nv:wn-vd});
        rows.push([e.matricule,e.nom,e.prenom,e.equipe,REG[e.regime]||"",String(jd).replace(".",F.dec),N(pl),N(wo),N(hn),N(hs),N(h5),N(h1),N(h2),N(ni),N(df),N(ma),...XABS.map(([k])=>String(A[k]||0).replace(".",F.dec)),String(A.absh||0).replace(".",F.dec),op,cr,vd+"/"+wn]);}
      if(issues.length&&S.exportForce!==m){S.exportIssues={m,issues,rows};S.exportMsg="";renderAll();return;}
      S.exportIssues=null;S.exportForce=null;S.exportMsg="Fichier prêt : "+(rows.length-1)+" salariés.";renderAll();await saveCsv("pointages-"+m+".csv",rows,xfmt().sep);
    }catch(e){S.exportMsg="Échec de la lecture : "+(e.message||e.code);renderAll();}},
  async periodGo(){
    S.period={msg:"Lecture des pointages de la période…"};renderAll();
    try{const {start}=periodBounds(Date.now());S.plansX=new Map();await loadPlans(addDays(start,-21),new Date());const map=await loadMonths(monthsBetween(addDays(start,-21),new Date()));
      const rows=[...S.employees.values()].filter(e=>e.actif!==false).sort(cmpEmp).map(e=>({e,name:dispName(e),mat:e.matricule,regime:e.regime,c:periodCounters(e,analyze(e,punchesIn(map,e.id)),Date.now())}));
      S.period={rows,msg:"Calculé le "+new Date().toLocaleString("fr-FR",{dateStyle:"short",timeStyle:"short"})};}catch(e){S.period={msg:"Échec : "+(e.message||e.code)};}
    renderAll();},
  periodCsv(){const P=S.period;if(!P||!P.rows)return;
    saveCsv("compteurs-periode.csv",[["Matricule","Salarié","Régime","Heures travaillées (h)","HS 125 % (h)","HS 150 % (h)","HC (h)","Jours travaillés","Quota jours"],
      ...P.rows.slice().sort((a,b)=>cmpEmp(a.e,b.e)).map(r=>[r.mat,dispName(r.e),REG[r.regime]||"",dec(r.c.work),dec(r.c.hs25),dec(r.c.hs50),dec(r.c.hc),String(r.c.jours).replace(".",","),r.regime==="forfait"?r.c.cibleJ:""])]);}
};
