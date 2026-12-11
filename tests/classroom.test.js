import test from 'node:test';
import assert from 'node:assert/strict';
import { UNITS } from '../src/curriculum.js';
import { createClassroom, classroomAction, classroomScores, timerRemaining, validClassroom } from '../src/classroom.js';
import { classroomMarkup, classroomSetup } from '../src/classroom-ui.js';
import { createGame, commitGame, loadGame, grantReward } from '../src/game-state.js';
const config={unit:'F-A2',count:5,mode:'teams',names:['태양','달'],duration:30};
test('teacher must reveal before scoring or advancing; each question records one point per team',()=>{
  let c=createClassroom(config,()=>.3);assert.ok(validClassroom(c));
  c=classroomAction(c,'mark',0);assert.deepEqual(classroomScores(c),[0,0]);
  c=classroomAction(c,'next');assert.equal(c.current,0);
  c=classroomAction(c,'reveal');c=classroomAction(c,'mark',0);assert.deepEqual(classroomScores(c),[1,0]);
  c=classroomAction(c,'mark',0);assert.deepEqual(classroomScores(c),[0,0]);
  c=classroomAction(c,'mark',0);c=classroomAction(c,'score-plus',1);assert.deepEqual(classroomScores(c),[1,1]);
  c=classroomAction(c,'next');c=classroomAction(c,'previous');assert.equal(c.records[0].correct[0],true);assert.deepEqual(classroomScores(c),[1,1]);assert.ok(validClassroom(c));
});
test('timer pauses, restores wall-clock deadline, expires without revealing or advancing',()=>{
  let c=createClassroom(config);c=classroomAction(c,'timer',null,1000);assert.equal(timerRemaining(c,11000),20);
  c=classroomAction(c,'timer',null,11000);assert.equal(timerRemaining(c,99999),20);
  c=classroomAction(c,'timer',null,20000);assert.equal(timerRemaining(c,99999),0);
  assert.equal(c.current,0);assert.equal(c.records[0].revealed,false);
  assert.ok(validClassroom(c));c=classroomAction(c,'reveal',null,99999);assert.equal(c.timer.deadline,null);
});
test('a correct mark can always be undone after a manual deduction while keeping zero as the score floor',()=>{
  let c=createClassroom(config);c=classroomAction(c,'reveal');c=classroomAction(c,'mark',0);c=classroomAction(c,'score-minus',0);
  assert.equal(classroomScores(c)[0],0);assert.equal(c.adjustments[0],-1);
  c=classroomAction(c,'mark',0);assert.equal(c.records[0].correct[0],false);assert.equal(classroomScores(c)[0],0);assert.equal(c.adjustments[0],0);assert.ok(validClassroom(c));
});
test('all sixteen units support teacher quizzes, completion, ties and saved state with no ore reward',()=>{
  for(const unit of UNITS) {
    let c=createClassroom({...config,unit:unit.id,count:15});assert.ok(validClassroom(c));
    assert.ok(!classroomMarkup(c).includes('teacher-answer'));
    for(let i=0;i<15;i++) {
      c=classroomAction(c,'reveal');c=classroomAction(c,'mark',0);c=classroomAction(c,'mark',1);c=classroomAction(c,'next');assert.ok(validClassroom(c));
    }
    assert.equal(c.finished,true);assert.deepEqual(classroomScores(c),[15,15]);assert.match(classroomMarkup(c),/공동 1위/);
    const g={...createGame(),classroom:c};assert.equal(grantReward(g),false);
    let raw;const storage={getItem:()=>raw??null,setItem:(_,v)=>raw=v};commitGame(storage,g,0);assert.deepEqual(loadGame(storage).classroom,c);
  }
});
test('team names are escaped in all teacher views and invalid settings cannot start',()=>{
  const c=createClassroom({...config,names:['<img src=x>','"달"']});assert.ok(!classroomMarkup(c).includes('<img src=x>'));assert.match(classroomMarkup(c),/&lt;img/);
  assert.throws(()=>createClassroom({...config,count:31}));assert.throws(()=>createClassroom({...config,names:[' ']}));assert.match(classroomSetup(null),/1~30/);
  const broken=structuredClone(c);broken.records[0].correct[0]=true;assert.equal(validClassroom(broken),false);
});
