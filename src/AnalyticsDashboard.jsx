import React,{useEffect,useMemo,useState} from 'react';
import {collection,doc,addDoc,query,where,onSnapshot,getDocs,serverTimestamp,Timestamp} from 'firebase/firestore';
import {Users,Eye,MousePointerClick,Download,GraduationCap,Activity,Clock,RefreshCw,FileDown,Printer,BarChart3,Search} from 'lucide-react';
import {db,auth} from './firebase.js';
import {dayKey,dateWindow,millis,aggregatePublic,aggregateTeachers,csvRows} from './analyticsMetrics.js';

const consentKey='hub-analytics-consent-v1';
const idleMs=30*60*1000;
const maxEvents=20000;
const zone='America/Rio_Branco';
const enabled=()=>{try{return localStorage.getItem(consentKey)==='yes'}catch{return false}};
function identifiers(){
  let visitor=localStorage.getItem('hub-analytics-visitor');
  if(!visitor){visitor=crypto.randomUUID();localStorage.setItem('hub-analytics-visitor',visitor)}
  let session=sessionStorage.getItem('hub-analytics-session');
  const now=Date.now(),last=Number(sessionStorage.getItem('hub-analytics-last')||0);
  if(!session||now-last>=idleMs){session=crypto.randomUUID();sessionStorage.setItem('hub-analytics-session',session)}
  sessionStorage.setItem('hub-analytics-last',String(now));
  return {visitor,session};
}
// Preserva o formato histórico e as regras já publicadas: section=Downloads
// representa abertura de material, não confirmação de transferência externa.
export function recordAccess(type,section='',toolId='',toolName=''){
  if(!enabled())return;
  try{
    const ids=identifiers();
    void addDoc(collection(db,'analytics_events'),{...ids,type,section:String(section).slice(0,80),toolId:String(toolId).slice(0,150),toolName:String(toolName).slice(0,180),createdAt:serverTimestamp()}).catch(()=>{});
  }catch{}
}
export function AnalyticsConsent({nav,isAdmin}){
  const [choice,C]=useState(()=>{try{return localStorage.getItem(consentKey)||''}catch{return 'no'}});
  useEffect(()=>{if(choice==='yes'&&!isAdmin)recordAccess('page',nav)},[choice,nav,isAdmin]);
  function choose(v){try{localStorage.setItem(consentKey,v);if(v==='no'){localStorage.removeItem('hub-analytics-visitor');sessionStorage.removeItem('hub-analytics-session');sessionStorage.removeItem('hub-analytics-last')}C(v)}catch{C('no')}}
  return <aside className="analytics-consent">{!choice?<><p>Autoriza estatísticas de uso? Registramos páginas, acesso a ferramentas e abertura de materiais com identificadores aleatórios do navegador, sem nome ou e-mail. Você pode recusar sem perder acesso. O registro institucional de acessos de contas docentes é separado.</p><button onClick={()=>choose('yes')}>Aceitar estatísticas</button><button onClick={()=>choose('no')}>Recusar</button></>:<button onClick={()=>{choose('no');C('');try{localStorage.removeItem(consentKey)}catch{}}}>Preferências de estatísticas</button>}</aside>
}
const teacherSection=(nav,page)=>nav==='Portal do Docente'?({'agenda':'Portal do Docente · Agenda','pedagogia':'Portal do Docente · Gestão pedagógica','bancadas':'Portal do Docente · Bancadas'}[page]||'Portal do Docente · Início'):nav;
const teacherSections=new Set(['Início','Ferramentas','Cursos','Trilhas de Estudo','Laboratórios','Simuladores','Projetos','Downloads','Suporte','Portal do Docente · Início','Portal do Docente · Agenda','Portal do Docente · Gestão pedagógica','Portal do Docente · Bancadas']);
let teacherMemory=null;
const teacherStateKey='hub-teacher-access-v1';
function recordTeacherAccess(uid,section){
  if(auth.currentUser?.uid!==uid||!teacherSections.has(section)||document.visibilityState!=='visible')return;
  try{
    const now=Date.now();let prior=teacherMemory;
    try{prior=JSON.parse(sessionStorage.getItem(teacherStateKey)||'null')||prior;}catch{}
    const same=prior?.uid===uid&&now-prior.last<idleMs;
    if(same&&prior.section===section&&now-prior.last<60000)return;
    const state={uid,section,session:same?prior.session:crypto.randomUUID(),last:now};
    teacherMemory=state;
    try{sessionStorage.setItem(teacherStateKey,JSON.stringify(state))}catch{}
    void addDoc(collection(db,'analytics_teacher_events'),{uid,section,session:state.session,createdAt:serverTimestamp()}).catch(()=>{
      // Falhas não impedem acesso à plataforma. Libera nova tentativa.
      if(teacherMemory===state)teacherMemory=null;
      try{const current=JSON.parse(sessionStorage.getItem(teacherStateKey)||'null');if(current?.uid===uid&&current?.last===now)sessionStorage.removeItem(teacherStateKey)}catch{}
    });
  }catch{}
}
export function TeacherAccessTracker({user,isAdmin,authReady,nav,portalPage}){
  const uid=authReady&&!isAdmin?user?.uid:null;
  const [activeUid,setActiveUid]=useState(null);
  useEffect(()=>{
    setActiveUid(null);
    if(!uid)return;
    return onSnapshot(doc(db,'docentes',uid),s=>setActiveUid(s.exists()&&s.data().ativo===true?uid:null),()=>setActiveUid(null));
  },[uid]);
  const section=teacherSection(nav,portalPage);
  useEffect(()=>{
    if(!uid||activeUid!==uid)return;
    const track=()=>recordTeacherAccess(uid,section);
    track();
    document.addEventListener('visibilitychange',track);
    return ()=>document.removeEventListener('visibilitychange',track);
  },[uid,activeUid,section]);
  if(!uid||activeUid!==uid)return null;
  return <aside className="teacher-analytics-notice"><ShieldNote/> Conta docente autenticada. A coordenação acompanha os acessos às seções por conta e horário, exclusivamente para gestão educacional. Não registramos o conteúdo digitado ou a navegação fora deste portal.</aside>;
}
function ShieldNote(){return <Activity size={15} aria-hidden="true"/>}

function useEventStream(name,start,end,refresh){
  const [state,S]=useState({rows:[],loading:true,error:'',cached:true,capped:false,stamp:null});
  useEffect(()=>{
    let live=true,off=()=>{},timer=null,running=false;
    S({rows:[],loading:true,error:'',cached:true,capped:false,stamp:null});
    // Usa a mesma consulta por datas do Analytics V25, sem ordem e limite
    // explícitos que causaram erro no ambiente publicado.
    const q=query(collection(db,name),where('createdAt','>=',Timestamp.fromDate(new Date(start))),where('createdAt','<=',Timestamp.fromDate(new Date(end-1))));
    const accept=snapshot=>{
      if(!live)return;
      const rows=snapshot.docs.map(d=>d.data()).sort((a,b)=>millis(b.createdAt)-millis(a.createdAt));
      S({rows:rows.slice(0,maxEvents),loading:false,error:'',cached:snapshot.metadata.fromCache,capped:rows.length>maxEvents,stamp:snapshot.metadata.fromCache?null:new Date()});
    };
    const fail=e=>{if(live){console.warn('Analytics consulta',name,e.code,e.message);S({rows:[],loading:false,error:e.code||'indisponível',cached:false,capped:false,stamp:null})}};
    const poll=async()=>{
      if(!live||running||document.visibilityState!=='visible')return;
      running=true;
      try{accept(await getDocs(q))}catch(e){fail(e)}finally{running=false}
    };
    const fallback=e=>{
      if(!live)return;
      // Não tenta contornar falhas de autorização.
      if(!['invalid-argument','failed-precondition','unimplemented'].includes(e.code)){fail(e);return}
      console.warn('Analytics: consulta em tempo real indisponível; usando consulta periódica.',name,e.code,e.message);
      off();
      void poll();
      timer=setInterval(poll,60000);
      document.addEventListener('visibilitychange',poll);
    };
    try{off=onSnapshot(q,{includeMetadataChanges:true},accept,fallback)}catch(e){fallback(e)}
    return ()=>{live=false;off();if(timer!==null)clearInterval(timer);document.removeEventListener('visibilitychange',poll)};
  },[name,start,end,refresh]);
  return state;
}
function useCatalog(name,refresh){
  const [state,S]=useState({rows:[],loading:true,error:'',cached:true});
  useEffect(()=>{
    S({rows:[],loading:true,error:'',cached:true});
    return onSnapshot(collection(db,name),{includeMetadataChanges:true},s=>S({rows:s.docs.map(d=>({...d.data(),id:d.id})),loading:false,error:'',cached:s.metadata.fromCache}),e=>S({rows:[],loading:false,error:e.code||'indisponível',cached:false}));
  },[name,refresh]);
  return state;
}
const fmt=n=>Number.isFinite(n)?n.toLocaleString('pt-BR'):'—';
const when=t=>t===null||t===undefined?'—':new Date(t).toLocaleString('pt-BR',{timeZone:zone,dateStyle:'short',timeStyle:'short'});
const shortDate=d=>d.slice(8,10)+'/'+d.slice(5,7);
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function saveCsv(name,rows){
  const url=URL.createObjectURL(new Blob([csvRows(rows)],{type:'text/csv;charset=utf-8;'}));const a=document.createElement('a');
  a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function Kpi({label,value,detail,icon:Icon,color='orange'}){
  return <article className={'ap-kpi '+color}><div><span>{label}</span><Icon size={20} aria-hidden="true"/></div><strong>{fmt(value)}</strong><small>{detail}</small></article>;
}
function StateMessage({state,teacher=false}){
  if(state.loading)return <p className="ap-note" role="status">Consultando registros…</p>;
  if(state.error)return <p className="ap-alert" role="alert">{teacher&&state.error==='permission-denied'?'Frequência docente aguardando habilitação das regras do Firestore. Os demais indicadores continuam disponíveis.':'Consulta indisponível: '+state.error+'. Atualize os dados e verifique as permissões.'}</p>;
  return <>{state.cached&&<p className="ap-alert">Dados em cache: aguardando sincronização com o Firebase.</p>}{state.capped&&<p className="ap-alert">A consulta atingiu o limite de {fmt(maxEvents)} registros. Os indicadores mostram uma amostra recente; selecione um período menor.</p>}</>;
}
function Bars({title,rows,empty='Nenhum registro no período.'}){
  const top=rows.slice(0,10),max=Math.max(1,...top.map(r=>r[1]));
  return <section className="ap-panel"><h3>{title}</h3>{top.length?<div className="analytics-bars ap-bars">{top.map(([name,n])=><div key={name}><span title={name}>{name}</span><meter min={0} max={max} value={n} aria-label={name+' '+n}/><b>{fmt(n)}</b></div>)}</div>:<p className="ap-note">{empty}</p>}</section>;
}
function Trend({daily}){
  const [metric,M]=useState('visitors');
  const options={visitors:'Visitantes estimados',pages:'Páginas vistas',tools:'Acessos a ferramentas',downloads:'Solicitações de download'};
  const max=Math.max(1,...daily.map(d=>d[metric]));
  return <section className="ap-panel">
    <div className="ap-panel-head"><h3>Evolução diária</h3><label>Indicador <select value={metric} onChange={e=>M(e.target.value)}>{Object.entries(options).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label></div>
    <div className="ap-chart-scroll"><div className="ap-chart" style={{minWidth:Math.max(260,daily.length*25)}} aria-label={options[metric]}>
      {daily.map(d=><div className="ap-chart-col" key={d.date} title={shortDate(d.date)+': '+fmt(d[metric])+' '+options[metric]}><span className="ap-chart-value">{fmt(d[metric])}</span><div className="ap-chart-track"><div className="ap-chart-bar" style={{height:(100*d[metric]/max)+'%'}}/></div><small>{shortDate(d.date)}</small></div>)}
    </div></div>
    <small className="ap-note">Horário de Rio Branco. Visitantes únicos por dia não devem ser somados como pessoas únicas no período.</small>
  </section>;
}
function RankingTable({rows,total,label}){
  return <div className="ap-table-wrap"><table><thead><tr><th>#</th><th>{label}</th><th>Área</th><th>Cliques</th><th>Navegadores</th><th>Participação</th><th>Último clique</th></tr></thead><tbody>{rows.map((r,i)=><tr key={r.id}><td>{i+1}</td><td><strong>{r.name}</strong></td><td>{r.area}</td><td>{fmt(r.clicks)}</td><td>{fmt(r.visitors)}</td><td>{total?(100*r.clicks/total).toLocaleString('pt-BR',{maximumFractionDigits:1})+'%':'—'}</td><td>{when(r.last||null)}</td></tr>)}</tbody></table>{!rows.length&&<p className="ap-note">Nenhum resultado para os filtros selecionados.</p>}</div>;
}
const tabLabels={overview:'Visão geral',tools:'Ferramentas',downloads:'Downloads',teachers:'Docentes'};
export default function AnalyticsDashboard(){
  const [days,D]=useState(30),[tab,T]=useState('overview'),[refresh,R]=useState(0),[clock,ClockState]=useState(()=>new Date()),[search,F]=useState(''),[area,A]=useState('Todas'),[teacherFilter,TF]=useState('all');
  useEffect(()=>{const timer=setInterval(()=>ClockState(new Date()),60000);return()=>clearInterval(timer)},[]);
  const today=dayKey(clock);
  const period=useMemo(()=>dateWindow(days,new Date(today+'T12:00:00-05:00')),[days,today]);
  const pub=useEventStream('analytics_events',period.start.getTime(),period.end.getTime(),refresh);
  const teacher=useEventStream('analytics_teacher_events',period.start.getTime(),period.end.getTime(),refresh);
  const catalogState=useCatalog('ferramentas',refresh),roster=useCatalog('docentes',refresh);
  const catalog=useMemo(()=>Object.fromEntries(catalogState.rows.map(x=>[x.id,{name:x.nome||x.name,area:x.categoria||x.category||'Sem classificação'}])),[catalogState.rows]);
  const metrics=useMemo(()=>aggregatePublic(pub.rows,catalog,period),[pub.rows,catalog,period]);
  const faculty=useMemo(()=>aggregateTeachers(teacher.rows,roster.rows,period),[teacher.rows,roster.rows,period]);
  const pubReady=!pub.loading&&!pub.error&&!pub.cached,teacherReady=!teacher.loading&&!teacher.error&&!teacher.cached&&!roster.loading&&!roster.error&&!roster.cached;
  const allRanking=tab==='downloads'?metrics.downloadRanking:metrics.toolRanking;
  const areas=[...new Set(allRanking.map(r=>r.area))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
  const ranking=allRanking.filter(r=>(area==='Todas'||area===r.area)&&norm(r.name+' '+r.area).includes(norm(search)));
  const teacherRows=faculty.rows.filter(r=>norm(r.name).includes(norm(search))&&(teacherFilter==='all'||(teacherFilter==='visited'&&r.visits>0)||(teacherFilter==='not-visited'&&r.active===true&&r.visits===0)||(teacherFilter==='active'&&r.active===true)));
  const rankTotal=tab==='downloads'?metrics.downloads:metrics.tools;
  function selectTab(v){T(v);F('');A('Todas');TF('all')}
  function exportCsv(){
    let rows=[['Período',shortDate(period.keys[0])+' a '+shortDate(period.keys.at(-1))],['Relatório',tabLabels[tab]],['Amostra limitada',(tab==='teachers'?teacher.capped:pub.capped)?'Sim':'Não'],[]];
    if(tab==='teachers')rows.push(['Docente','Cadastro','Registros','Sessões','Dias com acesso','Último registro','Última seção','Seção mais acessada'],...teacherRows.map(r=>[r.name,r.active===true?'Ativo':r.active===false?'Inativo':'Não localizado',r.visits,r.sessions,r.days,when(r.last),r.lastSection,r.topSection]));
    else if(tab==='tools'||tab==='downloads')rows.push([tab==='tools'?'Ferramenta':'Material','Área','Cliques','Navegadores','Participação (%)','Último clique'],...ranking.map(r=>[r.name,r.area,r.clicks,r.visitors,rankTotal?(100*r.clicks/rankTotal).toFixed(1):0,when(r.last||null)]));
    else rows.push(['Visitantes estimados',metrics.visitors],['Sessões de navegador',metrics.sessions],['Páginas vistas',metrics.pages],['Acessos a ferramentas',metrics.tools],['Solicitações de download',metrics.downloads],[],['Data','Visitantes estimados','Páginas','Ferramentas','Solicitações de download'],...metrics.daily.map(d=>[d.date,d.visitors,d.pages,d.tools,d.downloads]));
    saveCsv('analytics-hub-'+tab+'-'+today+'.csv',rows);
  }
  const exportReady=tab==='teachers'?teacherReady:pubReady;
  return <section className="analytics-dashboard ap-dashboard"><header className="ap-heading"><div><div className="ap-heading-label"><BarChart3 size={21}/> CENTRO DE INTELIGÊNCIA</div><h2>Analytics Pro</h2><p>Desempenho e utilização da plataforma</p></div><span className={'ap-status '+(pubReady?'ap-live':'')}>{pubReady?'● Dados sincronizados':pub.loading?'Conectando…':'● Verificar conexão'}</span></header>
  <div className="analytics-controls ap-controls"><label>Período <select value={days} onChange={e=>D(Number(e.target.value))}>{[1,7,30,90].map(n=><option key={n} value={n}>{n===1?'Hoje':n+' dias'}</option>)}</select></label><button onClick={()=>R(v=>v+1)}><RefreshCw size={16}/> Atualizar</button><button disabled={!exportReady} onClick={exportCsv}><FileDown size={16}/> CSV</button><button disabled={!exportReady} onClick={()=>window.print()}><Printer size={16}/> PDF / imprimir</button></div>
  <p className="ap-period">{shortDate(period.keys[0])} a {shortDate(period.keys.at(-1))} · Rio Branco · {pub.stamp?'Consulta: '+when(pub.stamp):'Aguardando servidor'}</p>
  <nav className="ap-tabs analytics-controls" aria-label="Relatórios Analytics">{Object.entries(tabLabels).map(([key,label])=><button key={key} type="button" className={tab===key?'selected':''} aria-pressed={tab===key} onClick={()=>selectTab(key)}>{label}</button>)}</nav>
  <div className="analytics-kpis ap-kpis"><Kpi label="Visitantes estimados" value={pubReady?metrics.visitors:null} detail="Navegadores únicos" icon={Users} color="cyan"/><Kpi label="Páginas vistas" value={pubReady?metrics.pages:null} detail="Visualizações registradas" icon={Eye}/><Kpi label="Acessos a ferramentas" value={pubReady?metrics.tools:null} detail="Cliques no catálogo" icon={MousePointerClick} color="cyan"/><Kpi label="Downloads solicitados" value={pubReady?metrics.downloads:null} detail="Aberturas de materiais" icon={Download}/><Kpi label="Docentes com acesso" value={teacherReady?faculty.accessed:null} detail="Contas com registros" icon={GraduationCap} color="green"/><Kpi label="Sessões de navegação" value={pubReady?metrics.sessions:null} detail="Sessões registradas" icon={Activity}/></div>
  <StateMessage state={pub}/>{tab==='overview'&&<StateMessage state={teacher} teacher/>}
  {tab==='overview'&&pubReady&&<><Trend daily={metrics.daily}/><div className="ap-columns"><Bars title="Seções mais visitadas" rows={metrics.sections}/><Bars title="Áreas técnicas mais acessadas" rows={metrics.areas}/><Bars title="Ferramentas mais acessadas" rows={metrics.toolRanking.map(r=>[r.name,r.clicks])}/><Bars title="Materiais mais solicitados" rows={metrics.downloadRanking.map(r=>[r.name,r.clicks])}/></div></>}
  {(tab==='tools'||tab==='downloads')&&pubReady&&<section className="ap-panel"><h3>{tab==='tools'?'Ranking de ferramentas':'Ranking de materiais e downloads'}</h3><p className="ap-note">{tab==='tools'?'Acessos iniciados no catálogo, excluindo os materiais da aba Downloads.':'Cliques em links da aba Downloads, incluindo o histórico existente. Não comprovam a conclusão de transferências em sites externos.'}</p>{catalogState.error&&<p className="ap-alert">Classificação atual do catálogo temporariamente indisponível.</p>}<Bars title="Top 10" rows={ranking.map(r=>[r.name,r.clicks])}/><div className="ap-filters analytics-controls"><label><Search size={15}/> Buscar <input value={search} onChange={e=>F(e.target.value)} placeholder="Nome ou área"/></label><label>Área <select value={area} onChange={e=>A(e.target.value)}><option>Todas</option>{areas.map(a=><option key={a}>{a}</option>)}</select></label></div><RankingTable rows={ranking} total={rankTotal} label={tab==='tools'?'Ferramenta':'Material'}/></section>}
  {tab==='teachers'&&<section className="ap-panel"><h3>Frequência dos docentes</h3><p className="ap-note">Registros de contas docentes autorizadas por seção e horário. Não indicam presença online, horas de aula ou desempenho individual.</p><StateMessage state={teacher} teacher/>{roster.error&&<p className="ap-alert">Não foi possível consultar o cadastro de docentes.</p>}{!roster.loading&&roster.cached&&<p className="ap-alert">Aguardando sincronização do cadastro de docentes.</p>}{teacherReady&&<><div className="analytics-kpis ap-kpis"><Kpi label="Docentes ativos" value={faculty.active} detail="Cadastro habilitado" icon={Users}/><Kpi label="Ativos com acesso" value={faculty.activeAccessed} detail="No período" icon={GraduationCap} color="green"/><Kpi label="Ativos sem registro" value={Math.max(0,faculty.active-faculty.activeAccessed)} detail="No período selecionado" icon={Clock}/><Kpi label="Sessões docentes" value={faculty.sessions} detail={fmt(faculty.visits)+' registros de acesso'} icon={Activity} color="cyan"/></div><div className="ap-filters analytics-controls"><label><Search size={15}/> Buscar docente <input value={search} onChange={e=>F(e.target.value)} placeholder="Nome do docente"/></label><label>Situação <select value={teacherFilter} onChange={e=>TF(e.target.value)}><option value="all">Todos</option><option value="active">Cadastro ativo</option><option value="visited">Com registro</option><option value="not-visited">Ativos sem registro</option></select></label></div><div className="ap-table-wrap"><table><thead><tr><th>Docente</th><th>Cadastro</th><th>Sessões</th><th>Registros</th><th>Dias</th><th>Último acesso</th><th>Última seção</th><th>Mais acessada</th></tr></thead><tbody>{teacherRows.map(r=><tr key={r.id}><td><strong>{r.name}</strong></td><td><span className={'ap-teacher-state '+(r.active===true?'active':'')}>{r.active===true?'Ativo':r.active===false?'Inativo':'Não localizado'}</span></td><td>{fmt(r.sessions)}</td><td>{fmt(r.visits)}</td><td>{fmt(r.days)}</td><td>{r.last===null?'Sem registro':when(r.last)}</td><td>{r.lastSection||'—'}</td><td>{r.topSection}</td></tr>)}</tbody></table>{!teacherRows.length&&<p className="ap-note">Nenhum docente corresponde ao filtro.</p>}</div><p className="ap-note">O histórico nominal começa após a ativação das novas regras; ausência de registro não comprova ausência do docente.</p></>}</section>}
  <footer><p>Coordenação da Área de Energia — Joelson Mendes · SENAI Hub</p><p>Estatísticas de navegadores que aceitaram a coleta; não representam uma contagem exata de pessoas. Sessões anteriores à atualização usavam abas; novas sessões expiram após 30 minutos sem evento. Cliques e registros de cliente podem falhar ou sofrer manipulação. Registros docentes são restritos à coordenação.</p></footer></section>
}

