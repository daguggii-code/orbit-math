import { UNITS, unitOf, generateCurriculumQuestion, validQuestion } from './curriculum.js';

export const escapeHTML = text => String(text).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function createClassroom({unit,count,mode,names,duration=0},random=Math.random) {
  if(!unitOf(unit)||!Number.isInteger(count)||count<1||count>30||!['coop','teams'].includes(mode)||!Array.isArray(names)||names.length<(mode==='coop'?1:2)||names.length>(mode==='coop'?1:8)||!names.every(n=>typeof n==='string'&&n.trim().length>0&&n.length<=20)||![0,30,60,120].includes(duration))throw Error('단원·문제 수(1~30)·팀 이름·시간을 확인해 주세요.');
  const pool=unit.endsWith('R1')?UNITS.filter(u=>u.area===unit[0]&&u.count===6).map(u=>u.id):[unit];
  const questions=[],seen=new Set();
  for(let i=0;i<count;i++) {
    let q,key,attempt=0;
    do {q=generateCurriculumQuestion(pool[i%pool.length],'number',i,random);key=JSON.stringify(q);}while(seen.has(key)&&++attempt<200);
    seen.add(key);questions.push(q);
  }
  return {version:1,unit,mode,names:names.map(n=>n.trim()),current:0,finished:false,questions,records:questions.map(()=>({revealed:false,correct:names.map(()=>false)})),adjustments:names.map(()=>0),timer:{duration,remaining:duration,deadline:null}};
}
export const classroomScores = c => c.names.map((_,i)=>c.records.reduce((n,r)=>n+Number(r.correct[i]),0)+c.adjustments[i]);
export function timerRemaining(c,now=Date.now()) {return c.timer.deadline===null?c.timer.remaining:Math.max(0,Math.ceil((c.timer.deadline-now)/1000));}
export function classroomAction(c,action,index,now=Date.now()) {
  const next=structuredClone(c),r=next.records[next.current];
  if(action==='reveal') {r.revealed=true;next.timer.remaining=timerRemaining(next,now);next.timer.deadline=null;}
  if(action==='mark'&&r.revealed&&Number.isInteger(index)&&index>=0&&index<next.names.length) {
    r.correct[index]=!r.correct[index];
    const earned=next.records.filter(record=>record.correct[index]).length;
    next.adjustments[index]=Math.max(next.adjustments[index],-earned)||0;
  }
  if(['score-plus','score-minus'].includes(action)&&Number.isInteger(index)&&index>=0&&index<next.names.length) {
    const delta=action==='score-plus'?1:-1;
    if(classroomScores(next)[index]+delta>=0&&Math.abs(next.adjustments[index]+delta)<=999)next.adjustments[index]+=delta;
  }
  if(action==='next'&&r.revealed) {
    if(next.current===next.questions.length-1)next.finished=true;else next.current++;
    next.timer.remaining=next.timer.duration;next.timer.deadline=null;
  }
  if(action==='previous'&&next.current>0){next.finished=false;next.current--;next.timer.remaining=next.timer.duration;next.timer.deadline=null;}
  if(action==='review'){next.finished=false;next.timer.deadline=null;}
  if(action==='timer'&&!r.revealed&&next.timer.duration>0) {
    if(next.timer.deadline!==null){next.timer.remaining=timerRemaining(next,now);next.timer.deadline=null;}
    else if(next.timer.remaining>0)next.timer.deadline=now+next.timer.remaining*1000;
  }
  if(action==='timer-reset'){next.timer.remaining=next.timer.duration;next.timer.deadline=null;}
  return next;
}
export function validClassroom(c) {
  if(!c||c.version!==1||!unitOf(c.unit)||!['coop','teams'].includes(c.mode)||!Array.isArray(c.names)||c.names.length<(c.mode==='coop'?1:2)||c.names.length>(c.mode==='coop'?1:8)||!c.names.every(n=>typeof n==='string'&&n.trim()&&n.length<=20)||!Array.isArray(c.questions)||c.questions.length<1||c.questions.length>30||!Number.isInteger(c.current)||c.current<0||c.current>=c.questions.length||typeof c.finished!=='boolean')return false;
  if(!c.questions.every(q=>validQuestion(q)&&q.area===c.unit[0]&&q.kind==='number'&&(c.unit.endsWith('R1')||(q.pool||q.unit)===c.unit)))return false;
  if(!Array.isArray(c.records)||c.records.length!==c.questions.length||!c.records.every((r,i)=>r&&typeof r.revealed==='boolean'&&Array.isArray(r.correct)&&r.correct.length===c.names.length&&r.correct.every(v=>typeof v==='boolean'&&(!v||r.revealed))&&(i>=c.current||r.revealed)))return false;
  if(c.finished&&(c.current!==c.questions.length-1||!c.records.every(r=>r.revealed)))return false;
  if(!Array.isArray(c.adjustments)||c.adjustments.length!==c.names.length||!c.adjustments.every(n=>Number.isInteger(n)&&Math.abs(n)<=999)||classroomScores(c).some(n=>n<0))return false;
  const t=c.timer;return !!t&&[0,30,60,120].includes(t.duration)&&Number.isInteger(t.remaining)&&t.remaining>=0&&t.remaining<=t.duration&&(t.deadline===null||Number.isSafeInteger(t.deadline)&&t.deadline>=0&&t.duration>0);
}
