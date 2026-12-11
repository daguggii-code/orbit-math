import test from 'node:test';
import assert from 'node:assert/strict';
import { completedCurriculumFixture } from '../qa/learning-fixtures.js';
import { createGame, grantReward, GAME_KEY } from '../src/game-state.js';
import { answerTicks, decimalText } from '../src/curriculum.js';

// Exercise the real application event handlers with a minimal DOM boundary.
// Browser layout, focus, and native pointer behavior are verified separately.
test('app events start, save, resume and complete practice without changing the awarded mission',async()=>{
  const keys=['document','window','navigator','localStorage','setInterval'];
  const descriptors=new Map(keys.map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
  const m=completedCurriculumFixture('F-C1',()=>.67);m.responses[3].help=1;m.responses[5].attempts=1;
  const g=createGame(m);grantReward(g);const data=new Map([[GAME_KEY,JSON.stringify(g)]]);
  const store={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
  const snapshot=()=>JSON.parse(store.getItem(GAME_KEY));
  const original=structuredClone(snapshot());
  const element=()=>({innerHTML:'',textContent:'',hidden:true,focus(){},setAttribute(){},scrollIntoView(){},classList:{toggle(){}}});
  let events,app;
  async function boot(suffix) {
    events=new Map();app={...element(),addEventListener:(name,fn)=>events.set(name,fn)};
    const nodes=new Map();
    const document={querySelector:s=>{if(s==='#app')return app;if(!nodes.has(s))nodes.set(s,element());return nodes.get(s);},querySelectorAll:()=>[],addEventListener(){}};
    for(const [k,value] of Object.entries({document,window:{addEventListener(){},scrollTo(){}},navigator:{},localStorage:store,setInterval:()=>0}))Object.defineProperty(globalThis,k,{value,configurable:true,writable:true});
    await import(`../src/app.js?event-test=${suffix}`);
  }
  function click(action,dataset={}) {
    const button={...element(),dataset:{action,...dataset}};
    events.get('click')({target:{closest:s=>s==='[data-action]'?button:s==='[data-unit]'&&dataset.unit?button:null}});
  }
  function input(name,value){events.get('input')({target:{name,value:String(value)}});}
  function piece(index) {
    const button={...element(),dataset:{piece:String(index)}};
    events.get('click')({target:{closest:s=>s==='[data-piece]'?button:null}});
  }
  function answerCurrent() {
    const p=snapshot().practice,q=p.questions[p.current],n=answerTicks(q);
    if(q.kind==='model') {
      if(q.activity==='partition')events.get('change')({target:{id:'partition-select',value:String(q.d)}});
      for(let i=0;i<n;i++)piece(i);
    }else if(q.area==='D')input('decimal',decimalText(n,q.p));
    else {input('numerator',n*2);input('denominator',q.d*2);}
    events.get('submit')({target:{id:'answer-form'},preventDefault(){}});
  }
  try {
    await boot('initial');click('result');assert.match(app.innerHTML,/추가 3문제 연습하기/);
    click('practice-start');const first=structuredClone(snapshot().practice);assert.equal(first.questions.length,3);assert.match(app.innerHTML,/선택 추가 연습/);
    click('choose-unit',{unit:'D-C1'});assert.match(app.innerHTML,/진행 중인 추가 연습/);click('cancel-start');assert.match(app.innerHTML,/선택 추가 연습/);
    answerCurrent();assert.ok(snapshot().practice.responses[0].complete);click('next');assert.equal(snapshot().practice.current,1);
    await boot('reload');assert.match(app.innerHTML,/추가 연습 이어 하기/);click('practice-open');
    assert.equal(snapshot().practice.current,1);assert.deepEqual(snapshot().practice.questions,first.questions);
    answerCurrent();click('next');answerCurrent();assert.match(app.innerHTML,/추가 연습도 마쳤어요/);
    const saved=snapshot();assert.equal(saved.ores,30);assert.deepEqual(saved.mission,original.mission);assert.deepEqual(saved.rewardedMissions,original.rewardedMissions);
    click('result');assert.match(app.innerHTML,/추가 연습 결과 보기/);click('start',{unit:'D-C1'});
    assert.equal(snapshot().practice,null);assert.equal(snapshot().mission.unit,'D-C1');assert.equal(snapshot().ores,30);
  } finally {
    for(const k of keys){const d=descriptors.get(k);if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k];}
  }
});
