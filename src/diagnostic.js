import { generateCurriculumQuestion, initialResponse, validQuestion, validResponse, checkAnswer, ANSWER_FIELDS } from './curriculum.js';

export const diagnosticDone = d => !!d && d.records.every(r=>r.skipped||r.response.complete);
export function createDiagnostic(area,random=Math.random) {
  if(!['F','D'].includes(area)) throw Error('영역을 선택해 주세요.');
  const sources=[area+'-C1',area+'-C2',area+(random()<.5?'-A1':'-S1'),area+(random()<.5?'-A2':'-S2')];
  const questions=sources.map((u,i)=>generateCurriculumQuestion(u,'number',i,random));
  return {version:1,area,current:0,questions,records:questions.map(q=>({response:initialResponse(q),first:null,skipped:false}))};
}
export function submitDiagnostic(d) {
  const next=structuredClone(d),record=next.records[next.current];
  if(record.skipped||record.response.complete) return {diagnostic:next,result:'correct'};
  const result=checkAnswer(next.questions[next.current],record.response);
  if(result!=='invalid') {
    record.first ||= {result,help:record.response.help,answer:Object.fromEntries([...ANSWER_FIELDS,'answerMode'].map(k=>[k,record.response[k]]))};
    if(result==='correct') record.response.complete=true;else record.response.attempts++;
  }
  return {diagnostic:next,result};
}
export function recommendation(d) {
  if(!diagnosticDone(d)) return null;
  const independent=r=>!r.skipped&&r.first?.result==='correct'&&r.first.help===0;
  const index=d.records.findIndex(r=>!independent(r));
  return {unit:index<0?d.area+'-M1':d.questions[index].unit,independent:d.records.filter(independent).length,
    statuses:d.records.map(r=>r.skipped?'다음에 도전':independent(r)?'혼자 처음에 해결':r.response.help?'도움과 함께 해결':'다시 생각해 해결')};
}
export function validDiagnostic(d) {
  if(!d||d.version!==1||!['F','D'].includes(d.area)||!Number.isInteger(d.current)||d.current<0||d.current>3||!Array.isArray(d.questions)||d.questions.length!==4||!Array.isArray(d.records)||d.records.length!==4) return false;
  const expected=[['C1'],['C2'],['A1','S1'],['A2','S2']];
  return d.questions.every((q,i)=> {
    const r=d.records[i];
    if(!validQuestion(q)||q.area!==d.area||q.kind!=='number'||!expected[i].includes(q.unit.slice(2))||!r||typeof r.skipped!=='boolean'||!validResponse(q,r.response)) return false;
    if(r.skipped&&r.response.complete) return false;
    if(i<d.current&&!r.skipped&&!r.response.complete||i>d.current&&(r.skipped||r.response.complete||r.first!==null)) return false;
    if(r.first!==null) {
      const f=r.first;if(!f||!['correct','incorrect','format'].includes(f.result)||![0,1,2].includes(f.help)||!f.answer) return false;
      const answer={...initialResponse(q),...f.answer};
      if(!validResponse(q,answer)||checkAnswer(q,answer)!==f.result) return false;
    }
    return !r.response.complete||r.first!==null;
  });
}
