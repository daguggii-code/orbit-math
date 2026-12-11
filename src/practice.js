import { isCurriculumMission, generateCurriculumQuestion, initialResponse, validQuestion, validResponse } from './curriculum.js';

export const PRACTICE_COUNT=3;
export const practiceDone = p => !!p&&p.responses.every(r=>r.complete);
const questionKey=q=>JSON.stringify([q.unit,q.kind,q.a,q.b,q.d,q.p,q.op,q.format,q.activity]);

function templateIndex(source) {
  const candidates=Array.from({length:6},(_,index)=>({index,q:generateCurriculumQuestion(source.unit,source.kind,index,()=>.5)}));
  return (candidates.find(({q})=>q.activity===source.activity&&q.format===source.format&&q.p===source.p)
    ||candidates.find(({q})=>q.activity===source.activity&&q.p===source.p)||candidates[0]).index;
}

export function createPractice(mission,random=Math.random) {
  if(!isCurriculumMission(mission)||!mission.responses.every(r=>r.complete))throw Error('미션을 완료한 뒤 추가 연습을 시작해 주세요.');
  const indices=mission.questions.map((_,i)=>i);
  const priority=indices.filter(i=>mission.responses[i].help>0||mission.responses[i].attempts>0)
    .sort((a,b)=>mission.responses[b].help-mission.responses[a].help||mission.responses[b].attempts-mission.responses[a].attempts||a-b);
  const model=indices.find(i=>mission.questions[i].kind==='model');
  const numeric=indices.filter(i=>mission.questions[i].kind==='number');
  const sourceIndices=[...new Set([...priority,model,...numeric,...indices])].slice(0,PRACTICE_COUNT);
  const original=new Set(mission.questions.map(questionKey)),seen=new Set();
  const questions=sourceIndices.map(sourceIndex=>{
    const source=mission.questions[sourceIndex],index=templateIndex(source);
    for(let attempt=0;attempt<1040;attempt++) {
      let step=0;
      const nextRandom=attempt<40?random:()=>((attempt*73+(step++)*137)%997)/997;
      const q=generateCurriculumQuestion(source.unit,source.kind,index,nextRandom),key=questionKey(q);
      // A unit exchange (e.g. one tenth into ten hundredths) has fixed values by definition.
      if(!seen.has(key)&&(!original.has(key)||q.activity==='decimal-split')){seen.add(key);return q;}
    }
    throw Error('새 연습 문제를 만들지 못했어요. 다시 시도해 주세요.');
  });
  return {version:1,id:crypto.randomUUID(),parentId:mission.id,unit:mission.unit,current:0,sourceIndices,questions,responses:questions.map(initialResponse)};
}

export function validPractice(p,mission) {
  if(!p||p.version!==1||typeof p.id!=='string'||!p.id||p.id.length>80||!isCurriculumMission(mission)||!mission.responses.every(r=>r.complete)||p.parentId!==mission.id||p.unit!==mission.unit)return false;
  if(!Number.isInteger(p.current)||p.current<0||p.current>=PRACTICE_COUNT||!Array.isArray(p.questions)||p.questions.length!==PRACTICE_COUNT||!Array.isArray(p.responses)||p.responses.length!==PRACTICE_COUNT)return false;
  if(!Array.isArray(p.sourceIndices)||p.sourceIndices.length!==PRACTICE_COUNT||new Set(p.sourceIndices).size!==PRACTICE_COUNT||!p.sourceIndices.every(i=>Number.isInteger(i)&&i>=0&&i<mission.questions.length))return false;
  const original=new Set(mission.questions.map(questionKey)),seen=new Set();
  return p.questions.every((q,i)=>{
    const source=mission.questions[p.sourceIndices[i]],r=p.responses[i],key=questionKey(q);
    if(!validQuestion(q)||q.unit!==source.unit||q.kind!==source.kind||q.pool!==undefined||seen.has(key)||(original.has(key)&&q.activity!=='decimal-split')||!validResponse(q,r))return false;
    seen.add(key);
    return (i>=p.current||r.complete)&&(i<=p.current||!r.complete);
  });
}
