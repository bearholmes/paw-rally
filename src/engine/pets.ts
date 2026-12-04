import type { PetBreed, PetKind } from './types';

export interface PetBreedSpec {
  id: PetBreed;
  label: string;
  pet: PetKind;
  defaultColor: string;
  isHero?: boolean;
}

export const HERO_STROLLER_COLORS = [
  '#8e7cc3', // 밍키: 라벤더 바이올렛
  '#ef767a', // 몽실이: 코랄 로즈
  '#4f8fcb', // 소풍이: 알파인 스카이블루
  '#27b0a2', // 루피: 시그니처 민트
] as const;

export const GUEST_STROLLER_COLORS = [
  '#e76f51', // 1. 테라코타 오렌지
  '#f4845f', // 2. 피치 코랄
  '#e09f3e', // 3. 허니 머스타드
  '#f2b830', // 4. 선샤인 앰버
  '#4ea8de', // 5. 아이스 시안
  '#56b37f', // 6. 에메랄드 세이지
  '#b56576', // 7. 플럼 로즈
  '#5c7cfa', // 8. 로열 인디고
  '#38a3a5', // 9. 글레이셔 틸
  '#d972a6', // 10. 베리 핑크
  '#43aa8b', // 11. 제이드 그린
  '#7bc950', // 12. 피스타치오 라임
  '#e63946', // 13. 크림슨 레드
  '#fb8500', // 14. 만다린 오렌지
  '#d4a373', // 15. 카라멜 라떼
  '#e9c46a', // 16. 샌드 골드
  '#90be6d', // 17. 애플 그린
  '#2a9d8f', // 18. 페르시안 그린
  '#0096c7', // 19. 오션 블루
  '#3a86ff', // 20. 코발트 블루
  '#4361ee', // 21. 울트라마린
  '#7209b7', // 22. 딥 바이올렛
  '#9d4edd', // 23. 아메시스트 퍼플
  '#c77dff', // 24. 오키드 라일락
  '#f72585', // 25. 비비드 마젠타
  '#ff70a6', // 26. 버블검 핑크
  '#bc6c25', // 27. 시나몬 브론즈
  '#606c38', // 28. 올리브 모스
] as const;

export const STROLLER_COLORS = [...HERO_STROLLER_COLORS, ...GUEST_STROLLER_COLORS] as const;

export const HERO_PET_BREEDS: readonly PetBreedSpec[] = [
  {
    id: 'minky',
    label: '밍키',
    pet: 'dog',
    defaultColor: HERO_STROLLER_COLORS[0],
    isHero: true,
  },
  {
    id: 'mongsil',
    label: '몽실이',
    pet: 'dog',
    defaultColor: HERO_STROLLER_COLORS[1],
    isHero: true,
  },
  {
    id: 'sopung',
    label: '소풍이',
    pet: 'cat',
    defaultColor: HERO_STROLLER_COLORS[2],
    isHero: true,
  },
  {
    id: 'loopy',
    label: '루피',
    pet: 'cat',
    defaultColor: HERO_STROLLER_COLORS[3],
    isHero: true,
  },
] as const;

export const SUPPORT_PET_BREEDS: readonly PetBreedSpec[] = [
  { id: 'corgi', label: '코코', pet: 'dog', defaultColor: GUEST_STROLLER_COLORS[0] },
  { id: 'siameseCat', label: '초코', pet: 'cat', defaultColor: GUEST_STROLLER_COLORS[7] },
  { id: 'golden', label: '보리', pet: 'dog', defaultColor: GUEST_STROLLER_COLORS[4] },
  { id: 'scottishFold', label: '모모', pet: 'cat', defaultColor: GUEST_STROLLER_COLORS[11] },
  { id: 'pug', label: '콩이', pet: 'dog', defaultColor: GUEST_STROLLER_COLORS[10] },
  { id: 'cheeseCat', label: '치즈', pet: 'cat', defaultColor: GUEST_STROLLER_COLORS[5] },
  { id: 'bichon', label: '두부', pet: 'dog', defaultColor: GUEST_STROLLER_COLORS[6] },
  { id: 'russianBlue', label: '별이', pet: 'cat', defaultColor: GUEST_STROLLER_COLORS[9] },
  { id: 'shiba', label: '호두', pet: 'dog', defaultColor: GUEST_STROLLER_COLORS[2] },
  { id: 'calicoCat', label: '사랑이', pet: 'cat', defaultColor: GUEST_STROLLER_COLORS[3] },
  { id: 'husky', label: '레오', pet: 'dog', defaultColor: GUEST_STROLLER_COLORS[8] },
  { id: 'tuxedoCat', label: '까미', pet: 'cat', defaultColor: GUEST_STROLLER_COLORS[1] },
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

/**
 * 참가자 수에 맞춰 주인공 4종(밍키·몽실이·소풍이·루피)을 최우선으로 1마리씩 배정한다.
 * - 주인공 4마리는 고정 시그니처 개모차 색상으로 한 경기에 최대 1마리씩만 출전한다.
 * - 5명 이상부터 출전하는 게스트(최대 28명)는 28색 팔레트(GUEST_STROLLER_COLORS)에서 무작위 비복원 추출로 개모차 색상을 배정받는다.
 */
export function assignRacerIdentities(
  names: string[],
  random: () => number = Math.random,
): AssignedRacerIdentity[] {
  const shuffledGuestColors = [...GUEST_STROLLER_COLORS];
  for (let i = shuffledGuestColors.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffledGuestColors[i], shuffledGuestColors[j]] = [
      shuffledGuestColors[j],
      shuffledGuestColors[i],
    ];
  }

  return names.map((_, index) => {
    if (index < HERO_PET_BREEDS.length) {
      const hero = HERO_PET_BREEDS[index];
      return {
        breed: hero.id,
        pet: hero.pet,
        color: hero.defaultColor,
      };
    }

    const guestIndex = index - HERO_PET_BREEDS.length;
    const guest = SUPPORT_PET_BREEDS[guestIndex % SUPPORT_PET_BREEDS.length];
    const color = shuffledGuestColors[guestIndex % shuffledGuestColors.length];

    return {
      breed: guest.id,
      pet: guest.pet,
      color,
    };
  });
}
