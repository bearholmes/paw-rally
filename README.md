<div align="center">
  <h1>PAW RALLY · 개모차 다운힐</h1>
  <p>개모차가 결승선을 통과하는 순서로 결과를 정하는 다운힐 추첨 레이스</p>
  <p>
    <strong>Sprite-stacking PoC</strong> ·
    <strong>제미나이 카본 중간–높음 설정으로 작업</strong>
  </p>
  <p>
    <a href="https://bearholmes.github.io/paw-rally/"><strong>브라우저에서 레이스 시작</strong></a>
    · <a href="#로컬에서-실행">로컬에서 실행</a>
  </p>
  <img src="src/assets/intro.jpg" alt="강아지와 고양이가 탄 네 대의 개모차가 산길에서 경주하는 게임 인트로" width="960" />
</div>

## 레이스

참가자 이름을 한 줄에 하나씩 2–32명 입력하고 레이스를 시작하세요. 명단은 브라우저에 자동 저장되며, 완주 순서가 추첨 결과가 됩니다.

| 코스 구간   | 주요 장애물                                            |
| ----------- | ------------------------------------------------------ |
| 설산 슬로프 | 미끄러운 빙판, 속도를 떨어뜨리는 눈밭, 굴러오는 눈덩이 |
| 침엽수 숲길 | 움직이는 통나무, 계곡의 다리와 흙길 갈림길, 급류       |
| 도심 언덕길 | 트램 건널목, 공사장 갈림길, 회전교차로                 |

- 실시간 순위표와 미니맵에서 참가자 위치를 확인할 수 있습니다.
- 카메라는 선두를 자동으로 따라가며, 미니맵으로 다른 구간을 살펴볼 수 있습니다. 화면 배율은 100%, 125%, 150%를 지원합니다.
- Web Audio API로 레이스 배경음악과 카운트다운, 충돌, 완주 효과음을 재생합니다.

## Sprite-stacking PoC

이 프로젝트는 **제미나이 카본 중간–높음** 설정으로 작업한 **sprite-stacking 개념 검증(PoC)** 입니다. 높이별로 나눈 픽셀 아트 단면을 Canvas 2D에서 아래부터 겹쳐 쌓아 입체감을 만들고, 바라보는 방향이 달라지면 각 단면을 돌려 그립니다.

[Python 제작 스크립트](scripts/)에서 만든 PNG 단면 스트립은 [스프라이트 에셋](src/assets/strollers/)에 있습니다. [스프라이트 렌더러](src/engine/strollerSprites.ts)는 개모차 차체와 탑승 캐릭터를 합성하고, 주행에 쓰이는 32방향의 프레임을 미리 렌더링해 재사용합니다. 같은 기법을 트램, 공사 차량, 이동 장애물에도 적용했습니다.

## 로컬에서 실행

배포 워크플로와 동일한 Node.js 24 환경에서 실행할 수 있습니다.

```bash
npm ci
npm run dev
```

콘솔에 표시되는 로컬 주소를 브라우저에서 엽니다.

| 명령어                                    | 역할                                   |
| ----------------------------------------- | -------------------------------------- |
| `npm run build`                           | TypeScript 타입 검사 후 `dist/`에 빌드 |
| `npm run preview`                         | 빌드 결과를 로컬에서 미리보기          |
| `npm run typecheck`                       | TypeScript 타입 검사                   |
| `npm run lint` / `npm run lint:fix`       | ESLint 검사 및 자동 수정               |
| `npm run format:check` / `npm run format` | Prettier 검사 및 적용                  |

## 프로젝트 구조

**React 19 · TypeScript · Vite 6 · Canvas 2D · Web Audio API**

| 경로                               | 역할                                                           |
| ---------------------------------- | -------------------------------------------------------------- |
| [src/engine/](src/engine/)         | 게임 루프, 물리, 코스와 미니맵 렌더링, 오디오                  |
| [src/components/](src/components/) | 엔진이 제공하는 상태를 표시하는 참가자 입력, 경기 화면, 순위표 |
| [src/assets/](src/assets/)         | 인트로 이미지와 스프라이트 PNG                                 |
| [scripts/](scripts/)               | 스프라이트 단면 스트립 생성                                    |
