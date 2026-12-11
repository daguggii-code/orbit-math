import test from 'node:test';
import assert from 'node:assert/strict';
import { UNITS, createCurriculumMission, checkAnswer, checkCurriculumModel } from '../src/curriculum.js';
import { createPractice, practiceDone, validPractice } from '../src/practice.js';
import { practiceEntry, practiceMarkup } from '../src/practice-ui.js';
import { createGame, grantReward, commitGame, loadGame, isValidGame } from '../src/game-state.js';
import { solveModel, answerResponse, completedCurriculumFixture } from '../qa/learning-fixtures.js';

let seed=0xa55a;
const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32;};
const completeMission=(unit,rand=random)=>completedCurriculumFixture(unit,rand);
const key=q=>JSON.stringify([q.unit,q.kind,q.a,q.b,q.d,q.p,q.op,q.format,q.activity]);
const storage=()=>{const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};};

test('all sixteen units offer three solvable optional questions with fresh values except fixed unit exchanges',()=>{
  for(const u of UNITS)for(let sample=0;sample<10;sample++) {
    const m=completeMission(u.id);m.responses[sample%m.responses.length].help=sample%3;
    const before=structuredClone(m),p=createPractice(m,random),original=new Set(m.questions.map(key)),seen=new Set();
    assert.deepEqual(m,before);assert.equal(p.questions.length,3);assert.ok(validPractice(p,m));
    p.questions.forEach((q,i)=>{
      assert.ok(!original.has(key(q))||q.activity==='decimal-split');assert.ok(!seen.has(key(q)));seen.add(key(q));
      const r=q.kind==='model'?solveModel(q):answerResponse(q);
      if(q.area==='F'&&q.kind==='number')for(const field of ['numerator','denominator','improperNumerator','improperDenominator'])if(r[field]!=='')r[field]=String(Number(r[field])*2);
      assert.ok(q.kind==='model'?checkCurriculumModel(q,r):checkAnswer(q,r)==='correct');
      r.complete=true;p.responses[i]=r;p.current=i;assert.ok(validPractice(p,m));
    });
    assert.ok(practiceDone(p));
  }
});
test('helped and retried problem types are selected first, and deterministic random boundaries have bounded fallbacks',()=>{
  const m=completeMission('D-R1');m.responses[4].help=2;m.responses[1].help=1;m.responses[0].attempts=2;
  assert.deepEqual(createPractice(m).sourceIndices,[4,1,0]);
  for(const u of UNITS)for(const rand of [()=>0,()=>.999999]) {
    const parent=completeMission(u.id,rand),p=createPractice(parent,rand);assert.ok(validPractice(p,parent));
  }
});
test('practice preserves original completion, ore, base and exact answers across reload with no extra reward',()=>{
  const store=storage(),m=completeMission('F-A2'),g={...createGame(m),ores:200,land:[{x:6,z:0}],inventory:[{id:'fixture-robot',type:'robot',x:7,z:0}]};
  grantReward(g);let saved=commitGame(store,g,0),p=createPractice(saved.mission);p.responses[0].help=2;
  const original=structuredClone(saved.mission),balance=saved.ores;
  saved=commitGame(store,{...saved,practice:p},saved.revision);
  saved=loadGame(store);assert.deepEqual(saved.practice,p);assert.deepEqual(saved.mission,original);assert.equal(saved.ores,balance);
  saved.practice.questions.forEach((q,i)=>{saved.practice.current=i;saved.practice.responses[i]=q.kind==='model'?solveModel(q):answerResponse(q);saved.practice.responses[i].complete=true;});
  assert.equal(grantReward(saved),false);saved=commitGame(store,saved,saved.revision);
  const reloaded=loadGame(store);assert.equal(reloaded.ores,balance);assert.deepEqual(reloaded.mission,original);assert.deepEqual(reloaded.inventory,g.inventory);assert.deepEqual(reloaded.land,g.land);assert.ok(practiceDone(reloaded.practice));
  assert.equal(grantReward(reloaded),false);
});
test('failed practice save leaves the awarded original untouched and can be retried atomically',()=>{
  const store=storage(),g=createGame(completeMission('D-S2'));grantReward(g);const saved=commitGame(store,g,0),candidate={...saved,practice:createPractice(saved.mission)};
  assert.throws(()=>commitGame({getItem:store.getItem,setItem(){throw Error('quota');}},candidate,saved.revision),/quota/);
  assert.deepEqual(loadGame(store),saved);const next=commitGame(store,candidate,saved.revision);assert.equal(next.ores,30);assert.ok(next.practice);
});
test('practice cannot replace a mission, attach to unfinished or different missions, or accept malformed progress',()=>{
  assert.throws(()=>createPractice(createCurriculumMission('F-C1')),/완료/);
  const m=completeMission('F-C1'),p=createPractice(m),g={...createGame(m),practice:p};assert.ok(isValidGame(g));
  for(const mutate of [x=>x.parentId='other',x=>x.sourceIndices[1]=x.sourceIndices[0],x=>x.current=2,x=>x.questions[0]=structuredClone(m.questions[0]),x=>x.responses[0].complete=true]) {
    const broken=structuredClone(p);mutate(broken);assert.equal(validPractice(broken,m),false);
  }
  assert.equal(isValidGame({...g,mission:createCurriculumMission('D-C1')}),false);
  assert.ok(isValidGame({...g,practice:null,mission:createCurriculumMission('D-C1')}));
});
test('practice UI makes the optional no-reward contract clear and supports resuming',()=>{
  const m=completeMission('F-C2'),p=createPractice(m);
  assert.match(practiceEntry(m,null),/추가 3문제 연습하기/);assert.match(practiceEntry(m,p),/이어 하기/);
  const page=practiceMarkup(p,null,()=> '');assert.match(page,/원래 미션 결과/);assert.match(page,/추가 연습에는 광석을 지급하지 않아요/);assert.match(page,/1 <span>\/ 3/);
  p.questions.forEach((q,i)=>{p.responses[i]=q.kind==='model'?solveModel(q):answerResponse(q);p.responses[i].complete=true;});p.current=2;
  assert.match(practiceMarkup(p,null,()=>''),/추가 연습도 마쳤어요/);assert.doesNotMatch(practiceMarkup(p,null,()=>''),/광석 \+/);
});
