import { CATALOG, MAX_BASE_SIZE, LAND_PRICE, landZones, availableLand, MISSION_REWARD, productOf, placementError } from './game-state.js';

export const oreIcon = (size=23) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m12 2 8 6v9l-8 5-8-5V8Z" fill="#bceca8" stroke="#78ae83"/><path d="m4 8 8 5 8-5M12 13v9M12 2v11" stroke="#5a9872" stroke-linejoin="round"/></svg>`;
export function itemIcon(type) {
  const shapes={
    robot:'<path d="M12 3v3"/><rect x="5" y="6" width="14" height="10" rx="4"/><path d="M8 16v4h8v-4M8 10v2m8-2v2M2 9v4m20-4v4"/>',
    solar:'<path d="m4 5-2 11h20L20 5Zm8 0v11M8 5 7 16m9-11 1 11M3 11h18m-9 5v5m-4 0h8"/>',
    lab:'<path d="M3 17a9 9 0 0 1 18 0M2 17h20v4H2Zm10-9v9m-5-1a13 13 0 0 1 5-8 13 13 0 0 1 5 8"/>',
    flag:'<path d="M5 22V3m0 0c5-5 9 5 14 0v10c-5 5-9-5-14 0"/>',
    plant:'<path d="M7 16h10l-2 6H9Zm5 0V9m0 4C2 13 3 4 3 4s9 0 9 9Zm0-4C12 2 21 2 21 2s0 9-9 9"/>',
    antenna:'<path d="M5 22h14M9 22l2-10m4 10-2-10M4 3c0 12 16 12 16 0M12 10V3m-3 0h6"/>'
  };
  return `<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shapes[type]}</svg>`;
}
export const positionLabel = item => item.x===null ? '보관 중' : `${String.fromCharCode(65+item.z)}행 · ${item.x+1}열`;
export const zoneLabel = (x,z) => `${String.fromCharCode(65+z)}–${String.fromCharCode(66+z)}행 · ${x+1}–${x+2}열`;
export function expansionMarkup(game) {
  const owned=landZones(game),available=availableLand(game);
  return `<section class="land-section"><div><span class="eyebrow">MORE ROOM TO EXPLORE</span><h2>기지 땅 확장</h2><p>한 구역 2×2칸 · 광석 ${LAND_PRICE}개<br>밝게 표시된 인접 구역을 골라 구매하세요. 기존 물건은 그대로 유지돼요.</p><p class="base-muted">구역당 가격은 항상 같아요. 현재 최대 범위는 12×12칸이에요.<br>지도는 위에서 본 모습이며 3D 화면과 함께 회전하지 않아요.</p><p>${game.ores<LAND_PRICE?`광석 ${LAND_PRICE-game.ores}개를 더 모으면 확장할 수 있어요.`:'원하는 구역을 고른 뒤 구매를 확정해 주세요.'}</p><span class="land-legend">보유 중 · 구매 가능 · 인접 땅 구매 후 가능</span></div><div class="land-grid" aria-label="2×2칸 구역별 땅 확장 지도">${Array.from({length:36},(_,i)=>{const x=i%6*2,z=Math.floor(i/6)*2,has=owned.some(t=>t.x===x&&t.z===z),can=available.some(t=>t.x===x&&t.z===z);return `<button data-action="select-land" data-x="${x}" data-z="${z}" class="${has?'owned':can?'available':'unavailable'}" ${!can?'disabled':''} aria-label="${zoneLabel(x,z)}, ${has?'보유 중':can?'구매 가능, 광석 '+LAND_PRICE+'개':'인접 땅 구매 후 가능'}"><span>${String.fromCharCode(65+z)}–${String.fromCharCode(66+z)}<br>${x+1}–${x+2}</span><small>${has?'보유':can?'구매':'대기'}</small></button>`;}).join('')}</div></section>`;
}

export function placementPanel(game, draft, selectedId) {
  const item=game.inventory.find(i=>i.id===(draft?.itemId || selectedId));
  if(!item) return `<div class="placement-empty"><span class="eyebrow">MAKE IT YOURS</span><h2>나의 첫 우주 기지</h2><p>상점에서 물건을 구매해 보세요.<br>구매한 물건은 보관함에 들어가요.</p><p class="base-muted">기본 관제 본부는 움직이지 않아요.<br>아래 땅 확장에서 인접 구역을 구매할 수 있어요.</p></div>`;
  const p=productOf(item.type);
  if(!draft) return `<div class="selected-building"><span class="eyebrow">선택한 물건</span><h2>${p.name}</h2><p>${positionLabel(item)} · ${p.width}×${p.depth}칸</p><div class="selection-actions"><button class="primary" data-action="move-item">이동하기</button><button class="secondary" data-action="store-item">보관하기</button><button class="text-button danger" data-action="discard-item">물건 버리기</button></div><p class="base-muted">이동과 보관은 무료예요.</p></div>`;
  const error=placementError(game,item.id,draft.x,draft.z);
  const options=(value,labels)=>Array.from({length:MAX_BASE_SIZE},(_,i)=>`<option value="${i}" ${value===i?'selected':''}>${labels(i)}</option>`).join('');
  return `<div class="placement-controls"><span class="eyebrow">배치 미리보기</span><h2>${p.name}</h2><p>기지의 칸을 누르거나 아래에서 위치를 선택하세요.</p><div class="coordinate-fields"><label>행<select id="base-row" aria-label="배치할 행"><option value="">선택</option>${options(draft.z,i=>String.fromCharCode(65+i)+'행')}</select></label><label>열<select id="base-column" aria-label="배치할 열"><option value="">선택</option>${options(draft.x,i=>(i+1)+'열')}</select></label></div><p id="placement-message" class="placement-message ${error?'not-valid':'is-valid'}" role="status">${error || `${String.fromCharCode(65+draft.z)}행 ${draft.x+1}열에 놓을 수 있어요. ${p.width}×${p.depth}칸을 사용해요.`}</p><div class="selection-actions"><button id="place-confirm" class="primary" data-action="confirm-place" ${error?'disabled':''}>배치 확정</button><button class="secondary" data-action="cancel-place">취소</button></div><p class="base-muted">반투명 물건은 미리보기예요.<br>확정하기 전까지 위치는 바뀌지 않아요.</p><button class="text-button danger" data-action="discard-item">물건 버리기</button></div>`;
}

export function baseMarkup(game,draft,selectedId,status) {
  return `<main id="main" class="base-page"><div class="base-page-heading"><div><span class="eyebrow">YOUR LITTLE UNIVERSE</span><h1>나의 탐사 기지</h1><p>배운 만큼 모으고, 원하는 곳에 놓아 보세요.</p></div><button class="primary" data-action="learn">학습하러 가기</button></div>
  <div class="base-layout"><section class="base-stage" aria-label="3D 기지 꾸미기"><div class="base-stage-heading"><span>나의 탐사 구역 <small>${36+(game.land?.length||0)*4}칸</small></span><span class="base-area-tag">나의 행성</span></div><canvas id="base-canvas" tabindex="0" aria-label="회전 가능한 3D 우주 기지. 드래그로 회전, 휠이나 두 손가락으로 확대합니다. 방향키와 더하기·빼기 키로도 조작할 수 있어요. 물건 배치는 옆의 행·열 선택으로도 가능해요.">3D 기지 화면입니다. 행·열 선택과 보관함으로 물건을 배치할 수 있어요.</canvas><div class="camera-toolbar" aria-label="기지 시점 조작"><button data-action="rotate-left" aria-label="기지 왼쪽 회전">↶</button><button data-action="rotate-right" aria-label="기지 오른쪽 회전">↷</button><span></span><button data-action="zoom-out" aria-label="기지 축소">−</button><button data-action="zoom-in" aria-label="기지 확대">＋</button><button data-action="camera-reset" class="reset-camera">기본 시점</button></div><p class="canvas-instructions">빈 공간 드래그로 회전 · 휠 / 두 손가락으로 확대</p></section>
  <aside class="base-panel"><div class="ore-card"><span>보유 광석</span><strong>${oreIcon(30)} ${game.ores}<small>개</small></strong><p>미션을 완료하면 광석 ${MISSION_REWARD}개!</p></div><section id="placement-panel">${placementPanel(game,draft,selectedId)}</section></aside></div>
  <div id="base-status" class="base-status" role="status">${status || '물건을 놓을 때는 빈 칸을 선택한 뒤 배치를 확정해 주세요.'}</div>
  ${expansionMarkup(game)}<div class="base-bottom"><section class="shop-section" aria-labelledby="shop-title"><div class="section-heading"><h2 id="shop-title">기지 상점</h2><span>모든 물건을 자유롭게 구매해요</span></div><div class="shop-grid">${CATALOG.map(p=>`<article class="shop-card"><div class="shop-icon ${p.type}">${itemIcon(p.type)}</div><h3>${p.name}</h3><p>${p.description}</p><span class="item-footprint">${p.width}×${p.depth}칸</span><button data-action="buy-item" data-type="${p.type}" class="shop-buy" ${game.ores<p.price?'disabled':''} aria-label="${p.name} 구매, 광석 ${p.price}개">${oreIcon(18)} ${p.price}개로 구매</button>${game.ores<p.price?`<small>광석 ${p.price-game.ores}개 더 필요</small>`:'<small>같은 물건도 여러 개 살 수 있어요</small>'}</article>`).join('')}</div></section>
  <section class="inventory-section" aria-labelledby="inventory-title"><div class="section-heading"><h2 id="inventory-title">나의 물건 <span class="inventory-count">${game.inventory.length}</span></h2></div><div class="inventory-list">${game.inventory.length?game.inventory.map((i,index)=>{const p=productOf(i.type);return `<button class="inventory-item ${i.id===(draft?.itemId||selectedId)?'active':''}" data-action="select-item" data-id="${i.id}" aria-label="${p.name} ${index+1}, ${positionLabel(i)}">${itemIcon(i.type)}<span><strong>${p.name} <small>${index+1}</small></strong><span>${positionLabel(i)}</span></span><span class="inventory-badge">${i.x===null?'배치':'선택'}</span></button>`;}).join(''):'<div class="inventory-empty">아직 물건이 없어요.<br>미션 보상으로 첫 물건을 데려와 보세요.</div>'}</div><p class="base-muted">구매한 물건은 기지에 놓거나 보관할 수 있어요.<br>기지의 물건을 눌러 선택할 수도 있어요.</p></section></div></main>`;
}

