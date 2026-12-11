import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const root=fileURLToPath(new URL('../',import.meta.url));
const input=process.argv[2];
if(!input){console.error('사용법: npm run share:configure -- https://공개주소/프로젝트경로/');process.exitCode=1;}
else {
  try {
    const site=new URL(input);
    if(!['https:','http:'].includes(site.protocol)||site.username||site.password)throw Error('http 또는 https 공개 주소를 입력해 주세요.');
    if(['localhost','127.0.0.1','[::1]','0.0.0.0'].includes(site.hostname))throw Error('127.0.0.1 같은 로컬 주소는 다른 사람의 공유 미리보기에서 열 수 없어요. 공개 배포 주소를 입력해 주세요.');
    if(['github.com','www.github.com'].includes(site.hostname))throw Error('GitHub 저장소 주소 대신 실제 게임 배포 주소를 입력해 주세요. GitHub Pages 주소는 https://사용자명.github.io/저장소명/ 형식이에요.');
    site.search='';site.hash='';
    if(site.pathname.endsWith('/index.html'))site.pathname=site.pathname.slice(0,-10);
    if(!site.pathname.endsWith('/'))site.pathname+='/';
    const image=new URL('assets/social/og-image.jpg',site).href;
    const escape=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
    const file=resolve(root,'index.html'),html=await readFile(file,'utf8');
    const pattern=/<!-- social-preview:start -->([\s\S]*?)<!-- social-preview:end -->/;
    if(!pattern.test(html))throw Error('오픈그래프 메타태그 영역을 찾지 못했어요.');
    const next=html.replace(pattern,(_,block)=>{
      let meta=block.replace(/\n\s*<meta property="og:url"[^>]*>/g,'').replace(/\n\s*<link rel="canonical"[^>]*>/g,'');
      meta=meta.replace(/(<meta (?:property="og:image"|name="twitter:image") content=")[^"]*(")/g,(_,a,b)=>a+escape(image)+b);
      return `<!-- social-preview:start -->${meta.trimEnd()}\n  <meta property="og:url" content="${escape(site.href)}">\n  <link rel="canonical" href="${escape(site.href)}">\n  <!-- social-preview:end -->`;
    });
    await writeFile(file,next);
    console.log('공개 공유 주소 적용:',site.href);
    console.log('오픈그래프 이미지:',image);
  }catch(error){console.error(error.message);process.exitCode=1;}
}
