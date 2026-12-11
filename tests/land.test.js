import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, availableLand, buyLand, LAND_PRICE, landBounds, ownsCell, buyItem, placeItem, discardItem, isValidGame, placementError, commitGame, loadGame, CATALOG } from '../src/game-state.js';
import { projectPoint,pickGround } from '../src/base-view.js';
import { baseMarkup } from '../src/base-ui.js';
test('adjacent 2x2 land has a constant price, no duplicates, and preserves existing inventory',()=>{
  let g={...createGame(),ores:1000};const purchase=buyItem(g,'lab');g=placeItem(purchase.game,purchase.item.id,2,2);
  const initial=structuredClone(g);assert.equal(availableLand(g).length,6);assert.throws(()=>buyLand(g,8,8),/인접|맞닿은/);
  g=buyLand(g,6,0);assert.equal(g.ores,initial.ores-LAND_PRICE);assert.deepEqual(g.inventory,initial.inventory);assert.ok(ownsCell(g,7,1));assert.ok(!ownsCell(g,6,2));
  assert.throws(()=>buyLand(g,6,0));assert.match(placementError(g,purchase.item.id,6,1),/구매하지 않은/);
  g=buyLand(g,6,2);assert.equal(g.ores,initial.ores-2*LAND_PRICE);
  g=placeItem(g,purchase.item.id,6,1);assert.ok(isValidGame(g));assert.deepEqual(landBounds(g),{width:8,depth:6});
  assert.equal(initial.land,undefined);assert.throws(()=>buyLand({...g,ores:59},8,0),/1개 더/);
});
test('all adjacent purchases eventually fill 12x12 and disconnected or duplicated saved land is refused',()=>{
  let g={...createGame(),ores:10000};while(availableLand(g).length){const t=availableLand(g)[0];g=buyLand(g,t.x,t.z);assert.ok(isValidGame(g));}
  assert.equal(g.land.length,27);assert.equal(g.ores,10000-27*LAND_PRICE);assert.deepEqual(landBounds(g),{width:12,depth:12});
  assert.ok(isValidGame({...g,land:[...g.land].reverse()}));assert.equal(isValidGame({...g,land:[...g.land,g.land[0]]}),false);
  assert.equal(isValidGame({...createGame(),land:[{x:10,z:10}]}),false);
});
test('expansion payment is atomic and old saves still load without land metadata',()=>{
  let raw=null;const storage={getItem:()=>raw,setItem:(_,v)=>raw=v};const saved=commitGame(storage,{...createGame(),ores:60},0);
  const next=buyLand(saved,6,0);assert.throws(()=>commitGame({getItem:storage.getItem,setItem(){throw Error('quota');}},next,saved.revision));
  assert.deepEqual(loadGame(storage),saved);assert.equal(loadGame(storage).land,undefined);
  commitGame(storage,next,saved.revision);assert.equal(loadGame(storage).ores,0);assert.deepEqual(loadGame(storage).land,[{x:6,z:0}]);
});
test('individual discard removes placed or stored duplicates with no refund; every product has UI and valid placement',()=>{
  let g={...createGame(),ores:1000};
  for(const p of CATALOG){const purchase=buyItem(g,p.type);g=purchase.game;assert.ok(isValidGame(placeItem(g,purchase.item.id,2,2)));assert.match(baseMarkup(g,null,null,''),new RegExp(p.name));}
  const one=buyItem(g,'robot'),two=buyItem(one.game,'robot');g=placeItem(two.game,one.item.id,4,4);
  const before=g.ores;g=discardItem(g,one.item.id);assert.equal(g.ores,before);assert.ok(g.inventory.some(i=>i.id===two.item.id));assert.ok(!g.inventory.some(i=>i.id===one.item.id));
  g=discardItem(g,two.item.id);assert.equal(g.ores,before);assert.ok(isValidGame(g));
});
test('expanded camera projection and picking agree through all rotations',()=>{
  for(const size of [8,10,12])for(let yaw=0;yaw<Math.PI*2;yaw+=.3) {
    const camera={yaw,pitch:.68,zoom:1,centerX:size/2,centerZ:3,size};
    for(const [x,z] of [[.5,.5],[size-.5,5.5],[6.5,1.5]]) {
      const p=projectPoint([x,0,z],camera,800,500);assert.deepEqual(pickGround(p.x,p.y,camera,800,500),{x:Math.floor(x),z:Math.floor(z)});
    }
  }
});
