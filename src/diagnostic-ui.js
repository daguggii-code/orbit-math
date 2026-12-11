import { unitOf } from './curriculum.js';
import { renderLesson } from './learning-ui.js';
import { diagnosticDone, recommendation } from './diagnostic.js';

export function diagnosticMarkup(d,feedback,icon) {
  if(diagnosticDone(d)) {
    const result=recommendation(d),unit=unitOf(result.unit);
    return `<main id="main" class="finish-page"><section class="finish-card"><span class="eyebrow">YOUR STARTING POINT</span><h1>여기서 탐사를 시작해 볼까요?</h1><p>추천 단계</p><h2>${unit.name}</h2><p>${unit.description}</p><ul class="diagnostic-results">${d.questions.map((q,i)=>`<li><span>${unitOf(q.unit).name}</span><strong>${result.statuses[i]}</strong></li>`).join('')}</ul><p class="finish-note">이번 4문제에서 혼자 처음에 해결한 문제는 ${result.independent}개예요.<br>짧은 시작 문제의 제안이에요. 모든 단원은 자유롭게 선택할 수 있어요.<br>확인하지 않은 덧셈·뺄셈 단계는 단원 목록에서 골라 연습해 보세요.</p><div class="finish-actions"><button class="primary" data-action="choose-unit" data-unit="${result.unit}">추천 단계 시작</button><button class="secondary" data-action="units" data-area="${d.area}">모든 단원 보기</button></div><p class="finish-note">시작 문제는 광석을 지급하지 않아요.</p><details class="diagnostic-retake"><summary>시작 문제 다시 풀기</summary><p>이전 시작 문제와 추천 결과를 새 4문제로 바꿉니다. 개인 미션과 기지는 유지돼요.</p><button class="secondary" data-action="diagnostic-reset">새 시작 문제 4개 풀기</button></details></section></main>`;
  }
  const mock={unit:d.questions[0].unit,current:d.current,questions:d.questions,responses:d.records.map(r=>r.response)};
  const meta={area:d.area,name:'나의 시작점 찾기',description:'개념과 연산 4문제로 시작할 단계를 찾아요. 기존 미션과 기지는 유지돼요. 시작 문제에는 광석 보상이 없어요.',count:4};
  return renderLesson(mock,feedback,icon,meta).replace('탐사 마무리','추천 결과 보기').replace('시간제한 없이 천천히 해도 괜찮아요.<br>도움을 받아도 보상은 같아요.','모르는 문제는 건너뛰어도 괜찮아요.<br>시작 문제에는 광석 보상이 없어요.').replace('<div class="learning-actions">',`<button class="text-button" data-action="diagnostic-skip" ${d.records[d.current].response.complete?'hidden':''}>이 문제는 다음에 도전</button><div class="learning-actions">`);
}
