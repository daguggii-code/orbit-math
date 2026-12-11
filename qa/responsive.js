import { createCurriculumMission, initialResponse } from '../src/curriculum.js';
import { renderLesson, unitsMarkup } from '../src/learning-ui.js';
import { createGame, availableLand, buyLand } from '../src/game-state.js';
import { baseMarkup } from '../src/base-ui.js';
import { createBaseView, defaultCamera } from '../src/base-view.js';
import { createClassroom, classroomAction } from '../src/classroom.js';
import { classroomMarkup, classroomSetup, teamNames } from '../src/classroom-ui.js';
import { createDiagnostic } from '../src/diagnostic.js';
import { diagnosticMarkup } from '../src/diagnostic-ui.js';
import { createPractice } from '../src/practice.js';
import { practiceEntry, practiceMarkup } from '../src/practice-ui.js';
import { completedCurriculumFixture, solveModel, answerResponse } from './learning-fixtures.js';

const widths=[360,390,600,768,820,1024,1280];
const heights={360:800,390:844,600:960,768:1024,820:1180,1024:768,1280:800};
const cases=[['home','실제 시작 화면'],['units','단원 선택'],['fraction-model','분수 10등분 조작'],['fraction-answer','가분수·대분수 두 답'],['random','10문제 진행 표시'],['decimal-build','소수 네 자리 구성'],['decimal-carry','소수 연속 교환'],['base','확장 기지·배치·상점'],['setup','8팀 퀴즈 설정'],['quiz','정답 공개·8팀 점수'],['result','8팀 동점 결과'],['recommendation','단계 추천 결과'],['practice-entry','추가 연습 선택'],['practice','추가 연습 학습 화면'],['practice-result','추가 연습 결과']];
const icon=()=>'<svg aria-hidden="true" width="19" height="19" viewBox="0 0 20 20"><path d="m4 10 4 4 8-8" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
const seeded=()=>.67;
function fixture(name) {
  const game={...createGame(),ores:2000};
  let html,base=false;
  if(name==='units')html=unitsMarkup('F',game,null);
  if(['fraction-model','fraction-answer','random','decimal-build','decimal-carry'].includes(name)) {
    const id=name==='random'?'D-R1':name==='decimal-build'?'D-C2':name==='decimal-carry'?'D-A2':name==='fraction-answer'?'F-A2':'F-C1';
    const m=createCurriculumMission(id,seeded);
    m.current=name==='fraction-answer'?5:name==='decimal-build'?1:name==='decimal-carry'?2:0;
    if(name==='fraction-model'){Object.assign(m.questions[0],{d:10,a:7,b:0,activity:'select'});m.responses[0]=initialResponse(m.questions[0]);}
    html=renderLesson(m,null,icon);
  }
  if(name==='base') {
    let full=game;while(availableLand(full).length){const t=availableLand(full)[0];full=buyLand(full,t.x,t.z);}
    full.inventory=[{id:'qa-lab',type:'lab',x:10,z:10},{id:'qa-robot',type:'robot',x:null,z:null}];
    html=baseMarkup(full,{itemId:'qa-robot',x:11,z:9},'qa-robot','화면 배치를 측정하는 테스트 기지예요.');
    return {html,game:full,base:true};
  }
  if(['quiz','setup','result'].includes(name)) {
    let c=createClassroom({unit:'F-A2',count:15,mode:'teams',names:Array.from({length:8},(_,i)=>'우리 함께 우주를 탐험하는 '+(i+1)+'팀'),duration:60},seeded);
    if(name==='setup')html=classroomSetup(c);
    else if(name==='quiz'){c=classroomAction(c,'reveal');html=classroomMarkup(c);}
    else {for(let i=0;i<c.questions.length;i++){c=classroomAction(c,'reveal');c=classroomAction(c,'next');}html=classroomMarkup(c);}
  }
  if(name==='recommendation'){
    const d=createDiagnostic('D',seeded);d.current=3;d.records.forEach(r=>r.skipped=true);html=diagnosticMarkup(d,null,icon);
  }
  if(name.startsWith('practice')) {
    const parent=completedCurriculumFixture('F-A2',seeded),p=createPractice(parent,seeded);
    if(name==='practice-entry')html=`<main class="finish-page"><section class="finish-card"><h1>탐사를 마쳤어요!</h1>${practiceEntry(parent,null)}</section></main>`;
    else {
      if(name==='practice-result'){p.questions.forEach((q,i)=>{p.responses[i]=q.kind==='model'?solveModel(q):answerResponse(q);p.responses[i].complete=true;});p.current=2;}
      html=practiceMarkup(p,null,icon);
    }
  }
  return {html,game,base};
}

const params=new URLSearchParams(location.search);
if(params.has('fixture')) {
  document.querySelector('style').remove();
  document.head.insertAdjacentHTML('beforeend','<link rel="stylesheet" href="../styles.css">');
  const name=params.get('fixture'),f=fixture(name);
  document.body.style.cssText='margin:0;padding:0';
  document.body.innerHTML=`<div class="app-shell">${f.html}</div>`;
  if(name==='setup') {document.querySelector('#class-mode').value='teams';document.querySelector('#team-setup').hidden=false;document.querySelector('#team-count').value='8';document.querySelector('#team-names').innerHTML=teamNames(8,Array.from({length:8},(_,i)=>'탐험대 '+(i+1)+'팀'));}
  if(f.base) {const view=createBaseView(document.querySelector('#base-canvas'),{game:f.game,camera:defaultCamera(),onCell(){},onItem(){}});view.update(f.game,{itemId:'qa-robot',x:11,z:9},'qa-robot');}
} else {
  const caseSelect=document.querySelector('#case'),widthSelect=document.querySelector('#width');
  caseSelect.innerHTML=cases.map(([id,label])=>`<option value="${id}">${label}</option>`).join('');
  widthSelect.innerHTML=widths.map(w=>`<option value="${w}" ${w===768?'selected':''}>${w}×${heights[w]}</option>`).join('');
  const escape=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
  function frame(name,width,hidden=false){const f=document.createElement('iframe');f.width=width;f.height=heights[width];f.title=cases.find(c=>c[0]===name)?.[1]||name;if(hidden)f.className='hidden-check';f.src=name==='home'?'../index.html':'responsive.html?fixture='+name;return f;}
  async function loaded(f) {await new Promise((resolve,reject)=>{f.onload=resolve;f.onerror=reject;});await new Promise(resolve=>setTimeout(resolve,80));}
  function measure(f,name,width) {
    const doc=f.contentDocument,root=doc.documentElement;
    const visible=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(e).visibility!=='hidden';};
    const controls=[...doc.querySelectorAll('button:not(:disabled),input:not([type=hidden]),select,summary')].filter(visible);
    const targetRect=e=>e.type==='checkbox'&&e.closest('label')?e.closest('label').getBoundingClientRect():e.getBoundingClientRect();
    const small=controls.filter(e=>{const r=targetRect(e);return r.width<43.5||r.height<43.5;}).map(e=>({label:e.getAttribute('aria-label')||e.textContent.trim().slice(0,28)||e.name,w:Math.round(targetRect(e).width),h:Math.round(targetRect(e).height)}));
    const overflow=[...doc.querySelectorAll('main,section,fieldset,.step-list,.equation,.learning-actions,.land-grid')].filter(visible).filter(e=>{const r=e.getBoundingClientRect();return r.left<-.5||r.right>width+.5;}).map(e=>e.className||e.tagName);
    return {name,width,height:heights[width],documentWidth:root.scrollWidth,overflow:[...new Set(overflow)],small};
  }
  document.querySelector('#show').onclick=async()=>{const box=document.querySelector('#preview');box.replaceChildren();const f=frame(caseSelect.value,Number(widthSelect.value));box.append(f);await loaded(f);};
  document.querySelector('#quick-previews').innerHTML=[['fraction-model',768,'분수 조작 768'],['fraction-answer',768,'분수 입력 768'],['decimal-build',390,'소수 구성 390'],['base',768,'기지 768'],['quiz',1024,'학급 퀴즈 1024']].map(([name,width,label])=>`<button data-case="${name}" data-width="${width}">${label}</button>`).join('');
  document.querySelector('#quick-previews').onclick=event=>{const b=event.target.closest('[data-case]');if(!b)return;caseSelect.value=b.dataset.case;widthSelect.value=b.dataset.width;document.querySelector('#show').click();};
  document.querySelector('#run').onclick=async()=> {
    const button=document.querySelector('#run'),status=document.querySelector('#status'),results=[];button.disabled=true;
    for(const width of widths)for(const [name]of cases){status.textContent=`${width}px · ${name} 검사 중`;const f=frame(name,width,true);document.body.append(f);await loaded(f);results.push(measure(f,name,width));f.remove();}
    window.responsiveResults=results;
    const failures=results.filter(r=>r.documentWidth>r.width||r.overflow.length);
    status.textContent=`${results.length}개 화면 검사 완료 · 가로 넘침 ${failures.length}개`;
    document.querySelector('#report').innerHTML=`<table><thead><tr><th>폭</th><th>가로 넘침</th><th>44px 미만 조작 버튼·입력</th></tr></thead><tbody>${widths.map(w=>{const rows=results.filter(r=>r.width===w);return `<tr><th>${w}px</th><td>${rows.filter(r=>r.documentWidth>w||r.overflow.length).map(r=>r.name+': '+r.documentWidth+' / '+r.overflow.join(', ')).join('<br>')||'없음'}</td><td>${rows.filter(r=>r.small.length).map(r=>r.name+': '+r.small.map(s=>escape(s.label)+' ('+s.w+'×'+s.h+')').join(', ')).join('<br>')||'없음'}</td></tr>`;}).join('')}</tbody></table><details><summary>전체 측정값 JSON</summary><pre>${escape(JSON.stringify(results,null,2))}</pre></details>`;
    button.disabled=false;
  };
  document.querySelector('#run').click();
}
