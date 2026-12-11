import React,{useState,useEffect} from 'react';
import {BookOpen,Presentation,ClipboardList,Calculator,FileCheck,Camera,ChartColumn,ChevronRight} from 'lucide-react';
import {db} from './firebase';
import {deleteField,arrayUnion,arrayRemove,updateDoc,collection,doc,onSnapshot,addDoc,setDoc,serverTimestamp,query,where,runTransaction} from 'firebase/firestore';
const modules=[['praticas','Caderno de práticas','Roteiros, procedimentos, equipamentos e segurança.',BookOpen],['materiais','Material de aulas','Apostilas, apresentações e documentação técnica.',Presentation],['planos','Plano de aula','Objetivos, conteúdos, metodologia e carga horária.',ClipboardList],['ferramentas','Ferramentas digitais','Simuladores, calculadoras e aplicativos.',Calculator],['avaliacoes','Instrumentos de avaliação','Exercícios e critérios de desempenho.',FileCheck],['evidencias','Evidências das práticas','Documentos e registros das atividades.',Camera],['diario','Diário de execução','Registro das aulas e acompanhamento pedagógico.',ChartColumn]];
const defaults=['Instalador de Sistemas Fotovoltaicos','Instalações Elétricas Prediais','Eletricista Industrial 4.0','Automação Industrial','Eletricista de Redes de Distribuição','Técnico em Eletrotécnica','Técnico em Energias Renováveis'];
export default function Pedagogy({user,isAdmin}){
const [courses,C]=useState([]),[grants,G]=useState([]),[teachers,T]=useState([]),[course,Q]=useState(''),[module,M]=useState(''),[items,I]=useState([]),[classes,K]=useState([]),[turma,U]=useState(''),[logs,L]=useState([]),[teacher,H]=useState(''),[name,N]=useState(''),[body,B]=useState(''),[url,V]=useState(''),[msg,S]=useState(''),[busy,F]=useState(false),[editing,J]=useState(null),[version,W]=useState('1.0'),[owner,O]=useState(''),[published,P]=useState(true);
const listen=(ref,fn)=>onSnapshot(ref,s=>fn(s.docs.map(d=>({id:d.id,...d.data()}))),e=>{fn([]);S(e.message)});
useEffect(()=>{C([]);G([]);T([]);Q('');M('');const off=[];if(isAdmin){off.push(listen(collection(db,'ped_courses'),C),listen(collection(db,'docentes'),T),listen(collection(db,'ped_grants'),G))}else off.push(listen(query(collection(db,'ped_grants'),where('uid','==',user.uid)),G));return()=>off.forEach(f=>f())},[user.uid,isAdmin]);
const available=isAdmin?courses:grants.filter(g=>g.enabled).map(g=>({id:g.courseId,name:g.courseName}));
const grant=grants.find(g=>g.uid===(isAdmin?teacher:user.uid)&&g.courseId===course);
const allowed=k=>isAdmin||!!(grant?.enabled&&grant.modules?.includes(k));
useEffect(()=>{I([]);K([]);L([]);U('');if(!course||(!isAdmin&&!grant?.enabled))return;const off=[listen(isAdmin?collection(db,'ped_courses',course,'classes'):query(collection(db,'ped_courses',course,'classes'),where('docentes','array-contains',user.uid)),K)];if(isAdmin)off.push(listen(collection(db,'ped_courses',course,'logs'),L));else off.push(listen(query(collection(db,'ped_courses',course,'logs'),where('uid','==',user.uid)),L));return()=>off.forEach(f=>f())},[course,isAdmin,grant?.enabled,user.uid]);
useEffect(()=>{I([]);if(!course||!module||!allowed(module))return;return listen(isAdmin?collection(db,'ped_courses',course,'modules',module,'items'):query(collection(db,'ped_courses',course,'modules',module,'items'),where('published','==',true)),I)},[course,module,isAdmin,grant?.enabled,JSON.stringify(grant?.modules)]);
async function run(fn){F(true);S('');try{await fn();S('Registro salvo.');N('');B('');V('')}catch(e){S(e.message)}finally{F(false)}}
const selected=available.find(c=>c.id===course);
const safeLink=v=>{try{return new URL(v).protocol==='https:'}catch{return false}};
return <section className="pedagogy"><h2>Ambiente Pedagógico</h2><p>Gestão integrada de cursos, práticas e execução docente.</p>{isAdmin&&<div className="ped-panel"><h3>Gestão Pedagógica</h3><button disabled={busy} onClick={()=>run(async()=>{for(const [i,n] of defaults.entries())await setDoc(doc(db,'ped_courses','energia-'+i),{name:n},{merge:true})})}>Cadastrar cursos padrão</button><form onSubmit={e=>{e.preventDefault();run(()=>addDoc(collection(db,'ped_courses'),{name:name.trim()}))}}><label>Novo curso<input required value={name} onChange={e=>N(e.target.value)}/></label><button disabled={busy}>Cadastrar curso</button></form></div>}
<label>Curso<select value={course} onChange={e=>{Q(e.target.value);M('');N('');B('');V('');J(null);W('1.0');O('');P(true)}}><option value="">Selecione um curso</option>{available.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
{!available.length&&!isAdmin&&<p>Nenhum curso habilitado pela coordenação.</p>}
{selected&&<><h3 className="ped-title">{selected.name}</h3>{isAdmin&&<div className="ped-panel"><h3>Permissões individuais</h3><select aria-label="Docente" value={teacher} onChange={e=>H(e.target.value)}><option value="">Selecione o docente</option>{teachers.filter(t=>t.ativo).map(t=><option key={t.id} value={t.id}>{t.nome||t.email||t.id}</option>)}</select>{teacher&&<><button disabled={busy} onClick={()=>run(()=>setDoc(doc(db,'ped_grants',teacher+'_'+course),{uid:teacher,courseId:course,courseName:selected.name,enabled:!grant?.enabled,modules:grant?.modules||[],classes:grant?.classes||[]},{merge:true}))}>{grant?.enabled?'Bloquear curso':'Habilitar curso'}</button>{modules.map(([k,t])=><label key={k}><input type="checkbox" disabled={busy||!grant?.enabled} checked={!!grant?.modules?.includes(k)} onChange={e=>{const checked=e.target.checked;run(()=>setDoc(doc(db,'ped_grants',teacher+'_'+course),{...grant,modules:checked?[...new Set([...(grant.modules||[]),k])]:grant.modules.filter(x=>x!==k)},{merge:true}))}}/>{t}</label>)}</>}</div>}
<Units key={JSON.stringify([course,user.uid,isAdmin,teacher])} course={course} admin={isAdmin} teacher={teacher} grant={grant}/><div className="ped-panel"><h3>Turmas</h3>{isAdmin&&<form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);run(()=>addDoc(collection(db,'ped_courses',course,'classes'),{name:String(f.get('turma')).trim(),docentes:[]}));e.currentTarget.reset()}}><input name="turma" placeholder="Nome da turma" required/><button disabled={busy}>Cadastrar turma</button></form>}{isAdmin&&teacher&&classes.map(c=><label key={c.id}><input type="checkbox" disabled={busy} checked={(c.docentes||[]).includes(teacher)} onChange={e=>{const checked=e.target.checked;run(()=>setDoc(doc(db,'ped_courses',course,'classes',c.id),{docentes:checked?[...new Set([...(c.docentes||[]),teacher])]:(c.docentes||[]).filter(x=>x!==teacher)},{merge:true}))}}/>Autorizar {c.name} para o docente selecionado</label>)}<select aria-label="Turma" value={turma} onChange={e=>U(e.target.value)}><option value="">Selecione a turma</option>{classes.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
<div className="ped-grid">{modules.filter(([k])=>allowed(k)).map(([k,t,d,Icon])=><button key={k} className={'ped-module '+(module===k?'selected':'')} onClick={()=>{M(k);N('');B('');V('');J(null);W('1.0');O('');P(true)}}><Icon/><span><strong>{t}</strong><small>{d}</small></span><ChevronRight/></button>)}</div>
{module&&allowed(module)&&<div className="ped-panel"><h3>{modules.find(m=>m[0]===module)?.[1]}</h3>{items.map(x=><article key={x.id}><strong>{x.title}</strong><p>Versão {x.version||'1.0'} · {x.owner||'Responsável não informado'} · {x.updatedAt?.toDate().toLocaleDateString('pt-BR')||'Sem data'} {isAdmin&&(x.published?' · Publicado':' · Bloqueado')}</p>{isAdmin&&<button type="button" onClick={()=>{J(x.id);N(x.title);B(x.body||'');V(x.url||'');W(x.version||'1.0');O(x.owner||'');P(x.published===true)}}>Editar / revisar</button>}<p style={{whiteSpace:'pre-wrap'}}>{x.body}</p>{safeLink(x.url)&&<a href={x.url} target="_blank" rel="noreferrer">Abrir material</a>}</article>)}{isAdmin&&<form onSubmit={e=>{e.preventDefault();run(async()=>{const base=collection(db,'ped_courses',course,'modules',module,'items');const data={title:name.trim(),body,url,version:version.trim(),owner:owner.trim(),published,updatedAt:serverTimestamp(),updatedBy:user.uid};if(editing){const target=doc(base,editing);await runTransaction(db,async tx=>{const previous=await tx.get(target);if(!previous.exists())throw Error('Material não encontrado');tx.set(doc(collection(target,'revisions')),{...previous.data(),archivedAt:serverTimestamp()});tx.update(target,data)})}else await addDoc(base,{...data,createdAt:serverTimestamp()});J(null);W('1.0');O('');P(true)})}}><label>Título<input required value={name} onChange={e=>N(e.target.value)}/></label><label>Conteúdo<textarea value={body} onChange={e=>B(e.target.value)}/></label><label>Link HTTPS<input type="url" value={url} onChange={e=>V(e.target.value)}/></label><label>Versão<input required value={version} onChange={e=>W(e.target.value)}/></label><label>Responsável pelo material<input required value={owner} onChange={e=>O(e.target.value)}/></label><label><input type="checkbox" checked={published} onChange={e=>P(e.target.checked)}/>Material habilitado</label><button disabled={busy||!!url&&!safeLink(url)}>{editing?'Salvar revisão':'Cadastrar material'}</button>{editing&&<button type="button" onClick={()=>{J(null);N('');B('');V('');W('1.0');O('');P(true)}}>Cancelar edição</button>}</form>}
{turma&&<form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);run(()=>addDoc(collection(db,'ped_courses',course,'logs'),{uid:user.uid,turma,module,status:String(f.get('status')),note:String(f.get('note')),createdAt:serverTimestamp()}));e.currentTarget.reset()}}><h4>Registrar execução</h4><select name="status"><option>Iniciada</option><option>Em andamento</option><option>Concluída</option></select><textarea name="note" required placeholder="Descrição da atividade ou link autorizado da evidência"/><button disabled={busy}>Registrar</button></form>}</div>}
<div className="ped-panel"><h3>{isAdmin?'Acompanhamento pedagógico':'Meus registros'}</h3>{logs.filter(l=>!turma||l.turma===turma).map(l=><article key={l.id}><strong>{l.status} · {modules.find(m=>m[0]===l.module)?.[1]}</strong><p>{l.note}</p><small>{classes.find(c=>c.id===l.turma)?.name} · {isAdmin?(teachers.find(t=>t.id===l.uid)?.nome||l.uid):''} · {l.createdAt?.toDate().toLocaleString('pt-BR')}</small></article>)}</div></>}{msg&&<p role="status">{msg}</p>}</section>}

const categories=['Caderno de práticas','Plano de trabalho','Plano de aula','Apresentações das aulas','Atividades','Instrumentos de avaliação','Ferramentas digitais','Material complementar','Evidências','Diário de execução','Outros'];
function validUrl(value){
  try {
    const url=new URL(value);
    return url.protocol==='https:' && !url.username && !url.password;
  } catch { return false }
}
function Units({course,admin,teacher,grant}){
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
    <h3>Unidades curriculares</h3>
    {admin&&<>
      <form onSubmit={create}>
        <label>Nova unidade curricular<input required name="unit" maxLength={150} placeholder="Ex. Comandos elétricos"/></label>
        <button disabled={busy}>Cadastrar UC</button>
      </form>
      <p>{!teacher?'Selecione o docente em Permissões individuais para liberar as UCs.':
        !grant?.enabled?'Habilite o curso para este docente antes de liberar as UCs.':'Marque as UCs que o docente selecionado vai ministrar.'}</p>
      {teacher&&grant?.enabled&&units.map(u=><label key={u.id}>
        <input type="checkbox" checked={!!enabled(u.id)} disabled={busy}
          onChange={e=>assign(u,e.target.checked)}/>{u.name}
      </label>)}
    </>}
    {error&&<p role="alert">{error}</p>}
    {units.length?<label>{admin?'Gerenciar materiais da UC':'Minhas unidades curriculares'}
      <select value={current?.id||''} onChange={e=>select(e.target.value)}>
        <option value="">Selecione a unidade</option>
        {units.map(u=><option key={u.id} value={u.id}>{u.name}</option>)}
      </select>
    </label>:<p>{admin?'Cadastre a primeira unidade deste curso.':'Nenhuma unidade liberada neste curso.'}</p>}
    {current&&<UnitLinks key={current.id} course={course} unit={current} admin={admin}/>}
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
    {admin&&<form key={edit?.id||'new'} onSubmit={submit}>
      <label>Categoria<select name="category" defaultValue={edit?.category}>
        {categories.map(c=><option key={c}>{c}</option>)}
      </select></label>
      <label>Título<input name="title" required maxLength={180} defaultValue={edit?.title} placeholder="Aula 01 — Introdução"/></label>
      <label>Link do material<input type="url" name="url" required defaultValue={edit?.url} placeholder="https://…"/></label>
      <label><input type="checkbox" name="published" defaultChecked={edit?.published??true}/>Disponível aos docentes autorizados</label>
      <button disabled={busy}>{edit?'Salvar alterações':'Adicionar link'}</button>
      {edit&&<button type="button" disabled={busy} onClick={()=>setEdit(null)}>Cancelar</button>}
      <p>Confira também as permissões de compartilhamento no serviço de origem.</p>
    </form>}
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
