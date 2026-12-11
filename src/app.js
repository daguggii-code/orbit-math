import { UNITS, unitOf, nextUnit, createCurriculumMission, upgradeMission, ANSWER_FIELDS, applyModelAction, checkAnswer, checkCurriculumModel } from './curriculum.js';
import { renderLesson, unitsMarkup, modelMarkup } from './learning-ui.js';
import { GAME_KEY, MISSION_REWARD, LAND_PRICE, createGame, loadGame, commitGame, grantReward, isComplete, buyItem, buyLand, discardItem, placeItem, storeItem, productOf, SaveConflict } from './game-state.js';
import { createBaseView, defaultCamera } from './base-view.js';
import { baseMarkup, placementPanel, oreIcon, zoneLabel } from './base-ui.js';
import { createDiagnostic, diagnosticDone, submitDiagnostic } from './diagnostic.js';
import { diagnosticMarkup } from './diagnostic-ui.js';
import { createClassroom, classroomAction, timerRemaining } from './classroom.js';
import { classroomSetup, classroomMarkup, teamNames } from './classroom-ui.js';
import { createPractice, practiceDone } from './practice.js';
import { practiceEntry, practiceMarkup } from './practice-ui.js';

const app = document.querySelector('#app');
let mission = null;
let screen = 'home';
let feedback = null;
let saveError = '';
let dialog = false;
let loadError = false;
let game = createGame();
let selectedArea = 'F', pendingUnit = 'F-C1';
let classSetup=true,classError='';
let readOnly = false;
let baseView = null, draft = null, selectedId = null, baseStatus = '';
let baseConfirm=null,audioContext=null;
const camera = defaultCamera();
const readActions = new Set(['home','classroom','base','result','continue','learn','units','practice-open','camera-reset','rotate-left','rotate-right','zoom-in','zoom-out','reload']);
// Hold one browser-wide writer lock. A second tab may look around but cannot change progress or money.
if (navigator.locks) {
  await new Promise(resolve => {
    navigator.locks.request('orbit-math-writer-v2', { ifAvailable: true }, async lock => {
      if (!lock) { readOnly = true; resolve(); return; }
      resolve();
      await new Promise(release => window.addEventListener('pagehide', release, { once: true }));
    }).catch(() => { readOnly = true; resolve(); });
  });
}
try { game = loadGame(localStorage); mission = upgradeMission(game.mission); game.mission=mission; if(mission) {selectedArea=unitOf(mission.unit).area;pendingUnit=mission.unit;} }
catch { loadError = true; readOnly = true; saveError = '저장 기록을 읽을 수 없어요. 기존 기록을 보호하기 위해 변경을 멈췄어요. 브라우저 저장 설정을 확인한 뒤 새로고침해 주세요.'; }
if (readOnly && !loadError) saveError = '다른 탭에서 탐사가 열려 있어요. 그 탭을 닫은 뒤 새로고침하면 계속할 수 있어요.';

const icon = (name, size = 24) => {
  const paths = {
    planet: '<ellipse cx="12" cy="12" rx="11" ry="4" transform="rotate(-30 12 12)"/><circle cx="12" cy="12" r="7"/>',
    star: '<path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 9.4l6.1-.9Z"/>',
    flag: '<path d="M5 21V4m0 0c5-5 9 5 14 0v10c-5 5-9-5-14 0"/>',
    book: '<path d="M12 5v15M3 4c4-1 6-1 9 1 3-2 5-2 9-1v15c-4-1-6-1-9 1-3-2-5-2-9-1Z"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    home: '<path d="m3 10 9-7 9 7v11H3Zm6 11v-8h6v8"/>',
    bulb: '<path d="M9 18h6m-6 3h6M8 14a6 6 0 1 1 8 0c-1 1-1 2-1 2H9s0-1-1-2Z"/>',
    sound: '<path d="M11 5 6 9H3v6h3l5 4Zm5 4 5 6m0-6-5 6"/>',
    chevron: '<path d="m9 5 7 7-7 7"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.star}</svg>`;
};
const robot = `<svg class="robot" viewBox="0 0 160 170" fill="none" aria-hidden="true"><ellipse cx="80" cy="155" rx="48" ry="8" fill="#15293c" opacity=".12"/><path d="M80 17V5" stroke="#83cab8" stroke-width="6"/><circle cx="80" cy="7" r="6" fill="#ccf36c"/><rect x="28" y="23" width="104" height="77" rx="30" fill="#edf5ef" stroke="#c7d7d3" stroke-width="3"/><rect x="39" y="37" width="82" height="47" rx="20" fill="#1b3340"/><rect x="53" y="51" width="9" height="15" rx="4.5" fill="#b4edab"/><rect x="98" y="51" width="9" height="15" rx="4.5" fill="#b4edab"/><path d="M72 69q8 6 16 0" stroke="#b4edab" stroke-width="3" stroke-linecap="round"/><rect x="18" y="48" width="12" height="29" rx="6" fill="#a9c7be"/><rect x="130" y="48" width="12" height="29" rx="6" fill="#a9c7be"/><path d="M49 103h62l-7 39H56Z" fill="#dceae4" stroke="#c7d7d3" stroke-width="3"/><rect x="65" y="113" width="30" height="12" rx="6" fill="#92bbab"/><path d="m47 109-19 17m85-17 19-21" stroke="#a9c7be" stroke-width="12" stroke-linecap="round"/><path d="m65 141-4 11m34-11 4 11" stroke="#7d9f96" stroke-width="10" stroke-linecap="round"/></svg>`;

const activeLesson = () => screen==='practice'?game.practice:mission;
const unfinishedPractice = () => !!game.practice&&!practiceDone(game.practice);

function persist() {
  return saveCandidate({ ...game, mission });
}

function playSound() {
  if(!game.soundEnabled)return;
  try {
    const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
    audioContext ||= new Audio();audioContext.resume().catch(()=>{});
    const oscillator=audioContext.createOscillator(),gain=audioContext.createGain(),now=audioContext.currentTime;
    oscillator.type='sine';oscillator.frequency.setValueAtTime(660,now);oscillator.frequency.exponentialRampToValueAtTime(880,now+.1);
    gain.gain.setValueAtTime(.05,now);gain.gain.exponentialRampToValueAtTime(.001,now+.18);
    oscillator.connect(gain);gain.connect(audioContext.destination);oscillator.start();oscillator.stop(now+.2);
  }catch{/* Sound is optional; learning and purchases still work when audio is unavailable. */}
}

function baseModal() {
  const land=baseConfirm.kind==='land',p=!land&&productOf(game.inventory.find(i=>i.id===baseConfirm.id)?.type);
  return `<div class="modal-backdrop"><section class="modal" role="dialog" aria-modal="true" aria-labelledby="dialog-title"><h2 id="dialog-title">${land?'이 구역을 확장할까요?':p.name+' 버릴까요?'}</h2><p>${land?`${zoneLabel(baseConfirm.x,baseConfirm.z)}에 2×2칸이 추가돼요.<br>광석 ${LAND_PRICE}개를 사용해요. 보유 광석 ${game.ores}개.`:'이 물건만 영구 삭제돼요. 광석은 돌려받지 않으며 되돌릴 수 없어요. 보관하기는 무료로 다시 꺼낼 수 있어요.'}</p><div class="modal-actions"><button class="secondary" data-action="cancel-base">취소</button><button class="primary ${land?'':'danger'}" data-action="confirm-base" ${land&&game.ores<LAND_PRICE?'disabled':''}>${land?'광석 '+LAND_PRICE+'개로 확장':'영구 삭제'}</button></div></section></div>`;
}

function saveCandidate(candidate) {
  if (readOnly) return false;
  try {
    const next = structuredClone(candidate);
    grantReward(next);
    game = commitGame(localStorage, next, game.revision);
    mission = game.mission;
    saveError = ''; loadError = false;
    return true;
  } catch (error) {
    if (error instanceof SaveConflict) { readOnly = true; saveError = error.message; }
    else saveError = '변경 내용을 저장하지 못했어요. 광석 지급과 구매는 저장 성공 후 반영됩니다. 저장 공간을 확인하고 다시 시도해 주세요.';
    return false;
  }
}

function header() {
  return `<header class="header"><button class="brand" data-action="home" aria-label="궤도 탐험대 시작 화면">${icon('planet', 35)}<span>궤도 탐험대<small>ORBIT EXPLORERS</small></span></button><div class="header-right"><button class="ore-wallet" data-action="base" aria-label="나의 기지, 보유 광석 ${game.ores}개">${oreIcon(21)}<strong>${game.ores}</strong><span>광석</span></button><button class="sound" data-action="sound-toggle" aria-pressed="${!!game.soundEnabled}" aria-label="효과음 ${game.soundEnabled?'켜짐':'꺼짐'}">${icon('sound', 19)}<span>소리 ${game.soundEnabled?'켜짐':'꺼짐'}</span></button></div></header>
  <nav class="mode-tabs" aria-label="활동 선택"><button data-action="home" ${screen !== 'classroom' ? 'aria-current="page"' : ''}>${icon('planet', 19)} 개인 탐사</button><button data-action="classroom" ${screen === 'classroom' ? 'aria-current="page"' : ''}>${icon('flag', 19)} 학급 퀴즈</button></nav>`;
}

function banner() { return `<div id="save-alert" role="alert" class="save-alert" ${saveError ? '' : 'hidden'}>${saveError}<button data-action="${readOnly ? 'reload' : 'retry-save'}">${readOnly ? '새로고침' : '저장 다시 시도'}</button></div>`; }

function home() {
  const done=isComplete(mission);
  return `<main id="main" class="home-page"><section class="welcome"><div><span class="eyebrow">작은 발견이 모여, 더 넓은 우주로</span><h1>오늘은 어떤 수를<br>탐험해 볼까요?</h1><p>만지고, 생각하고, 풀어 보세요.<br>나만의 속도로 떠나는 수학 탐사.</p><div class="welcome-tags"><span>${icon('check',16)} 모든 단원 자유롭게</span><span>${icon('bulb',16)} 필요할 땐 힌트</span></div></div><div class="planet-scene" aria-hidden="true"><div class="orbit orbit-one"></div><div class="orbit orbit-two"></div><div class="moon"><span>½</span></div><div class="satellite">✦</div><span class="scene-star s1">+</span><span class="scene-star s2">✧</span><span class="scene-label">FRACTIONS & DECIMALS</span></div></section><section class="explore-section" aria-labelledby="explore-title"><div class="section-heading"><h2 id="explore-title">탐사할 영역</h2><span>각 영역 8단계 · 원하는 곳에서 시작해요</span></div><div class="area-grid">${['F','D'].map(area=>`<article class="area-card ${area==='F'?'fraction-card':'decimal-card'}"><div class="card-top"><span class="area-mark">${area==='F'?'½':'0.1'}</span><span class="available">8단계 탐사 가능</span></div><h3>${area==='F'?'분수':'소수'} 탐사</h3><p>${area==='F'?'같은 크기의 조각으로 알아보는 수의 원리.':'작은 자리마다 숨어 있는 수의 비밀.'}</p><div class="unit-preview"><span>개념 · 덧셈 · 뺄셈</span><strong>${area==='F'?'가분수·대분수와 조각 교환':'소수 셋째 자리와 자릿값 교환'}</strong><small>기본 7단계 + 전체 랜덤 10문제</small></div><div class="card-actions"><button class="primary" data-action="units" data-area="${area}">${area==='F'?'분수':'소수'} 단원 선택 ${icon('planet',20)}</button></div></article>`).join('')}</div></section>${mission&&!done?`<div class="resume-unit"><span><strong>${unitOf(mission.unit).name}</strong> · ${mission.responses.filter(r=>r.complete).length}/${mission.questions.length}문항 완료</span><button class="secondary" data-action="continue">이어 하기</button></div>`:''}<section class="base-home-card"><div class="base-home-icon">${icon('home',32)}</div><div><h2>나의 탐사 기지</h2><p>미션을 완료해 광석을 모으고, 나만의 기지를 꾸며 보세요.</p></div><button class="primary" data-action="base">기지로 가기</button></section>${unfinishedPractice()?'<div class="resume-unit"><span>선택 추가 연습 · '+game.practice.responses.filter(r=>r.complete).length+'/3문제 완료</span><button class="secondary" data-action="practice-open">추가 연습 이어 하기</button></div>':''}${done?'<div class="completed-mission-link"><button class="text-button" data-action="result">최근 미션 결과 보기</button></div>':''}<aside class="home-note">${icon('book',21)}<p>분수·소수 <strong>16단계</strong>를 자유롭게 선택하세요. 모든 문제에서 약분은 요구하지 않아요.</p></aside></main>`;
}

function finish() {
  const rewarded = game.rewardedMissions.includes(mission.id);
  const meta=unitOf(mission.unit),next=nextUnit(mission.unit);
  return `<main id="main" class="finish-page"><div class="finish-card"><span class="eyebrow">MISSION COMPLETE</span><div class="finish-robot">${robot}<span class="robot-star">✦</span></div><h1>탐사, 멋지게 해냈어요!</h1><p><strong>${meta.name}</strong><br>${meta.description}</p><div class="finish-stat"><span>${icon('check',24)} <strong>${mission.questions.length}문항 완료</strong></span><span>${meta.count===10?'개념 5개 · 숫자 입력 5개':'개념 3개 · 숫자 입력 3개'}</span></div><div class="reward-card">${oreIcon(39)}<div><span>이 미션의 보상</span><strong>광석 +${MISSION_REWARD}개</strong><small>${rewarded?'지급 완료 · 보유 광석 '+game.ores+'개':'저장 대기 · 위에서 저장을 다시 시도해 주세요'}</small></div></div><p class="finish-note">힌트를 사용해도 보상은 같아요.<br>다음 단원도 자유롭게 선택할 수 있어요.</p><div class="finish-actions"><button class="primary" data-action="base">기지 꾸미러 가기</button><button class="secondary" data-action="start" data-unit="${mission.unit}">새 숫자로 다시 탐사</button></div>${next?`<button class="next-unit-button" data-action="choose-unit" data-unit="${next.id}">다음 단계 시작 · ${next.name}</button>`:''}<button class="text-button" data-action="units" data-area="${meta.area}">다른 단원 선택</button>${practiceEntry(mission,game.practice)}</div></main>`;
}

function classroom() {
  return classSetup||!game.classroom?classroomSetup(game.classroom,classError):classroomMarkup(game.classroom);
}

function modal() { return `<div class="modal-backdrop"><section class="modal" role="dialog" aria-modal="true" aria-labelledby="dialog-title"><span class="eyebrow">새로운 탐사</span><h2 id="dialog-title">${unitOf(pendingUnit).name} 시작할까요?</h2><p>${unfinishedPractice()?'진행 중인 추가 연습은 새 미션으로 바뀌어요.':'진행 중인 미션은 새 문제로 바뀌어요.'}<br>모아 둔 광석과 기지는 유지돼요. 계속 풀려면 이어 하기를 선택하세요.</p><div class="modal-actions"><button class="secondary" data-action="cancel-start">이어 하기</button><button class="primary" data-action="confirm-start">새 미션 시작</button></div></section></div>`; }

function render(focus = false) {
  baseView?.dispose(); baseView = null;
  app.innerHTML = `<div class="app-shell">${header()}${banner()}${screen==='home'?home():screen==='units'?unitsMarkup(selectedArea,game,mission):screen==='diagnostic'?diagnosticMarkup(game.diagnostic,feedback,icon):screen==='lesson'?renderLesson(mission,feedback,icon):screen==='practice'?practiceMarkup(game.practice,feedback,icon):screen==='classroom'?classroom():screen==='base'?baseMarkup(game,draft,selectedId,baseStatus):finish()}<footer class="footer"><span>궤도 탐험대</span><span>분수와 소수로 발견하는 새로운 우주</span><span>학습 프로토타입 · v0.5</span></footer></div>${baseConfirm?baseModal():dialog ? modal() : ''}`;
  if (screen === 'base') {
    try {
      baseView = createBaseView(document.querySelector('#base-canvas'), { game, camera,
        onCell(x,z) { if (!draft || readOnly) return; draft.x=x; draft.z=z; updatePlacement(); },
        onItem(id) { if (readOnly) return; selectedId=id; draft=null; updatePlacement();playSound(); }
      });
      baseView.update(game,draft,selectedId);
    } catch { document.querySelector('.canvas-instructions').textContent='기지 그림을 표시하지 못했어요. 행·열 선택과 보관함으로 배치할 수 있어요.'; }
  }
  if (readOnly) {
    app.querySelectorAll('button[data-action]').forEach(button=>{if(!readActions.has(button.dataset.action))button.disabled=true;});
    app.querySelectorAll('input, select, [data-piece], [data-model]').forEach(control=>{control.disabled=true;});
  }
  if(baseConfirm)document.querySelector('[data-action="cancel-base"]')?.focus();
  else if (dialog) document.querySelector('[data-action="cancel-start"]').focus();
  else if (focus) { const h = document.querySelector('main h1'); h?.setAttribute('tabindex', '-1'); h?.focus({ preventScroll: true }); window.scrollTo({ top: 0, behavior: 'instant' }); }
}

function updatePlacement() {
  document.querySelector('#placement-panel').innerHTML=placementPanel(game,draft,selectedId);
  baseView?.update(game,draft,selectedId);
  document.querySelectorAll('.inventory-item').forEach(button=>button.classList.toggle('active',button.dataset.id===(draft?.itemId||selectedId)));
}

function start() {
  if (readOnly) return;
  // Do not replace a finished mission while its reward is still waiting for a successful save.
  if (isComplete(mission) && !game.rewardedMissions.includes(mission.id) && !persist()) {render();return;}
  mission = createCurriculumMission(pendingUnit);game.practice=null; screen = 'lesson'; dialog = false; feedback = null; draft=null; persist(); render(true);
}
function refreshModel(q,r) {
  const space=document.querySelector('#answer-workspace');
  const template=document.createElement('template');template.innerHTML=modelMarkup(q,r);
  // Keep frequently clicked buttons in place while updating the counters and tokens around them.
  for(const selector of ['.place-dots','.place-count','.exchange-piles','.subtract-controls > span']) {
    const before=[...space.querySelectorAll(selector)],after=[...template.content.querySelectorAll(selector)];
    before.forEach((element,i)=>{if(after[i])element.innerHTML=after[i].innerHTML;});
  }
  const buttons=[...space.querySelectorAll('[data-model]')];
  buttons.forEach(button=>{
    const selector=`[data-model="${button.dataset.model}"]${button.dataset.index!==undefined?`[data-index="${button.dataset.index}"]`:''}`;
    const next=template.content.querySelector(selector);if(next){button.disabled=next.disabled;button.innerHTML=next.innerHTML;}
  });
  if(!buttons.length)space.innerHTML=modelMarkup(q,r);
}
function check() {
  if(screen==='diagnostic') {
    const {diagnostic,result}=submitDiagnostic(game.diagnostic);game.diagnostic=diagnostic;
    feedback=result==='correct'?{type:'correct',message:'맞았어요! 다음 문제로 이어가세요.'}:result==='invalid'?{type:'invalid',message:'답 칸과 소수점 위치를 확인해 주세요. 분모는 0이 될 수 없어요.'}:result==='format'?{type:'invalid',message:'값은 맞아요. 안내한 가분수·대분수 모양으로 바꿔 써 보세요.'}:{type:'incorrect',message:'다시 생각해 보세요. 힌트를 보거나 다음에 도전할 수도 있어요.'};
    persist();render();document.querySelector(result==='correct'?'[data-action="next"]':'#answer-form input:not(:disabled)')?.focus();return;
  }
  const lesson=activeLesson();
  const q = lesson.questions[lesson.current], r = lesson.responses[lesson.current];
  if (r.complete) return;
  const result = q.kind==='model'?(checkCurriculumModel(q,r)?'correct':'incorrect'):checkAnswer(q,r);
  if (result === 'invalid') feedback = { type: 'invalid', message: q.area==='D'?'소수 답과 소수점 위치를 확인해 주세요. 소수 셋째 자리까지 입력할 수 있어요.':'필요한 답 칸에 정수를 입력해 주세요. 분모는 0이 될 수 없어요.' };
  else if(result==='format') feedback={type:'invalid',message:'값은 맞아요. 문제에서 안내한 가분수·대분수 모양으로 바꿔 써 보세요.'};
  else if (result === 'correct') {
    r.complete = true; playSound();feedback = { type: 'correct', message: `${icon('check',19)} 맞았어요! ${q.kind==='model'?'모형으로 수의 원리를 표현했어요.':'값과 답의 표현이 모두 맞아요.'}` };
  } else {
    r.attempts++; feedback = { type: 'incorrect', message: '조금만 더 생각해 볼까요? 모형과 문제의 조건을 다시 살펴보세요. 그림 힌트와 풀이 도움도 이용할 수 있어요.' };
  }
  persist(); render();
  if (result === 'correct') document.querySelector('[data-action="next"]')?.focus();
  else if (result === 'invalid') document.querySelector('#answer-form input:not(:disabled)')?.focus();
}

app.addEventListener('click', event => {
  const lesson=activeLesson();
  const piece = event.target.closest('[data-piece]');
  const modelButton=event.target.closest('[data-model]');
  const action = event.target.closest('[data-action]')?.dataset.action;
  if (action === 'reload') { location.reload(); return; }
  if (readOnly && (piece || !readActions.has(action))) return;
  if (piece && lesson) {
    let r = lesson.responses[lesson.current];
    if (r.complete) return;
    const i = Number(piece.dataset.piece);
    r=applyModelAction(lesson.questions[lesson.current],r,'piece',i);
    lesson.responses[lesson.current]=r;
    feedback = null; persist();
    const selected = r.selected.includes(i);
    piece.setAttribute('aria-pressed', String(selected));
    piece.classList.toggle('selected', selected);
    piece.innerHTML = selected ? icon('check', 19) : '<span class="empty-dot">·</span>';
    document.querySelector('#selected-count').textContent = `${r.selected.length}조각 선택`;
    document.querySelector('.feedback').textContent = '';
    const alert = document.querySelector('#save-alert'); alert.hidden = !saveError;
    if (saveError) alert.firstChild.textContent = saveError;
    return;
  }
  if(modelButton&&['lesson','practice'].includes(screen)&&lesson) {
    const r=lesson.responses[lesson.current];if(r.complete) return;
    const name=modelButton.dataset.model,index=Number(modelButton.dataset.index);
    lesson.responses[lesson.current]=applyModelAction(lesson.questions[lesson.current],r,name,index);
    feedback=null;persist();
    refreshModel(lesson.questions[lesson.current],lesson.responses[lesson.current]);
    document.querySelector('.feedback').textContent='';
    const alert=document.querySelector('#save-alert');alert.hidden=!saveError;if(saveError) alert.firstChild.textContent=saveError;
    // Leave a keyboard user at the same control; reset is outside the workspace.
    const selector=`[data-model="${name}"]${modelButton.dataset.index!==undefined?`[data-index="${index}"]`:''}`;
    document.querySelector(selector)?.focus({preventScroll:true});return;
  }
  if (!action) return;
  if(action==='practice-open'&&game.practice) {screen='practice';feedback=null;render(true);return;}
  if(action==='practice-start'&&isComplete(mission)) {
    if(!game.rewardedMissions.includes(mission.id)&&!persist()){render();return;}
    try {
      if(game.practice||saveCandidate({...game,mission,practice:createPractice(mission)})) {screen='practice';feedback=null;}
    }catch(error){saveError=error.message;}
    render(true);return;
  }
  if(action==='sound-toggle') {if(saveCandidate({...game,mission,soundEnabled:!game.soundEnabled}))playSound();render();return;}
  if(action==='select-land') {const b=event.target.closest('[data-x]');baseConfirm={kind:'land',x:Number(b.dataset.x),z:Number(b.dataset.z)};render();return;}
  if(action==='discard-item'&&selectedId){baseConfirm={kind:'discard',id:selectedId};render();return;}
  if(action==='cancel-base'){baseConfirm=null;render();return;}
  if(action==='confirm-base'&&baseConfirm) {
    try {
      const next=baseConfirm.kind==='land'?buyLand({...game,mission},baseConfirm.x,baseConfirm.z):discardItem({...game,mission},baseConfirm.id);
      if(saveCandidate(next)){baseStatus=baseConfirm.kind==='land'?'2×2칸을 확장했어요! 새 땅에도 물건을 놓을 수 있어요.':'물건을 버렸어요. 광석은 환불되지 않아요.';draft=null;selectedId=null;playSound();}
    }catch(error){baseStatus=error.message;}
    baseConfirm=null;render();return;
  }
  if(action==='class-setup'){classSetup=true;classError='';render(true);return;}
  if(action==='class-resume'&&game.classroom){classSetup=false;render(true);return;}
  if(action.startsWith('class-')&&game.classroom) {
    const operation=action.slice(6),index=Number(event.target.closest('[data-index]')?.dataset.index);
    game.classroom=classroomAction(game.classroom,operation,index);persist();render(['next','previous','review'].includes(operation));return;
  }
  if(action==='diagnostic') {
    selectedArea=event.target.closest('[data-area]')?.dataset.area||selectedArea;
    if(!game.diagnostic||game.diagnostic.area!==selectedArea) {game.diagnostic=createDiagnostic(selectedArea);persist();}
    screen='diagnostic';feedback=null;render(true);return;
  }
  if(action==='diagnostic-reset'&&screen==='diagnostic') {game.diagnostic=createDiagnostic(game.diagnostic.area);feedback=null;persist();render(true);return;}
  if(action==='diagnostic-skip'&&screen==='diagnostic') {
    const d=game.diagnostic;d.records[d.current].skipped=true;if(d.current<3)d.current++;
    feedback=null;persist();render(true);return;
  }
  if(screen==='diagnostic'&&['answer-mode','hint','solution','next'].includes(action)) {
    const d=game.diagnostic,r=d.records[d.current].response;
    if(action==='answer-mode'&&!r.complete)r.answerMode=r.answerMode==='integer'?'fraction':'integer';
    if(action==='hint'||action==='solution')r.help=Math.max(r.help,action==='hint'?1:2);
    if(action==='next'&&r.complete&&d.current<3)d.current++;
    feedback=null;persist();render(action==='next');return;
  }
  if(action==='units') {selectedArea=event.target.closest('[data-area]')?.dataset.area||selectedArea;screen='units';dialog=false;feedback=null;render(true);return;}
  if(action==='choose-unit') {
    const id=event.target.closest('[data-unit]')?.dataset.unit;if(!unitOf(id)) return;
    pendingUnit=id;selectedArea=unitOf(id).area;
    if((mission&&!isComplete(mission))||unfinishedPractice()) {dialog=true;render();} else start();return;
  }
  if(action==='answer-mode'&&lesson) {
    const r=lesson.responses[lesson.current];if(r.complete) return;
    r.answerMode=r.answerMode==='integer'?'fraction':'integer';feedback=null;persist();render();
    document.querySelector('#answer-form input')?.focus({preventScroll:true});return;
  }
  if (action === 'base') { screen='base';dialog=false;draft=null;selectedId=null;baseStatus='';render(true);return; }
  if (action === 'result' && isComplete(mission)) {screen='finish';render(true);return;}
  if (action === 'learn') {screen=unfinishedPractice()?'practice':mission&&!isComplete(mission)?'lesson':'units';draft=null;render(true);return;}
  if (action === 'camera-reset') {baseView?.reset();return;}
  if (action === 'rotate-left' || action === 'rotate-right') {baseView?.rotate(action==='rotate-left'?-.3:.3);return;}
  if (action === 'zoom-in' || action === 'zoom-out') {baseView?.zoom(action==='zoom-in'?.12:-.12);return;}
  if (action === 'buy-item') {
    const type=event.target.closest('[data-type]').dataset.type;
    try {
      const purchase=buyItem({...game,mission},type);
      if(saveCandidate(purchase.game)) { selectedId=purchase.item.id;draft={itemId:selectedId,x:null,z:null};baseStatus=`${productOf(type).name} 구매 완료! 기지에 놓을 위치를 선택해 주세요.`; }
    } catch(error) {baseStatus=error.message;}
    render();
    if(draft) {document.querySelector('#base-row')?.focus({preventScroll:true});document.querySelector('#placement-panel').scrollIntoView({block:'nearest'});}
    return;
  }
  if (action === 'select-item') {
    selectedId=event.target.closest('[data-id]').dataset.id;
    const item=game.inventory.find(i=>i.id===selectedId);
    draft=item.x===null?{itemId:selectedId,x:null,z:null}:null;updatePlacement();
    document.querySelector(draft?'#base-row':'[data-action="move-item"]')?.focus({preventScroll:true});
    document.querySelector('#placement-panel').scrollIntoView({block:'nearest'});return;
  }
  if (action === 'move-item') {draft={itemId:selectedId,x:null,z:null};updatePlacement();return;}
  if (action === 'cancel-place') {draft=null;updatePlacement();return;}
  if (action === 'confirm-place' && draft) {
    try { if(saveCandidate(placeItem({...game,mission},draft.itemId,draft.x,draft.z))) {selectedId=draft.itemId;draft=null;baseStatus='배치했어요! 물건을 눌러 선택하거나 다른 위치로 옮겨 보세요.';} }
    catch(error) {baseStatus=error.message;}
    render();return;
  }
  if (action === 'store-item') {
    try { if(saveCandidate(storeItem({...game,mission},selectedId))) {draft=null;baseStatus='보관함에 넣었어요. 언제든 무료로 다시 배치할 수 있어요.';selectedId=null;} }
    catch(error) {baseStatus=error.message;}
    render();return;
  }
  if (action === 'home' || action === 'classroom') { screen = action === 'home' ? 'home' : 'classroom'; feedback = null; render(true); }
  if (action === 'start') { pendingUnit=event.target.closest('[data-unit]')?.dataset.unit||mission?.unit||pendingUnit;if ((mission && !isComplete(mission)) || unfinishedPractice() || loadError) { dialog = true; render(); } else start(); }
  if (action === 'confirm-start') start();
  if (action === 'continue' || action === 'cancel-start') { dialog = false; screen = action==='cancel-start'&&unfinishedPractice()?'practice':mission ? 'lesson' : 'home'; feedback = null; render(true); }
  if (action === 'check') check();
  if (action === 'next') {
    if (!lesson.responses[lesson.current].complete) return;
    if (lesson.current === lesson.questions.length-1) screen = screen==='practice'?'practice':'finish'; else lesson.current++;
    feedback = null; persist(); render(true);
  }
  if (action === 'hint' || action === 'solution') {
    const r = lesson.responses[lesson.current]; r.help = Math.max(r.help, action === 'hint' ? 1 : 2); persist(); render();
    document.querySelector('.hint-panel')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  if (action === 'retry-save') { persist(); render(); }
});

app.addEventListener('change', event=> {
  const lesson=activeLesson();
  if(event.target.id==='class-mode') {document.querySelector('#team-setup').hidden=event.target.value!=='teams';document.querySelectorAll('#team-names input').forEach(i=>i.required=event.target.value==='teams');return;}
  if(event.target.id==='team-count') {const names=[...document.querySelectorAll('#team-names input')].map(i=>i.value);document.querySelector('#team-names').innerHTML=teamNames(Number(event.target.value),names);return;}
  if(!readOnly&&event.target.id==='partition-select'&&lesson) {
    const r=lesson.responses[lesson.current];if(r.complete) return;
    lesson.responses[lesson.current]=applyModelAction(lesson.questions[lesson.current],r,'partition',Number(event.target.value));
    feedback=null;persist();render();document.querySelector('#partition-select')?.focus({preventScroll:true});return;
  }
  if (readOnly || !draft || !['base-row','base-column'].includes(event.target.id)) return;
  draft.z=document.querySelector('#base-row').value===''?null:Number(document.querySelector('#base-row').value);
  draft.x=document.querySelector('#base-column').value===''?null:Number(document.querySelector('#base-column').value);
  updatePlacement();
  document.querySelector('#'+event.target.id)?.focus({preventScroll:true});
});

app.addEventListener('input', event => {
  if (readOnly) return;
  if(screen==='diagnostic'&&ANSWER_FIELDS.includes(event.target.name)) {
    const r=game.diagnostic.records[game.diagnostic.current].response;if(r.complete)return;
    event.target.value=event.target.name==='decimal'?event.target.value.replace(/[^0-9.]/g,'').slice(0,12):event.target.value.replace(/[^0-9]/g,'').slice(0,4);
    r[event.target.name]=event.target.value;feedback=null;persist();
    const alert=document.querySelector('#save-alert');alert.hidden=!saveError;if(saveError)alert.firstChild.textContent=saveError;
    document.querySelector('.feedback').textContent='';return;
  }
  const lesson=activeLesson();
  if (!ANSWER_FIELDS.includes(event.target.name) || !lesson) return;
  const r = lesson.responses[lesson.current];
  if (r.complete) return;
  event.target.value=event.target.name==='decimal'?event.target.value.replace(/[^0-9.]/g,'').slice(0,12):event.target.value.replace(/[^0-9]/g,'').slice(0,4);
  r[event.target.name] = event.target.value; feedback = null;
  persist();
  const alert = document.querySelector('#save-alert'); alert.hidden = !saveError;
  if (saveError) alert.firstChild.textContent = saveError;
  document.querySelector('.feedback').textContent = '';
});
app.addEventListener('submit', event => {
  if(event.target.id==='classroom-setup') {
    event.preventDefault();if(readOnly)return;
    const fields=new FormData(event.target),mode=fields.get('mode');
    if(game.classroom&&!fields.get('replace'))return;
    try {
      const quiz=createClassroom({unit:fields.get('unit'),count:Number(fields.get('count')),mode,duration:Number(fields.get('duration')),names:mode==='coop'?['우리 반']:Array.from({length:Number(fields.get('teams'))},(_,i)=>fields.get('team-'+i))});
      game.classroom=quiz;classSetup=false;classError='';persist();render(true);
    }catch(error){classError=error.message;render();}return;
  }
  if (event.target.id === 'answer-form') { event.preventDefault(); if(!readOnly) check(); }
});

setInterval(()=>{
  if(screen!=='classroom'||classSetup||!game.classroom||game.classroom.finished)return;
  const timer=document.querySelector('#quiz-timer');if(!timer)return;
  const remaining=timerRemaining(game.classroom);timer.textContent=remaining+'초';
  if(remaining===0)document.querySelector('#timer-status').textContent='시간이 끝났어요. 교사가 정답 공개와 다음 진행을 선택해 주세요.';
},500);
document.addEventListener('keydown', event => {
  if (!dialog&&!baseConfirm) return;
  if (event.key === 'Escape') { dialog = false;baseConfirm=null; render(); document.querySelector('[data-action="start"]')?.focus(); }
  if (event.key === 'Tab') {
    const buttons = [...document.querySelectorAll('.modal button:not(:disabled)')];
    if (event.shiftKey && document.activeElement === buttons[0]) { event.preventDefault(); buttons.at(-1).focus(); }
    else if (!event.shiftKey && document.activeElement === buttons.at(-1)) { event.preventDefault(); buttons[0].focus(); }
  }
});
window.addEventListener('storage', event=> {
  if(event.key!==GAME_KEY) return;
  readOnly=true;
  saveError='다른 탭에서 탐사가 변경됐어요. 새로고침하면 저장된 최신 기록으로 이어 할 수 있어요.';
  render();
});
window.addEventListener('pageshow', event=> { if(event.persisted) location.reload(); });
// Completed v0.1 missions also receive their one-time reward during migration.
if (!readOnly && isComplete(mission) && (!game.rewardedMissions.includes(mission.id)||!game.completedUnits?.includes(mission.unit))) persist();
render();


