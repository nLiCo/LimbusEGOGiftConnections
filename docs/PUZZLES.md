# 퍼즐 세트

## 검증된 세트

2026-12-09 위키 데이터 기준으로 정답 유일성(엄격·느슨 모두)과 우연한 4개 묶음 없음을 스크립트로 확인했다. T7에서 `puzzles/01-gamjeon.json`·`02-manggajin.json`·`03-pi.json`으로 옮겼다. 기준은 그 파일들이다. 아래 표의 기프트 순서는 프로토타입 순서이고, 파일의 `members` 순서(힌트용 처음 두 장, D-022)와 다를 수 있다.

표의 영어 이름은 위키 모듈 키(wikiKey)와 다를 수 있다. 예를 들어 헬스치킨 기프트는 키에 `(MD)`가 붙는다 (`Hot ‘n Juicy Drumstick (MD)`). 옮길 때 `gifts.json`에서 실제 키를 확인한다.

### 1. 감전 주의

| 난이도 | 라벨 | 기프트 (영어 키, 티어, 키워드) | 해설 |
|---|---|---|---|
| 0 | 4등급 '○○ 조각' 시리즈 | 업화 조각 (Fragment of Hellfire, IV, 화상), 잠식 조각 (Fragment of Decay, IV, 침잠), 타성 조각 (Fragment of Inertia, IV, 진동), 교만 조각 (Fragment of Conceit, IV, 호흡) | 키워드별 4등급 조각. 뒤엉킨 뼛조각은 함정 |
| 1 | 뼈다귀 | 뼈 말뚝 (Bone Stake, I, 파열), 유골 부스러기 (Skeletal Crumbs, II, 침잠), 뒤엉킨 뼛조각 (Tangled Bones, II, 침잠), 수집하는 해골 (Gathering Skulls, II, 관통) | 키워드는 제각각, 이름이 전부 뼈 |
| 2 | 충전 기프트 | 야간투시경 (Nightvision Goggles, II), 휴대용 전지 소켓 (Portable Battery Socket, II), 미니어처 전봇대 (Miniature Telepole, II), 피뢰침 (Lightning Rod, III) | 전기 같은 이름 6개 중 진짜 충전은 넷 |
| 3 | 파열 기프트 | 근무용 통상 배터리 (Standard-duty Battery, III), 벼락가지 (Thunderbranch, III), 가시 올가미 (Barbed Lasso, II), 유연 화약 (Smoking Gunpowder, II) | 배터리와 벼락가지는 전기가 아니라 파열 |

### 2. 망가진 추억

| 난이도 | 라벨 | 기프트 | 해설 |
|---|---|---|---|
| 0 | 상점·보상 기프트 (프로토타입은 '상점 쇼핑 기프트') | 리베이트 토큰 (Rebate Token, II, 무), 신상품 팜플렛 (New Release Pamphlet, II, 무), 특별 카탈로그 (Special Catalogue, II, 무), 사전 예약 할인권 (Pre-order Discount, III, 무) | 거울 던전 상점·보상 관련 무키워드 |
| 1 | 부서지고 깨지고 고장난 것 | 부서진 리볼버 (Broken Revolver, I, 파열), 깨진 안경 (Broken Glasses, II, 무), 고장난 나침반 (Broken Compass, III, 침잠), 부서진 바이올린 (Broken Violin, III, 무) | 바스라진 기억은 함정 |
| 2 | 4등급 이상의 '○○ 기억' | 구멍난 기억 (Punctured Memory, IV, 관통), 잘려나간 기억 (Sundered Memory, IV, 참격), 바스라진 기억 (Crushed Memory, IV, 타격), 달의 기억 (Lunar Memory, V, 무) | 어느 날의 기억은 2등급 호흡이라 함정 |
| 3 | 호흡 기프트 | 어느 날의 기억 (Recollection of a Certain Day, II), 추억 (Reminiscence, III), 추억의 펜던트 (Pendant of Nostalgia, I), 네잎클로버 (Four-leaf Clover, III) | 추억·회상 이름이 모인 호흡 |

### 3. 피 냄새

| 난이도 | 라벨 | 기프트 | 해설 |
|---|---|---|---|
| 0 | 인형 | 저주 인형 (Voodoo Doll, I, 무), 낡은 목각 인형 (Old Wooden Doll, II, 호흡), 작고 나쁠 인형 (Little and To-be-Naughty Plushie, II, 출혈), 기쁜 봉제인형 (Jolly Plushie, IV, 호흡) | 작고 나쁠 인형은 출혈이지만 여기 |
| 1 | 출혈 기프트 | 녹슨 입마개 (Rusted Muzzle, I), 억류된 찬송 (Arrested Hymn, I), 경외심 (Awe, II), 피안개 (Bloody Mist, IV) | 피안개만 이름에 피가 있음 |
| 2 | 헬스치킨 테마팩 고유 기프트 | 뜨거운 육즙 다리살 (Hot 'n Juicy Drumstick, III, 화상), 목이 뻑뻑 가슴살 (Dry-to-the-Bone Breast, III, 파열), 탱고 닭양념장 (Tango Marinade, III, 무), 오염된 실과 바늘 (Contaminated Needle & Thread, II, 출혈) | 실과 바늘도 헬스치킨 소속 |
| 3 | 이름엔 피, 출혈은 아님 | 혈액 포집팩 (Phlebotomy Pack, I, 무), 블러디 가젯 (Bloody Gadget, I, 무), 핏빛 갈기 (Blood-red Mane, II, 무), 고혈 (Blood, Sweat, and Tears, II, 진동) | 고혈(膏血)에도 피가 숨어 있음 |

알려진 경고: 세트 3에 죄악 속성이 정확히 4개 겹치는 조합이 두 개 있다 (색욕: 탱고 닭양념장·오염된 실과 바늘·블러디 가젯·핏빛 갈기 / 나태: 기쁜 봉제인형·억류된 찬송·피안개·고혈). 죄악 속성은 묶음 기준이 아니라서 그대로 둔다.

## 다음 세트 후보 (미검증)

아이디어 단계다. 쓰기 전에 생성 데이터와 위키 문서로 다시 확인한다.

### 출처: 융합으로만 나오는 기프트

위키에서 본 레시피 (재확인 필요):

- 요리 비법 전서 = 융해된 파라핀 + 만 년 동안 끓는 솥
- 훔쳐온 불꽃 = 타오르는 지성 + 만년 화롯불 + 그을린 원반
- 진원점 = 보석 진동자 + 흔들리는 술통
- 캐스크 스피리츠 = 추억의 펜던트 + 어느 날의 기억
- 기쁜 봉제인형 = 포장용 상자 + 포장용 끈
- 과충전된 배터리 = 생체 발전형 배터리 + 의체관절 서보모터

재료 기프트를 같은 판에 함정으로 깔 수 있다.

### 출처: 테마팩·이벤트

한국어 테마팩 이름은 `KR/MirrorDungeonTheme-*.json`에서 확인해야 한다.

- LCB 정기검진 계열: 점화 장갑, 가시 전투화, 재점화 플러그, 강화제 Mk.4, 잔불, 잔가지, 통상 작전용 장비, 작전 승인 카드, 고위험 작전용 장비
- 시계 계열: 은빛·빛바랜 시계 케이스, 에칭·녹슨 시계침, 낙수의 잔, 선불 시간 영수증, 경고장, 회중시계 타입 L·E·Y·P. 경고장처럼 이름에 시계가 없는 걸 섞는다
- 20구의 기적 계열: 포장용 상자, 포장용 끈, 선물, 기쁜 봉제인형, 불 꺼진 랜턴, 불 꺼진 촛대, 그림자 괴물
- WARP 열차 계열: 일반석 할인 바우처, 아이스크림 통조림, 결정화된 혈액, 생체 발전형 배터리 등

### 효과

설명문을 전부 대조해야 해서 검증 시간이 가장 많이 든다.

- 상점·코스트 (리베이트 토큰 계열 + 리뉴얼 굿즈 등)
- 체력 회복 (혈액 포집팩은 적중 시 회복이라 '피' 묶음과 겹치는 함정으로 쓸 수 있음)
- 속도 조건 (탱고 닭양념장, 깨진 안경 등)
