// 임시 데이터. T7이 puzzles/*.json + src/data/gifts.json으로 바꾼다.
//
// 세트 내용(제목·라벨·해설·난이도, 기프트의 한국어 이름·티어·키워드·아이콘 URL)은
// prototype/index.html에 적힌 값 그대로다. 프로토타입에 없는 값은 가짜다:
//  - id: 음수 (-1, -2, ...). 실제 클라이언트 ID가 아니다.
//  - wikiKey, nameEn: 'fixture:<한국어 이름>'. 실제 위키 키·영어 이름이 아니다.
//  - sin: 전부 'wrath'. 값을 모르고, 화면에 쓰지 않는다 (타입이 필수라 채움).
//  - section: 'fixture'
// 키워드는 프로토타입의 한국어 표기를 docs/DATA.md 4절 대응표로 영어 키워드에 옮긴 값이다.
// 각 기프트의 실제 키워드를 gifts.json과 대조하지는 않았다.
import type { Gift, Keyword, Puzzle, Tier } from '../types.ts';

type Row = [nameKo: string, tier: Tier, keyword: Keyword, icon: string];
interface SetDef {
  id: string;
  no: number;
  title: string;
  groups: { level: 0 | 1 | 2 | 3; label: string; note: string; rows: Row[] }[];
}

const SETS: SetDef[] = [
  {
    id: "01-gamjeon",
    no: 1,
    title: "감전 주의",
    groups: [
      {
        level: 0,
        label: "4등급 '○○ 조각' 시리즈",
        note: "키워드별 4등급 조각. 뒤엉킨 뼛조각은 함정",
        rows: [
          ["업화 조각", "IV", "burn", "https://limbuscompany.wiki.gg/images/Fragment_of_Hellfire_Gift.png?1d5870"],
          ["잠식 조각", "IV", "sinking", "https://limbuscompany.wiki.gg/images/Fragment_of_Decay_Gift.png?57e77d"],
          ["타성 조각", "IV", "tremor", "https://limbuscompany.wiki.gg/images/Fragment_of_Inertia_Gift.png?c8ace0"],
          ["교만 조각", "IV", "poise", "https://limbuscompany.wiki.gg/images/Fragment_of_Conceit_Gift.png?4ee3a7"],
        ],
      },
      {
        level: 1,
        label: "뼈다귀",
        note: "키워드는 제각각, 이름이 전부 뼈",
        rows: [
          ["뼈 말뚝", "I", "rupture", "https://limbuscompany.wiki.gg/images/Bone_Stake_Gift.png?e478d8"],
          ["유골 부스러기", "II", "sinking", "https://limbuscompany.wiki.gg/images/Skeletal_Crumbs_Gift.png?8266b2"],
          ["뒤엉킨 뼛조각", "II", "sinking", "https://limbuscompany.wiki.gg/images/Tangled_Bones_Gift.png?e092d4"],
          ["수집하는 해골", "II", "pierce", "https://limbuscompany.wiki.gg/images/Gathering_Skulls_Gift.png?8afc71"],
        ],
      },
      {
        level: 2,
        label: "충전 기프트",
        note: "전기 같은 이름 6개 중 진짜 충전은 넷",
        rows: [
          ["야간투시경", "II", "charge", "https://limbuscompany.wiki.gg/images/Nightvision_Goggles_Gift.png?d7786f"],
          ["휴대용 전지 소켓", "II", "charge", "https://limbuscompany.wiki.gg/images/Portable_Battery_Socket_Gift.png?a8aa41"],
          ["미니어처 전봇대", "II", "charge", "https://limbuscompany.wiki.gg/images/Miniature_Telepole_Gift.png?8848bb"],
          ["피뢰침", "III", "charge", "https://limbuscompany.wiki.gg/images/Lightning_Rod_Gift.png?24a2c0"],
        ],
      },
      {
        level: 3,
        label: "파열 기프트",
        note: "배터리와 벼락가지는 전기가 아니라 파열",
        rows: [
          ["근무용 통상 배터리", "III", "rupture", "https://limbuscompany.wiki.gg/images/Standard-duty_Battery_Gift.png?e273e0"],
          ["벼락가지", "III", "rupture", "https://limbuscompany.wiki.gg/images/Thunderbranch_Gift.png?3d9c98"],
          ["가시 올가미", "II", "rupture", "https://limbuscompany.wiki.gg/images/Barbed_Lasso_Gift.png?d81dfc"],
          ["유연 화약", "II", "rupture", "https://limbuscompany.wiki.gg/images/Smoking_Gunpowder_Gift.png?19c902"],
        ],
      },
    ],
  },
  {
    id: "02-manggajin",
    no: 2,
    title: "망가진 추억",
    groups: [
      {
        level: 0,
        label: "상점 쇼핑 기프트",
        note: "거울 던전 상점·보상 관련 무키워드",
        rows: [
          ["리베이트 토큰", "II", "none", "https://limbuscompany.wiki.gg/images/Rebate_Token_Gift.png?34ac9f"],
          ["신상품 팜플렛", "II", "none", "https://limbuscompany.wiki.gg/images/New_Release_Pamphlet_Gift.png?c59fc7"],
          ["특별 카탈로그", "II", "none", "https://limbuscompany.wiki.gg/images/Special_Catalogue_Gift.png?d71f4a"],
          ["사전 예약 할인권", "III", "none", "https://limbuscompany.wiki.gg/images/Pre-order_Discount_Gift.png?fc6072"],
        ],
      },
      {
        level: 1,
        label: "부서지고 깨지고 고장난 것",
        note: "바스라진 기억은 함정",
        rows: [
          ["부서진 리볼버", "I", "rupture", "https://limbuscompany.wiki.gg/images/Broken_Revolver_Gift.png?e9d4fe"],
          ["깨진 안경", "II", "none", "https://limbuscompany.wiki.gg/images/Broken_Glasses_Gift.png?d39c91"],
          ["고장난 나침반", "III", "sinking", "https://limbuscompany.wiki.gg/images/Broken_Compass_Gift.png?305951"],
          ["부서진 바이올린", "III", "none", "https://limbuscompany.wiki.gg/images/Broken_Violin_Gift.png?171919"],
        ],
      },
      {
        level: 2,
        label: "4등급 이상의 '○○ 기억'",
        note: "어느 날의 기억은 2등급 호흡이라 함정",
        rows: [
          ["구멍난 기억", "IV", "pierce", "https://limbuscompany.wiki.gg/images/Punctured_Memory_Gift.png?fab686"],
          ["잘려나간 기억", "IV", "slash", "https://limbuscompany.wiki.gg/images/Sundered_Memory_Gift.png?c95039"],
          ["바스라진 기억", "IV", "blunt", "https://limbuscompany.wiki.gg/images/Crushed_Memory_Gift.png?356832"],
          ["달의 기억", "V", "none", "https://limbuscompany.wiki.gg/images/Lunar_Memory_Gift.png?2145ff"],
        ],
      },
      {
        level: 3,
        label: "호흡 기프트",
        note: "추억·회상 이름이 모인 호흡",
        rows: [
          ["어느 날의 기억", "II", "poise", "https://limbuscompany.wiki.gg/images/Recollection_of_a_Certain_Day_Gift.png?6b2665"],
          ["추억", "III", "poise", "https://limbuscompany.wiki.gg/images/Reminiscence_Gift.png?a55113"],
          ["추억의 펜던트", "I", "poise", "https://limbuscompany.wiki.gg/images/Pendant_of_Nostalgia_Gift.png?47ae6d"],
          ["네잎클로버", "III", "poise", "https://limbuscompany.wiki.gg/images/Four-leaf_Clover_Gift.png?6c05dd"],
        ],
      },
    ],
  },
  {
    id: "03-pi",
    no: 3,
    title: "피 냄새",
    groups: [
      {
        level: 0,
        label: "인형",
        note: "작고 나쁠 인형은 출혈이지만 여기",
        rows: [
          ["저주 인형", "I", "none", "https://limbuscompany.wiki.gg/images/Voodoo_Doll_Gift.png?2d7fbb"],
          ["낡은 목각 인형", "II", "poise", "https://limbuscompany.wiki.gg/images/Old_Wooden_Doll_Gift.png?c066f6"],
          ["작고 나쁠 인형", "II", "bleed", "https://limbuscompany.wiki.gg/images/Little_and_To-be-Naughty_Plushie_Gift.png?ad268a"],
          ["기쁜 봉제인형", "IV", "poise", "https://limbuscompany.wiki.gg/images/Jolly_Plushie_Gift.png?33406a"],
        ],
      },
      {
        level: 1,
        label: "출혈 기프트",
        note: "피안개만 이름에 피가 있음",
        rows: [
          ["녹슨 입마개", "I", "bleed", "https://limbuscompany.wiki.gg/images/Rusted_Muzzle_Gift.png?ece50a"],
          ["억류된 찬송", "I", "bleed", "https://limbuscompany.wiki.gg/images/Arrested_Hymn_Gift.png?3be248"],
          ["경외심", "II", "bleed", "https://limbuscompany.wiki.gg/images/Awe_Gift.png?5e2218"],
          ["피안개", "IV", "bleed", "https://limbuscompany.wiki.gg/images/Bloody_Mist_Gift.png?a0deab"],
        ],
      },
      {
        level: 2,
        label: "헬스치킨 테마팩 고유 기프트",
        note: "실과 바늘도 헬스치킨 소속",
        rows: [
          ["뜨거운 육즙 다리살", "III", "burn", "https://limbuscompany.wiki.gg/images/Hot_%E2%80%98n_Juicy_Drumstick_Gift.png?d354cb"],
          ["목이 뻑뻑 가슴살", "III", "rupture", "https://limbuscompany.wiki.gg/images/Dry-to-the-Bone_Breast_Gift.png?28c327"],
          ["탱고 닭양념장", "III", "none", "https://limbuscompany.wiki.gg/images/Tango_Marinade_Gift.png?b314a8"],
          ["오염된 실과 바늘", "II", "bleed", "https://limbuscompany.wiki.gg/images/Contaminated_Needle_%26_Thread_Gift.png?a056ce"],
        ],
      },
      {
        level: 3,
        label: "이름엔 피, 출혈은 아님",
        note: "고혈(膏血)에도 피가 숨어 있음",
        rows: [
          ["혈액 포집팩", "I", "none", "https://limbuscompany.wiki.gg/images/Phlebotomy_Pack_Gift.png?4fb3b5"],
          ["블러디 가젯", "I", "none", "https://limbuscompany.wiki.gg/images/Bloody_Gadget_Gift.png?4fa0f2"],
          ["핏빛 갈기", "II", "none", "https://limbuscompany.wiki.gg/images/Blood-red_Mane_Gift.png?33f543"],
          ["고혈", "II", "tremor", "https://limbuscompany.wiki.gg/images/Blood%2C_Sweat%2C_and_Tears_Gift.png?a0a812"],
        ],
      },
    ],
  },
];

const fixtureKey = (nameKo: string) => `fixture:${nameKo}`;

export const SAMPLE_GIFTS: Gift[] = SETS.flatMap((s) => s.groups.flatMap((g) => g.rows)).map(
  ([nameKo, tier, keyword, icon], i): Gift => ({
    id: -(i + 1),
    wikiKey: fixtureKey(nameKo),
    nameKo,
    nameEn: fixtureKey(nameKo),
    tier,
    keyword,
    sin: 'wrath',
    section: 'fixture',
    icon,
  }),
);

export const SAMPLE_PUZZLES: Puzzle[] = SETS.map((s) => ({
  id: s.id,
  no: s.no,
  title: s.title,
  groups: s.groups.map((g) => {
    const members = g.rows.map((r) => fixtureKey(r[0]));
    return { level: g.level, label: g.label, note: g.note, members, predicate: { strict: { members } } };
  }),
}));
