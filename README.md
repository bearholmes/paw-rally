# PAW RALLY · 개모차 다운힐

개모차가 설산 정상에서 굽은 슬로프와 침엽수 숲길, 도심 언덕길을 타고 결승선까지 내려오는 추첨 다운힐 레이스 웹 애플리케이션입니다. 결승선을 통과한 순서가 그대로 추첨 결과가 됩니다.

## 주요 기능

- **참가자 관리**: 2명에서 최대 32명까지 이름을 한 줄에 하나씩 입력할 수 있으며, 입력한 명단은 브라우저 `localStorage`에 자동 저장됩니다.
- **3개 테마 코스 & 동적 장애물**:
  - **설산 슬로프**: 빙판 구간, 눈밭 감속, 굴러오는 눈덩이
  - **침엽수 숲길**: 움직이는 통나무, 계곡 갈림길(다리 차단기 vs 흙길), 급류 여울
  - **도심 언덕길**: 트램 건널목 차단봉, 교대 차단기, 공사장 갈림길(과속방지턱·물웅덩이 vs 공사 차량), 회전교차로
- **실시간 순위 & 미니맵**: 실시간 순위 변동 애니메이션, 전체 코스 미니맵 및 현재 카메라 뷰포트 표시, 자동 선두 추적 카메라, 100% / 125% / 150% 배율 조절을 지원합니다.
- **Web Audio 효과음**: 충돌·카운트다운·완주 효과음을 켜고 끌 수 있습니다.
- **엔진과 UI 분리 구조**: 물리 시뮬레이션, 2D 캔버스 렌더링, 게임 루프를 독립된 TypeScript 엔진(`src/engine/`)으로 분리하고, React는 HUD 스냅샷을 구독해 UI만 선언적으로 렌더링합니다.

## 기술 스택

- **UI**: React 19, TypeScript
- **번들러**: Vite 6
- **렌더링 / 오디오**: HTML5 Canvas 2D, Web Audio API
- **코드 품질**: ESLint 9 (Flat Config), TypeScript ESLint, Prettier

## 프로젝트 구조

```text
paw-rally/
├── index.html                  # 앱 진입 HTML
├── package.json                # 의존성 및 스크립트 설정
├── tsconfig.json               # TypeScript 프로젝트 레퍼런스 설정
├── tsconfig.app.json           # 앱 소스 TypeScript 컴파일 옵션
├── tsconfig.node.json          # Vite 설정 파일용 TypeScript 옵션
├── vite.config.ts              # Vite 설정
├── eslint.config.js            # ESLint 설정
├── .prettierrc                 # Prettier 포매터 설정
└── src/
    ├── main.tsx                # React 진입점
    ├── App.tsx                 # 최상위 레이아웃 및 엔진 연결
    ├── styles/
    │   └── global.css          # 전역 및 반응형 스타일
    ├── engine/                 # React와 분리된 순수 TypeScript 게임 엔진
    │   ├── index.ts            # 엔진 공개 API
    │   ├── types.ts            # 코스·장애물·레이서·HUD 스냅샷 타입
    │   ├── physics.ts          # 트랙 지형, 장애물 동역학, 충돌 및 물리 스텝
    │   ├── renderer.ts         # 트랙 및 미니맵 Canvas 2D 렌더러
    │   ├── audio.ts            # Web Audio API 효과음 컨트롤러
    │   └── engine.ts           # 게임 루프, 카메라, 리사이즈, 상태 구독 발행
    ├── components/             # React UI 컴포넌트
    │   ├── IntroModal.tsx      # 시작 인트로 화면 모달
    │   ├── SetupPanel.tsx      # 참가자 입력 및 시작 버튼
    │   ├── RaceStage.tsx       # 경기장 캔버스, 미니맵, 카운트다운, 포디움, 배율·효과음 제어
    │   └── StandingsPanel.tsx  # 실시간 순위표
    └── utils/
        ├── format.ts           # 참가자 파싱·검증, 시간·진행률 포맷팅
        └── storage.ts          # localStorage 저장/복원 헬퍼
```

## 시작하기

### 요구 사항

- Node.js 18 이상

### 설치 및 실행

```bash
# 의존성 설치
npm install

# 개발 서버 실행
npm run dev
```

### 스크립트

| 명령어                 | 설명                                                 |
| ---------------------- | ---------------------------------------------------- |
| `npm run dev`          | Vite 개발 서버 실행                                  |
| `npm run build`        | TypeScript 타입 검사 후 프로덕션 번들 빌드 (`dist/`) |
| `npm run preview`      | 빌드된 프로덕션 번들 로컬 미리보기                   |
| `npm run typecheck`    | TypeScript 타입 검사 (`tsc -b --noEmit`)             |
| `npm run lint`         | ESLint 정적 분석 실행                                |
| `npm run lint:fix`     | ESLint 자동 수정 실행                                |
| `npm run format`       | Prettier 코드 포맷팅 적용                            |
| `npm run format:check` | Prettier 포맷팅 검사                                 |

## GitHub Pages 배포

저장소의 **Settings → Pages → Build and deployment → Source**를 **GitHub Actions**로 설정합니다. `main` 브랜치에 푸시하거나 Actions에서 **Deploy to GitHub Pages**를 수동 실행하면 빌드 결과가 배포됩니다. 배포 주소는 https://bearholmes.github.io/paw-rally/ 입니다. 저장소 이름이나 도메인을 변경하면 `index.html`의 Open Graph 이미지 주소도 수정하세요.
