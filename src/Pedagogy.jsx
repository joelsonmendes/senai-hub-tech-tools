import React,{useState,useEffect} from 'react';
import {BookOpen,Presentation,ClipboardList,Calculator,FileCheck,Camera,ChartColumn,ChevronRight} from 'lucide-react';
import {db} from './firebase';
import {deleteField,arrayUnion,arrayRemove,updateDoc,collection,doc,onSnapshot,addDoc,setDoc,serverTimestamp,query,where,runTransaction} from 'firebase/firestore';
const modules=[['praticas','Caderno de práticas','Roteiros, procedimentos, equipamentos e segurança.',BookOpen],['materiais','Material de aulas','Apostilas, apresentações e documentação técnica.',Presentation],['planos','Plano de aula','Objetivos, conteúdos, metodologia e carga horária.',ClipboardList],['ferramentas','Ferramentas digitais','Simuladores, calculadoras e aplicativos.',Calculator],['avaliacoes','Instrumentos de avaliação','Exercícios e critérios de desempenho.',FileCheck],['evidencias','Evidências das práticas','Documentos e registros das atividades.',Camera],['diario','Diário de execução','Registro das aulas e acompanhamento pedagógico.',ChartColumn]];
const defaults=['Instalador de Sistemas Fotovoltaicos','Instalações Elétricas Prediais','Eletricista Industrial 4.0','Automação Industrial','Eletricista de Redes de Distribuição','Técnico em Eletrotécnica','Técnico em Energias Renováveis'];
export default function Pedagogy({user,isAdmin}){
const [courses,C]=useState([]),[grants,G]=useState([]),[teachers,T]=useState([]),[course,Q]=useState(''),[module,M]=useState(''),[items,I]=useState([]),[classes,K]=useState([]),[turma,U]=useState(''),[logs,L]=useState([]),[teacher,H]=useState(''),[name,N]=useState(''),[body,B]=useState(''),[url,V]=useState(''),[msg,S]=useState(''),[busy,F]=useState(false),[editing,J]=useState(null),[version,W]=useState('1.0'),[owner,O]=useState(''),[published,P]=useState(true);
const listen=(ref,fn)=>onSnapshot(ref,s=>fn(s.docs.map(d=>({...d.data(),id:d.id}))),e=>{fn([]);S(e.message)});
useEffect(()=>{C([]);G([]);T([]);H('');Q('');M('');const off=[];if(isAdmin){off.push(listen(collection(db,'ped_courses'),C),listen(collection(db,'docentes'),T),listen(collection(db,'ped_grants'),G))}else off.push(listen(query(collection(db,'ped_grants'),where('uid','==',user.uid)),G));return()=>off.forEach(f=>f())},[user.uid,isAdmin]);
useEffect(()=>{if(teacher&&!teachers.some(t=>t.id===teacher&&t.ativo===true))H('')},[teachers,teacher]);
const available=isAdmin?courses:grants.filter(g=>g.enabled).map(g=>({id:g.courseId,name:g.courseName}));
const grant=grants.find(g=>g.uid===(isAdmin?teacher:user.uid)&&g.courseId===course);
const allowed=k=>isAdmin||!!(grant?.enabled&&grant.modules?.includes(k));
useEffect(()=>{I([]);K([]);L([]);U('');if(!course||(!isAdmin&&!grant?.enabled))return;const off=[listen(isAdmin?collection(db,'ped_courses',course,'classes'):query(collection(db,'ped_courses',course,'classes'),where('docentes','array-contains',user.uid)),K)];if(isAdmin)off.push(listen(collection(db,'ped_courses',course,'logs'),L));else off.push(listen(query(collection(db,'ped_courses',course,'logs'),where('uid','==',user.uid)),L));return()=>off.forEach(f=>f())},[course,isAdmin,grant?.enabled,user.uid]);
useEffect(()=>{I([]);if(!course||!module||!allowed(module))return;return listen(isAdmin?collection(db,'ped_courses',course,'modules',module,'items'):query(collection(db,'ped_courses',course,'modules',module,'items'),where('published','==',true)),I)},[course,module,isAdmin,grant?.enabled,JSON.stringify(grant?.modules)]);
async function run(fn){F(true);S('');try{await fn();S('Registro salvo.');N('');B('');V('')}catch(e){S(e.message)}finally{F(false)}}
const selected=available.find(c=>c.id===course);
const safeLink=v=>{try{return new URL(v).protocol==='https:'}catch{return false}};

const [tab,show]=useState('units'),[adding,toggle]=useState(false);
const teacherInfo=teachers.find(t=>t.id===teacher);
const pages=[['units','Unidades e materiais',BookOpen],...(isAdmin?[['access','Docentes e turmas',ClipboardList]]:[]),['general','Materiais gerais',Presentation],['logs','Acompanhamento',ChartColumn]];
function pick(id){Q(id);H('');M('');N('');B('');V('');J(null);W('1.0');O('');P(true);U('');S('');show('units');toggle(false)}
return <section className="pedagogy p30">
<style>{`
.p30,.p30 *{box-sizing:border-box;min-width:0}
.p30 [hidden]{display:none!important}
.p30 .line,.p30 .actions{display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap}
.p30 h2,.p30 h3,.p30 p{margin:0;text-align:left}
.p30 .tabs{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(170px,100%),1fr));gap:8px}
.p30 button,.p30 .ped-panel button{width:fit-content;max-width:100%;padding:10px 16px;border:1px solid #ef8c38;border-radius:9px;background:#ff922f;color:#141923;font:inherit;font-weight:650;cursor:pointer}
.p30 button:disabled{opacity:.55;cursor:default}
.p30 .tabs button,.p30 button.soft{display:flex;align-items:center;gap:8px;color:#dbe5ef;border:1px solid #394655;background:#182230}
.p30 .tabs button{width:100%;justify-content:center;font-size:14px}
.p30 .tabs button[aria-pressed=true]{background:#38271c;color:#ffa95e;border-color:#ff922f}
.p30 .ped-panel,.p30 details{border:1px solid #334154;background:#101822;border-radius:12px;padding:14px;gap:12px}
.p30 summary{color:#ffab62;cursor:pointer;font-weight:650}
.p30 details[open]>summary{margin-bottom:14px}
.p30 label{display:grid;gap:6px;font-size:14px}
.p30 label:has(input[type=checkbox]){min-height:36px;cursor:pointer}
.p30 input[type=checkbox]{accent-color:#ff942e;width:18px;height:18px}
.p30 .ped-grid button{width:100%;color:#eaf2fd;background:#182230;border-color:#405064;text-align:left}
.p30 .ped-grid .selected{border-color:#ff922f}
.p30 small,.p30 p{color:#bac9da;font-size:14px;line-height:1.5}
.p30 .line strong,.p30 article{overflow-wrap:anywhere}
.p30 button:focus-visible,.p30 summary:focus-visible{outline:2px solid #6ee7ff;outline-offset:3px}
@media(max-width:600px){.pedagogy.p30{padding:10px}.p30 .tabs{grid-template-columns:1fr 1fr}.p30 .tabs button{font-size:13px;padding:10px 4px}.p30 .tabs svg{display:none}.p30 .ped-panel{padding:10px}}
`}</style>
<div className="line"><h2>{isAdmin?'Gestão pedagógica':'Meus cursos'}</h2>
{isAdmin&&<button className="soft" aria-expanded={adding} onClick={()=>toggle(!adding)}>{adding?'Cancelar':'+ Novo curso'}</button>}</div>
{adding&&isAdmin&&<div className="ped-panel"><form onSubmit={e=>{
 e.preventDefault();const title=e.currentTarget.elements.courseName.value.trim();
 if(!title||available.some(c=>normalizeSearch(c.name)===normalizeSearch(title)))return S('Informe um nome de curso diferente.');
 F(true);addDoc(collection(db,'ped_courses'),{name:title}).then(ref=>pick(ref.id)).catch(e=>S(e.message)).finally(()=>F(false))
}}><label>Nome do curso<input required name="courseName"/></label><button disabled={busy}>Criar curso</button></form>
<button className="soft" disabled={busy} onClick={()=>run(async()=>{for(const [i,n] of defaults.entries())if(!courses.some(c=>c.id==='energia-'+i||normalizeSearch(c.name)===normalizeSearch(n)))await setDoc(doc(db,'ped_courses','energia-'+i),{name:n},{merge:true});toggle(false)})}>Adicionar cursos padrão ausentes</button></div>}
<label>Curso<select disabled={busy} value={course} onChange={e=>pick(e.target.value)}><option value="">Selecione um curso</option>{[...available].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
{!selected&&<p>{available.length?'Escolha o curso para acessar as unidades e os materiais.':isAdmin?'Use “Novo curso” para cadastrar ou importar cursos padrão.':'Nenhum curso habilitado pela coordenação.'}</p>}
{msg&&<p role="status">{msg}</p>}
{selected&&<>
<div className="tabs" role="group" aria-label="Área do curso">{pages.map(([id,title,Icon])=><button key={id} aria-pressed={id===tab} onClick={()=>{show(id);S('')}}><Icon size={18}/>{title}</button>)}</div>
{isAdmin&&tab==='access'&&<div className="ped-panel">
{teacherInfo?<div className="line"><strong>{teacherInfo.nome} · {teacherInfo.email||teacherInfo.id}</strong><button className="soft" disabled={busy} onClick={()=>H('')}>Trocar docente</button></div>:<TeacherDirectory accounts={teachers} selected={teacher} choose={H} busy={busy}/>}
{teacher&&<><button disabled={busy} onClick={()=>run(()=>setDoc(doc(db,'ped_grants',teacher+'_'+course),{uid:teacher,courseId:course,courseName:selected.name,enabled:!grant?.enabled,modules:grant?.modules||[],classes:grant?.classes||[]},{merge:true}))}>{grant?.enabled?'Bloquear curso':'Habilitar curso'}</button><details><summary>Permissões de materiais gerais</summary>{modules.map(([k,t])=><label key={k}><input type="checkbox" disabled={busy||!grant?.enabled} checked={!!grant?.modules?.includes(k)} onChange={e=>{const checked=e.target.checked;run(()=>setDoc(doc(db,'ped_grants',teacher+'_'+course),{...grant,modules:checked?[...new Set([...(grant.modules||[]),k])]:grant.modules.filter(x=>x!==k)},{merge:true}))}}/>{t}</label>)}</details></>}</div>}
<div hidden={tab!=='units'&&tab!=='access'}><Units access={tab==="access"} key={JSON.stringify([course,user.uid,isAdmin,teacher])} course={course} admin={isAdmin} teacher={teacher} grant={grant}/></div>
{tab==='access'&&isAdmin&&<div className="ped-panel"><h3>Turmas</h3>{isAdmin&&<form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);run(()=>addDoc(collection(db,'ped_courses',course,'classes'),{name:String(f.get('turma')).trim(),docentes:[]}));e.currentTarget.reset()}}><input name="turma" placeholder="Nome da turma" required/><button disabled={busy}>Cadastrar turma</button></form>}{isAdmin&&teacher&&classes.map(c=><label key={c.id}><input type="checkbox" disabled={busy} checked={(c.docentes||[]).includes(teacher)} onChange={e=>{const checked=e.target.checked;run(()=>setDoc(doc(db,'ped_courses',course,'classes',c.id),{docentes:checked?[...new Set([...(c.docentes||[]),teacher])]:(c.docentes||[]).filter(x=>x!==teacher)},{merge:true}))}}/>{c.name}</label>)}</div>}
<div hidden={tab!=='general'} className="ped-panel"><h3>Materiais do curso</h3><p>Conteúdos compartilhados por módulo. Para materiais específicos, use Unidades e materiais.</p>
{!modules.some(([k])=>allowed(k))&&<p>Nenhum módulo geral liberado.</p>}
<label>Turma para registrar a execução <select aria-label="Turma" value={turma} onChange={e=>U(e.target.value)}><option value="">Selecione a turma</option>{classes.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><div className="ped-grid">{modules.filter(([k])=>allowed(k)).map(([k,t,d,Icon])=><button key={k} className={'ped-module '+(module===k?'selected':'')} onClick={()=>{M(k);N('');B('');V('');J(null);W('1.0');O('');P(true)}}><Icon/><span><strong>{t}</strong><small>{d}</small></span><ChevronRight/></button>)}</div>
{module&&allowed(module)&&<div className="ped-panel"><h3>{modules.find(m=>m[0]===module)?.[1]}</h3>{items.map(x=><article key={x.id}><strong>{x.title}</strong><p>Versão {x.version||'1.0'} · {x.owner||'Responsável não informado'} · {x.updatedAt?.toDate().toLocaleDateString('pt-BR')||'Sem data'} {isAdmin&&(x.published?' · Publicado':' · Bloqueado')}</p>{isAdmin&&<button type="button" onClick={()=>{J(x.id);N(x.title);B(x.body||'');V(x.url||'');W(x.version||'1.0');O(x.owner||'');P(x.published===true)}}>Editar / revisar</button>}<p style={{whiteSpace:'pre-wrap'}}>{x.body}</p>{safeLink(x.url)&&<a href={x.url} target="_blank" rel="noreferrer">Abrir material</a>}</article>)}{isAdmin&&<form onSubmit={e=>{e.preventDefault();run(async()=>{const base=collection(db,'ped_courses',course,'modules',module,'items');const data={title:name.trim(),body,url,version:version.trim(),owner:owner.trim(),published,updatedAt:serverTimestamp(),updatedBy:user.uid};if(editing){const target=doc(base,editing);await runTransaction(db,async tx=>{const previous=await tx.get(target);if(!previous.exists())throw Error('Material não encontrado');tx.set(doc(collection(target,'revisions')),{...previous.data(),archivedAt:serverTimestamp()});tx.update(target,data)})}else await addDoc(base,{...data,createdAt:serverTimestamp()});J(null);W('1.0');O('');P(true)})}}><label>Título<input required value={name} onChange={e=>N(e.target.value)}/></label><label>Conteúdo<textarea value={body} onChange={e=>B(e.target.value)}/></label><label>Link HTTPS<input type="url" value={url} onChange={e=>V(e.target.value)}/></label><label>Versão<input required value={version} onChange={e=>W(e.target.value)}/></label><label>Responsável pelo material<input required value={owner} onChange={e=>O(e.target.value)}/></label><label><input type="checkbox" checked={published} onChange={e=>P(e.target.checked)}/>Material habilitado</label><button disabled={busy||!!url&&!safeLink(url)}>{editing?'Salvar revisão':'Cadastrar material'}</button>{editing&&<button type="button" onClick={()=>{J(null);N('');B('');V('');W('1.0');O('');P(true)}}>Cancelar edição</button>}</form>}
{turma&&<form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);run(()=>addDoc(collection(db,'ped_courses',course,'logs'),{uid:user.uid,turma,module,status:String(f.get('status')),note:String(f.get('note')),createdAt:serverTimestamp()}));e.currentTarget.reset()}}><h4>Registrar execução</h4><select name="status"><option>Iniciada</option><option>Em andamento</option><option>Concluída</option></select><textarea name="note" required placeholder="Descrição da atividade ou link autorizado da evidência"/><button disabled={busy}>Registrar</button></form>}</div>}</div>
{tab==='logs'&&<><label>Filtrar por turma <select aria-label="Turma" value={turma} onChange={e=>U(e.target.value)}><option value="">Todas as turmas</option>{classes.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>{!logs.some(l=>!turma||l.turma===turma)&&<p>Nenhum registro para esta seleção.</p>}<div className="ped-panel"><h3>{isAdmin?'Acompanhamento pedagógico':'Meus registros'}</h3>{logs.filter(l=>!turma||l.turma===turma).map(l=><article key={l.id}><strong>{l.status} · {modules.find(m=>m[0]===l.module)?.[1]}</strong><p>{l.note}</p><small>{classes.find(c=>c.id===l.turma)?.name} · {isAdmin?(teachers.find(t=>t.id===l.uid)?.nome||l.uid):''} · {l.createdAt?.toDate().toLocaleString('pt-BR')}</small></article>)}</div></>}
</>}</section>}
const categories=['Caderno de práticas','Plano de trabalho','Plano de aula','Apresentações das aulas','Atividades','Instrumentos de avaliação','Ferramentas digitais','Material complementar','Evidências','Diário de execução','Outros'];
function validUrl(value){
  try {
    const url=new URL(value);
    return url.protocol==='https:' && !url.username && !url.password;
  } catch { return false }
}
function Units({access,course,admin,teacher,grant}){
  const [catalog,setCatalog]=useState([]),[selected,select]=useState('');
  const [error,report]=useState(''),[busy,lock]=useState(false);
  const folder=id=>collection(db,'ped_courses',course,'modules',id,'items');
  useEffect(()=>{
    if(admin) return onSnapshot(folder('uc_catalog'),snap=>setCatalog(
      snap.docs.map(d=>({id:'uc-'+d.id,name:d.data().name}))
    ),e=>report(e.message));
  },[admin,course]);
  const enabled=id=>!!grant?.enabled && grant.modules?.includes(id);
  const units=admin?catalog:Object.entries(grant?.unitNames||{})
    .filter(([id])=>enabled(id)).map(([id,name])=>({id,name}));
  units.sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
  const current=units.find(u=>u.id===selected);
  async function save(action){
    lock(true);report('');
    try {await action()} catch(e){report(e.message)} finally {lock(false)}
  }
  function create(e){
    e.preventDefault();
    const form=e.currentTarget,name=form.elements.unit.value.trim();
    if(!name || units.some(u=>u.name.localeCompare(name,'pt-BR',{sensitivity:'base'})===0))
      return report('Informe um nome de unidade que ainda não esteja no curso.');
    save(async()=>{
      const ref=await addDoc(folder('uc_catalog'),{name,published:false,createdAt:serverTimestamp()});
      form.reset();select('uc-'+ref.id);
    });
  }
  function assign(u,checked){
    save(()=>updateDoc(doc(db,'ped_grants',teacher+'_'+course),{
      modules:checked?arrayUnion(u.id):arrayRemove(u.id),
      ['unitNames.'+u.id]:checked?u.name:deleteField()
    }));
  }
  return <section className="ped-panel">
    <h3>{access?"Unidades autorizadas":"Unidades curriculares"}</h3>
    {admin&&<>
      {!access&&<details open={!units.length}><summary>+ Nova unidade curricular</summary><form onSubmit={create}>
        <label>Nova unidade curricular<input required name="unit" maxLength={150} placeholder="Ex. Comandos elétricos"/></label>
        <button disabled={busy}>Cadastrar UC</button>
      </form></details>}
      {access&&<><p>{!teacher?'Escolha um docente acima para liberar as unidades.':
        !grant?.enabled?'Habilite o curso para este docente antes de liberar as UCs.':'Marque as UCs que o docente selecionado vai ministrar.'}</p>
      {teacher&&grant?.enabled&&units.map(u=><label key={u.id}>
        <input type="checkbox" checked={!!enabled(u.id)} disabled={busy}
          onChange={e=>assign(u,e.target.checked)}/>{u.name}
      </label>)}
      {!units.length&&<small>Cadastre uma UC em Unidades e materiais.</small>}</>}
    </>}
    {error&&<p role="alert">{error}</p>}
    {!access&&<>{units.length?<label>{admin?'Gerenciar materiais da UC':'Minhas unidades curriculares'}
      <select value={current?.id||''} onChange={e=>select(e.target.value)}>
        <option value="">Selecione a unidade</option>
        {units.map(u=><option key={u.id} value={u.id}>{u.name}</option>)}
      </select>
    </label>:<p>{admin?'Cadastre a primeira unidade deste curso.':'Nenhuma unidade liberada neste curso.'}</p>}
    {current&&<UnitLinks key={current.id} course={course} unit={current} admin={admin}/>}</>}
  </section>
}
function UnitLinks({course,unit,admin}){
  const [links,setLinks]=useState([]),[edit,setEdit]=useState(null);
  const [busy,lock]=useState(false),[message,notify]=useState('');
  const items=collection(db,'ped_courses',course,'modules',unit.id,'items');
  useEffect(()=>onSnapshot(admin?items:query(items,where('published','==',true)),
    snap=>setLinks(snap.docs.map(d=>({...d.data(),id:d.id}))),
    ()=>{setLinks([]);notify('Não foi possível acessar os materiais desta unidade.')}),[course,unit.id,admin]);
  async function submit(e){
    e.preventDefault();
    const form=e.currentTarget,data=new FormData(form);
    const title=data.get('title').trim(),url=data.get('url').trim();
    if(!title||!validUrl(url))return notify('Informe o título e um link HTTPS válido.');
    const ref=edit?doc(items,edit.id):doc(items);
    lock(true);notify('');
    try{
      await runTransaction(db,async tx=>{
        if(edit){
          const old=await tx.get(ref);
          if(!old.exists()||old.data().version!==edit.version)throw Error('Material alterado. Cancele e abra novamente.');
          tx.set(doc(collection(ref,'revisions')),old.data());
        }
        tx.set(ref,{title,url,category:data.get('category'),published:data.has('published'),
          version:(edit?.version||0)+1,updatedAt:serverTimestamp()});
      });
      form.reset();setEdit(null);notify('Material salvo.');
    }catch(err){notify(err.message)}finally{lock(false)}
  }
  return <div>
    <h3>{unit.name}</h3>
    {admin&&<details key={edit?.id||'add'} open={!!edit||!links.length}><summary>{edit?'Editar material':'+ Adicionar material'}</summary><form key={edit?.id||'new'} onSubmit={submit}>
      <label>Categoria<select name="category" defaultValue={edit?.category}>
        {categories.map(c=><option key={c}>{c}</option>)}
      </select></label>
      <label>Título<input name="title" required maxLength={180} defaultValue={edit?.title} placeholder="Aula 01 — Introdução"/></label>
      <label>Link do material<input type="url" name="url" required defaultValue={edit?.url} placeholder="https://…"/></label>
      <label><input type="checkbox" name="published" defaultChecked={edit?.published??true}/>Disponível aos docentes autorizados</label>
      <button disabled={busy}>{edit?'Salvar alterações':'Adicionar link'}</button>
      {edit&&<button type="button" disabled={busy} onClick={()=>setEdit(null)}>Cancelar</button>}
      <p>Confira também as permissões de compartilhamento no serviço de origem.</p>
    </form></details>}
    <p role="status">{message}</p>
    {!links.length&&<p>Nenhum material disponível.</p>}
    {categories.map(c=>{
      const group=links.filter(l=>l.category===c).sort((a,b)=>a.title.localeCompare(b.title,'pt-BR',{numeric:true}));
      return group.length>0&&<section key={c}><h4>{c} ({group.length})</h4>
        {group.map(l=><div key={l.id} style={{display:'flex',gap:12,flexWrap:'wrap',alignItems:'center',marginBottom:12}}>
          {validUrl(l.url)&&<a style={{color:'inherit',textDecoration:'underline',overflowWrap:'anywhere'}} href={l.url} target="_blank" rel="noopener noreferrer">{l.title} ↗</a>}
          {admin&&<><small>v{l.version} · {l.published?'Publicado':'Oculto'}</small>
            <button disabled={busy} onClick={()=>setEdit(l)}>Editar</button></>}
        </div>)}
      </section>
    })}
  </div>
}

const labQuery='https://firestore.googleapis.com/v1/projects/gen-lang-client-0303294800/databases/ai-studio-75cbf16f-52da-4cde-8628-72527020a20f/documents:runQuery';
const normalizeSearch=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const mail=value=>String(value||'').trim().toLowerCase();
function matchTeacher(row,accounts,rows){
  const linked=accounts.filter(a=>a.labTeacherId===row.id);
  if(!linked.length&&rows.filter(r=>mail(r.email)===mail(row.email)).length!==1)return null;
  const matches=linked.length?linked:accounts.filter(a=>mail(row.email)&&mail(a.email)===mail(row.email));
  if(matches.length!==1 || !matches[0].ativo || (matches[0].labTeacherId&&matches[0].labTeacherId!==row.id))return null;
  return matches[0];
}
async function readTeachers(signal){
  const response=await fetch(labQuery,{method:'POST',signal,headers:{'Content-Type':'application/json'},
    body:JSON.stringify({structuredQuery:{
      from:[{collectionId:'teachers'}],
      select:{fields:['name','email','department'].map(fieldPath=>({fieldPath}))},
      where:{fieldFilter:{field:{fieldPath:'status'},op:'EQUAL',value:{stringValue:'ACTIVE'}}}
    }})});
  if(!response.ok)throw Error('Consulta indisponível');
  const rows=await response.json();
  if(!Array.isArray(rows)||rows.some(r=>r.error))throw Error('Resposta inválida');
  return rows.filter(r=>r.document).map(({document:d})=>({
    id:d.name.split('/').pop(),name:d.fields?.name?.stringValue||'Sem nome',
    email:d.fields?.email?.stringValue||'',area:d.fields?.department?.stringValue||''
  })).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
}
function TeacherDirectory({accounts,selected,choose,busy}){
  const [rows,setRows]=useState([]),[search,setSearch]=useState(''),[reload,refresh]=useState(0);
  const [status,setStatus]=useState('loading'),[pending,setPending]=useState(null),[saving,setSaving]=useState(false);
  const [error,setError]=useState('');
  const active=accounts.filter(a=>a.ativo===true).sort((a,b)=>(a.nome||'').localeCompare(b.nome||'','pt-BR'));
  const current=active.find(a=>a.id===selected);
  useEffect(()=>{
    const ctrl=new AbortController();
    let disposed=false;
    const timer=setTimeout(()=>ctrl.abort(),15000);
    readTeachers(ctrl.signal).then(data=>{if(!disposed){setRows(data);setStatus('ready')}})
      .catch(()=>{if(!disposed)setStatus('failed')}).finally(()=>clearTimeout(timer));
    return ()=>{disposed=true;clearTimeout(timer);ctrl.abort()};
  },[reload]);
  const filtered=rows.filter(r=>normalizeSearch([r.name,r.email,r.area].join(' ')).includes(normalizeSearch(search)));
  async function link(e){
    e.preventDefault();
    const uid=new FormData(e.currentTarget).get('account');
    setSaving(true);setError('');
    try{
      await runTransaction(db,async tx=>{
        const ref=doc(db,'docentes',uid),snap=await tx.get(ref);
        if(!snap.data()?.ativo||snap.data()?.labTeacherId)throw Error();
        tx.update(ref,{labTeacherId:pending.id});
      });
      choose(uid);setPending(null);
    }catch{setError('Não foi possível vincular. Confira a conta ativa e as permissões.')}
    finally{setSaving(false)}
  }
  return <>
    <h3>Escolha o docente</h3>
    <input type="search" aria-label="Buscar docente" placeholder="Buscar por nome, e-mail ou área" value={search} onChange={e=>setSearch(e.target.value)}/>
    <button type="button" disabled={saving||busy||status==='loading'} onClick={()=>{
      choose('');setPending(null);setRows([]);setStatus('loading');refresh(n=>n+1)
    }}>Atualizar lista</button>
    <small role="status">{status==='loading'?'Consultando docentes ativos…':status==='failed'?
      'Falha ao consultar Laboratórios. Use a lista do Tech Tools abaixo ou tente novamente.':
      filtered.length+' de '+rows.length+' docentes ativos'}</small>
    {filtered.length>0&&<div role="group" aria-label="Escolher docente para a unidade curricular"
      style={{maxHeight:244,overflowY:'scroll',scrollbarColor:'#f58220 #242424',scrollbarGutter:'stable',minWidth:0}}>
      {filtered.map(r=>{
        const account=matchTeacher(r,accounts,rows),chosen=!!account&&account.id===selected;
        return <button type="button" key={r.id} aria-pressed={chosen} disabled={busy||saving}
          style={{display:'grid',width:'100%',textAlign:'left',marginBottom:5,background:chosen?'#f58220':'#20242b',color:chosen?'#111':'white',overflowWrap:'anywhere'}}
          onClick={()=>{choose(account?.id||'');setPending(account?null:r);setError('')}}>
          <strong>{chosen?'✓ ':''}{r.name}</strong><small>{[r.email,r.area].filter(Boolean).join(' · ')}</small>
          {!account&&<small>Verificar vínculo com o Tech Tools</small>}
        </button>
      })}
    </div>}
    {pending&&<form key={pending.id} onSubmit={link}>
      <strong>Vincular {pending.name} · {pending.email}</strong>
      <small>Confirme a identidade antes de vincular. Se faltar a conta, cadastre ou ative em Gestão de docentes.</small>
      <select required name="account" aria-label="Conta correspondente" defaultValue="">
        <option value="">Escolha a conta ativa correspondente</option>
        {active.filter(a=>!a.labTeacherId).map(a=><option key={a.id} value={a.id}>{a.nome} · {a.email||a.id}</option>)}
      </select>
      <button disabled={saving||busy||accounts.some(a=>a.labTeacherId===pending.id)}>Confirmar vínculo</button>
      {error&&<span role="alert">{error}</span>}
    </form>}
    {!pending&&<details open={status==="failed"}><summary>Escolher diretamente no Tech Tools</summary><label>Conta do Tech Tools<select disabled={saving||busy} value={selected} onChange={e=>{choose(e.target.value);setPending(null)}}>
      <option value="">Selecione o docente</option>
      {active.map(a=><option key={a.id} value={a.id}>{a.nome} · {a.email||a.id}</option>)}
    </select></label></details>}
    {current&&<strong>Docente selecionado · {current.nome} · {current.email||current.id}</strong>}
  </>
}
