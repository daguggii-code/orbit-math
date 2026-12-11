import { UNITS, unitOf, modelSpec, answerTicks, decimalText, digits, PLACE_NAMES, checkAnswer, FRACTION_DENOMINATORS } from './curriculum.js';

export const fractionHTML = (n,d) => `<span class="fraction" aria-label="${d}분의 ${n}"><span>${n}</span><span>${d}</span></span>`;
export function fractionNumber(n,d) {
  const whole=Math.floor(n/d),rem=n%d;
  return whole?`<span class="mixed-display" aria-label="${whole}${rem?'과 '+d+'분의 '+rem:''}"><span class="whole-number">${whole}</span>${rem?fractionHTML(rem,d):''}</span>`:fractionHTML(n,d);
}
export function unitsMarkup(area,game,mission) {
  const units=UNITS.filter(u=>u.area===area);
  return `<main id="main" class="units-page"><div class="units-heading"><span class="eyebrow">CHOOSE YOUR MISSION</span><h1>어디부터 탐험할까요?</h1><p>추천 순서대로 해도, 원하는 단원부터 해도 좋아요. 모든 단계가 열려 있어요.</p></div><div class="area-switch" role="group" aria-label="학습 영역"><button class="${area==='F'?'active':''}" data-action="units" data-area="F" aria-pressed="${area==='F'}">½ 분수 탐사</button><button class="${area==='D'?'active':''}" data-action="units" data-area="D" aria-pressed="${area==='D'}">0.1 소수 탐사</button></div>
  ${mission&&!mission.responses.every(r=>r.complete)?`<div class="resume-unit"><span><strong>${unitOf(mission.unit).name}</strong> · ${mission.responses.filter(r=>r.complete).length}/${mission.questions.length}문항 완료</span><button class="secondary" data-action="continue">이어서 풀기</button></div>`:''}
  <section class="diagnostic-entry"><div><h2>어디서 시작할지 고민되나요?</h2><p>시작 문제 4개로 알맞은 단계를 찾아요. 광석 보상 없이 현재 미션은 유지돼요.</p></div><button class="primary" data-action="diagnostic" data-area="${area}">${game.diagnostic?.area===area ? '시작 문제·추천 보기' : '시작점 찾기'}</button></section><div class="unit-groups">${['개념','덧셈','뺄셈','종합'].map(group=>`<section class="unit-group"><h2>${group==='종합'?'함께 연습하기':group+' 탐사'}</h2><div class="unit-card-grid">${units.filter(u=>u.group===group).map(u=>{const complete=(game.completedUnits||[]).includes(u.id),index=units.indexOf(u);return `<article class="unit-card ${u.count===10?'random-unit':''}"><div class="unit-card-top"><span>STEP ${String(index+1).padStart(2,'0')}</span><span class="unit-badge">${complete?'완료한 단계':u.count===10?'전체 랜덤':'자유롭게 선택'}</span></div><h3>${u.name}</h3><p>${u.description}</p><div class="unit-card-bottom"><span>${u.count===10?'개념 5개 · 숫자 입력 5개':'개념 3개 · 숫자 입력 3개'}</span><button class="primary" data-action="choose-unit" data-unit="${u.id}" aria-label="${u.name} ${complete?'다시 탐사':'시작'}">${complete?'다시 탐사':'탐사 시작'}</button></div></article>`;}).join('')}</div></section>`).join('')}</div></main>`;
}

function staticFractionBars(q,n=q.a,color='mint') {
  return `<div class="fraction-model-stack" role="img" aria-label="${q.d}등분 막대에서 ${n}조각"><span class="model-whole-note">막대 하나가 1이에요 · 같은 크기로 ${q.d}등분</span>${Array.from({length:Math.max(1,Math.ceil(n/q.d))},(_,row)=>`<div class="fraction-bar" style="--parts:${q.d}">${Array.from({length:q.d},(_,i)=>`<span class="piece ${row*q.d+i<n?color:''}">${row*q.d+i<n?'●':''}</span>`).join('')}</div>`).join('')}</div>`;
}
function staticDecimal(q,ticks=q.a) {
  const values=digits(ticks,q.p);
  return `<div class="decimal-visual" role="img" aria-label="${values.map((v,i)=>PLACE_NAMES[i]+' 단위 '+v+'개').join(', ')}">${values.map((v,i)=>`<div class="place-static"><strong>${PLACE_NAMES[i]}</strong><div class="place-dots">${Array.from({length:v},()=>'<i></i>').join('')||'<span>0개</span>'}</div><span>${v}개</span></div>`).join('')}</div>`;
}
export function modelMarkup(q,r) {
  const s=modelSpec(q),disabled=r.complete?'disabled':'';
  if(q.area==='F'&&'capacity'in s) {
    const cap=s.type==='partition'?r.partition:s.capacity;
    return `<div class="model-manipulation">${s.type==='partition'?`<label class="partition-control">막대 하나를 같은 크기로 <select id="partition-select" aria-label="같은 크기로 나눌 조각 수" ${disabled}><option value="0">선택</option>${FRACTION_DENOMINATORS.map(d=>`<option value="${d}" ${r.partition===d?'selected':''}>${d}등분</option>`).join('')}</select>해 주세요.</label>`:''}<div class="answer-label"><strong>${s.type==='remove'?'남은 조각':'내가 만든 분수'}</strong><span id="selected-count">${r.selected.length}조각 선택</span></div><div class="interactive-stack" role="group" aria-label="분수 조각 선택">${cap?Array.from({length:Math.ceil(cap/(s.type==='partition'?cap:q.d))},(_,row)=>{const d=s.type==='partition'?cap:q.d;return `<div class="fraction-bar interactive" style="--parts:${d}">${Array.from({length:d},(_,i)=>{const index=row*d+i;return `<button type="button" data-piece="${index}" aria-label="${row+1}번째 막대 ${i+1}번째 조각" aria-pressed="${r.selected.includes(index)}" class="piece ${r.selected.includes(index)?'selected':''}" ${disabled}>${r.selected.includes(index)?'✓':'·'}</button>`;}).join('')}</div>`;}).join(''):'<div class="unsplit-bar">아직 나누지 않은 전체 1</div>'}</div>${q.d>=8?'<p class="piece-scroll-note">조각이 다 보이지 않으면 조각 영역을 좌우로 밀어 보세요.</p>':''}<p class="input-tip">${s.type==='remove'?'뺄 만큼 조각을 눌러 지워 보세요.':'빈 조각을 누르면 색칠되고, 다시 누르면 지워져요.'}</p></div>`;
  }
  if(q.area==='F') {
    return `<div class="exchange-workbench"><div class="exchange-piles"><div><strong>전체 1</strong><div class="whole-blocks">${Array.from({length:r.wholes},()=>'<span>1</span>').join('')||'<small>0개</small>'}</div><span>${r.wholes}개</span></div><div><strong>${q.d}분의 1 조각</strong><div class="fraction-tokens" style="--parts:${q.d}">${Array.from({length:r.pieces},()=>'<i></i>').join('')||'<small>0개</small>'}</div><span>${r.pieces}개</span></div></div><div class="exchange-buttons"><button data-model="group" class="secondary" ${r.wholes>=5||r.pieces<q.d||r.complete?'disabled':''}>${q.d}조각을 1로 묶기</button><button data-model="unpack" class="secondary" ${r.wholes<1||r.pieces+q.d>50||r.complete?'disabled':''}>1을 ${q.d}조각으로 풀기</button></div>${s.type==='sub-exchange'?`<div class="subtract-controls"><span>뺀 양: 정수 ${r.removedWhole}개 · 조각 ${r.removedPieces}개</span><div><button data-model="remove-whole" class="secondary" ${r.wholes<1||r.removedWhole>=s.removeWhole||r.complete?'disabled':''}>정수 1개 빼기</button><button data-model="remove-piece" class="secondary" ${r.pieces<1||r.removedPieces>=s.removePieces||r.complete?'disabled':''}>조각 1개 빼기</button></div></div>`:''}</div>`;
  }
  return `<div class="place-workbench" style="--places:${q.p+1}">${r.counts.map((count,i)=>`<section class="place-column" aria-label="${PLACE_NAMES[i]} 자리"><strong class="place-value">${PLACE_NAMES[i]}</strong><div class="place-dots">${Array.from({length:count},()=>'<i></i>').join('')||'<span>0개</span>'}</div><strong class="place-count">${count}<small>개</small></strong><div class="place-actions">${s.type==='decimal-build'?`<div class="place-plusminus"><button data-model="minus" data-index="${i}" aria-label="${PLACE_NAMES[i]} 한 개 줄이기" ${!count||r.complete?'disabled':''}>−</button><button data-model="plus" data-index="${i}" aria-label="${PLACE_NAMES[i]} 한 개 늘리기" ${count>=9||r.complete?'disabled':''}>＋</button></div>`:''}${s.type==='decimal-carry'&&i>0?`<button class="place-exchange" data-model="carry" data-index="${i}" aria-label="${PLACE_NAMES[i]} 10개를 ${PLACE_NAMES[i-1]} 1개로 교환" ${count<10||r.complete?'disabled':''}>10개 묶기</button>`:''}${['decimal-split','decimal-borrow'].includes(s.type)&&i<q.p?`<button class="place-exchange" data-model="borrow" data-index="${i}" aria-label="${PLACE_NAMES[i]} 1개를 ${PLACE_NAMES[i+1]} 10개로 교환" ${count<1||r.complete?'disabled':''}>아래 자리로 교환</button>`:''}${['decimal-add','decimal-sub','decimal-borrow'].includes(s.type)?`<button class="place-apply" data-model="apply" data-index="${i}" aria-label="${PLACE_NAMES[i]} ${s.b[i]}개 ${s.type==='decimal-add'?'더하기':'빼기'}" ${!s.b[i]||r.applied[i]||r.complete||(s.type!=='decimal-add'&&count<s.b[i])?'disabled':''}>${r.applied[i]?'완료':s.b[i]+'개 '+(s.type==='decimal-add'?'더하기':'빼기')}</button>`:''}</div></section>`).join('')}</div>`;
}

function input(name,label,value,disabled,decimal=false) {
  return `<label><span class="sr-only">${label}</span><input id="${decimal?'decimal-answer':'answer-'+name}" name="${name}" aria-label="${label}" type="text" inputmode="${decimal?'decimal':'numeric'}" autocomplete="off" maxlength="${decimal?12:4}" placeholder="${label}" value="${value}" ${disabled}></label>`;
}
function fractionFields(r,mode,disabled,prefix='') {
  return `<div class="fraction-answer-fields">${mode==='mixed'?`<div class="whole-field">${input('whole','정수 부분',r.whole,disabled)}</div>`:''}<div class="fraction-fields">${input(prefix?'improperNumerator':'numerator',prefix?'가분수 분자':'분자',prefix?r.improperNumerator:r.numerator,disabled)}<div class="fraction-line"></div>${input(prefix?'improperDenominator':'denominator',prefix?'가분수 분모':'분모',prefix?r.improperDenominator:r.denominator,disabled)}</div></div>`;
}
function answerMarkup(q,r,feedback) {
  const disabled=r.complete?'disabled':'';
  if(q.area==='D') return `<form id="answer-form" novalidate><div class="decimal-answer"><label for="decimal-answer">나의 답</label>${input('decimal','소수 답',r.decimal,disabled,true)}<p>소수점 위치를 살펴보세요. 끝에 붙은 0은 달라도 괜찮아요.</p></div><button hidden type="submit">답 확인</button></form>`;
  if(q.format==='both') {
    const improper=feedback&&checkAnswer({...q,format:'improper'},{...r,numerator:r.improperNumerator,denominator:r.improperDenominator})==='correct';
    const mixed=feedback&&checkAnswer({...q,format:'mixed'},r)==='correct';
    return `<form id="answer-form" novalidate><div class="both-answers"><fieldset class="${improper?'answer-good':''}"><legend>가분수 ${improper?'· 맞았어요':''}</legend>${fractionFields(r,'improper',disabled,'improper')}</fieldset><fieldset class="${mixed?'answer-good':''}"><legend>대분수 ${mixed?'· 맞았어요':''}</legend>${fractionFields(r,'mixed',disabled)}</fieldset></div><p class="input-tip">두 표현을 모두 써 주세요. 약분하지 않아도 돼요.</p><button hidden type="submit">답 확인</button></form>`;
  }
  return `<form id="answer-form" novalidate><div class="answer-input"><span>${q.format==='mixed'?'대분수로':q.format==='improper'?'가분수로':'나의 답'}</span>${q.format==='free'&&r.answerMode==='integer'?input('whole','정수 답',r.whole,disabled):fractionFields(r,q.format,disabled)}<span class="input-note">약분하지 않아도<br>정답이에요.</span></div>${q.format==='free'?`<button type="button" data-action="answer-mode" class="text-button">${r.answerMode==='integer'?'분수로 입력하기':'정수로 입력하기'}</button>`:''}<button hidden type="submit">답 확인</button></form>`;
}

export function lessonCopy(q) {
  const target=answerTicks(q),s=modelSpec(q),number=q.kind==='number';
  let title,sub,hint,solution;
  if(q.area==='F') {
    const result=target%q.d?`${Math.floor(target/q.d)?Math.floor(target/q.d)+'과 ':''}${target%q.d}/${q.d}`:String(target/q.d);
    if(q.unit==='F-C1') {
      title=number?'색칠된 부분을 분수로 나타내세요.':q.activity==='partition'?'전체 1을 같은 크기로 나눠 볼까요?':'분수만큼 조각을 선택해 볼까요?';
      sub=number?'막대 하나가 1이에요. 전체 조각 수와 색칠된 조각 수를 살펴보세요.':`막대 하나를 ${q.d}등분한 조각 중 ${target}조각을 골라 주세요.`;
      hint=`분모는 전체를 같은 크기로 나눈 수, 분자는 선택한 조각 수예요. ${q.d}등분한 막대를 살펴보세요.`;
      solution=`전체 1을 ${q.d}등분하고 그중 ${target}조각을 고르면 ${target}/${q.d}예요. 약분할 필요 없이 그대로 쓰면 돼요.`;
    } else if(q.unit==='F-C2') {
      title=number?'같은 수를 다른 분수 표현으로 써 볼까요?':s.type==='unpack'?'전체 1을 분수 조각으로 풀어 볼까요?':s.type==='group'?'조각을 묶어 대분수를 만들어 볼까요?':'분수만큼 막대에 조각을 채워 볼까요?';
      sub=number?({improper:'가분수로 입력해 주세요.',mixed:'대분수로 입력해 주세요.',both:'가분수와 대분수 두 가지로 입력해 주세요.'}[q.format]):s.type==='unpack'?'전체 1을 모두 풀어서 분수 조각으로 나타내세요.':s.type==='group'?`${q.d}조각씩 묶어 전체 1을 만들고, 남은 조각은 그대로 두세요.`:`모두 합쳐 ${target}조각을 선택해 주세요. 막대 하나가 1이에요.`;
      hint=`${q.d}조각이 모이면 전체 1이에요. 막대에 가득 찬 묶음과 남은 조각을 구분해 보세요.`;
      solution=`${target}조각을 ${q.d}개씩 묶으면 전체 1이 ${Math.floor(target/q.d)}개, 남은 조각이 ${target%q.d}개예요. ${target}/${q.d}와 ${result}는 같은 값이에요. 약분하지 않아도 돼요.`;
    } else {
      const add=q.op==='+';
      title=number?`두 분수의 ${add?'합을':'차를'} 구해 볼까요?`:s.type==='add-exchange'?'모인 조각을 전체 1로 교환해 볼까요?':s.type==='sub-exchange'?'전체 1을 조각으로 바꿔 빼 볼까요?':add?'두 분수를 합치면 몇 조각일까요?':'조각을 빼면 얼마나 남을까요?';
      sub=number?`${q.format==='both'?'가분수와 대분수 두 가지로':q.format==='mixed'?'대분수로':q.format==='improper'?'가분수로':'분수 또는 정수로'} 답해 주세요. 약분하지 않아도 돼요.`:s.type==='add-exchange'?`분수 조각 ${q.d}개를 전체 1로 묶고, 남은 조각을 살펴보세요.`:s.type==='sub-exchange'?'전체 1을 풀어 조각을 만든 다음, 둘째 수만큼 정수와 조각을 빼세요.':add?'아래 빈 막대에 합친 만큼 조각을 칠해 주세요.':'처음 수에서 둘째 수만큼 조각을 눌러 지워 주세요.';
      hint=s.type==='sub-exchange'?`조각이 모자라면 전체 1을 ${q.d}조각으로 교환할 수 있어요.`:s.type==='add-exchange'?`한 막대를 채우는 ${q.d}조각은 전체 1과 같아요.`:`조각 크기는 모두 ${q.d}분의 1로 같아요. 조각 수를 ${add?'합쳐':'빼'} 보세요.`;
      solution=s.type==='sub-exchange'?`처음 수에서 전체 1을 풀면 정수 ${Math.floor(q.a/q.d)-1}개와 조각 ${q.a%q.d+q.d}개예요. 여기에서 정수 ${Math.floor(q.b/q.d)}개와 조각 ${q.b%q.d}개를 빼면 ${result}가 남아요.`:`${q.a}/${q.d} ${q.op==='+'?'+':'−'} ${q.b}/${q.d} = ${target}/${q.d}예요.${s.type==='add-exchange'?` ${q.d}조각씩 묶으면 ${result}예요.`:''} 분모는 조각의 크기를 나타내므로 그대로 두세요.`;
    }
  } else {
    title=q.op==='read'?(number?'모형을 소수로 나타내세요.':s.type==='decimal-split'?'한 단위를 더 작은 단위로 바꿔 볼까요?':'자릿값으로 소수를 만들어 볼까요?'):number?`두 소수의 ${q.op==='+'?'합을':'차를'} 구해 볼까요?`:s.type==='decimal-carry'?'10개를 윗자리 1개로 교환해 볼까요?':s.type==='decimal-borrow'?'윗자리에서 빌려 와서 빼 볼까요?':q.op==='+'?'같은 자리의 단위를 더해 볼까요?':'같은 자리의 단위를 빼 볼까요?';
    sub=q.op==='read'?(number?'각 자리에 놓인 단위의 수를 읽고 소수점 위치를 확인하세요.':s.type==='decimal-split'?`${PLACE_NAMES[q.p-1]} 1개를 ${PLACE_NAMES[q.p]} 10개로 바꿔 주세요.`:'위의 소수와 같은 값이 되도록 각 자리의 단위를 늘리거나 줄여 주세요.'):number?'소수점을 맞추고 같은 자릿값끼리 계산하세요.':s.type==='decimal-carry'?'두 수의 단위를 모아 놓았어요. 10개 이상인 자리를 찾아 묶어 주세요.':s.type==='decimal-borrow'?'뺄 단위가 부족한 자리에는 윗자리에서 교환해 가져오세요.':`각 자리의 버튼으로 둘째 수만큼 ${q.op==='+'?'더해':'빼'} 주세요.`;
    hint=`오른쪽으로 한 자리 내려가면 단위의 크기는 10분의 1이 돼요. ${s.type==='decimal-borrow'?'윗자리 1개를 아래 자리 10개로 바꾸면 값은 같아요.':s.type==='decimal-carry'?'같은 단위 10개는 윗자리 1개와 같아요.':'소수점 왼쪽은 1, 오른쪽은 0.1·0.01·0.001 자리예요.'}`;
    solution=q.op==='read'?s.type==='decimal-split'?`${PLACE_NAMES[q.p-1]} 한 개는 ${PLACE_NAMES[q.p]} 열 개와 같아요. 교환해도 전체 값 ${decimalText(target,q.p)}는 바뀌지 않아요.`:`${digits(target,q.p).map((v,i)=>PLACE_NAMES[i]+' 단위 '+v+'개').join(', ')}를 모으면 ${decimalText(target,q.p)}예요.`:`소수점을 맞춰 ${decimalText(q.a,q.p)} ${q.op==='+'?'+':'−'} ${decimalText(q.b,q.p)}를 계산해요. ${decimalExplanation(q).join(' ')} 결과는 ${decimalText(target,q.p)}예요.`;
  }
  return {title,sub,hint,solution};
}
function decimalExplanation(q) {
  const a=digits(q.a,q.p),b=digits(q.b,q.p),steps=[];
  if(q.op==='+') {
    a.forEach((_,i)=>a[i]+=b[i]);
    for(let i=q.p;i>0;i--) if(a[i]>=10) {a[i]-=10;a[i-1]++;steps.push(`${PLACE_NAMES[i]} 10개를 ${PLACE_NAMES[i-1]} 1개로 교환해요.`);}
    if(!steps.length) steps.push('같은 자릿값끼리 더하면 돼요.');
  } else for(let i=q.p;i>=0;i--) {
    if(a[i]<b[i]) {
      let donor=i-1;while(donor>=0&&!a[donor]) donor--;
      for(let j=donor;j<i;j++) {a[j]--;a[j+1]+=10;steps.push(`${PLACE_NAMES[j]} 1개를 ${PLACE_NAMES[j+1]} 10개로 교환해요.`);}
    }
    a[i]-=b[i];
  }
  return steps;
}

export function renderLesson(mission,feedback,icon,context=null) {
  const q=mission.questions[mission.current],r=mission.responses[mission.current],meta=context||unitOf(mission.unit),copy=lessonCopy(q),model=q.kind==='model';
  const {equation,reference}=questionPresentation(q);
  const progress=mission.responses.filter(x=>x.complete).length;
  return `<main id="main" class="lesson-page"><div class="lesson-top"><button class="back-link" data-action="${meta.returnAction||'units'}" data-area="${meta.area}">${icon('grid',17)} ${meta.returnLabel||'단원 선택'}</button><span>${meta.area==='F'?'분수':'소수'} 탐사 <span class="breadcrumb">/</span> ${meta.name}</span><span class="lesson-count">${mission.current+1} <span>/ ${mission.questions.length}</span></span></div><div class="lesson-layout"><aside class="mission-sidebar"><div class="mission-name"><span class="eyebrow">${meta.eyebrow||(meta.count===10?'RANDOM CHALLENGE':'LEARNING MISSION')}</span><h2>${meta.name}</h2><p>${meta.description}</p></div><ol class="step-list">${mission.questions.map((p,i)=>`<li class="${i===mission.current?'current':''} ${mission.responses[i].complete?'done':''}" ${i===mission.current?'aria-current="step"':''}><span class="step-dot">${mission.responses[i].complete?icon('check',13):i+1}</span><span>${p.kind==='model'?'모형으로 알아보기':'수로 나타내기'}<small>${unitOf(p.unit).name}</small></span></li>`).join('')}</ol><div class="sidebar-bottom"><span>${progress} / ${mission.questions.length} 완료</span><div class="progress-track"><div style="width:${progress/mission.questions.length*100}%"></div></div><p>${meta.sidebarNote||'시간제한 없이 천천히 해도 괜찮아요.<br>도움을 받아도 보상은 같아요.'}</p></div></aside><section class="learning-card" aria-labelledby="question-title"><div class="question-meta"><span class="question-kind">${model?'개념 조작':'숫자 입력'}</span><span>${unitOf(q.unit).name}</span></div><h1 id="question-title" tabindex="-1">${copy.title}</h1><p class="question-sub">${copy.sub}</p><div class="equation">${equation}</div><div class="model-area">${reference}</div><div id="answer-workspace">${model?modelMarkup(q,r):answerMarkup(q,r,feedback)}</div><div class="feedback ${feedback?.type||(r.complete?'correct':'')}" role="status" aria-live="polite">${feedback?.message||(r.complete?'맞았어요! 다음 문제로 탐사를 이어가세요.':'')}</div>${r.help?`<aside class="hint-panel"><span class="hint-icon">${icon('bulb',21)}</span><div><strong>${r.help===1?'그림 힌트':'함께 풀어봐요'}</strong><p>${r.help===1?copy.hint:copy.solution}</p></div></aside>`:''}<div class="learning-actions"><div class="help-actions">${!r.complete?`<button class="hint-button" data-action="hint">${icon('bulb',19)} 그림 힌트</button>${r.help?'<button class="text-button" data-action="solution">풀이 도움</button>':''}${model?'<button class="text-button" data-model="reset">모형 처음으로</button>':''}`:`<span class="success-note">${icon('star',18)} 한 걸음 더 탐사했어요!</span>`}</div><button class="primary check-button" data-action="${r.complete?'next':'check'}">${r.complete?(mission.current===mission.questions.length-1?(meta.lastLabel||'탐사 마무리'):'다음 문제'):'답 확인'} ${icon(r.complete?'chevron':'check',19)}</button></div></section></div><div class="lesson-footnote">${icon('home',15)} 문제·입력·모형·도움 단계는 이 브라우저에 저장돼요.</div></main>`;
}

export function questionPresentation(q) {
  const model=q.kind==='model';
  let equation;
  if(q.op==='read') {
    if(!model && q.unit!=='F-C2') equation='<span class="read-model-label">모형을 보고 수를 읽어 보세요</span>';
    else if(q.area==='D') equation=`<span class="decimal-equation" aria-label="${decimalText(q.a,q.p)}">${decimalText(q.a,q.p)}</span>`;
    else equation=q.unit==='F-C2'&&q.format==='improper'?fractionNumber(q.a,q.d):fractionHTML(q.a,q.d);
  } else {
    const operand=n=>q.pool==='D-M1'?decimalText(n,q.p).replace(/0+$/,'').replace(/\.$/,''):decimalText(n,q.p);
    equation=`${q.area==='F'?fractionNumber(q.a,q.d):`<span class="decimal-equation">${operand(q.a)}</span>`}<span class="operator">${q.op==='+'?'+':'−'}</span>${q.area==='F'?fractionNumber(q.b,q.d):`<span class="decimal-equation">${operand(q.b)}</span>`}<span class="operator">=</span><span class="equation-question">?</span>`;
  }
  let reference;
  if(q.op==='read') reference=q.area==='F'?staticFractionBars(q):staticDecimal(q);
  else if(q.area==='F') reference=`<div class="operand-models"><div><span class="operand-label">처음 수</span>${staticFractionBars(q,q.a)}</div><div><span class="operand-label">${q.op==='+'?'더할 수':'뺄 수'}</span>${staticFractionBars(q,q.b,'purple')}</div></div>`;
  else reference=`<div class="decimal-aligned" aria-label="소수점을 맞춘 계산"><div>${decimalText(q.a,q.p)}</div><div><span>${q.op==='+'?'+':'−'}</span>${decimalText(q.b,q.p)}</div></div>`;
  return {equation,reference};
}


