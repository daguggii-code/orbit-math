import test from 'node:test';
import assert from 'node:assert/strict';
import { createDiagnostic, submitDiagnostic, diagnosticDone, recommendation, validDiagnostic } from '../src/diagnostic.js';
import { answerTicks, decimalText } from '../src/curriculum.js';
import { createGame, commitGame, loadGame, grantReward } from '../src/game-state.js';
import { createCurriculumMission } from '../src/curriculum.js';
import { createClassroom } from '../src/classroom.js';
import { diagnosticMarkup } from '../src/diagnostic-ui.js';
function fill(d,i=d.current) {
  const q=d.questions[i],r=d.records[i].response,n=answerTicks(q);
  if(q.area==='D')r.decimal=decimalText(n,q.p);
  else if(['mixed','both'].includes(q.format))Object.assign(r,{whole:String(Math.floor(n/q.d)),numerator:String(n%q.d),denominator:String(q.d),improperNumerator:String(n),improperDenominator:String(q.d)});
  else Object.assign(r,{numerator:String(n),denominator:String(q.d)});
}
test('four starting questions preserve exact answers, first valid submission and no ore rewards',()=>{
  for(const area of ['F','D'])for(const random of [()=>0,()=>.999]) {
    let d=createDiagnostic(area,random);assert.ok(validDiagnostic(d));
    for(let i=0;i<4;i++) {
      assert.equal(submitDiagnostic(d).result,'invalid');assert.equal(d.records[i].first,null);
      fill(d);d=submitDiagnostic(d).diagnostic;assert.ok(validDiagnostic(d));if(i<3)d.current++;
    }
    assert.ok(diagnosticDone(d));assert.equal(recommendation(d).unit,area+'-M1');
    const g={...createGame(),diagnostic:d};assert.equal(grantReward(g),false);assert.equal(g.ores,0);
    let raw=null;const storage={getItem:()=>raw,setItem:(_,v)=>raw=v};commitGame(storage,g,0);
    assert.deepEqual(loadGame(storage).diagnostic,d);
  }
});
test('incorrect first attempt, help and skipped questions recommend earliest relevant stage',()=>{
  let d=createDiagnostic('D',()=>0);
  d.records[0].response.decimal='999';d=submitDiagnostic(d).diagnostic;fill(d);d=submitDiagnostic(d).diagnostic;
  assert.equal(d.records[0].first.result,'incorrect');d.current=1;
  d.records[1].response.help=1;fill(d);d=submitDiagnostic(d).diagnostic;d.current=2;
  d.records[2].skipped=true;d.current=3;fill(d);d=submitDiagnostic(d).diagnostic;
  assert.ok(validDiagnostic(d));assert.equal(recommendation(d).unit,'D-C1');assert.equal(recommendation(d).independent,1);
  const broken=structuredClone(d);broken.records[0].first.result='correct';assert.equal(validDiagnostic(broken),false);
});
test('starting questions, teacher quiz, mission, ore and expanded base coexist across saving',()=>{
  let d=createDiagnostic('F',()=>.3);fill(d);d=submitDiagnostic(d).diagnostic;d.current=1;
  const game={...createGame(createCurriculumMission('D-S2')),ores:40,land:[{x:6,z:0}],inventory:[{id:'test-flag',type:'flag',x:7,z:0}],diagnostic:d,classroom:createClassroom({unit:'F-C1',count:5,mode:'coop',names:['우리 반']})};
  let raw=null;const storage={getItem:()=>raw,setItem:(_,v)=>raw=v};const saved=commitGame(storage,game,0);
  assert.deepEqual(loadGame(storage),saved);assert.equal(grantReward(saved),false);assert.equal(saved.ores,40);
  for(let i=1;i<4;i++){d.current=i;d.records[i].skipped=true;}
  assert.match(diagnosticMarkup(d,null,()=>''),/추천 단계 시작/);assert.match(diagnosticMarkup(d,null,()=>''),/새 시작 문제 4개/);
});
