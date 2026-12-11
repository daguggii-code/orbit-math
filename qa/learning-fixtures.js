// Deterministic learning fixtures for tests and isolated browser QA. Never writes user storage.
import { createCurriculumMission, initialResponse, modelSpec, applyModelAction, answerTicks, decimalText } from '../src/curriculum.js';

export function completedCurriculumFixture(unit,random=Math.random) {
  const m=createCurriculumMission(unit,random);
  m.questions.forEach((q,i)=>{m.responses[i]=q.kind==='model'?solveModel(q):answerResponse(q);m.responses[i].complete=true;});
  m.current=m.questions.length-1;return m;
}

export function solveModel(q,response=initialResponse(q)) {
  let r=structuredClone(response);const s=modelSpec(q);
  const act=(action,index)=>{r=applyModelAction(q,r,action,index);};
  if(q.area==='F') {
    if('capacity' in s) {
      if(s.type==='partition') act('partition',q.d);
      for(const i of [...r.selected]) if(i>=s.target) act('piece',i);
      for(let i=0;i<s.target;i++) if(!r.selected.includes(i)) act('piece',i);
    } else if(s.type==='sub-exchange') {
      act('unpack');for(let i=0;i<s.removeWhole;i++) act('remove-whole');for(let i=0;i<s.removePieces;i++) act('remove-piece');
    } else if(s.type==='unpack') {for(let i=0;i<s.startWhole;i++) act('unpack');}
    else {for(let i=0;i<Math.floor(s.startPieces/q.d);i++) act('group');}
  } else if(s.type==='decimal-build') {
    s.goal.forEach((v,i)=>{for(let j=0;j<v;j++) act('plus',i);});
  } else if(s.type==='decimal-split') act('borrow',q.p-1);
  else if(s.type==='decimal-add') s.b.forEach((_,i)=>act('apply',i));
  else if(s.type==='decimal-carry') {for(let i=q.p;i>0;i--) while(r.counts[i]>=10) act('carry',i);}
  else {
    for(let i=q.p;i>=0;i--) {
      if(r.counts[i]<s.b[i]) {
        let donor=i-1;while(donor>=0&&!r.counts[donor]) donor--;
        for(let j=donor;j<i;j++) act('borrow',j);
      }
      act('apply',i);
    }
  }
  return r;
}
export function answerResponse(q) {
  const r=initialResponse(q),n=answerTicks(q);
  if(q.area==='D') r.decimal=decimalText(n,q.p);
  else if(q.format==='both'||q.format==='mixed') {
    r.whole=String(Math.floor(n/q.d));r.numerator=String(n%q.d);r.denominator=String(q.d);
    r.improperNumerator=String(n);r.improperDenominator=String(q.d);
  } else {r.numerator=String(n);r.denominator=String(q.d);}
  return r;
}
