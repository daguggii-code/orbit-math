export const FRACTION_DENOMINATORS = [2,3,4,5,6,8,10];
export const UNITS = [
  ['F-C1','분수의 의미','개념','같은 크기로 나눈 조각과 분수를 연결해요.'],
  ['F-C2','가분수·대분수','개념','조각을 1로 묶고, 1을 조각으로 풀어 봐요.'],
  ['F-A1','분수 덧셈 기초','덧셈','같은 크기의 조각을 모아 더해요.'],
  ['F-A2','분수 덧셈 받아올림','덧셈','모인 조각을 1로 교환해요.'],
  ['F-S1','분수 뺄셈 기초','뺄셈','조각을 빼고 남은 양을 알아봐요.'],
  ['F-S2','분수 뺄셈 받아내림','뺄셈','1을 조각으로 바꿔 빼 봐요.'],
  ['F-M1','분수 혼합 연습','종합','표현 변환과 덧셈·뺄셈을 함께 연습해요.'],
  ['F-R1','분수 전체 랜덤 도전','종합','전체 7단계를 골고루 섞은 10문제예요.'],
  ['D-C1','소수 첫째 자리','개념','1과 0.1의 관계를 알아봐요.'],
  ['D-C2','소수 둘째·셋째 자리','개념','0.01과 0.001의 자릿값을 알아봐요.'],
  ['D-A1','소수 덧셈 기초','덧셈','같은 자릿값끼리 모아 더해요.'],
  ['D-A2','소수 덧셈 받아올림','덧셈','10개를 윗자리 1개로 교환해요.'],
  ['D-S1','소수 뺄셈 기초','뺄셈','같은 자리에서 빼고 남은 수를 읽어요.'],
  ['D-S2','소수 뺄셈 받아내림','뺄셈','윗자리 1개를 아래 자리 10개로 바꿔요.'],
  ['D-M1','소수 혼합 연습','종합','자릿값과 덧셈·뺄셈을 함께 연습해요.'],
  ['D-R1','소수 전체 랜덤 도전','종합','전체 7단계를 골고루 섞은 10문제예요.']
].map(([id,name,group,description])=>({id,name,group,description,area:id[0],count:id.endsWith('R1')?10:6}));
export const unitOf = id => UNITS.find(u=>u.id===id);
export const nextUnit = id => UNITS[UNITS.findIndex(u=>u.id===id)+1] || null;
const integer = (r,min,max) => min+Math.floor(r()*(max-min+1));
const choose = (r,values) => values[integer(r,0,values.length-1)];
export const answerTicks = q => q.op==='+'?q.a+q.b:q.op==='-'?q.a-q.b:q.a;
export const decimalText = (ticks,p) => {
  const s=String(ticks).padStart(p+1,'0');
  return s.slice(0,-p)+'.'+s.slice(-p);
};
export const digits = (ticks,p) => String(ticks).padStart(p+1,'0').split('').map(Number);
export const PLACE_NAMES = ['1','0.1','0.01','0.001'];

export function generateCurriculumQuestion(unit,kind,index=0,random=Math.random) {
  if(!unitOf(unit) || unit.endsWith('R1')) throw Error('출제할 단원을 확인해 주세요.');
  if(unit.endsWith('M1')) {
    let source;
    if(kind==='model') source=(unit[0]==='F'?['F-C2','F-A2','F-S2']:['D-C2','D-A2','D-S2'])[index%3];
    else source=unit[0]+'-'+(index%3===0?'A1':index%3===1?'S1':choose(random,['A2','S2']));
    const q=generateCurriculumQuestion(source,kind,index,random);
    if(kind==='number' && index%3===0) {
      if(unit[0]==='F') {q.a=integer(random,1,q.d-1);q.b=q.d-q.a;q.format='free';}
      else {const scale=10**q.p;q.a=integer(random,1,scale-1);q.b=scale-q.a;q.unit='D-A2';q.activity='decimal-carry';}
    }
    if(kind==='number' && index%3===1) {q.b=q.a;q.format=q.area==='F'?'free':'decimal';}
    if(unit==='D-M1'&&kind==='number'&&index%3===2) {
      // Include operands with different written decimal lengths; align them only in the model.
      q.p=3;
      if(q.op==='+') {q.a=integer(random,0,2)*1000+800;q.b=integer(random,0,2)*1000+integer(random,2,9)*100+integer(random,1,9);}
      else {const whole=integer(random,1,9);q.a=whole*1000;q.b=integer(random,0,whole-1)*1000+integer(random,0,99)*10+integer(random,1,9);}
    }
    return {...q,pool:unit};
  }
  const q={unit,area:unit[0],kind,op:'read',format:unit[0]==='F'?'fraction':'decimal',activity:'select'};
  if(q.area==='F') {
    q.d=choose(random,['F-A1','F-A2'].includes(unit)?FRACTION_DENOMINATORS.slice(1):FRACTION_DENOMINATORS);
    const d=q.d;
    if(unit==='F-C1') {q.a=integer(random,1,d-1);q.b=0;q.activity=kind==='model'&&index%3===0?'partition':'select';}
    if(unit==='F-C2') {
      q.a=integer(random,1,3)*d+integer(random,1,d-1);q.b=0;
      q.format=['improper','mixed','both'][index%3];
      q.activity=['select','group','unpack'][index%3];
    }
    if(unit==='F-A1') {q.a=integer(random,1,d-2);q.b=integer(random,1,d-q.a-1);q.op='+';}
    if(unit==='F-A2') {
      const left=integer(random,2,d-1),right=integer(random,d-left+1,d-1);
      const w1=integer(random,0,2),w2=integer(random,0,3-w1);
      q.a=w1*d+left;q.b=w2*d+right;q.op='+';q.activity='add-exchange';q.format=['improper','mixed','both'][index%3];
    }
    if(unit==='F-S1') {
      const aw=integer(random,0,3),bw=integer(random,0,aw),ar=integer(random,1,d-1),br=integer(random,0,ar);
      q.a=aw*d+ar;q.b=bw*d+br;q.op='-';q.activity='remove';q.format='free';
    }
    if(unit==='F-S2') {
      const aw=integer(random,1,3),bw=integer(random,0,aw-1),ar=integer(random,0,d-2),br=integer(random,ar+1,d-1);
      q.a=aw*d+ar;q.b=bw*d+br;q.op='-';q.activity='sub-exchange';
      q.format=answerTicks(q)>d?['improper','mixed','both'][index%3]:'free';
    }
  } else {
    q.p=unit==='D-C1'?1:unit==='D-C2'?2+index%2:1+index%3;
    const p=q.p,scale=10**p;
    if(unit==='D-C1'||unit==='D-C2') {
      q.a=integer(random,1,Math.min(3*scale-1,2999));q.b=0;
      q.activity=kind==='model'&&index%3===0?'decimal-split':'decimal-build';
      if(q.activity==='decimal-split') q.a=10;
    } else if(unit==='D-A1') {
      const a=Array.from({length:p+1},()=>integer(random,0,4));
      const b=a.map((n,i)=>integer(random,i===p?1:0,9-n));
      q.a=Number(a.join(''));q.b=Number(b.join(''));q.op='+';q.activity='decimal-add';
    } else if(unit==='D-A2') {
      // The rightmost place always carries. Other places can create consecutive carries.
      const a=Array.from({length:p+1},(_,i)=>integer(random,i===p?1:0,i===0?3:9));
      const b=a.map((n,i)=>i===p?integer(random,10-n,9):integer(random,0,i===0?3:9));
      q.a=Number(a.join(''));q.b=Number(b.join(''));q.op='+';q.activity='decimal-carry';
    } else if(unit==='D-S1') {
      const a=Array.from({length:p+1},(_,i)=>integer(random,i===p?1:0,9));
      q.a=Number(a.join(''));q.b=Number(a.map(n=>integer(random,0,n)).join(''));q.op='-';q.activity='decimal-sub';
    } else if(unit==='D-S2') {
      const a=Array.from({length:p+1},(_,i)=>integer(random,i===0?1:0,i===0?9:8));
      const b=a.map((n,i)=>i===p?integer(random,n+1,9):i===0?integer(random,0,n-1):integer(random,0,9));
      q.a=Number(a.join(''));q.b=Number(b.join(''));q.op='-';q.activity='decimal-borrow';
    }
  }
  return q;
}

export function modelSpec(q) {
  const target=answerTicks(q);
  if(q.area==='D') {
    const a=digits(q.a,q.p),b=digits(q.b,q.p),goal=digits(target,q.p);
    if(q.activity==='decimal-split') {const start=Array(q.p+1).fill(0),end=[...start];start[q.p-1]=1;end[q.p]=10;return {type:q.activity,start,goal:end,b};}
    if(q.activity==='decimal-carry') return {type:q.activity,start:a.map((n,i)=>n+b[i]),goal,b};
    if(q.activity==='decimal-add'||q.activity==='decimal-sub'||q.activity==='decimal-borrow') return {type:q.activity,start:a,goal,b};
    return {type:'decimal-build',start:Array(q.p+1).fill(0),goal,b};
  }
  const d=q.d;
  if(['group','unpack','add-exchange','sub-exchange'].includes(q.activity)) {
    let w=0,n=q.a;
    if(q.activity==='unpack'||q.activity==='sub-exchange') {w=Math.floor(q.a/d);n=q.a%d;}
    if(q.activity==='add-exchange') {w=Math.floor(q.a/d)+Math.floor(q.b/d);n=q.a%d+q.b%d;}
    return {type:q.activity,startWhole:w,startPieces:n,goalWhole:q.activity==='unpack'?0:Math.floor(target/d),goalPieces:q.activity==='unpack'?target:target%d,removeWhole:Math.floor(q.b/d),removePieces:q.b%d};
  }
  return {type:q.activity,capacity:Math.max(d,Math.ceil(Math.max(q.a,target)/d)*d),target,initial:q.activity==='remove'?q.a:0};
}

export const ANSWER_FIELDS=['numerator','denominator','whole','improperNumerator','improperDenominator','decimal'];
export function initialResponse(q) {
  const spec=modelSpec(q);
  return {
    selected:Array.from({length:spec.initial||0},(_,i)=>i), partition:q.activity==='partition'?0:(q.d||0),
    wholes:spec.startWhole||0,pieces:spec.startPieces||0,counts:spec.start||[],applied:Array(q.area==='D'?q.p+1:0).fill(false),
    removedWhole:0,removedPieces:0,exchanges:0,
    numerator:'',denominator:'',whole:'',improperNumerator:'',improperDenominator:'',decimal:'',answerMode:'fraction',
    help:0,attempts:0,complete:false
  };
}

export function createCurriculumMission(unit='F-C1',random=Math.random) {
  const meta=unitOf(unit);if(!meta) throw Error('단원을 확인해 주세요.');
  let blueprint;
  if(meta.count===10) {
    const pool=UNITS.filter(u=>u.area===meta.area&&u.count===6).map(u=>u.id);
    blueprint=pool.map((source,i)=>({source,kind:[0,1,6].includes(i)?'model':'number',index:i}));
    for(let i=0;i<3;i++) blueprint.push({source:choose(random,pool),kind:i<2?'model':'number',index:integer(random,0,5)});
    for(let i=blueprint.length-1;i>0;i--) {const j=integer(random,0,i);[blueprint[i],blueprint[j]]=[blueprint[j],blueprint[i]];}
  } else blueprint=Array.from({length:6},(_,i)=>({source:unit,kind:i<3?'model':'number',index:i%3}));
  const seen=new Set();
  const questions=blueprint.map(({source,kind,index})=> {
    let q;
    for(let attempt=0;attempt<40;attempt++) {
      q=generateCurriculumQuestion(source,kind,meta.count===10?(index+attempt)%3:index,random);
      const key=JSON.stringify([q.unit,q.a,q.b,q.d,q.p,q.op,q.format,q.activity,kind]);
      if(!seen.has(key)) {seen.add(key);return q;}
    }
    // Deterministic random sources need a deterministic, bounded fallback as well.
    for(let attempt=1;attempt<=1000;attempt++) {
      let step=0;const alternate=()=>((attempt*73+(step++)*137)%997)/997;
      q=generateCurriculumQuestion(source,kind,meta.count===10?(index+attempt)%3:index,alternate);
      const key=JSON.stringify([q.unit,q.a,q.b,q.d,q.p,q.op,q.format,q.activity,kind]);
      if(!seen.has(key)) {seen.add(key);return q;}
    }
    throw Error('유효한 새 문제를 만들 수 없어요.');
  });
  return {version:2,id:crypto.randomUUID(),unit,current:0,questions,responses:questions.map(initialResponse)};
}

export function upgradeMission(m) {
  if(!m||m.version===2) return m;
  const next=structuredClone(m);next.version=2;
  next.questions=m.questions.map(q=>({...q,unit:'F-A1',area:'F',op:'+',format:'fraction',activity:'select'}));
  next.responses=m.responses.map((r,i)=>({...initialResponse(next.questions[i]),...r}));
  return next;
}

const validInt = value => /^\d{1,4}$/.test(String(value));
function fractionResult(n,d,w,q,format) {
  if(!validInt(n)||!validInt(d)||Number(d)===0||(format==='mixed'&&!validInt(w))) return 'invalid';
  const whole=format==='mixed'?Number(w):0;
  if((whole*Number(d)+Number(n))*q.d!==answerTicks(q)*Number(d)) return 'incorrect';
  if(format==='improper'&&Number(n)<Number(d)) return 'format';
  if(format==='mixed'&&(whole<1||Number(n)<=0||Number(n)>=Number(d))) return 'format';
  return 'correct';
}
export function decimalMilli(text) {
  const s=String(text).trim();
  if(!/^(?:\d{1,4}(?:\.\d*)?|\.\d+)$/.test(s)) return null;
  const [w='',f='']=s.split('.');
  if(f.length>3 && /[1-9]/.test(f.slice(3))) return null;
  return Number(w||0)*1000+Number(f.slice(0,3).padEnd(3,'0'));
}
export function checkAnswer(q,r) {
  if(q.area==='D') {const value=decimalMilli(r.decimal);return value===null?'invalid':value===answerTicks(q)*10**(3-q.p)?'correct':'incorrect';}
  if(q.format==='free'&&r.answerMode==='integer') {
    if(!validInt(r.whole)) return 'invalid';
    return Number(r.whole)*q.d===answerTicks(q)?'correct':'incorrect';
  }
  if(q.format==='both') {
    const a=fractionResult(r.improperNumerator,r.improperDenominator,0,q,'improper');
    const b=fractionResult(r.numerator,r.denominator,r.whole,q,'mixed');
    if(a==='correct'&&b==='correct') return 'correct';
    if(a==='invalid'||b==='invalid') return 'invalid';
    if(a==='incorrect'||b==='incorrect') return 'incorrect';
    if(a==='format'||b==='format') return 'format';
    return 'incorrect';
  }
  return fractionResult(r.numerator,r.denominator,r.whole,q,q.format);
}

export function checkCurriculumModel(q,r) {
  const s=modelSpec(q);
  if(q.area==='D') {
    if(!r.counts.every((v,i)=>v===s.goal[i])) return false;
    if(['decimal-add','decimal-sub','decimal-borrow'].includes(s.type)&&!s.b.every((v,i)=>!v||r.applied[i])) return false;
    return !['decimal-carry','decimal-borrow','decimal-split'].includes(s.type)||r.exchanges>0;
  }
  if('capacity' in s) return r.selected.length===s.target&&(s.type!=='partition'||r.partition===q.d);
  return r.wholes===s.goalWhole && r.pieces===s.goalPieces && r.exchanges>0
    &&(s.type!=='sub-exchange'||(r.removedWhole===s.removeWhole&&r.removedPieces===s.removePieces));
}

export function applyModelAction(q,response,action,index) {
  const r=structuredClone(response),s=modelSpec(q);
  if(r.complete) return r;
  if(action==='reset') return {...initialResponse(q),help:r.help,attempts:r.attempts};
  if(action==='piece'&&'capacity'in s) {
    const capacity=s.type==='partition'?r.partition:s.capacity;
    if(Number.isInteger(index)&&index>=0&&index<capacity) r.selected=r.selected.includes(index)?r.selected.filter(v=>v!==index):[...r.selected,index];
  }
  if(action==='partition'&&FRACTION_DENOMINATORS.includes(index)) {r.partition=index;r.selected=[];}
  if(q.area==='F'&&!('capacity'in s)) {
    if(action==='group'&&r.pieces>=q.d) {r.pieces-=q.d;r.wholes++;r.exchanges++;}
    if(action==='unpack'&&r.wholes>0) {r.wholes--;r.pieces+=q.d;r.exchanges++;}
    if(action==='remove-whole'&&s.type==='sub-exchange'&&r.wholes>0&&r.removedWhole<s.removeWhole) {r.wholes--;r.removedWhole++;}
    if(action==='remove-piece'&&s.type==='sub-exchange'&&r.pieces>0&&r.removedPieces<s.removePieces) {r.pieces--;r.removedPieces++;}
  }
  if(q.area==='D'&&Number.isInteger(index)&&index>=0&&index<=q.p) {
    if(action==='plus'&&s.type==='decimal-build'&&r.counts[index]<9) r.counts[index]++;
    if(action==='minus'&&s.type==='decimal-build'&&r.counts[index]>0) r.counts[index]--;
    if(action==='carry'&&index>0&&r.counts[index]>=10) {r.counts[index]-=10;r.counts[index-1]++;r.exchanges++;}
    if(action==='borrow'&&index<q.p&&r.counts[index]>0&&r.counts[index+1]<=89) {r.counts[index]--;r.counts[index+1]+=10;r.exchanges++;}
    if(action==='apply'&&!r.applied[index]) {
      if(s.type==='decimal-add') {r.counts[index]+=s.b[index];r.applied[index]=true;}
      if(['decimal-sub','decimal-borrow'].includes(s.type)&&r.counts[index]>=s.b[index]) {r.counts[index]-=s.b[index];r.applied[index]=true;}
    }
  }
  return r;
}

export function validQuestion(q) {
  if(!q||!unitOf(q.unit)||q.unit.endsWith('R1')||q.area!==q.unit[0]||!['model','number'].includes(q.kind)||!['read','+','-'].includes(q.op)) return false;
  if(!Number.isInteger(q.a)||!Number.isInteger(q.b)||q.a<0||q.b<0||answerTicks(q)<0) return false;
  if(q.pool&&(!unitOf(q.pool)||!q.pool.endsWith('M1')||q.pool[0]!==q.area)) return false;
  if(q.area==='F') {
    if(!FRACTION_DENOMINATORS.includes(q.d)||Math.max(q.a,q.b,answerTicks(q))>5*q.d||!['fraction','free','improper','mixed','both'].includes(q.format)) return false;
    if(['improper','mixed','both'].includes(q.format)&&(answerTicks(q)<=q.d||answerTicks(q)%q.d===0)) return false;
    if(!['select','partition','remove','group','unpack','add-exchange','sub-exchange'].includes(q.activity)) return false;
    const d=q.d;
    if(q.unit==='F-C1') return q.op==='read'&&q.a>0&&q.a<d&&q.b===0&&['partition','select'].includes(q.activity);
    if(q.unit==='F-C2') return q.op==='read'&&q.a>d&&q.a%d>0&&['select','group','unpack'].includes(q.activity);
    if(q.unit==='F-A1') return q.op==='+'&&q.a>0&&q.b>0&&q.a<d&&q.b<d&&(answerTicks(q)<d||(q.pool==='F-M1'&&answerTicks(q)===d))&&q.activity==='select';
    if(q.unit==='F-A2') return q.op==='+'&&q.a%d+q.b%d>d&&q.activity==='add-exchange';
    if(q.unit==='F-S1') return q.op==='-'&&Math.floor(q.a/d)>=Math.floor(q.b/d)&&q.a%d>=q.b%d&&q.activity==='remove';
    if(q.unit==='F-S2') return q.op==='-'&&q.a%d<q.b%d&&q.activity==='sub-exchange';
  } else {
    if(![1,2,3].includes(q.p)||Math.max(q.a,q.b,answerTicks(q))>10**(q.p+1)-1||q.format!=='decimal') return false;
    if(!['decimal-split','decimal-build','decimal-add','decimal-carry','decimal-sub','decimal-borrow'].includes(q.activity)) return false;
    const a=digits(q.a,q.p),b=digits(q.b,q.p);
    if(q.unit==='D-C1'||q.unit==='D-C2') return q.op==='read'&&q.a>0&&q.b===0&&['decimal-split','decimal-build'].includes(q.activity)&&(q.unit==='D-C1'?q.p===1:q.p>=2);
    if(q.unit==='D-A1') return q.op==='+'&&q.activity==='decimal-add'&&a.every((v,i)=>v+b[i]<=9);
    if(q.unit==='D-A2') return q.op==='+'&&q.activity==='decimal-carry'&&a.some((v,i)=>i>0&&v+b[i]>=10);
    if(q.unit==='D-S1') return q.op==='-'&&q.activity==='decimal-sub'&&a.every((v,i)=>v>=b[i]);
    if(q.unit==='D-S2') return q.op==='-'&&q.activity==='decimal-borrow'&&a.some((v,i)=>i>0&&v<b[i]);
  }
  return false;
}

export function isCurriculumMission(m) {
  const meta=m&&unitOf(m.unit);
  if(!meta||m.version!==2||typeof m.id!=='string'||!Number.isInteger(m.current)||m.current<0||m.current>=meta.count||!Array.isArray(m.questions)||m.questions.length!==meta.count||!Array.isArray(m.responses)||m.responses.length!==meta.count) return false;
  if(meta.count===10) {
    const pool=UNITS.filter(u=>u.area===meta.area&&u.count===6);
    if(!pool.every(u=>m.questions.some(q=>(q.pool||q.unit)===u.id))||m.questions.filter(q=>q.kind==='model').length!==5) return false;
  }
  return m.questions.every((q,i)=> {
    if(!validQuestion(q)||q.area!==meta.area||(meta.count===6&&(q.pool||q.unit)!==m.unit)) return false;
    if(meta.count===6&&q.kind!==(i<3?'model':'number')) return false;
    const r=m.responses[i];
    return validResponse(q,r)&&(i>=m.current||r.complete)&&(i<=m.current||!r.complete);
  });
}

export function validResponse(q,r) {
    const s=modelSpec(q);
    if(!r||!Array.isArray(r.selected)||new Set(r.selected).size!==r.selected.length||!r.selected.every(v=>Number.isInteger(v)&&v>=0&&v<(s.type==='partition'?r.partition:s.capacity||0))) return false;
    if(!ANSWER_FIELDS.every(key=>typeof r[key]==='string'&&(key==='decimal'?/^[\d.]{0,12}$/:/^\d{0,4}$/).test(r[key]))) return false;
    if(!['fraction','integer'].includes(r.answerMode)||!Number.isInteger(r.partition)||r.partition<0||r.partition>10) return false;
    if(!['wholes','pieces','removedWhole','removedPieces','exchanges','attempts','help'].every(key=>Number.isInteger(r[key])&&r[key]>=0&&r[key]<=9999)||r.help>2) return false;
    if(!Array.isArray(r.counts)||r.counts.length!==(q.area==='D'?q.p+1:0)||!r.counts.every(v=>Number.isInteger(v)&&v>=0&&v<=99)) return false;
    if(!Array.isArray(r.applied)||r.applied.length!==r.counts.length||!r.applied.every(v=>typeof v==='boolean')||typeof r.complete!=='boolean') return false;
    if(r.complete && !(q.kind==='model'?checkCurriculumModel(q,r):checkAnswer(q,r)==='correct')) return false;
    return true;
}
