# bbbbbold.com

노션의 WORK 데이터베이스를 읽어 정적 사이트를 만들고 GitHub Pages에 배포합니다.
글과 작품은 계속 노션에서만 관리합니다. 노션을 고치면 보통 10~20분 안에 사이트에 자동으로 반영됩니다.

## 처음 한 번만 하는 설정

### 1. 노션 연결
1. https://www.notion.so/my-integrations 에서 새 내부 통합(internal integration)을 만듭니다. 권한은 **콘텐츠 읽기**만 있으면 됩니다.
2. 노션의 포트폴리오 페이지(おび) 오른쪽 위 `···` → **연결**에서 방금 만든 통합을 추가합니다. 하위의 WORK 데이터베이스도 함께 연결됩니다.
3. 통합의 시크릿 토큰을 복사합니다. 비밀번호와 같으니 파일이나 채팅에 붙여넣지 마세요.

### 2. GitHub
1. 새 저장소를 만들고 이 폴더의 파일을 모두 올립니다(`.github` 폴더 포함). 무료 요금제에서 Pages를 쓰려면 공개 저장소여야 합니다.
2. **Settings → Secrets and variables → Actions → New repository secret**: 이름 `NOTION_TOKEN`, 값은 위의 토큰.
3. **Settings → Pages → Source**를 **GitHub Actions**로 바꿉니다.
4. **Actions** 탭에서 `Notion → bbbbbold.com` → **Run workflow**. 초록색이 되면 성공입니다.

### 3. 도메인 전환 (마지막에)
도메인을 연결하기 전에는 `사용자명.github.io/저장소명` 주소에서 스타일과 링크가 깨져 보입니다. 주소가 도메인 루트 기준이기 때문입니다.
미리 확인하려면 컴퓨터에서 `npm ci && NOTION_TOKEN=... npm run sync && npm run build && npx serve dist`를 실행하세요.

1. 저장소 **Settings → Pages → Custom domain**에 `bbbbbold.com`을 입력합니다.
2. 도메인을 산 곳의 DNS에서 노션용 레코드를 지우고 GitHub Pages용 레코드로 바꿉니다.
   값은 GitHub 문서 "Managing a custom domain for your GitHub Pages site"를 따르세요. **기존 레코드는 먼저 적어 두세요.** 되돌릴 때 필요합니다.
   메일용 MX, TXT 레코드는 건드리지 않습니다.
3. 인증서가 발급되면 **Enforce HTTPS**를 켭니다.
4. 노션 Sites에서 맞춤 도메인을 해제합니다.

### 4. 구글에 알리기
Google Search Console에 `bbbbbold.com`을 등록하고 사이트맵 `https://bbbbbold.com/sitemap.xml`을 제출합니다.

## 평소 사용
- 노션에서 작품을 추가하거나 고치면 10분마다 확인해 바뀐 것이 있을 때만 사이트를 다시 만듭니다. GitHub가 붐비는 시간에는 늦어질 수 있습니다. 바로 올리려면 Actions → **Run workflow**.
- 매일 새벽 3시 41분(일본 시간)에는 바뀐 것이 없어도 한 번 다시 만듭니다.
- 대표 이미지는 작품 페이지의 **첫 번째 이미지**, 대표 영상은 **첫 번째 영상**입니다.
- 노션에 직접 올린 mp4, mov, webm, gif는 소리 없이 자동으로 반복 재생됩니다. 소리가 있는 영상에는 Sound on 버튼이 붙습니다.
- 동기화가 실패하면 배포가 멈추고 기존 사이트가 그대로 유지됩니다.

### 노션에 추가하면 쓸 수 있는 속성 (선택)
| 이름 | 종류 | 역할 |
|---|---|---|
| `Order` | 숫자 | 작은 숫자가 먼저 나옵니다. 없으면 연도, 등록일 순 |
| `Publish` | 체크박스 | 만들면 체크한 작품만 공개됩니다 |
| `Slug` | 텍스트 | 작품 주소를 직접 지정합니다 |

Work의 분류(Video, Graphic)는 노션의 **Role**에서 만듭니다. Motion은 Video로 합치고, Graphic Design은 Graphic으로 표시합니다. 순서, 합치기, 제외할 값은 `site.config.mjs`의 `genres`, `merge`, `notInMenu`에서 바꿉니다. 노션의 Genre(Music, Game 등)는 쓰지 않습니다.

노션 갤러리에서 손으로 끌어 놓은 순서는 API로 받을 수 없어 `Order`로 정합니다.

## 파일
- `site.config.mjs` 사이트 제목, 설명, 메일, 링크
- `public/` 사이트 아이콘. 바꾸려면 같은 이름의 정사각형 이미지로 교체
- `src/style.css` 색과 글자, 간격. 배경색은 맨 위의 `--ground`
- `src/render.mjs` 화면 구조
- `src/sync.mjs` 노션 읽기
- `npm run demo` 토큰 없이 예시 데이터로 만들어 보기
