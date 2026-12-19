const zone = 'America/Rio_Branco';
const formatter = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' });
export const dayKey = date => {
  const parts = Object.fromEntries(formatter.formatToParts(date).map(p => [p.type,p.value]));
  return parts.year+'-'+parts.month+'-'+parts.day;
};
export function dateWindow(days, now = new Date()) {
  const date = new Date(dayKey(now)+'T12:00:00-05:00');
  const keys = Array.from({length: days}, (_,i) => dayKey(new Date(date.getTime()-(days-1-i)*86400000)));
  return {keys,start:new Date(keys[0]+'T00:00:00-05:00'),end:new Date(new Date(keys.at(-1)+'T00:00:00-05:00').getTime()+86400000)};
}
export function millis(value) {
  if(value instanceof Date) return value.getTime();
  if(typeof value?.toMillis === 'function') return value.toMillis();
  return NaN;
}
export const isDownload = e => (e.type==='tool'||e.type==='download') && e.section==='Downloads';
const distinct = (rows,key) => new Set(rows.map(r=>r[key]).filter(v=>typeof v==='string'&&v)).size;
const sorted = (map) => [...map.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'pt-BR'));
const inc = (map,k) => map.set(k,(map.get(k)||0)+1);
const rank = (rows,catalog) => {
  const map=new Map();
  for(const e of rows) {
    const id=e.toolId||e.toolName||'sem-identificacao';
    const item=Object.hasOwn(catalog,id)?catalog[id]:null;
    const entry=map.get(id)||{id,name:item?.name||e.toolName||'Sem nome',area:item?.area||'Sem classificação',clicks:0,visitors:new Set(),last:0};
    entry.clicks++;
    if(e.visitor)entry.visitors.add(e.visitor);
    entry.last=Math.max(entry.last,millis(e.createdAt)||0);
    map.set(id,entry);
  }
  return [...map.values()].map(r=>({...r,visitors:r.visitors.size})).sort((a,b)=>b.clicks-a.clicks||a.name.localeCompare(b.name,'pt-BR'));
};
export function aggregatePublic(events,catalog,window) {
  const valid=events.filter(e=>{const t=millis(e.createdAt);return t>=window.start.getTime()&&t<window.end.getTime()&&(e.type==='page'||e.type==='tool'||isDownload(e));});
  const pages=valid.filter(e=>e.type==='page');
  const downloads=valid.filter(isDownload);
  const tools=valid.filter(e=>e.type==='tool'&&!isDownload(e));
  const sections=new Map();
  const areas=new Map();
  const daily=new Map(window.keys.map(d=>[d,{date:d,visitors:new Set(),pages:0,tools:0,downloads:0}]));
  for(const e of valid) {
    const d=daily.get(dayKey(new Date(millis(e.createdAt))));
    if(!d)continue;
    if(e.visitor)d.visitors.add(e.visitor);
    if(e.type==='page'){d.pages++;inc(sections,e.section||'Sem seção');}
    else if(isDownload(e))d.downloads++;
    else {d.tools++;inc(areas,(Object.hasOwn(catalog,e.toolId)?catalog[e.toolId]?.area:null)||'Sem classificação');}
  }
  return {visitors:distinct(valid,'visitor'),sessions:distinct(valid,'session'),pages:pages.length,tools:tools.length,downloads:downloads.length,toolRanking:rank(tools,catalog),downloadRanking:rank(downloads,catalog),sections:sorted(sections),areas:sorted(areas),daily:[...daily.values()].map(d=>({...d,visitors:d.visitors.size}))};
}
export function aggregateTeachers(events,profiles,window) {
  const roster=new Map();
  for(const p of profiles)roster.set(p.id,{id:p.id,name:p.nome||p.name||p.email||'Docente sem nome',active:p.ativo===true,visits:0,sessions:new Set(),days:new Set(),sections:new Map(),last:null,lastSection:''});
  for(const e of events){
    const t=millis(e.createdAt);
    if(!e.uid||t<window.start.getTime()||t>=window.end.getTime()||!Number.isFinite(t))continue;
    const row=roster.get(e.uid)||{id:e.uid,name:'Cadastro docente não localizado',active:null,visits:0,sessions:new Set(),days:new Set(),sections:new Map(),last:null,lastSection:''};
    row.visits++;
    if(e.session)row.sessions.add(e.session);
    row.days.add(dayKey(new Date(t)));
    inc(row.sections,e.section||'Sem seção');
    if(row.last===null||t>row.last){row.last=t;row.lastSection=e.section||'Sem seção';}
    roster.set(e.uid,row);
  }
  const rows=[...roster.values()].map(r=>({...r,sessions:r.sessions.size,days:r.days.size,topSection:sorted(r.sections)[0]?.[0]||'—'})).sort((a,b)=>(b.last??-1)-(a.last??-1)||a.name.localeCompare(b.name,'pt-BR'));
  return {rows,accessed:rows.filter(r=>r.visits>0).length,active:rows.filter(r=>r.active===true).length,activeAccessed:rows.filter(r=>r.active===true&&r.visits>0).length,visits:rows.reduce((s,r)=>s+r.visits,0),sessions:rows.reduce((s,r)=>s+r.sessions,0)};
}
export const csvCell = value => {
  let s=String(value??'');
  // Impede que nomes e títulos cadastrados sejam interpretados como fórmulas.
  if(/^[\s\uFEFF]*[=+\-@\t\r\n]/.test(s))s="'"+s;
  return '"'+s.replace(/"/g,'""')+'"';
};
export const csvRows=rows=>'\uFEFF'+rows.map(r=>r.map(csvCell).join(';')).join('\r\n');
