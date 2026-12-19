import test from 'node:test';
import assert from 'node:assert/strict';
import {dateWindow,aggregatePublic,aggregateTeachers,csvCell} from '../src/analyticsMetrics.js';
const w=dateWindow(2,new Date('2026-12-20T01:00:00Z'));
const at=new Date('2026-12-19T17:00:00Z');
const event=(type,section,visitor='a',toolId='t')=>({type,section,visitor,session:'s'+visitor,toolId,toolName:'Material',createdAt:at});
test('datas em Rio Branco e limites do período',()=>{assert.deepEqual(w.keys,['2026-12-18','2026-12-19']);assert.equal(w.start.toISOString(),'2026-12-18T05:00:00.000Z');assert.equal(w.end.toISOString(),'2026-12-20T05:00:00.000Z');});
test('separa downloads antigos do ranking, elimina duplicidade de visitantes e sessões',()=>{
 const result=aggregatePublic([event('page','Início'),event('tool','Downloads'),event('tool','Downloads'),event('tool','Ferramentas'),event('tool','Simuladores','b'),{...event('tool','Downloads'),createdAt:w.end}],{t:{name:'Ferramenta',area:'Energia'}},w);
 assert.equal(result.visitors,2);assert.equal(result.sessions,2);assert.equal(result.pages,1);assert.equal(result.tools,2);assert.equal(result.downloads,2);assert.equal(result.toolRanking[0].clicks,2);assert.equal(result.toolRanking[0].visitors,2);assert.equal(result.downloadRanking[0].visitors,1);assert.equal(result.daily[0].pages,0);assert.equal(result.daily[1].downloads,2);
});
test('docentes identificados, sem acesso, inativos e últimos acessos',()=>{
 const profiles=[{id:'a',nome:'Ana',ativo:true},{id:'b',nome:'Bia',ativo:true},{id:'c',nome:'Caio',ativo:false}];
 const items=[{uid:'a',session:'x',section:'Início',createdAt:at},{uid:'a',session:'x',section:'Agenda',createdAt:new Date(at.getTime()+60000)},{uid:'c',session:'z',section:'Início',createdAt:at},{uid:'b',session:'x',section:'Agenda',createdAt:w.end}];
 const r=aggregateTeachers(items,profiles,w);assert.equal(r.accessed,2);assert.equal(r.activeAccessed,1);assert.equal(r.active,2);assert.equal(r.sessions,2);assert.equal(r.rows[0].lastSection,'Agenda');assert.equal(r.rows.find(x=>x.id==='b').visits,0);
});
test('CSV protege campos textuais de fórmulas',()=>{assert.equal(csvCell('=1+1'),"\"'=1+1\"");assert.equal(csvCell('A;B'),'"A;B"');});
