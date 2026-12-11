import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const site='https://daguggii-code.github.io/orbit-math/';
const repository='https://github.com/daguggii-code/orbit-math';
const metadata=html=>{
  const tags=new Map();
  for(const tag of html.match(/<meta\b[^>]*>/gi)||[]){
    const attributes=Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(["'])(.*?)\2/g)].map(m=>[m[1].toLowerCase(),m[3].replaceAll('&amp;','&').replaceAll('&quot;','"')]));
    const key=attributes.property||attributes.name;if(key)tags.set(key,attributes.content);
  }
  return tags;
};
const publicPage=await fetch(site,{headers:{'Cache-Control':'no-cache'}});assert.equal(publicPage.status,200);
const html=await publicPage.text(),og=metadata(html),imageURL=new URL('assets/social/og-image.jpg',site).href;
assert.match(og.get('og:title'),/궤도 탐험대/);assert.equal(og.get('og:url'),site);assert.equal(og.get('og:image'),imageURL);assert.equal(og.get('og:image:width'),'1200');assert.equal(og.get('og:image:height'),'630');assert.equal(og.get('twitter:card'),'summary_large_image');assert.equal(og.get('twitter:image'),imageURL);
const image=await fetch(imageURL);assert.equal(image.status,200);assert.match(image.headers.get('content-type'),/image\/jpeg/);
assert.deepEqual(Buffer.from(await image.arrayBuffer()),await readFile(new URL('../assets/social/og-image.jpg',import.meta.url)));
console.log('게임 공유 메타태그와 웹 이미지: 정상');
const repoPage=await fetch(repository,{headers:{'Cache-Control':'no-cache'}});assert.equal(repoPage.status,200);
const repoMeta=metadata(await repoPage.text()),repoImage=repoMeta.get('og:image');
assert.ok(repoImage?.startsWith('https://repository-images.githubusercontent.com/'),'GitHub 저장소의 사용자 지정 Social preview 이미지가 아직 확인되지 않았습니다.');
const preview=await fetch(repoImage);assert.equal(preview.status,200);assert.match(preview.headers.get('content-type'),/^image\//);
console.log('GitHub 저장소 사용자 지정 Social preview: 정상');
console.log('게임:',site);console.log('저장소:',repository);console.log('GitHub 공유 이미지:',repoImage);
