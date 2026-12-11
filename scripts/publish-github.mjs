// Uses Git Credential Manager's standard Git protocol. Credentials stay in memory and are never logged.
import { spawn } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const owner='daguggii-code',repo='orbit-math';
const publish=process.argv.includes('--publish');
const gitArgs=['-c',`safe.directory=${root.replaceAll('\\','/').replace(/\/$/,'')}`,'-c','credential.useHttpPath=false'];
function command(args,{input='',interactive=false,quiet=false}={}) {
  return new Promise((resolve,reject)=>{
    const child=spawn('git',[...gitArgs,...args],{cwd:root,env:{...process.env,GCM_INTERACTIVE:interactive?'Auto':'Never',GIT_TERMINAL_PROMPT:'0'},windowsHide:true,stdio:['pipe','pipe','pipe']});
    let stdout='',stderr='';child.stdout.on('data',b=>{stdout+=b;});child.stderr.on('data',b=>{stderr+=b;});child.on('error',reject);
    child.on('close',code=>resolve({code,stdout,stderr:quiet?'':stderr}));child.stdin.end(input);
  });
}
const credential=await command(['credential','fill'],{input:`protocol=https\nhost=github.com\nusername=${owner}\n\n`,interactive:publish,quiet:true});
const fields=Object.fromEntries(credential.stdout.trim().split('\n').map(line=>{const i=line.indexOf('=');return i<0?['','']:[line.slice(0,i),line.slice(i+1)];}));
if(credential.code!==0||!fields.password){console.log('GitHub Git 연결 인증이 필요합니다. --publish 실행 시 표시되는 인증 창은 사용자가 직접 완료해야 합니다.');process.exit(20);}
const token=fields.password;
async function api(path,method='GET',body) {
  const r=await fetch(`https://api.github.com${path}`,{method,headers:{Accept:'application/vnd.github+json',Authorization:`Bearer ${token}`,'X-GitHub-Api-Version':'2026-03-10','User-Agent':'orbit-math-publisher',...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});
  const data=r.status===204?null:await r.json();return {status:r.status,data};
}
const identity=await api('/user');
if(identity.status!==200||identity.data.login.toLowerCase()!==owner.toLowerCase())throw Error('로그인된 Git 계정이 대상 GitHub 계정과 일치하지 않습니다.');
console.log('GitHub Git 인증 확인:',identity.data.login);
const stored=await command(['credential','approve'],{input:`protocol=https\nhost=github.com\nusername=${owner}\npassword=${token}\n\n`,quiet:true});
if(stored.code!==0)throw Error('GitHub 연결 정보를 Git Credential Manager에 저장하지 못했습니다.');
if(!publish)process.exit(0);

let target=await api(`/repos/${owner}/${repo}`);
if(target.status===404){target=await api('/user/repos','POST',{name:repo,description:'궤도 탐험대 — 분수와 소수로 떠나는 수학 탐사',private:false,auto_init:false});if(target.status!==201)throw Error(`저장소 생성 실패 (HTTP ${target.status}).`);console.log('공개 저장소 생성:',target.data.html_url);}
else if(target.status!==200)throw Error(`저장소 확인 실패 (HTTP ${target.status}).`);
if(target.data.private)throw Error('기존 비공개 저장소는 자동으로 공개 전환하지 않습니다.');

const run=async args=>{const r=await command(args);if(r.code!==0)throw Error(`Git ${args[0]} 실패: ${r.stderr.trim()}`);return r.stdout.trim();};
await run(['config','user.name',owner]);await run(['config','user.email',`${identity.data.id}+${owner}@users.noreply.github.com`]);
await run(['branch','-M','main']);
const publicURL=`https://${owner}.github.io/${repo}/`;
const info=await api(`/repos/${owner}/${repo}`,'PATCH',{homepage:publicURL});
if(info.status!==200)throw Error(`저장소 게임 주소 연결 실패 (HTTP ${info.status}).`);
const htmlPath=new URL('../index.html',import.meta.url),html=await readFile(htmlPath,'utf8');
const imageURL=new URL('assets/social/og-image.jpg',publicURL).href;
let updated=html.replace(/(<meta (?:property="og:image"|name="twitter:image") content=")[^"]*(")/g,(_,a,b)=>a+imageURL+b);
updated=updated.replace(/\n\s*<meta property="og:url"[^>]*>/g,'').replace(/\n\s*<link rel="canonical"[^>]*>/g,'');
updated=updated.replace('  <!-- social-preview:end -->',`  <meta property="og:url" content="${publicURL}">\n  <link rel="canonical" href="${publicURL}">\n  <!-- social-preview:end -->`);await writeFile(htmlPath,updated);
await run(['add','index.html','styles.css','favicon.svg','package.json','server.mjs','src','assets','scripts','tests','qa','README.md','PRD.md','LEARNING_DESIGN.md','DEVELOPMENT_STATUS.md','.gitignore','.nojekyll']);
const changes=await run(['diff','--cached','--name-only']);if(changes)await run(['commit','-m','Publish Orbit Math game and social preview assets']);
const remote=await command(['remote','get-url','origin']);
const expected=`https://github.com/${owner}/${repo}.git`;
if(remote.code!==0)await run(['remote','add','origin',expected]);else if(remote.stdout.trim()!==expected)throw Error('기존 origin 주소가 달라 자동으로 바꾸지 않았습니다.');
console.log('게임 코드 업로드 중...');await run(['-c',`credential.username=${owner}`,'push','-u','origin','main']);
console.log('게임 코드 업로드 완료:',`https://github.com/${owner}/${repo}`);

let pages=await api(`/repos/${owner}/${repo}/pages`);
if(pages.status===404){pages=await api(`/repos/${owner}/${repo}/pages`,'POST',{build_type:'legacy',source:{branch:'main',path:'/'}});if(![201,202].includes(pages.status))throw Error(`Pages 활성화 실패 (HTTP ${pages.status}).`);}
else if(pages.status!==200)throw Error(`Pages 확인 실패 (HTTP ${pages.status}).`);
await writeFile(new URL('../.publish-state.json',import.meta.url),JSON.stringify({repository:`https://github.com/${owner}/${repo}`,publicURL,commit:await run(['rev-parse','HEAD'])},null,2)+'\n');
console.log('공개 배포 주소:',publicURL);
console.log('GitHub Pages 빌드 대기 중...');
for(let i=0;i<30;i++) {
  const response=await fetch(publicURL,{cache:'no-store'});
  if(response.status===200){const content=await response.text();if(content.includes(imageURL)&&content.includes('궤도 탐험대')){const image=await fetch(imageURL);if(image.status===200&&image.headers.get('content-type')?.includes('image/jpeg')){console.log('배포 확인 완료: 게임 HTML과 오픈그래프 이미지 HTTP 200.');process.exit(0);}}}
  await new Promise(resolve=>setTimeout(resolve,3000));
}
console.log('Pages 빌드가 아직 진행 중입니다. 배포 주소를 다시 확인해야 합니다.');process.exitCode=3;
