import { unitOf } from './curriculum.js';
import { renderLesson } from './learning-ui.js';
import { PRACTICE_COUNT, practiceDone } from './practice.js';

export function practiceEntry(mission,practice) {
  const existing=practice?.parentId===mission.id;
  return `<section class="practice-entry"><h2>조금 더 연습해 볼까요?</h2><p>이번 미션과 비슷한 ${PRACTICE_COUNT}문제예요. 도움을 받거나 다시 도전한 유형을 먼저 담아요.<br>원할 때만 풀면 돼요. 완료한 미션과 광석은 그대로이며, 추가 광석은 없어요.</p><button class="secondary" data-action="${existing?'practice-open':'practice-start'}">${existing?(practiceDone(practice)?'추가 연습 결과 보기':'추가 연습 이어 하기'):'추가 3문제 연습하기'}</button></section>`;
}

export function practiceMarkup(practice,feedback,icon) {
  const meta=unitOf(practice.unit);
  if(practiceDone(practice))return `<main id="main" class="finish-page"><section class="finish-card"><span class="eyebrow">EXTRA PRACTICE COMPLETE</span><h1>추가 연습도 마쳤어요!</h1><p>${meta.name} · ${PRACTICE_COUNT}문제 완료<br>스스로 한 번 더 생각해 봤어요.</p><p class="finish-note">원래 미션의 완료와 광석 보상은 그대로예요.<br>추가 연습에는 광석을 지급하지 않아요.</p><div class="finish-actions"><button class="primary" data-action="base">기지로 가기</button><button class="secondary" data-action="result">원래 미션 결과</button></div><button class="text-button" data-action="units" data-area="${meta.area}">다른 단원 고르기</button></section></main>`;
  return renderLesson(practice,feedback,icon,{area:meta.area,name:'선택 추가 연습',count:PRACTICE_COUNT,description:`${meta.name}에서 조금 더 연습해요. 원래 미션은 완료됐고 보상도 유지돼요.`,eyebrow:'EXTRA PRACTICE',returnAction:'result',returnLabel:'원래 미션 결과',lastLabel:'추가 연습 마무리',sidebarNote:'원할 때 쉬었다가 이어 풀 수 있어요.<br>추가 연습에는 광석을 지급하지 않아요.'});
}
