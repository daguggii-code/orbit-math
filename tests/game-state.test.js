import test from 'node:test';
import assert from 'node:assert/strict';
import { createMission, STORAGE_KEY } from '../src/engine.js';
import { GAME_KEY, MISSION_REWARD, createGame, loadGame, commitGame, grantReward, buyItem, placeItem, storeItem, placementError, isValidGame, SaveConflict } from '../src/game-state.js';
import { projectPoint, pickGround } from '../src/base-view.js';

function memoryStorage() {
  const map=new Map();
  return {getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value)};
}
function completedMission() {
  const m=createMission();m.current=5;
  m.questions.forEach((q,i)=>{
    const r=m.responses[i];
    if(q.kind==='model') r.selected=Array.from({length:q.a+q.b},(_,j)=>j);
    else {r.numerator=String(q.a+q.b);r.denominator=String(q.d);}
    r.help=2;r.complete=true;
  });
  return m;
}
function fundedGame(amount=100) {return {...createGame(),ores:amount};}

test('mission reward is once per identity, independent of hints, and survives reload',()=>{
  const storage=memoryStorage(),g=createGame(completedMission());
  assert.equal(grantReward(g),true);assert.equal(g.ores,MISSION_REWARD);
  assert.equal(grantReward(g),false);
  let saved=commitGame(storage,g,0);
  saved=loadGame(storage);assert.equal(grantReward(saved),false);assert.equal(saved.ores,30);
  saved.mission=completedMission();assert.equal(grantReward(saved),true);assert.equal(saved.ores,60);
});
test('unfinished missions do not pay, even with five completed questions',()=>{
  const g=createGame(completedMission());g.mission.responses[5].complete=false;
  assert.equal(grantReward(g),false);assert.equal(g.ores,0);
});
test('v0.1 complete and partial missions migrate intact, without deleting the old save',()=>{
  for(const complete of [false,true]) {
    const storage=memoryStorage(),m=complete?completedMission():createMission();
    storage.setItem(STORAGE_KEY,JSON.stringify(m));
    const migrated=loadGame(storage);assert.deepEqual(migrated.mission,m);
    assert.equal(grantReward(migrated),complete);
    commitGame(storage,migrated,0);
    assert.equal(grantReward(loadGame(storage)),false);
    assert.equal(storage.getItem(STORAGE_KEY),JSON.stringify(m));
  }
});
test('purchase deducts the exact cost and produces independently owned duplicates',()=>{
  const initial=fundedGame(30),first=buyItem(initial,'robot'),second=buyItem(first.game,'robot');
  assert.equal(initial.ores,30);assert.equal(initial.inventory.length,0);
  assert.equal(second.game.ores,10);assert.equal(second.game.inventory.length,2);
  assert.notEqual(first.item.id,second.item.id);
  assert.throws(()=>buyItem(second.game,'solar'),/10개 더/);
  assert.throws(()=>buyItem(initial,'unknown'));
});
test('payment and item ownership are one write; failed save leaves both unchanged',()=>{
  const storage=memoryStorage();const original=commitGame(storage,fundedGame(30),0);
  const purchase=buyItem(original,'robot');
  const failure={getItem:storage.getItem,setItem(){throw new Error('quota');}};
  assert.throws(()=>commitGame(failure,purchase.game,original.revision),/quota/);
  assert.deepEqual(loadGame(storage),original);
  const saved=commitGame(storage,purchase.game,original.revision);
  assert.equal(saved.ores,20);assert.equal(saved.inventory.length,1);
});
test('failed reward write can be retried without an extra award',()=>{
  const storage=memoryStorage();const initial=commitGame(storage,createGame(),0);
  const next={...initial,mission:completedMission()};grantReward(next);
  assert.throws(()=>commitGame({getItem:storage.getItem,setItem(){throw Error('quota');}},next,initial.revision));
  assert.equal(loadGame(storage).ores,0);
  const saved=commitGame(storage,next,initial.revision);assert.equal(saved.ores,30);
  assert.equal(grantReward(loadGame(storage)),false);
});
test('placement respects footprints, headquarters, collisions and boundaries; moving and storing are free',()=>{
  const first=buyItem(fundedGame(),'solar');let g=first.game;
  assert.match(placementError(g,first.item.id,0,0),/관제 본부/);
  assert.match(placementError(g,first.item.id,5,4),/경계/);
  assert.match(placementError(g,first.item.id,null,2),/칸을 선택/);
  g=placeItem(g,first.item.id,2,0);
  assert.equal(g.ores,80);assert.ok(isValidGame(g));
  const second=buyItem(g,'robot');g=second.game;
  assert.throws(()=>placeItem(g,second.item.id,3,0),/겹쳐/);
  g=placeItem(g,second.item.id,4,0);
  g=placeItem(g,first.item.id,2,1);assert.equal(g.ores,70);
  g=storeItem(g,first.item.id);assert.equal(g.inventory[0].x,null);assert.equal(g.ores,70);
  g=placeItem(g,first.item.id,2,0);assert.ok(isValidGame(g));
  const s=memoryStorage();commitGame(s,g,0);assert.deepEqual(loadGame(s).inventory,g.inventory);
});
test('new missions preserve the base, balance and past reward ledger',()=>{
  const g=createGame(completedMission());grantReward(g);
  const purchased=buyItem(g,'robot').game;
  const next={...purchased,mission:createMission()};
  const storage=memoryStorage();commitGame(storage,next,0);
  const loaded=loadGame(storage);
  assert.equal(loaded.ores,20);assert.deepEqual(loaded.inventory,purchased.inventory);assert.equal(loaded.rewardedMissions.length,1);
});
test('stale tabs cannot overwrite the balance or ownership',()=>{
  const storage=memoryStorage(),initial=commitGame(storage,fundedGame(30),0),stale=structuredClone(initial);
  const paid=commitGame(storage,buyItem(initial,'robot').game,initial.revision);
  assert.throws(()=>commitGame(storage,buyItem(stale,'solar').game,stale.revision),SaveConflict);
  assert.deepEqual(loadGame(storage),paid);
});
test('corrupted economy or invalid placement is refused instead of reset',()=>{
  for(const bad of [{...createGame(),ores:-1},{...createGame(),version:99},{...createGame(),inventory:[null]}]) {
    assert.equal(isValidGame(bad),false);
    const storage=memoryStorage();storage.setItem(GAME_KEY,JSON.stringify(bad));assert.throws(()=>loadGame(storage));
  }
  const purchase=buyItem(fundedGame(),'lab');purchase.game.inventory[0].x=5;purchase.game.inventory[0].z=5;
  assert.equal(isValidGame(purchase.game),false);
});
test('3D ground picking matches projected grid cells through a full rotation, all tilt and zoom limits',()=>{
  for(let step=0;step<24;step++) for(const pitch of [.35,.68,1.18]) for(const zoom of [.65,1,1.6]) {
    const camera={yaw:step*Math.PI/12,pitch,zoom};
    for(let x=0;x<6;x++) for(let z=0;z<6;z++) {
      const p=projectPoint([x+.5,0,z+.5],camera,900,550);
      assert.deepEqual(pickGround(p.x,p.y,camera,900,550),{x,z});
    }
  }
});
