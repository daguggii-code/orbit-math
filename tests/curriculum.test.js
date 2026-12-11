import { solveModel, answerResponse } from '../qa/learning-fixtures.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { UNITS, createCurriculumMission, generateCurriculumQuestion, validQuestion, modelSpec, initialResponse, applyModelAction, checkCurriculumModel, checkAnswer, answerTicks, decimalText, decimalMilli, isCurriculumMission, upgradeMission } from '../src/curriculum.js';
import { createMission, isValidMission } from '../src/engine.js';
import { createGame, commitGame, loadGame, grantReward } from '../src/game-state.js';
import { renderLesson, lessonCopy } from '../src/learning-ui.js';

let randomSeed=0x5a17;
function seededRandom() {randomSeed=(Math.imul(randomSeed,1664525)+1013904223)>>>0;return randomSeed/2**32;}

test('every stage generates valid, accurately solvable problems and fully completable missions',()=>{
  for(const unit of UNITS) for(let sample=0;sample<30;sample++) {
    const m=createCurriculumMission(unit.id,seededRandom);
    assert.ok(isCurriculumMission(m),`initial ${unit.id}`);
    m.questions.forEach((q,i)=>{
      assert.ok(validQuestion(q),JSON.stringify(q));
      const r=q.kind==='model'?solveModel(q):answerResponse(q);
      assert.ok(q.kind==='model'?checkCurriculumModel(q,r):checkAnswer(q,r)==='correct',JSON.stringify({q,r}));
      r.complete=true;m.current=i;m.responses[i]=r;
      assert.ok(isValidMission(m),`completed ${unit.id} #${i+1}`);
    });
  }
});
test('random challenges contain all seven stages, exactly ten questions and five models',()=>{
  for(const area of ['F','D']) for(let i=0;i<40;i++) {
    const m=createCurriculumMission(area+'-R1',seededRandom);
    assert.equal(m.questions.length,10);assert.equal(m.questions.filter(q=>q.kind==='model').length,5);
    for(const unit of UNITS.filter(u=>u.area===area&&u.count===6)) assert.ok(m.questions.some(q=>(q.pool||q.unit)===unit.id));
    assert.equal(new Set(m.questions.map(q=>JSON.stringify([q.unit,q.a,q.b,q.d,q.p,q.op,q.format,q.activity,q.kind]))).size,10);
  }
});
test('fraction answers accept unreduced and equivalent values while enforcing the requested expression',()=>{
  const q={unit:'F-C2',area:'F',a:6,b:0,d:4,op:'read',format:'both',kind:'number',activity:'group'};
  const r=answerResponse(q);assert.equal(checkAnswer(q,r),'correct');
  r.numerator='1';r.denominator='2';assert.equal(checkAnswer(q,r),'correct');
  r.improperNumerator='12';r.improperDenominator='8';assert.equal(checkAnswer(q,r),'correct');
  r.whole='0';r.numerator='6';r.denominator='4';assert.equal(checkAnswer(q,r),'format');
  r.whole='1';r.numerator='3';r.denominator='4';assert.equal(checkAnswer(q,r),'incorrect');
  r.denominator='0';assert.equal(checkAnswer(q,r),'invalid');
});
test('a wrong value in either expression is not reported as only a format correction',()=>{
  const q={area:'F',a:6,b:0,d:4,op:'read',format:'both'};
  const r={improperNumerator:'7',improperDenominator:'4',whole:'0',numerator:'6',denominator:'4'};
  assert.equal(checkAnswer(q,r),'incorrect');
});
test('decimal models support carrying and borrowing through zero, including reset and resume',()=>{
  for(const q of [
    {unit:'D-A2',area:'D',kind:'model',a:999,b:1,p:3,op:'+',format:'decimal',activity:'decimal-carry'},
    {unit:'D-S2',area:'D',kind:'model',a:1000,b:1,p:3,op:'-',format:'decimal',activity:'decimal-borrow'}
  ]) {
    assert.ok(validQuestion(q));
    const solved=solveModel(q);assert.ok(checkCurriculumModel(q,solved));assert.equal(solved.exchanges,3);
    solved.help=2;solved.attempts=1;
    const resumed=JSON.parse(JSON.stringify(solved));assert.ok(checkCurriculumModel(q,resumed));
    const reset=applyModelAction(q,resumed,'reset');assert.deepEqual(reset.counts,initialResponse(q).counts);assert.equal(reset.help,2);assert.equal(reset.attempts,1);
    assert.match(lessonCopy(q).solution,/0\.001/);
  }
});
test('boundary random sources also generate complete valid missions without duplicate questions',()=>{
  for(const value of [0,.999999]) for(const unit of UNITS) assert.ok(isCurriculumMission(createCurriculumMission(unit.id,()=>value)),unit.id);
});
test('all stages render appropriate answer controls, matching model counts and unique field ids',()=>{
  for(const unit of UNITS) {
    const m=createCurriculumMission(unit.id,seededRandom);
    m.questions.forEach((q,i)=>{
      m.current=i;const html=renderLesson(m,null,()=>'<svg></svg>');
      assert.ok(html.includes(`/ ${m.questions.length}</span>`));
      assert.ok(html.includes(lessonCopy(q).title));assert.ok(!html.includes('undefined'));
      const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(match=>match[1]);assert.equal(new Set(ids).size,ids.length);
      if(q.kind==='number') {
        for(const name of q.area==='D'?['decimal']:q.format==='both'?['whole','numerator','denominator','improperNumerator','improperDenominator']:q.format==='mixed'?['whole','numerator','denominator']:['numerator','denominator']) assert.ok(html.includes(`name="${name}"`));
      } else if(q.area==='D') assert.equal((html.match(/class="place-column"/g)||[]).length,q.p+1);
    });
  }
});
test('decimal mixed practice deliberately includes different operand precisions',()=>{
  for(let i=0;i<30;i++) {
    const q=generateCurriculumQuestion('D-M1','number',2,seededRandom);
    assert.ok(validQuestion(q));assert.equal(q.p,3);
    assert.equal(q.a%10,0);assert.notEqual(q.b%10,0);
    assert.equal(checkAnswer(q,answerResponse(q)),'correct');
  }
});
test('decimal input is exact, accepts equivalent trailing zeros and rejects rounding',()=>{
  for(const s of ['0.3','.3','0.30','0.300','0.3000']) assert.equal(decimalMilli(s),300);
  for(const s of ['0.3001','-0.3','1.2.3','','.']) assert.equal(decimalMilli(s),null);
  const q={area:'D',op:'+',a:1,b:2,p:1};assert.equal(checkAnswer(q,{decimal:'0.3'}),'correct');
  assert.equal(checkAnswer({...q,op:'-',a:1000,b:1,p:3},{decimal:'0.999'}),'correct');
});
test('partitioning requires the correct equal division, not just the right selected count',()=>{
  const q={unit:'F-C1',area:'F',kind:'model',d:6,a:2,b:0,op:'read',format:'fraction',activity:'partition'};
  let r=applyModelAction(q,initialResponse(q),'partition',3);
  r=applyModelAction(q,r,'piece',0);r=applyModelAction(q,r,'piece',1);
  assert.equal(checkCurriculumModel(q,r),false);
  assert.equal(checkCurriculumModel(q,solveModel(q)),true);
});
test('zero result and whole-number result support integer and equivalent fraction input',()=>{
  for(const n of [0,4]) {
    const q={area:'F',op:'read',a:n,b:0,d:4,format:'free'};
    assert.equal(checkAnswer(q,{numerator:String(n*2),denominator:'8',answerMode:'fraction'}),'correct');
    assert.equal(checkAnswer(q,{whole:String(n/4),answerMode:'integer'}),'correct');
  }
});
test('legacy questions and answers upgrade without regenerating numbers or losing progress',()=>{
  const old=createMission();old.responses[0].selected=[0];old.responses[0].help=2;
  const upgraded=upgradeMission(old);
  assert.equal(upgraded.id,old.id);assert.equal(upgraded.questions[0].a,old.questions[0].a);
  assert.deepEqual(upgraded.responses[0].selected,[0]);assert.equal(upgraded.responses[0].help,2);
  assert.ok(isValidMission(upgraded));assert.equal(old.version,1);
});
test('all new mission types restore exact model and answer state, preserve the base and award only once',()=>{
  const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
  let g=createGame();
  for(const unit of UNITS) {
    g.mission=createCurriculumMission(unit.id);
    g.mission.questions.forEach((q,i)=>{g.mission.responses[i]=q.kind==='model'?solveModel(q):answerResponse(q);g.mission.responses[i].help=2;g.mission.responses[i].complete=true;g.mission.current=i;});
    assert.equal(grantReward(g),true);g=commitGame(storage,g,g.revision);
    assert.deepEqual(loadGame(storage),g);assert.equal(grantReward(g),false);
  }
  assert.equal(g.ores,16*30);
});
