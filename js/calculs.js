"use strict";
// Calcul des heures, des alertes, des forfaits jours et file d'attente des pointages hors ligne.
/* ---------- Moteur de règles ---------- */
/* ----- Pauses prévues au planning ----- */
const PAUSES_DEF=[{n:"Pause 15 min",d:15,t:"fl"},{n:"Pause repas",d:30,t:"fl"}];
function plannedBreaks(id,k){const v=planCell(id,k)||(S.plansX?planCell(id,k,S.plansX):null);if(!v||v.t!=="w")return null;const br=cellBr(v);return br&&br.length?{v,br}:null;}
function brSpan(k,v,x){if(!x||x.t==="fl"||!x.a||!x.b)return null;const s0=tsAt(k,v.s),at=hm=>{let t=tsAt(k,hm);if(t<s0-6*H)t+=24*H;return t;};let a=at(x.a),b=at(x.b);if(b<=a)b+=24*H;return [a,b];}
function brTxt(x){return x.n+" ("+x.d+" min"+(x.t!=="fl"&&x.a&&x.b?", "+x.a+" – "+x.b:"")+")";}
function pauseMatch(k,v,br,taken){const left=br.map(x=>({x,used:null}));
  for(const t of taken.slice().sort((a,b)=>a.a-b.a)){let j=t.n?left.findIndex(o=>!o.used&&o.x.n===t.n):-1;
    if(j<0)j=left.findIndex(o=>{if(o.used)return false;const w=brSpan(k,v,o.x);return w&&t.a>=w[0]&&t.a<=w[1];});
    if(j<0){let best=-1,gap=Infinity;left.forEach((o,i)=>{if(o.used)return;const g=Math.abs((+o.x.d||0)*M-(t.b-t.a));if(g<gap){gap=g;best=i;}});j=best;}
    if(j>=0)left[j].used=t;}
  return left;}
function pauseCheck(emp,d,st){if(st.pauseAlerte==="off"&&!st.pauseDeduire)return;const pb=plannedBreaks(emp.id,d.key);if(!pb)return;const {v,br}=pb,k=d.key;
  const taken=[];for(const s of d.shifts)for(const b of s.breaks)taken.push({a:b[0],b:b[1],n:b[2]&&b[2].bn||null});
  const tol=(+st.pauseTol>=0?+st.pauseTol:5)*M,lvl=st.pauseAlerte==="crit"?"crit":"warn",say=st.pauseAlerte!=="off",done=!d.live&&d.shifts.length&&!d.shifts.some(s=>s.open);d.pauseDed=0;
  for(const o of pauseMatch(k,v,br,taken)){const x=o.x,t=o.used;
    if(t){const dur=t.b-t.a,w=brSpan(k,v,x);
      if(say&&x.d&&dur>x.d*M+tol)d.alerts.push({lvl,code:"pause",msg:x.n+" : "+Math.round(dur/M)+" min au lieu de "+x.d+" min (de "+hhmm(t.a)+" à "+hhmm(t.b)+")"});
      if(say&&w&&(t.a<w[0]-tol||t.b>w[1]+tol))d.alerts.push({lvl,code:"pause",msg:x.n+" prise de "+hhmm(t.a)+" à "+hhmm(t.b)+", hors de la plage prévue "+x.a+" – "+x.b});}
    else if(done){const ded=st.pauseDeduire&&x.d?Math.min(x.d*M,d.work):0;if(ded){d.work-=ded;d.pauseDed+=ded;}
      if(say||ded)d.alerts.push({lvl:say?lvl:"info",code:"pause",msg:brTxt(x)+" non pointée"+(ded?" : "+Math.round(ded/M)+" min retirées du temps travaillé":"")});}}}
function analyze(emp,punches,now,opts){
  now=now||Date.now();const st=S.settings;
  if(emp.regime==="forfait")return analyzeForfait(emp,punches);
  const valid=punches.filter(p=>!p.x&&!DECL(p.t)&&p.t!=="abs").slice().sort((a,b)=>a.ts-b.ts);
  const shifts=[],anomalies=[];let cur=null;
  const lastTs=c=>c.punches[c.punches.length-1].ts;
  for(const p of valid){
    if(p.t==="in"){if(cur){cur.open=true;cur.end=lastTs(cur);shifts.push(cur);}cur={start:p.ts,segs:[],breaks:[],segStart:p.ts,onBreak:null,punches:[p]};continue;}
    if(!cur){anomalies.push({ts:p.ts,msg:T[p.t]+" à "+hhmm(p.ts)+" sans arrivée pointée"});continue;}
    cur.punches.push(p);
    if(p.t==="pb"){if(cur.onBreak!=null)anomalies.push({ts:p.ts,msg:"début de pause en double à "+hhmm(p.ts)});else{cur.segs.push([cur.segStart,p.ts]);cur.onBreak=p.ts;cur.onBreakP=p;cur.segStart=null;}}
    else if(p.t==="pe"){if(cur.onBreak==null)anomalies.push({ts:p.ts,msg:"fin de pause sans début à "+hhmm(p.ts)});else{cur.breaks.push([cur.onBreak,p.ts,cur.onBreakP]);cur.onBreak=null;cur.onBreakP=null;cur.segStart=p.ts;}}
    else if(p.t==="out"){if(cur.onBreak!=null){cur.breaks.push([cur.onBreak,p.ts,cur.onBreakP]);anomalies.push({ts:p.ts,msg:"départ pointé pendant la pause à "+hhmm(p.ts)});}else cur.segs.push([cur.segStart,p.ts]);cur.end=p.ts;shifts.push(cur);cur=null;}
  }
  if(cur){if(now-cur.start<(+st.oubliSortieH||16)*H){cur.live=true;if(cur.segStart!=null)cur.segs.push([cur.segStart,now]);cur.end=now;}else{cur.open=true;cur.end=lastTs(cur);}shifts.push(cur);}
  if(!(opts&&opts.noPlan)&&st.toleranceZero!==false){const seen=new Set();
    for(const s of shifts){const k=dKey(s.start);if(seen.has(k))continue;seen.add(k);const a=planStart(emp.id,k);
      if(a&&s.start<a&&a-s.start<=(+st.embaucheFenetreH||2)*H){s.counted=a;s.segs=s.segs.map(([x,y])=>[Math.max(x,a),y]).filter(([x,y])=>y>x);}}}
  for(const s of shifts){
    s.day=dKey(s.start);s.work=0;s.night=0;s.sun=0;s.fer=0;s.mai1=0;s.dimfer=0;    for(const [a,b] of s.segs){if(b<=a)continue;s.work+=b-a;s.night+=nightMs(a,b);
      eachDayPart(a,b,(k,x,y,d)=>{const l=y-x;if(d.getDay()===0)s.sun+=l;if(ferie(k))s.fer+=l;if(k.slice(5)==="05-01")s.mai1+=l;if(d.getDay()===0||(ferie(k)&&k.slice(5)!=="05-01"))s.dimfer+=l;});}
    s.maxBreak=s.breaks.reduce((m,[a,b])=>Math.max(m,b-a),0);
  }
  const days=new Map();
  const mkDay=k=>({key:k,shifts:[],work:0,night:0,sun:0,fer:0,mai1:0,dimfer:0,alerts:[],first:Infinity,last:0,live:false});
  for(const s of shifts){let d=days.get(s.day);if(!d){d=mkDay(s.day);days.set(s.day,d);}
    d.shifts.push(s);d.work+=s.work;d.night+=s.night;d.sun+=s.sun;d.fer+=s.fer;d.mai1+=s.mai1;d.dimfer+=s.dimfer;    d.first=Math.min(d.first,s.start);d.last=Math.max(d.last,s.end);if(s.live)d.live=true;}
  for(const a of anomalies){const k=dKey(a.ts);let d=days.get(k);if(!d){d=mkDay(k);days.set(k,d);}d.alerts.push({lvl:"warn",msg:"Pointage incohérent : "+a.msg});}
  const keys=[...days.keys()].sort();const forfait=emp.regime==="forfait";
  let prev=null,streak=0;
  for(const k of keys){
    const d=days.get(k);if(!d.shifts.length)continue;
    const age=ageAt(emp.naissance,d.first),minor=age<18;
    for(const s of d.shifts)if(s.open)d.alerts.push({lvl:"crit",code:"open",msg:"Sortie non pointée après l’arrivée de "+hhmm(s.start)});
    if(!forfait){
      if(!(opts&&opts.noPlan))pauseCheck(emp,d,st);
      const max=(minor?8:st.maxJour)*H;
      if(d.work>max){
        if(!minor&&d.work<=st.maxJourDerog*H)d.alerts.push({lvl:st.derogAlerte==="crit"?"crit":"warn",msg:fmtDur(d.work)+" travaillées : au-delà de "+st.maxJour+" h, la dérogation pour surcroît d’activité ("+st.maxJourDerog+" h maximum) doit être justifiée"});
        else d.alerts.push({lvl:"crit",msg:fmtDur(d.work)+" travaillées : durée maximale de "+(minor?8:st.maxJourDerog)+" h dépassée"+(minor?" (salarié mineur)":"")});
      }
      const need=minor?(d.work>4.5*H?30*M:0):(d.work>=st.pauseApres*H?st.pauseMin*M:0);
      if(need&&!d.live){
        let mb=d.shifts.reduce((m,s)=>Math.max(m,s.maxBreak),0);
        const ss=d.shifts.slice().sort((a,b)=>a.start-b.start);
        for(let i=1;i<ss.length;i++)mb=Math.max(mb,ss[i].start-ss[i-1].end);
        if(mb<need)d.alerts.push({lvl:"crit",msg:minor?"Pause de 30 min non prise (salarié mineur, plus de 4 h 30 travaillées)":"Pause de "+st.pauseMin+" min non prise ("+fmtDur(d.work)+" travaillées)"});
      }
    }
    if(prev){
      const gap=d.first-prev.last,needR=(minor?(age<16?14:12):st.reposQuotidien)*H;
      if(gap<needR)d.alerts.push({lvl:"crit",msg:"Repos quotidien de "+needR/H+" h non respecté : "+fmtDur(gap)+" entre le départ de "+hhmm(prev.last)+" ("+shortDay(dKey(prev.last))+") et l’arrivée de "+hhmm(d.first)});
      streak=dKey(addDays(parseDay(prev.key),1))===k?streak+1:1;
    }else streak=1;
    if(streak>st.maxConsec)d.alerts.push({lvl:"crit",msg:streak+"e jour de travail consécutif (maximum "+st.maxConsec+")"});
    if(parseDay(k).getDay()===0){const nD=Math.max(1,+st.maxDimConsec||3);let all=true;for(let i=1;i<=nD;i++){const pd=days.get(dKey(addDays(parseDay(k),-7*i)));if(!pd||!pd.shifts.length){all=false;break;}}
      if(all)d.alerts.push({lvl:"warn",msg:(nD+1)+"e dimanche travaillé de suite (maximum "+nD+" d’affilée)"});}
    if(minor&&d.night>0)d.alerts.push({lvl:"warn",msg:"Salarié mineur ayant travaillé entre 21 h et 6 h : travail de nuit interdit de 22 h à 6 h (de 20 h à 6 h avant 16 ans), à vérifier"});
    prev=d;
  }
  const weeks=new Map();
  for(const k of keys){const d=days.get(k);const wk=dKey(weekStart(parseDay(k)));let w=weeks.get(wk);
    if(!w){w={key:wk,work:0,night:0,sun:0,fer:0,mai1:0,daysWorked:0,nightDays:0,alerts:[],hs:0,hc10:0,hc25:0,avg12:null};weeks.set(wk,w);}
    w.work+=d.work;w.night+=d.night;w.sun+=d.sun;w.fer+=d.fer;w.mai1+=d.mai1;if(d.shifts.length)w.daysWorked++;if(d.night>=(+st.nuitHeuresJour||3)*H)w.nightDays++;}
  const all=shifts.slice().sort((a,b)=>a.start-b.start);
  for(const [wk,w] of weeks){
    const ws=parseDay(wk).getTime(),we=addDays(parseDay(wk),7).getTime(),minor=ageAt(emp.naissance,ws)<18;
    if(!forfait){
      const mx=minor?35:st.maxSemaine;
      if(w.work>mx*H)w.alerts.push({lvl:"crit",msg:fmtDur(w.work)+" sur la semaine : maximum "+mx+" h"+(minor?" (salarié mineur)":"")});
      const l12=[];for(let i=0;i<(+st.semMoyenne||12);i++){const w2=weeks.get(dKey(addDays(parseDay(wk),-7*i)));if(w2&&w2.work>0)l12.push(w2.work);}
      if(l12.length>=2){w.avg12=l12.reduce((a,b)=>a+b,0)/l12.length;if(w.avg12>st.moyenne12*H)w.alerts.push({lvl:"crit",msg:"Moyenne de "+fmtDur(w.avg12)+" sur les "+l12.length+" dernières semaines travaillées (maximum "+st.moyenne12+" h sur "+(+st.semMoyenne||12)+" semaines)"});}
      if(emp.regime==="partiel"){
        const c=(+emp.heuresContrat||0)*H,hc=Math.max(0,w.work-c);w.hc10=Math.min(hc,.1*c);w.hc25=hc-w.hc10;
        if(c>0&&hc>c/3)w.alerts.push({lvl:"crit",msg:fmtDur(hc)+" d’heures complémentaires : limite du tiers de la durée contractuelle ("+fmtDur(c/3)+") dépassée"});
        if(w.work>=35*H)w.alerts.push({lvl:"crit",msg:"Un temps partiel ne peut pas atteindre 35 h sur la semaine"});
      }else{w.hs25=Math.min(Math.max(0,w.work-st.seuilHN*H),(st.seuilHS50-st.seuilHN)*H);w.hs50=Math.max(0,w.work-st.seuilHS50*H);w.hs=w.hs25+w.hs50;}
    }
    if(w.nightDays>=(+st.nuitJoursSemaine||2))w.alerts.push({lvl:"info",msg:w.nightDays+" nuits de "+(+st.nuitHeuresJour||3)+" h ou plus dans la semaine : vérifier le statut de travailleur de nuit"});
    if((we<=now||(opts&&opts.all))&&w.daysWorked>0){
      const need=(minor?48:st.reposHebdo)*H;let ok=false,prevEnd=-Infinity;
      const test=(gs,ge)=>{const ov=Math.min(ge,we)-Math.max(gs,ws);return ge-gs>=need&&ov>=24*H;};
      for(const s of all){if(test(prevEnd,s.start)){ok=true;break;}prevEnd=Math.max(prevEnd,s.end);}
      if(!ok&&test(prevEnd,opts&&opts.all?Math.max(now,we+2*DAY):now))ok=true;
      if(!ok)w.alerts.push({lvl:"crit",msg:"Repos hebdomadaire de "+need/H+" h consécutives non trouvé dans la semaine"});
    }
  }
  return {shifts,days,weeks};
}
function dayBreakdown(emp,an){
  const st=S.settings,out=new Map();if(emp.regime==="forfait")return out;
  const pt=emp.regime==="partiel",N=pt?(+emp.heuresContrat||0)*H:st.seuilHN*H,L2=st.seuilHS50*H,C10=N*1.1;
  const part=(a,b,lo,hi)=>Math.max(0,Math.min(b,hi)-Math.max(a,lo));
  const byWeek={};for(const k of [...an.days.keys()].sort()){const wk=dKey(weekStart(parseDay(k)));(byWeek[wk]=byWeek[wk]||[]).push(k);}
  for(const ks of Object.values(byWeek)){let cum=0;
    for(const k of ks){const d=an.days.get(k);if(!d.shifts.length)continue;const a=cum,b=cum+d.work;cum=b;
      const cs=d.shifts.find(s=>s.counted);
      const r={k,counted:cs?cs.counted:null,work:d.work,night:d.night,dimfer:d.dimfer||0,mai1:d.mai1,first:d.first,last:d.last,open:d.shifts.some(s=>s.open),live:d.live,pause:0,hn:0,hs25:0,hs50:0,hc10:0,hc25:0};
      const ss=d.shifts.slice().sort((x,y)=>x.start-y.start);for(const s of ss)for(const [x,y] of s.breaks)r.pause+=y-x;for(let i=1;i<ss.length;i++)r.pause+=Math.max(0,ss[i].start-ss[i-1].end);
      r.hn=part(a,b,0,N);if(pt){r.hc10=part(a,b,N,C10);r.hc25=part(a,b,C10,Infinity);}else{r.hs25=part(a,b,N,L2);r.hs50=part(a,b,L2,Infinity);}
      out.set(k,r);}}
  return out;
}
function quotaFor(emp,ts){const st=S.settings,{start,end}=periodBounds(ts);let q=+emp.joursForfait||st.joursForfait;const en=emp.entree?parseDay(emp.entree):null;
  if(en&&en>start){const wr=Math.max(0,Math.round((end-en)/(7*DAY)));q=Math.round(q*wr/52);}return q;}
function analyzeForfait(emp,punches){
  const st=S.settings,days=new Map(),maxC=st.maxConsecForfait||5,maxS=st.maxDimMoisForfait||2;
  const valid=punches.filter(p=>!p.x&&DECL(p.t)).slice().sort((a,b)=>(a.at||a.ts)-(b.at||b.ts));
  for(const p of valid){const k=dKey(p.ts);days.set(k,{key:k,shifts:[],work:0,night:0,sun:0,fer:0,mai1:0,alerts:[],live:false,val:p.t==="jt"?1:0.5,decl:p});}
  const keys=[...days.keys()].sort();let streak=0,prevK=null;const per={},sun={};
  for(const k of keys){const d=days.get(k);
    streak=prevK&&dKey(addDays(parseDay(prevK),1))===k?streak+1:1;
    if(streak>maxC)d.alerts.push({lvl:"crit",msg:streak+"e jour travaillé d’affilée (maximum "+maxC+" pour un forfait jours)"});
    if(parseDay(k).getDay()===0){const m=k.slice(0,7);sun[m]=(sun[m]||0)+1;if(sun[m]>maxS)d.alerts.push({lvl:"crit",msg:sun[m]+"e dimanche travaillé dans le mois (maximum "+maxS+")"});}
    const f=ferie(k);if(f)d.alerts.push(emp.feries?{lvl:"info",msg:"Jour férié travaillé ("+f+")"}:{lvl:"warn",msg:"Jour férié travaillé ("+f+") alors que la fiche ne prévoit pas le travail des jours fériés"});
    if(d.decl.repos11===false)d.alerts.push({lvl:"crit",msg:"Repos de 11 h non respecté depuis la dernière journée (déclaration du salarié)"});
    const pk=dKey(periodBounds(parseDay(k).getTime()).start);per[pk]=(per[pk]||0)+d.val;d.cumul=per[pk];d.quota=quotaFor(emp,parseDay(k).getTime());
    if(d.cumul>d.quota)d.alerts.push({lvl:"crit",msg:"Quota du forfait dépassé : "+fmtJ(d.cumul)+" sur "+d.quota+" depuis le "+frDate(pk)+" (rachat de jours à formaliser)"});
    prevK=k;}
  const weeks=new Map();
  for(const k of keys){const d=days.get(k),wk=dKey(weekStart(parseDay(k)));let w=weeks.get(wk);
    if(!w){w={key:wk,work:0,night:0,sun:0,fer:0,mai1:0,daysWorked:0,nightDays:0,alerts:[],hs:0,hc10:0,hc25:0,avg12:null};weeks.set(wk,w);}w.daysWorked+=d.val;}
  return {shifts:[],days,weeks,forfait:true};
}
function periodBounds(ts){const [mm,dd]=String(S.settings.debutPeriode||"06-01").split("-").map(Number);const d=new Date(ts);let start=new Date(d.getFullYear(),mm-1,dd);if(start>d)start=new Date(d.getFullYear()-1,mm-1,dd);return {start,end:new Date(start.getFullYear()+1,mm-1,dd)};}
function periodCounters(emp,an,ts){
  const {start,end}=periodBounds(ts),st=S.settings;let work=0,hs25=0,hs50=0,hc=0,jours=0;
  for(const [wk,w] of an.weeks){const ws=parseDay(wk);if(ws<start||ws>=end)continue;work+=w.work;hs25+=w.hs25||0;hs50+=w.hs50||0;hc+=(w.hc10||0)+(w.hc25||0);}
  for(const [k,d] of an.days){const t=parseDay(k);if(t>=start&&t<end)jours+=dayVal(d);}
  let cibleJ=+emp.joursForfait||st.joursForfait;const en=emp.entree?parseDay(emp.entree):null;
  if(en&&en>start){const wr=Math.max(0,Math.round((end-en)/(7*DAY)));cibleJ=Math.round(cibleJ*wr/52);}
  return {start,end,work,hs25,hs50,hs:hs25+hs50,hc,jours,cibleJ};
}
function punchesIn(map,empId){const out=[];for(const d of map.values())if(d.emp===empId)for(const p of (d.p||[]))out.push(p);return out;}
function getAn(emp){let a=S.anCache.get(emp.id);if(!a){const src=emp.regime==="forfait"&&S.fdocs&&S.fdocs.size?new Map([...S.pointages,...S.fdocs]):S.pointages;a=analyze(emp,punchesIn(src,emp.id));S.anCache.set(emp.id,a);}return a;}
function weekAlerts(an,ws){const out=[];for(let i=0;i<7;i++){const d=an.days.get(dKey(addDays(ws,i)));if(d)for(const a of d.alerts)out.push({...a,day:d.key});}const w=an.weeks.get(dKey(ws));if(w)out.push(...w.alerts);return out;}

/* ---------- Écritures ---------- */
async function mutateMonth(empId,month,fn){
  const ref=S.db.doc("pointages/"+empId+"_"+month);
  for(let i=0;i<14;i++){
    const lease=await ref.acquire({holder:TAB,ttlMs:5000});
    if(lease.acquired){const snap=await ref.get();const cur=snap.exists?structuredClone(snap.data()):{emp:empId,month,p:[],log:[]};
      cur.p=cur.p||[];cur.log=cur.log||[];cur.emp=empId;cur.month=month;fn(cur);await ref.set(cur);return cur;}
    await sleep(250+Math.random()*350);
  }
  throw {code:"busy",message:"Fiche occupée, réessayez."};
}
function qRead(){try{return JSON.parse(localStorage.getItem("ffp-queue")||"[]");}catch(e){return [];}}
function qWrite(q){try{localStorage.setItem("ffp-queue",JSON.stringify(q));}catch(e){}S.queueN=q.length;renderNet();}
function queuePush(emp,p){const q=qRead();q.push({emp,p});qWrite(q);}
function queuedFor(emp){return qRead().filter(x=>x.emp===emp).map(x=>x.p);}
async function flushQueue(){
  if(!S.db||flushQueue.busy)return;const q=qRead();if(!q.length){S.queueN=0;renderNet();return;}
  flushQueue.busy=true;const left=[];
  for(const it of q){try{await mutateMonth(it.emp,mKey(it.p.ts),d=>{if(!d.p.some(x=>x.id===it.p.id))d.p.push(it.p);});}catch(e){left.push(it);}}
  const now=qRead().filter(x=>!q.some(y=>y.p.id===x.p.id));qWrite([...left,...now]);flushQueue.busy=false;
}
