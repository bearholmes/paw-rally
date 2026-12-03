import type { PetBreed, PetKind } from './types';

export interface PetBreedSpec {
  id: PetBreed;
  label: string;
  pet: PetKind;
  defaultColor: string;
  keywords: readonly string[];
}

export const STROLLER_COLORS = [
  '#27b0a2', // 시그니처 민트
  '#ef767a', // 코랄 로즈
  '#e76f51', // 테라코타 오렌지
  '#f2b830', // 선샤인 앰버
  '#4f8fcb', // 알파인 스카이블루
  '#56b37f', // 에메랄드 세이지
  '#8e7cc3', // 라벤더 바이올렛
  '#5c7cfa', // 로열 인디고
  '#38a3a5', // 글레이셔 틸
  '#d972a6', // 베리 핑크
  '#e09f3e', // 허니 머스타드
  '#7bc950', // 피스타치오 라임
  '#f4845f', // 피치 코랄
  '#4ea8de', // 아이스 시안
  '#b56576', // 플럼 로즈
  '#43aa8b', // 제이드 그린
] as const;

export const PET_BREEDS: readonly PetBreedSpec[] = [
  {
    id: 'corgi',
    label: '웰시코기',
    pet: 'dog',
    defaultColor: STROLLER_COLORS[0],
    keywords: ['코기', '웰시', '식빵엉덩이', 'corgi'],
  },
  {
    id: 'tuxedoCat',
    label: '턱시도냥',
    pet: 'cat',
    defaultColor: STROLLER_COLORS[1],
    keywords: ['턱시도', '까망', '보타이', '양말', 'tuxedo'],
  },
  {
    id: 'shiba',
    label: '시바견',
    pet: 'dog',
    defaultColor: STROLLER_COLORS[2],
    keywords: ['시바', '감자', '황구', '적시바', 'shiba'],
  },
  {
    id: 'calicoCat',
    label: '삼색냥',
    pet: 'cat',
    defaultColor: STROLLER_COLORS[3],
    keywords: ['삼색', '얼룩', '카오스', '방울', 'calico'],
  },
  {
    id: 'golden',
    label: '골든리트리버',
    pet: 'dog',
    defaultColor: STROLLER_COLORS[4],
    keywords: ['골든', '리트리버', '인절미', '호두', '보리', 'golden'],
  },
  {
    id: 'cheeseCat',
    label: '치즈냥',
    pet: 'cat',
    defaultColor: STROLLER_COLORS[5],
    keywords: ['치즈', '진저', '태비', '귤', '나비', 'cheese'],
  },
  {
    id: 'bichon',
    label: '비숑프리제',
    pet: 'dog',
    defaultColor: STROLLER_COLORS[6],
    keywords: ['비숑', '두부', '구름', '솜', '푸들', '말티즈', 'bichon'],
  },
  {
    id: 'siameseCat',
    label: '샴고양이',
    pet: 'cat',
    defaultColor: STROLLER_COLORS[7],
    keywords: ['샴', '커피', '모카', '라떼', 'siamese'],
  },
  {
    id: 'husky',
    label: '시베리안허스키',
    pet: 'dog',
    defaultColor: STROLLER_COLORS[8],
    keywords: ['허스키', '늑대', '썰매', '말라뮤트', '스노우', 'husky'],
  },
  {
    id: 'russianBlue',
    label: '러시안블루',
    pet: 'cat',
    defaultColor: STROLLER_COLORS[9],
    keywords: ['러시안', '블루', '회색', '실버', '그레이', 'russian'],
  },
  {
    id: 'pug',
    label: '퍼그',
    pet: 'dog',
    defaultColor: STROLLER_COLORS[10],
    keywords: ['퍼그', '불독', '짜장', '춘장', '콩', 'pug'],
  },
  {
    id: 'scottishFold',
    label: '스코티시폴드',
    pet: 'cat',
    defaultColor: STROLLER_COLORS[11],
    keywords: ['폴드', '스코티시', '모찌', '찹쌀떡', '오드아이', '우유', 'fold'],
  },
] as const;

const BREED_MAP = new Map<PetBreed, PetBreedSpec>(PET_BREEDS.map(spec => [spec.id, spec]));

export function getBreedSpec(breed: PetBreed): PetBreedSpec {
  return BREED_MAP.get(breed) ?? PET_BREEDS[0];
}

export interface AssignedRacerIdentity {
  breed: PetBreed;
  pet: PetKind;
  color: string;
}

function matchBreedByKeyword(name: string): PetBreedSpec | null {
  const normalized = name.toLowerCase();
  for (const spec of PET_BREEDS) {
    if (spec.keywords.some(keyword => normalized.includes(keyword))) {
      return spec;
    }
  }
  return null;
}

/**
 * 참가자 명단 전체에 대해 강아지·고양이 12종 품종과 유모차 색상을 겹침 없이 고르게 배정한다.
 * - 이름에 품종 연상 키워드가 있으면 우선 매칭하되, 같은 사이클 안에서 품종이 치우치지 않게 분배한다.
 * - 다인원(13~32명)에서 동일 품종이 재등장할 때는 다른 유모차 패브릭 컬러를 부여해 전원 식별 가능하게 한다.
 */
export function assignRacerIdentities(names: string[]): AssignedRacerIdentity[] {
  const breedUsage = new Map<PetBreed, number>();
  const pairUsed = new Set<string>();
  const results: AssignedRacerIdentity[] = new Array(names.length);
  const unmatchedIndices: number[] = [];

  // 1차: 키워드 매칭 참가자 우선 배정 (한 사이클 내 과도한 중복 방지)
  names.forEach((name, index) => {
    const matched = matchBreedByKeyword(name);
    if (matched && (breedUsage.get(matched.id) ?? 0) === 0) {
      breedUsage.set(matched.id, 1);
      const key = `${matched.id}:${matched.defaultColor}`;
      pairUsed.add(key);
      results[index] = {
        breed: matched.id,
        pet: matched.pet,
        color: matched.defaultColor,
      };
    } else {
      unmatchedIndices.push(index);
    }
  });

  // 2차: 나머지 참가자에게 가장 적게 사용된 품종부터 강아지·고양이 교차 순으로 배정
  let colorCursor = 0;
  for (const index of unmatchedIndices) {
    let chosen = PET_BREEDS[0];
    let minCount = Infinity;
    for (let offset = 0; offset < PET_BREEDS.length; offset++) {
      const candidate = PET_BREEDS[(index + offset) % PET_BREEDS.length];
      const usedCount = breedUsage.get(candidate.id) ?? 0;
      if (usedCount < minCount) {
        minCount = usedCount;
        chosen = candidate;
        if (usedCount === 0) break;
      }
    }

    const nextCount = (breedUsage.get(chosen.id) ?? 0) + 1;
    breedUsage.set(chosen.id, nextCount);

    let color = chosen.defaultColor;
    if (pairUsed.has(`${chosen.id}:${color}`)) {
      for (let step = 0; step < STROLLER_COLORS.length; step++) {
        const candidateColor =
          STROLLER_COLORS[(colorCursor + step * 5 + nextCount * 3) % STROLLER_COLORS.length];
        if (!pairUsed.has(`${chosen.id}:${candidateColor}`)) {
          color = candidateColor;
          break;
        }
      }
      colorCursor++;
    }
    pairUsed.add(`${chosen.id}:${color}`);

    results[index] = {
      breed: chosen.id,
      pet: chosen.pet,
      color,
    };
  }

  return results;
}
