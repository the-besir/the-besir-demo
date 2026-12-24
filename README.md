# the-besir-demo

더비서 ERP 데모. 사이트 전체(14000 안내 화면)는 **더비서** 브랜드이고, 그 안에서 들어가는 세 화면(본사 웹 · 본사 앱 · 점주 웹앱)은
고객 브랜드 **안성깍두기** 버전을 서버 없이 하드코딩 데이터로 띄운다. 그 아래에 **더비서 라이트**와 고객 브랜드 **엘케이빌더**(웹 · 앱)가 있다.
디자이너 작업용: 안성깍두기 화면 코드는 실제 서비스(brand-anseong-kkakdugi)와 같고, 데이터만 가짜다.

## 실행

```bash
pnpm install
pnpm dev            # http://localhost:14000 하나로 접속
```

`http://localhost:14000` 에서 안내 화면이 뜨고, 들어갈 화면을 고른다. 각 화면 왼쪽에는 데모 패널(돌아가기 · 새로고침 · 다른 화면)이 있고, 접으면 왼쪽 아래 '더비서 데모' 단추로 다시 펼친다.

| 고르는 것 | 주소 | 내용 |
| --- | --- | --- |
| 본사 웹 | `/web` | 본사 콘솔 (PC 화면). 프레임 없이 보려면 `/hq` |
| 본사 앱 | `/app/hq` | 같은 본사 콘솔을 휴대폰 크기 프레임 안에 (iPhone 16 Pro · Galaxy S24 · iPhone SE) |
| 점주 웹앱 | `/app/owner` | 점주 포털을 휴대폰 크기 프레임 안에. 프레임 없이 보려면 `/owner` |
| 라이트 랜딩페이지 | `/web/lite-intro` | 더비서 라이트 소개 페이지. 프레임 없이 보려면 `/lite/intro` |
| 라이트 웹 | `/web/lite` | 더비서 라이트 사장님 앱 (PC 화면). 프레임 없이 보려면 `/lite` |
| 라이트 앱 | `/app/lite` | 같은 더비서 라이트를 휴대폰 크기 프레임 안에 |
| 엘케이빌더 웹 | `/web/lk` | 인테리어 회사 콘솔 (PC 화면). 프레임 없이 보려면 `/lk` |
| 엘케이빌더 앱 | `/app/lk` | 같은 엘케이빌더 콘솔을 휴대폰 크기 프레임 안에 |

- 개발(`pnpm dev`)에서는 앱 세 개가 돈다: 안내 화면 `home`(14000), 본사 콘솔 `admin`(14001, 경로 `/hq`), 점주 포털 `portal`(14002, 경로 `/owner`). 14000 이 `/hq` · `/owner` 를 각 앱으로 넘겨 준다(`home/next.config.ts`).
- 접힌 패널의 '더비서 데모' 단추는 끌어서 어디로든 옮길 수 있다(자리는 브라우저에 기억).

## 배포 (Vercel 프로젝트 하나: `the-besir-demo`, 팀 specturm's projects)

```bash
pnpm build:site     # 세 앱을 정적 파일로 만들어 home/out 하나로 합친다
```

- `scripts/build-site.mjs` 가 `home/out`(더비서 안내 화면) 아래에 `hq/`(본사 콘솔) · `owner/`(점주 포털)를 합친다.
- 서버가 없다: 화면의 `/api/*` 요청은 브라우저 안에서 `packages/mock` 가짜 데이터로 답한다 (`packages/web/src/demo-fetch.ts`).
- 설정은 루트 `vercel.json` (빌드 명령 · 출력 폴더 · 깨끗한 주소 · 서명 링크). main 에 올리면 자동 배포된다.
- 로그인 없이 바로 들어간다. 로그인 화면은 `/hq/login` · `/owner/login` 으로 직접 열면 보이고, 아무 값이나 넣으면 통과한다.
- 2차 기능(발주 · 계약서 · 회계 · 정산 탭)과 AI 연결 화면까지 전부 켜져 있다 (`admin/next.config.ts`, `portal/next.config.ts` 의 `env`).

## 구조

| 위치 | 내용 |
| --- | --- |
| `home/` | 14000 더비서 안내 화면 · 휴대폰 프레임 (Next.js, 색 · 글자는 the-besir-landing 토큰) |
| `admin/` | 본사 콘솔 (Next.js) |
| `portal/` | 점주 포털 (Next.js) |
| `lite/` | 더비서 라이트 사장님 앱 (Next.js, 14003, 경로 `/lite`). 코드는 the-besir-lite/app 복사본, API 는 `lite/src/lib/demo.ts` 브라우저 메모리 데이터 |
| `packages/lite-ui` · `lite-shared` · `lite-config` | 라이트 공용 UI · 타입 (the-besir-lite/packages 복사본, 이름은 `@lite/*` 그대로) |
| `lk/` | 엘케이빌더 콘솔 · 고객 페이지 · 인쇄 문서 (Next.js, 14004, 경로 `/lk`). 코드는 brand-lk-builder 복사본 |
| `packages/lk-ui` · `lk-shared` · `lk-web` | 엘케이빌더 전용 UI · 타입 · 요청 (이름은 `@lk/*`, 더비서 공용과 섞지 않는다) |
| `packages/lk-web/src/demo.ts` | 엘케이빌더의 `/api/*` 를 브라우저 안에서 답하는 곳. 처음 데이터는 `lk/public/demo/data.json` |
| `packages/ui/` | 공용 UI · 스타일(`src/styles/kk*.css`) · 아이콘 |
| `packages/web/src/demo-fetch.ts` | 브라우저에서 `/api/*` 요청을 가로채 가짜 데이터로 답하는 곳 |
| `packages/mock/src/base.ts` | 공용 데모 데이터: 매장 20곳, 본사 사람, 메뉴, 물류 품목, 날짜 도우미 |
| `packages/mock/src/routes/*.ts` | 화면 묶음별 가짜 API 응답 |

- 모든 날짜는 "오늘" 기준으로 만들어져 언제 열어도 최근 데이터처럼 보인다.
- 그림은 `packages/mock/src/base.ts` 의 `img()` 가 만드는 색 상자(SVG)다. 실제 사진으로 바꾸려면 `img(...)` 를 쓰는 곳을 고친다.
- 저장 · 수정 · 삭제 버튼은 눌러도 성공 응답만 오고, 새로고침하면 처음 데이터로 돌아간다.
- 이름 · 전화번호 · 사업자번호 · 매출 등 모든 값은 지어낸 것이다.

### 엘케이빌더 데모

- 계정 없이 로그인만 누르면 들어간다. 고친 내용은 그 브라우저(localStorage `lk-demo-v1`)에만 남고, 다시 로그인하면 처음으로 돌아간다.
- 날짜는 2026년 12월 25일로 고정돼 있다 (`demo.ts` 의 `DEMO_DAY`). 샘플 일정이 그날에 맞춰져 있어서다.
- 새로 만들 수 있는 수가 정해져 있다: 프로젝트 6개, 견적 6개 (정적 사이트라 주소를 미리 만들어 둔다, `lk/src/demo-ids.json`).
- 문자 · 알림톡 · 인스타 · AI 처럼 바깥 서비스를 부르는 버튼은 안내 문구만 뜬다.
