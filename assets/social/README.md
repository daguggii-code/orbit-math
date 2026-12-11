# 오픈그래프 이미지

| 파일 | 용도 | 크기 | 용량 |
| --- | --- | --- | --- |
| `og-image.jpg` | 웹페이지 Open Graph / 큰 Twitter 카드 | 1200×630 | 128,474 bytes |
| `github-social.jpg` | GitHub 저장소 Social preview / README 배너 | 1280×640 | 132,091 bytes |

내장 `image_gen` 도구로 제작했다. 원본의 문구·그림을 유지하며 각 공유 규격으로 중앙 내보내기하고 JPEG 품질 92로 압축했다. 원본은 Codex generated_images에 보존하고, 웹에서 쓰는 최종 파일은 이 프로젝트에 저장했다.

## 생성 프롬프트

```text
Use case: ads-marketing. Create the final social-sharing Open Graph cover image for an existing Korean children's fraction/decimal space math web game called 궤도 탐험대 (Orbit Explorers). Deliver a wide 2:1 landscape composition, ideally 1280 by 640 pixels. Design is warm, refined and playful, clear at thumbnail size, not busy. Match the existing app palette exactly: deep midnight navy #101e30 background, pale lime #d8f68b highlights, sage mint #9cc9af, warm cream #f1f5ea. Left 55%: beautifully typeset very large bold Korean title on two clean lines: '궤도' then '탐험대'. Under it, one smaller clear Korean subtitle, verbatim '분수와 소수로 떠나는 수학 탐사'. A small label above title, verbatim 'ORBIT EXPLORERS'. Right 45%: a charming small cream-colored rounded space robot with a wide dark navy visor, two simple lime glowing eyes and tiny smile, mint limbs, tiny lime antenna, standing on a small floating isometric tiled space base with a cute dome laboratory and blue solar panel. Behind the robot a softly lit sage green planet with one elegant thin orbit ring. Two restrained small floating number tiles showing '1/2' and '0.5' to connect the maths theme. Polished soft 3D clay/low-poly illustration, gentle rim lighting, subtle stars, generous negative space. Keep all Korean text and all important objects well inside a centered safe area at least 70 pixels from every edge, so it can also crop slightly for social cards. Flat dark navy corners. No UI buttons, no browser screenshot, no watermarks, no additional text, no brand other than exact provided game title. Ensure all Korean glyphs are accurately legible and spelling is exact.
```

## 웹페이지 링크 공유

`index.html`에 Open Graph와 `summary_large_image` 메타태그를 정적으로 넣었다. 공개 게임 주소는 https://daguggii-code.github.io/orbit-math/ 이며 이미지 절대주소·`og:url`·canonical을 이 주소에 맞췄다. JavaScript 실행에 기대지 않는다.

나중에 공개 배포 주소를 변경하면 프로젝트 루트에서 새 주소로 실행한다.

```powershell
npm run share:configure -- https://daguggii-code.github.io/orbit-math/
```

이 명령은 `index.html`의 `og:image`·`twitter:image`를 실제 배포 경로를 포함한 절대주소로 바꾸고 `og:url`·canonical을 추가한다. 같은 주소로 반복 실행해도 태그를 중복 추가하지 않는다. 바뀐 `index.html`과 이미지 파일을 함께 배포한다. GitHub Pages의 프로젝트 하위 경로를 유지한다.

`127.0.0.1`은 현재 PC 전용 주소이므로 외부 공유 미리보기를 확인할 수 없다. 공개 배포 후 서비스가 접근할 수 있어야 실제 카드가 표시된다. 서비스에 이전 이미지가 남는 경우 해당 서비스의 링크 캐시 갱신이 필요할 수 있다.

## GitHub에 올릴 때

- README에는 `github-social.jpg`를 연결했다. README와 이미지 폴더를 함께 올리면 저장소 첫 화면에 배너가 표시된다.
- **GitHub 저장소 URL 자체를 공유할 때**의 미리보기는 웹앱의 메타태그와 별개다. 저장소 **Settings → General → Social preview → Edit → Upload an image**에서 `github-social.jpg`를 한 번 지정해야 한다.
- 대상 저장소는 https://github.com/daguggii-code/orbit-math 이다. README 배너와 저장소 링크의 Social preview는 별개다.
- 2026-12-11에 GitHub Social preview에도 제작 이미지를 적용했다. 로그인하지 않은 외부 요청에서 저장소 `og:image`가 사용자 지정 `repository-images.githubusercontent.com` 이미지로 연결되고 정상 응답하는 것을 확인했다.

GitHub의 권장 크기·용량 및 설정 방법은 [공식 Social preview 안내](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/customizing-your-repositorys-social-media-preview)를 따른다. 메타태그 구조는 [Open Graph protocol](https://ogp.me/)을 따른다.
