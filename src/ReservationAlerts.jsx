import React,{useEffect,useState,useRef} from 'react';
import {Bell} from 'lucide-react';
import {initializeApp,getApps} from 'firebase/app';
import {getAuth,GoogleAuthProvider,signInWithPopup,onAuthStateChanged,signOut} from 'firebase/auth';
import {getFirestore,collection,query,where,onSnapshot} from 'firebase/firestore';
const config={projectId:'gen-lang-client-0303294800',appId:'1:529814998009:web:0984d6192d4218406bcb28',apiKey:'AIzaSyCTj5Gxyz2DxhBcu4CN1JanApTPSevPmuE',authDomain:'gen-lang-client-0303294800.firebaseapp.com'};
const source=getApps().find(a=>a.name==='laboratorios-alertas')||initializeApp(config,'laboratorios-alertas');
const auth=getAuth(source),db=getFirestore(source,'ai-studio-75cbf16f-52da-4cde-8628-72527020a20f');
const url='https://senai-hub-gestao-laboratorios-joelson-mendes-projects.vercel.app/#/reservas';
export default function ReservationAlerts({user}){
 const [account,A]=useState(null),[open,O]=useState(false),[rows,R]=useState([]),[labs,L]=useState({}),[teachers,T]=useState({}),[error,E]=useState(''),[ready,D]=useState(false),[desktop,N]=useState(false);
 const seen=useRef(null),notify=useRef(false);notify.current=desktop;
 const allowed=!!account&&account.emailVerified&&account.email?.toLowerCase()===user?.email?.toLowerCase();
 useEffect(()=>onAuthStateChanged(auth,A),[]);
 useEffect(()=>{R([]);L({});T({});D(false);seen.current=null;if(!allowed)return;const fail=e=>{E('Falha ao consultar reservas: '+e.code);D(false)};const stop=[onSnapshot(query(collection(db,'reservations'),where('status','==','PENDING')),snap=>{const items=snap.docs.map(d=>({id:d.id,...d.data()}));if(!snap.metadata.fromCache){if(seen.current){const fresh=items.filter(x=>!seen.current.has(x.id));if(fresh.length&&notify.current&&typeof Notification!=='undefined'&&Notification.permission==='granted'){try{const n=new Notification('SENAI HUB — Nova solicitação de laboratório',{body:fresh.length+' nova(s) reserva(s) pendente(s).',tag:'senai-reservas'});n.onclick=()=>window.open(url,'_blank','noopener,noreferrer')}catch{}}}seen.current=new Set(items.map(x=>x.id));D(true)}R(items);},fail),onSnapshot(collection(db,'laboratories'),s=>L(Object.fromEntries(s.docs.map(d=>[d.id,d.data().name]))),fail),onSnapshot(collection(db,'teachers'),s=>T(Object.fromEntries(s.docs.map(d=>[d.id,d.data().name]))),fail)];return()=>stop.forEach(f=>f())},[allowed,account?.uid]);
 async function connect(){E('');try{const p=new GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});const r=await signInWithPopup(auth,p);if(!r.user.emailVerified||r.user.email?.toLowerCase()!==user?.email?.toLowerCase()){await signOut(auth);E('Use a mesma conta Google da administração.')}}catch(e){E('Não foi possível conectar: '+e.code)}}
 async function enable(){if(typeof Notification==='undefined'){E('Notificações não disponíveis neste navegador.');return}try{const p=await Notification.requestPermission();N(p==='granted');if(p!=='granted')E('Permissão de notificação não concedida.')}catch{E('Não foi possível ativar notificações neste dispositivo.')}}
 return <div style={{position:'relative'}}><button className="admin-button" aria-expanded={open} onClick={()=>O(!open)}><Bell size={19}/><span>Reservas{allowed&&ready?' ('+rows.length+')':''}</span></button>{open&&<section aria-label="Notificações de reservas" style={{position:'fixed',right:12,top:80,width:'min(420px,calc(100vw - 24px))',maxHeight:'75vh',overflow:'auto',zIndex:1000,background:'#14243b',color:'#f1f5f9',border:'1px solid #f58220',borderRadius:16,padding:18,boxShadow:'0 12px 40px #0009'}}><h3>Solicitações de laboratório</h3>{!allowed?<><p>Conecte a conta Google da administração ao sistema de laboratórios.</p><button className="primary" onClick={connect}>Conectar gestão de laboratórios</button></>:<><p role="status">{ready?rows.length+' reserva(s) pendente(s)':'Sincronizando reservas...'}</p><button className="primary" onClick={enable}>{desktop?'Notificações ativadas':'Ativar alertas neste navegador'}</button>{rows.map(r=><article key={r.id} style={{borderBottom:'1px solid #52657d',padding:'12px 0'}}><strong>{teachers[r.teacherId]||'Docente'}</strong><p>{labs[r.laboratoryId]||'Laboratório'} · {r.courseName}</p><p>{(Array.isArray(r.dates)?r.dates:[r.date]).filter(x=>typeof x==='string').map(x=>x.split('-').reverse().join('/')).join(', ')} · {r.startTime}–{r.endTime}</p></article>)}<p>Alertas disponíveis enquanto o portal estiver aberto.</p><button className="primary" onClick={()=>signOut(auth)}>Desconectar integração</button></>}{error&&<p role="alert">{error}</p>}<a className="access" href={url} target="_blank" rel="noopener noreferrer">Autorizar reservas ↗</a></section>}</div>
}
import {doc} from 'firebase/firestore';
const acre=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Rio_Branco',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const fmtDay=d=>d.split('-').reverse().join('/');
const readLocal=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}};
function saveLocal(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}
function expandBookings(rows){
 return rows.filter(r=>!['CANCELLED','REJECTED'].includes(r.status)).flatMap(r=>
 [...new Set(r.dates?.length?r.dates:[r.date])].filter(d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d))
 .map(date=>({date,id:r.id,teacher:r.teacherId,lab:r.laboratoryId,start:r.startTime,end:r.endTime,ok:r.status==='CONFIRMED'})))
 .sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start))
}
function availability(rows,lab,date,start,end,teacher){
 const daily=rows.filter(r=>r.date===date);
 const matches=daily.filter(r=>r.lab===lab.id&&r.start<end&&r.end>start);
 const capacity=lab.name.toLowerCase().includes('eletrot')?2:1;
 const own=!!teacher&&daily.some(r=>r.teacher===teacher);
 return {own,free:Math.max(0,capacity-matches.length),matches}
}
export function useLabAgenda(user,admin){
 const [data,set]=useState(null),[tick,refresh]=useState(0);
 const uid=user?.uid;
 useEffect(()=>{
   set(null);if(!uid)return;
   let stop=()=>{},closed=false;
   const fail=()=>{if(!closed)set({uid,error:true})};
   function start(profile){
     if(closed)return;
     stop();set(null);
     if(!admin&&!profile?.ativo)return;
     const cache={},live={},offs=[];let sending=false;
     let alive=true;
     stop=()=>{alive=false;offs.forEach(f=>f())};
     for(const name of ['teachers','laboratories','reservations']){
       offs.push(onSnapshot(collection(db,name),{includeMetadataChanges:true},snap=>{
         if(!alive)return;
         live[name]=!snap.metadata.fromCache;
         if(!live[name]){set({uid,waiting:true});return}
         cache[name]=snap.docs.map(d=>({...d.data(),id:d.id}));
         if(!['teachers','laboratories','reservations'].every(k=>live[k]))return;
         const email=String(user.email||'').trim().toLowerCase();
         const found=cache.teachers.filter(t=>t.status==='ACTIVE'&&(profile?.labTeacherId?t.id===profile.labTeacherId:
           email&&t.email?.trim().toLowerCase()===email));
         const teacher=found.length===1?found[0].id:null;
         const labs=cache.laboratories.filter(l=>l.name).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
         const rows=expandBookings(cache.reservations);
         const mine=rows.filter(r=>teacher&&r.teacher===teacher&&r.date>=acre());
         const approved=mine.filter(r=>r.ok);
         const key='lab:'+uid+':'+teacher;
         const signature=r=>[r.id,r.lab,r.date,r.start,r.end].join('/');
         const seen=new Set(readLocal(key,[]));
         const unread=approved.filter(r=>!seen.has(signature(r)));
         const sent=new Set(readLocal(key+'sent',[]));
         const fresh=unread.filter(r=>!sent.has(signature(r)));
         if(!sending&&fresh.length&&readLocal(key+'opt',false)&&window.Notification?.permission==='granted'){
           const r=fresh[0],body=(labs.find(l=>l.id===r.lab)?.name||'Laboratório')+' · '+fmtDay(r.date)+' · '+r.start+'–'+r.end+(fresh.length>1?' e mais '+(fresh.length-1):'');
           const opts={body,tag:'lab-'+uid};
           const delivered=()=>saveLocal(key+'sent',approved.map(signature));
           try{
             if(navigator.serviceWorker?.controller){sending=true;navigator.serviceWorker.ready.then(reg=>reg.showNotification('Agendamento liberado',opts)).then(delivered).catch(()=>{}).finally(()=>{sending=false})}
             else {new Notification('Agendamento liberado',opts);delivered()}
           }catch{}
         }
         set({uid,labs,rows,mine,teacher,unread,key,mark:()=>{saveLocal(key,approved.map(signature));refresh(n=>n+1)}});
       },()=>{if(alive){live[name]=false;fail()}}))
     }
   }
   const off=onSnapshot(doc(userDB,'docentes',uid),s=>start(s.data()),()=>admin?start(null):fail());
   return ()=>{closed=true;off();stop()}
 },[uid,user?.email,admin,tick]);
 return data?.uid===uid?data:null
}
import {db as userDB} from './firebase.js';
export function LabAgenda({agenda:a}){
 const [day,D]=useState(acre),[labId,L]=useState(''),[start,S]=useState('08:00'),[end,E]=useState('10:00'),[hint,H]=useState('');
 if(!a||a.waiting||a.error)return <p role="status">{a?.error?'Não foi possível consultar a agenda. Confira no sistema de reservas.':'Aguardando a agenda online…'}</p>;
 const lab=a.labs.find(l=>l.id===labId)||a.labs[0];
 if(!lab)return <p>Nenhum laboratório encontrado.</p>;
 const month=day.slice(0,7),first=new Date(month+'-01T12:00:00');
 const valid=start&&end&&start<end,today=acre();
 const check=d=>availability(a.rows,lab,d,start,end,a.teacher);
 const schedule=a.rows.filter(r=>r.lab===lab.id&&r.date===day);
 const name=r=>a.labs.find(l=>l.id===r.lab)?.name||'Laboratório';
 function move(n){const d=new Date(first);d.setMonth(d.getMonth()+n);D(d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-01')}
 async function enable(){
   if(!window.Notification)return H('Avisos do navegador indisponíveis. Consulte o painel.');
   try{const ok=await Notification.requestPermission()==='granted';saveLocal(a.key+'opt',ok);H(ok?'Avisos ativados neste navegador enquanto o Tech Tools estiver aberto.':'Autorize as notificações nas configurações do navegador.')}catch{H('O navegador não permitiu os avisos.')}
 }
 return <section className="ped-panel labdash">
 <style>{'.labdash{margin:16px 0;min-width:0;text-align:left}.labdash .week{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;text-align:center}.labdash .week button{padding:9px 0;min-width:0;width:100%;border:0;font-size:14px}.labdash .week small{display:block;font-size:10px}.labdash select,.labdash input{min-width:0;width:100%}.labdash article{font-size:14px;line-height:1.6}.labdash .pair{display:flex;align-items:center;gap:8px;justify-content:space-between}.labdash .pair label{flex:1;min-width:0}'}</style>
 <h2>Agenda dos laboratórios</h2>
 {a.unread.length>0&&<div role="status"><strong>Agendamentos liberados · {a.unread.length}</strong>
 {a.unread.map(r=><article key={r.id+r.date}>{name(r)} · {fmtDay(r.date)} · {r.start}–{r.end}</article>)}
 <button onClick={a.mark}>Marcar como lidos</button></div>}
 {a.teacher?<><button onClick={enable}>Ativar avisos de liberação</button><small>{hint||'O painel guarda os avisos para a próxima visita. Avisos do navegador exigem o site aberto.'}</small>
 <details><summary>Meus próximos agendamentos ({a.mine.length})</summary>
 {a.mine.map(r=><article key={r.id+r.date}>{fmtDay(r.date)} · {name(r)} · {r.start}–{r.end} · {r.ok?'Liberado':'Pendente'}</article>)}</details></>:<p>Para receber avisos pessoais, confira o vínculo do seu cadastro com a coordenação.</p>}
 <label>Laboratório<select value={lab.id} onChange={e=>L(e.target.value)}>{a.labs.map(l=><option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
 <div className="pair"><label>Início<input type="time" value={start} onChange={e=>S(e.target.value)}/></label><label>Fim<input type="time" value={end} onChange={e=>E(e.target.value)}/></label></div>
 <div className="pair"><button aria-label="Mês anterior" onClick={()=>move(-1)}>‹</button><strong>{first.toLocaleDateString('pt-BR',{month:'long',year:'numeric'})}</strong><button aria-label="Próximo mês" onClick={()=>move(1)}>›</button></div>
 {!valid?<p>Informe um término posterior ao início.</p>:<div className="week">
 {['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].map(x=><small key={x}>{x}</small>)}
 {Array.from({length:first.getDay()},(_,i)=><span key={'gap'+i}/>)}
 {Array.from({length:new Date(first.getFullYear(),first.getMonth()+1,0).getDate()},(_,i)=>{
 const d=month+'-'+String(i+1).padStart(2,'0'),{free,own}=check(d);
 const label=d<today?'—':own?'Meu':!free?'Lot.':free+' vag'+(free>1?'as':'a');
 return <button key={d} aria-label={fmtDay(d)+' '+label} aria-pressed={day===d} onClick={()=>D(d)} style={{background:d<today?'#333944':own?'#22509b':free?'#10583f':'#812e30',color:'white',outline:day===d?'2px solid #ff912e':'none'}}>{i+1}<small>{label}</small></button>
 })}</div>}
 <small>Vagas no intervalo selecionado · Lot. = lotado · Meu = você já tem reserva neste dia. Pendências ocupam vagas. Horário do Acre.</small>
 <button onClick={()=>D(today)}>Hoje</button>
 <strong>{fmtDay(day)} · Agenda do dia</strong>
 {schedule.map(r=><article key={r.id}>{r.start}–{r.end} · {r.ok?'Confirmado':'Pendente'}{r.teacher===a.teacher&&a.teacher?' · Minha reserva':''}</article>)}
 {!schedule.length&&<small>Sem reservas registradas neste laboratório.</small>}
 {valid&&check(day).own&&<small>Você já tem um agendamento principal nesta data. Consulte a coordenação para incluir outra solicitação.</small>}
 <small>Disponibilidade conforme reservas registradas. Confirme o expediente e a autorização antes de utilizar o espaço.</small>
 </section>
}
