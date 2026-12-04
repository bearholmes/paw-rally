import type { PetBreed, PetKind } from './types';

export interface PetBreedSpec {
  id: PetBreed;
  label: string;
  pet: PetKind;
  defaultColor: string;
  isHero?: boolean;
  keywords: readonly string[];
}

export const STROLLER_COLORS = [
  '#27b0a2', // 시그니처 민트
  '#ef767a', // 코랄 로즈
  '#4f8fcb', // 알파인 스카이블루
  '#8e7cc3', // 라벤더 바이올렛
  '#e76f51', // 테라코타 오렌지
  '#f4845f', // 피치 코랄
  '#e09f3e', // 허니 머스타드
  '#f2b830', // 선샤인 앰버
  '#4ea8de', // 아이스 시안
  '#56b37f', // 에메랄드 세이지
  '#b56576', // 플럼 로즈
  '#5c7cfa', // 로열 인디고
  '#38a3a5', // 글레이셔 틸
  '#d972a6', // 베리 핑크
  '#43aa8b', // 제이드 그린
  '#7bc950', // 피스타치오 라임
] as const;

export const HERO_PET_BREEDS: readonly PetBreedSpec[] = [
  {
    id: 'minky',
    label: '밍키',
    pet: 'dog',
    defaultColor: STROLLER_COLORS[0],
    isHero: true,
    keywords: ['밍키', '말티푸', 'minky'],
  },
  {
    id: 'mongsil',
    label: '몽실',
    pet: 'dog',
    defaultColor: STROLLER_COLORS[1],
    isHero: true,
    keywords: ['몽실', '몽실', '말티즈', '꼬똥', 'mongsil'],
  },
  {
    id: 'sopung',
    label: '소풍이',
    pet: 'cat',
    defaultColor: STROLLER_COLORS[2],
    isHero: true,
    keywords: ['소풍', '소풍이', 'sopung'],
  },
  {
    id: 'loopy',
    label: '루피',
    pet: 'cat',
    defaultColor: STROLLER_COLORS[3],
    isHero: true,
    keywords: ['루피', '윙크', 'loopy'],
  },
] as const;

export const SUPPORT_PET_BREEDS: readonly PetBreedSpec[] = [
  {
    id: 'corgi',
    label: '웰시코기',
    pet: 'dog',
    defaultColor: STROLLER_COLORS[4],
    keywords: ['코기', '웰시', '식빵엉덩이', 'corgi'],
  },
  {
    id: 'tuxedoCat',
    label: '턱시도냥',
    pet: 'cat',
    defaultColor: STROLLER_COLORS[5],
    keywords: ['턱시도', '까망', '보타이', '양말', 'tuxedo'],
  },
  {
    id: 'shiba',
    label: '시바견',
    pet: 'dog',
    defaultColor: STROLLER_COLORS[6],
    keywords: ['시바', '감자', '황구', '적시바', 'shiba'],
  },
  {
    id: 'calicoCat',
    label: '삼색냥',
    pet: 'cat',
    defaultColor: STROLLER_COLORS[7],
    keywords: ['삼색', '얼룩', '카오스', '방울', 'calico'],
  },
  {
    id: 'golden',
    label: '골든리트리버',
    pet: 'dog',
    defaultColor: STROLLER_COLORS[8],
    keywords: ['골든', '리트리버', '인절미', '호두', '보리', 'golden'],
  },
  {
    id: 'cheeseCat',
    label: '치즈냥',
    pet: 'cat',
    defaultColor: STROLLER_COLORS[9],
    keywords: ['치즈', '진저', '태비', '귤', '나비', 'cheese'],
  },
  {
    id: 'bichon',
    label: '비숑프리제',
    pet: 'dog',
    defaultColor: STROLLER_COLORS[10],
    keywords: ['비숑', '두부', '구름', '솜', '푸들', 'bichon'],
  },
  {
    id: 'siameseCat',
    label: '샴고양이',
    pet: 'cat',
    defaultColor: STROLLER_COLORS[11],
    keywords: ['샴', '커피', '모카', '라떼', 'siamese'],
  },
  {
    id: 'husky',
    label: '시베리안허스키',
    pet: 'dog',
    defaultColor: STROLLER_COLORS[12],
    keywords: ['허스키', '늑대', '썰매', '말라뮤트', '스노우', 'husky'],
  },
  {
    id: 'russianBlue',
    label: '러시안블루',
    pet: 'cat',
    defaultColor: STROLLER_COLORS[13],
    keywords: ['러시안', '블루', '회색', '실버', '그레이', 'russian'],
  },
  {
    id: 'pug',
    label: '퍼그',
    pet: 'dog',
    defaultColor: STROLLER_COLORS[14],
    keywords: ['퍼그', '불독', '짜장', '춘장', '콩', 'pug'],
  },
  {
    id: 'scottishFold',
    label: '스코티시폴드',
    pet: 'cat',
    defaultColor: STROLLER_COLORS[15],
    keywords: ['폴드', '스코티시', '모찌', '찹쌀떡', '오드아이', '우유', 'fold'],
  },
] as const;

export const PET_BREEDS: readonly PetBreedSpec[] = [
  ...HERO_PET_BREEDS,
  ...SUPPORT_PET_BREEDS,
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

function matchBreedFromPool(name: string, pool: readonly PetBreedSpec[]): PetBreedSpec | null {
  const normalized = name.toLowerCase();
  for (const spec of pool) {
    if (spec.keywords.some(keyword => normalized.includes(keyword))) {
      return spec;
    }
  }
  return null;
}

/**
 * 참가자 명단 전체에 대해 주인공 4종(밍키·몽실·소풍이·루피)을 최우선으로 배정한다.
 * - 주인공 4마리는 한 경기에 최대 1마리씩만 출전하며 절대 중복되지 않는다.
 * - 참가자가 4대 이하일 경우 주인공 4인방 중에서만 1마리씩 중복 없이 선택된다.
 * - 참가자가 5대 이상일 때는 주인공 4인방이 먼저 1마리씩 배정되고, 나머지 슬롯은 게스트(일반 12종) 품종으로 채운다.
 * - 다인원(17~32명)에서는 게스트 12종만 중복 출전하며, 서로 다른 유모차 패브릭 컬러를 부여해 전원 식별 가능하게 한다.
 */
export function assignRacerIdentities(names: string[]): AssignedRacerIdentity[] {
  const breedUsage = new Map<PetBreed, number>();
  const pairUsed = new Set<string>();
  const results: Array<AssignedRacerIdentity | undefined> = new Array(names.length);

  let colorCursor = 0;
  const assignSpecAt = (index: number, spec: PetBreedSpec): void => {
    const nextCount = (breedUsage.get(spec.id) ?? 0) + 1;
    breedUsage.set(spec.id, nextCount);

    let color = spec.defaultColor;
    if (pairUsed.has(`${spec.id}:${color}`)) {
      for (let step = 0; step < STROLLER_COLORS.length; step++) {
        const candidateColor =
          STROLLER_COLORS[(colorCursor + step * 5 + nextCount * 3) % STROLLER_COLORS.length];
        if (!pairUsed.has(`${spec.id}:${candidateColor}`)) {
          color = candidateColor;
          break;
        }
      }
      colorCursor++;
    }
    pairUsed.add(`${spec.id}:${color}`);

    results[index] = {
      breed: spec.id,
      pet: spec.pet,
      color,
    };
  };

  const heroQuota = Math.min(names.length, HERO_PET_BREEDS.length);
  let assignedHeroes = 0;

  // 1차-A: 참가자 이름에 주인공 키워드(밍키·몽실·소풍이·루피)가 포함된 경우 해당 주인공을 먼저 1마리씩 매칭
  for (let index = 0; index < names.length && assignedHeroes < heroQuota; index++) {
    const matchedHero = matchBreedFromPool(names[index], HERO_PET_BREEDS);
    if (matchedHero && (breedUsage.get(matchedHero.id) ?? 0) === 0) {
      assignSpecAt(index, matchedHero);
      assignedHeroes++;
    }
  }

  // 1차-B: 남은 주인공 슬롯(최대 4대까지 각 1마리씩)을 앞순서 미배정 참가자에게 우선 배정
  if (assignedHeroes < heroQuota) {
    let heroCursor = 0;
    for (let index = 0; index < names.length && assignedHeroes < heroQuota; index++) {
      if (results[index] !== undefined) continue;
      while (
        heroCursor < HERO_PET_BREEDS.length &&
        (breedUsage.get(HERO_PET_BREEDS[heroCursor].id) ?? 0) > 0
      ) {
        heroCursor++;
      }
      if (heroCursor < HERO_PET_BREEDS.length) {
        assignSpecAt(index, HERO_PET_BREEDS[heroCursor]);
        heroCursor++;
        assignedHeroes++;
      }
    }
  }

  // 2차-A: 5대 이상 참가 시 남은 미배정 참가자 중 일반 품종 키워드 매칭 우선 배정 (품종당 1회)
  for (let index = 0; index < names.length; index++) {
    if (results[index] !== undefined) continue;
    const matchedSupport = matchBreedFromPool(names[index], SUPPORT_PET_BREEDS);
    if (matchedSupport && (breedUsage.get(matchedSupport.id) ?? 0) === 0) {
      assignSpecAt(index, matchedSupport);
    }
  }

  // 2차-B: 나머지 미배정 참가자에게 사용 횟수가 가장 적은 캐릭터부터 순서대로 배정
  let supportCursor = 0;
  for (let index = 0; index < names.length; index++) {
    if (results[index] !== undefined) continue;

    // 아직 등장하지 않은 일반 품종이 있으면 순서대로 1마리씩 배정
    let chosen: PetBreedSpec | null = null;
    while (supportCursor < SUPPORT_PET_BREEDS.length) {
      const candidate = SUPPORT_PET_BREEDS[supportCursor];
      supportCursor++;
      if ((breedUsage.get(candidate.id) ?? 0) === 0) {
        chosen = candidate;
        break;
      }
    }

    // 16종이 모두 1회씩 등장한 이후(17~32명)에는 주인공 4인방을 제외하고 게스트(일반 12종)만 고르게 중복 배정
    if (!chosen) {
      chosen = SUPPORT_PET_BREEDS[0];
      let minCount = Infinity;
      for (let offset = 0; offset < SUPPORT_PET_BREEDS.length; offset++) {
        const candidate = SUPPORT_PET_BREEDS[(index + offset) % SUPPORT_PET_BREEDS.length];
        const usedCount = breedUsage.get(candidate.id) ?? 0;
        if (usedCount < minCount) {
          minCount = usedCount;
          chosen = candidate;
        }
      }
    }

    assignSpecAt(index, chosen);
  }

  return results as AssignedRacerIdentity[];
}
