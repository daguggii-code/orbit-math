import { STORAGE_KEY as LEGACY_KEY, isValidMission } from './engine.js';
import { unitOf } from './curriculum.js';
import { validDiagnostic } from './diagnostic.js';
import { validClassroom } from './classroom.js';
import { validPractice } from './practice.js';

export const GAME_KEY = 'orbit-math-v2';
export const MISSION_REWARD = 30;
export const BASE_SIZE = 6;
export const MAX_BASE_SIZE = 12;
export const LAND_PRICE = 60;
export const CATALOG = Object.freeze([
  { type: 'robot', name: '탐사 로봇', price: 10, width: 1, depth: 1, mark: 'robot', description: '작은 기지의 든든한 탐사 친구' },
  { type: 'solar', name: '태양광 패널', price: 20, width: 2, depth: 1, mark: 'solar', description: '별빛 아래 반짝이는 파란 날개' },
  { type: 'lab', name: '우주 연구소', price: 30, width: 2, depth: 2, mark: 'lab', description: '새로운 발견이 시작되는 공간' },
  { type: 'flag', name: '탐험대 깃발', price: 10, width: 1, depth: 1, mark: 'flag', description: '누르면 살랑이며 탐험대를 반겨요' },
  { type: 'plant', name: '우주 식물', price: 20, width: 1, depth: 1, mark: 'plant', description: '누르면 잎이 흔들리는 작은 초록 친구' },
  { type: 'antenna', name: '통신 안테나', price: 40, width: 2, depth: 1, mark: 'antenna', description: '누르면 먼 우주를 향해 신호를 보내요' }
]);
export const productOf = type => CATALOG.find(p => p.type === type);
export const isComplete = mission => !!mission && mission.responses.every(r => r.complete);

export const landZones = game => [...Array.from({length:9},(_,i)=>({x:(i%3)*2,z:Math.floor(i/3)*2})),...(game.land||[])];
export const ownsCell = (game,x,z) => landZones(game).some(t=>x>=t.x&&x<t.x+2&&z>=t.z&&z<t.z+2);
export const landBounds = game => {const zones=landZones(game);return {width:Math.max(...zones.map(t=>t.x+2)),depth:Math.max(...zones.map(t=>t.z+2))};};
export function availableLand(game) {
  const owned=landZones(game),options=[];
  for(let z=0;z<MAX_BASE_SIZE;z+=2)for(let x=0;x<MAX_BASE_SIZE;x+=2)if(!owned.some(t=>t.x===x&&t.z===z)&&owned.some(t=>Math.abs(t.x-x)+Math.abs(t.z-z)===2))options.push({x,z});
  return options;
}
export function buyLand(game,x,z) {
  if(!availableLand(game).some(t=>t.x===x&&t.z===z))throw Error('기존 땅에 맞닿은 구매 가능 구역을 선택해 주세요.');
  if(game.ores<LAND_PRICE)throw Error(`광석이 ${LAND_PRICE-game.ores}개 더 필요해요.`);
  const next=structuredClone(game);next.ores-=LAND_PRICE;(next.land||=[]).push({x,z});return next;
}
export function discardItem(game,id) {
  if(!game.inventory.some(i=>i.id===id))throw Error('물건을 찾을 수 없어요.');
  const next=structuredClone(game);next.inventory=next.inventory.filter(i=>i.id!==id);return next;
}

function validLand(game) {
  if(game.land===undefined)return true;
  if(!Array.isArray(game.land)||game.land.length>27||!game.land.every(t=>t&&Number.isInteger(t.x)&&Number.isInteger(t.z)&&t.x>=0&&t.z>=0&&t.x%2===0&&t.z%2===0&&t.x<MAX_BASE_SIZE&&t.z<MAX_BASE_SIZE&&!(t.x<6&&t.z<6))||new Set(game.land.map(t=>t.x+','+t.z)).size!==game.land.length)return false;
  let connected={land:[]},remaining=[...game.land];
  while(remaining.length) {
    const choices=availableLand(connected),index=remaining.findIndex(t=>choices.some(c=>c.x===t.x&&c.z===t.z));
    if(index<0)return false;connected.land.push(remaining.splice(index,1)[0]);
  }
  return true;
}

export function createGame(mission = null) {
  return { version: 2, revision: 0, mission, ores: 0, rewardedMissions: [], inventory: [], completedUnits: [] };
}

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.z < b.z + b.depth && a.z + a.depth > b.z;
}

export function placementError(game, itemId, x, z) {
  const item = game.inventory.find(i => i.id === itemId);
  const product = item && productOf(item.type);
  if (!product) return '물건을 먼저 선택해 주세요.';
  if (!Number.isInteger(x) || !Number.isInteger(z)) return '기지의 칸을 선택해 주세요.';
  if (x < 0 || z < 0 || x + product.width > MAX_BASE_SIZE || z + product.depth > MAX_BASE_SIZE) return '기지 경계를 벗어나요. 다른 칸을 선택해 주세요.';
  for(let dx=0;dx<product.width;dx++)for(let dz=0;dz<product.depth;dz++)if(!ownsCell(game,x+dx,z+dz))return '아직 구매하지 않은 땅이거나 기지 경계를 벗어나요. 다른 칸을 선택하거나 땅을 확장해 주세요.';
  const area = { x, z, width: product.width, depth: product.depth };
  if (overlaps(area, { x: 0, z: 0, width: 2, depth: 2 })) return '관제 본부가 있는 자리예요. 다른 칸을 선택해 주세요.';
  if (game.inventory.some(i => i.id !== itemId && i.x !== null && overlaps(area, { x: i.x, z: i.z, ...productOf(i.type) }))) return '다른 물건과 겹쳐요. 빈 칸을 선택해 주세요.';
  return '';
}

export function grantReward(game) {
  if(isComplete(game.mission)) {
    game.completedUnits ||= [];
    if(!game.completedUnits.includes(game.mission.unit)) game.completedUnits.push(game.mission.unit);
  }
  if (!isComplete(game.mission) || game.rewardedMissions.includes(game.mission.id)) return false;
  game.ores += MISSION_REWARD;
  game.rewardedMissions.push(game.mission.id);
  return true;
}

export function buyItem(game, type) {
  const product = productOf(type);
  if (!product) throw new Error('상품을 찾을 수 없어요.');
  if (game.ores < product.price) throw new Error(`광석이 ${product.price - game.ores}개 더 필요해요.`);
  const next = structuredClone(game);
  next.ores -= product.price;
  const item = { id: globalThis.crypto.randomUUID(), type, x: null, z: null };
  next.inventory.push(item);
  return { game: next, item };
}

export function placeItem(game, itemId, x, z) {
  const error = placementError(game, itemId, x, z);
  if (error) throw new Error(error);
  const next = structuredClone(game);
  Object.assign(next.inventory.find(i => i.id === itemId), { x, z });
  return next;
}

export function storeItem(game, itemId) {
  if (!game.inventory.some(i => i.id === itemId)) throw new Error('물건을 찾을 수 없어요.');
  const next = structuredClone(game);
  Object.assign(next.inventory.find(i => i.id === itemId), { x: null, z: null });
  return next;
}

export function isValidGame(game) {
  if (!game || game.version !== 2 || !Number.isSafeInteger(game.revision) || game.revision < 0 || !Number.isSafeInteger(game.ores) || game.ores < 0) return false;
  if (game.mission !== null && !isValidMission(game.mission)) return false;
  if(game.practice!==undefined&&game.practice!==null&&!validPractice(game.practice,game.mission))return false;
  if(!validLand(game))return false;
  if(game.soundEnabled!==undefined&&typeof game.soundEnabled!=='boolean')return false;
  if(game.diagnostic!==undefined&&game.diagnostic!==null&&!validDiagnostic(game.diagnostic)) return false;
  if(game.classroom!==undefined&&game.classroom!==null&&!validClassroom(game.classroom)) return false;
  if(game.completedUnits!==undefined&&(!Array.isArray(game.completedUnits)||!game.completedUnits.every(id=>unitOf(id))||new Set(game.completedUnits).size!==game.completedUnits.length)) return false;
  if (!Array.isArray(game.rewardedMissions) || !game.rewardedMissions.every(id => typeof id === 'string') || new Set(game.rewardedMissions).size !== game.rewardedMissions.length) return false;
  if (game.mission && game.rewardedMissions.includes(game.mission.id) && !isComplete(game.mission)) return false;
  if (!Array.isArray(game.inventory) || new Set(game.inventory.map(i => i?.id)).size !== game.inventory.length) return false;
  if (!game.inventory.every(i => i && typeof i.id === 'string' && /^[\w-]{1,80}$/.test(i.id) && productOf(i.type)
    && ((i.x === null && i.z === null) || (Number.isInteger(i.x) && Number.isInteger(i.z))))) return false;
  return game.inventory.every(i => i.x === null || !placementError(game, i.id, i.x, i.z));
}

export function loadGame(storage) {
  const raw = storage.getItem(GAME_KEY);
  if (raw !== null) {
    const game = JSON.parse(raw);
    if (!isValidGame(game)) throw new Error('저장된 탐사 기록을 읽을 수 없어요.');
    return game;
  }
  const legacy = storage.getItem(LEGACY_KEY);
  if (legacy === null) return createGame();
  const mission = JSON.parse(legacy);
  if (!isValidMission(mission)) throw new Error('이전 미션 기록을 읽을 수 없어요.');
  // Keep the legacy key untouched as a migration backup.
  return createGame(mission);
}

export class SaveConflict extends Error {}

export function commitGame(storage, candidate, expectedRevision) {
  const raw = storage.getItem(GAME_KEY);
  const current = raw === null ? null : JSON.parse(raw);
  if (current && !isValidGame(current)) throw new Error('저장 기록을 읽을 수 없어요.');
  if ((current?.revision ?? 0) !== expectedRevision) throw new SaveConflict('다른 탭에서 탐사가 변경됐어요. 새로고침 후 이어 해 주세요.');
  const next = structuredClone(candidate);
  next.revision = expectedRevision + 1;
  if (!isValidGame(next)) throw new Error('저장할 탐사 상태를 확인해 주세요.');
  // Mission completion + reward, and payment + ownership, share one atomic localStorage write.
  storage.setItem(GAME_KEY, JSON.stringify(next));
  return next;
}
