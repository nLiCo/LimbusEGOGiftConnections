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

세트 4~6은 T8에서 새로 썼다 (2026-12-09, `puzzles/04-buljosim.json`·`05-halin.json`·`06-kalkkeut.json`). 아래 표의 기프트 순서는 파일의 `members` 순서이고, 처음 두 장이 힌트로 공개된다. 라벨 근거(설명문 인용, 위키 문서)는 `docs/TASKS.md` T8 결과에 있다.

### 4. 불조심

| 난이도 | 라벨 | 기프트 (영어 키, 티어, 키워드) | 해설 |
|---|---|---|---|
| 0 | 화상 기프트 | 울화통 (Pain of Stifled Rage, II), 일점타격논리회로 (Pinpoint Logic Circuit, II), 편광 (Polarization, I), 지옥나비의 꿈 (Hellterfly’s Dream, II) | 잔불·재점화 플러그·훔쳐온 불꽃도 화상이지만 각각 LCB·융합 묶음 |
| 1 | 이름엔 '불', 화상은 아님 | 불 꺼진 촛대 (Snuffed Candlestick, II, 무), 불결함 (Squalidity, II, 출혈), 불 꺼진 랜턴 (Snuffed Lantern, I, 진동), 선불 시간 영수증 (Prepaid Time Receipt, III, 무) | 불결함(不)과 선불(拂)도 글자는 불 |
| 2 | LCB 정기검진 테마팩 고유 기프트 | 통상 작전용 장비 (Regular Operational Gear, III, 무), 작전 승인 카드 (Operation Authorization Card, III, 무), 잔불 (Embers, III, 화상), 재점화 플러그 (Re-ignition Plug, III, 화상) | 고위험 작전용 장비는 통상 작전용 장비와 작전 승인 카드로 만드는 융합 결과라 테마팩 고유가 아님 |
| 3 | 융합으로만 나옴 | 그림자 괴물 (Shadow Monster, III, 진동), 진원점 (Epicenter, III, 진동), 고위험 작전용 장비 (High-risk Operational Gear, IV, 무), 훔쳐온 불꽃 (Purloined Flame, IV, 화상) | 그림자 괴물은 불 꺼진 랜턴과 촛대를 합쳐 만든다 |

함정: 고위험 작전용 장비(LCB 묶음처럼 보임), 잔불·훔쳐온 불꽃(이름에 불이 있는 화상, 재점화 플러그도 화상), 선불 시간 영수증·불결함(뜻은 불이 아님). 화상은 판에 7장이고 화상 묶음은 LCB·융합 묶음이 가져가고 남은 넷이다.

### 5. 할인 행사

| 난이도 | 라벨 | 기프트 (영어 키, 티어, 키워드) | 해설 |
|---|---|---|---|
| 0 | 상점 비용 30% 감소 | 리뉴얼 굿즈 (Renewed Merch, III, 무), 프레스티지 카드 (Prestige Card, III, 무), 체험형 플랜 가이드 (Trial Plan Guide, III, 무), 사전 예약 할인권 (Pre-order Discount, III, 무) | 일반석 할인 바우처는 이름만 할인. 워프특급 살인사건 기프트 |
| 1 | 워프특급 살인사건 테마팩 고유 기프트 | 의체관절 서보모터 (Prosthetic Joint Servos, II, 충전), 심장 리액트 모듈 (Cardiovascular Reactive Module, II, 충전), 휴대용 역장 배터리 (Portable Barrier Battery, III, 충전), 일반석 할인 바우처 (Economy Class Discount Voucher, I, 무) | 이름이 닮은 과충전된 배터리·영구동력 서보모터는 융합 결과 |
| 2 | 융합으로만 나옴 | 하츠 파워드 쥬얼 (Hearts-powered Jewel, IV, 충전), C형 정리 요원 장비 세트 (Cleanup Agent Gear Set C, IV, 충전), 과충전된 배터리 (Overcharged Battery, IV, 충전), 영구동력 서보모터 (Perpetual Generator Servos, IV, 충전) | 넷 다 워프특급 살인사건 계열 재료로 만든 융합 결과. 과충전된 배터리·영구동력 서보모터는 이름도 닮았다 |
| 3 | 코스트가 늘어나는 기프트 | 생존의 이정표 (Milepost of Survival, II, 무), 황금색 항아리 (Golden Urn, II, 무), 게걸스러운 망치 (Voracious Hammer, II, 무), 봉이 인형 (Bongy Plush, IV, 무) | 망치·항아리·인형 이름이지만 모두 코스트를 불린다 |

함정: 일반석 할인 바우처(이름은 할인, 효과는 속도), 과충전된 배터리·영구동력 서보모터(워프 원판 기프트와 이름이 짝). 휴대용 역장 배터리를 넣어 III티어가 상점 묶음 넷만이 되지 않게 했다. 융합 묶음의 처음 두 장(하츠 파워드 쥬얼·C형)도 워프 기프트로 만든 것이라, 워프 묶음을 융합 묶음보다 낮은 `level`에 두었다 (PUZZLE_DESIGN.md 힌트 기준). 사전 예약 할인권은 세트 2에도 나온다. 설명문이 "상점에서 … 비용 30% 감소"인 기프트는 데이터에 이 넷뿐이다.

알려진 경고: 죄악 속성 탐식(사전 예약 할인권·심장 리액트 모듈·일반석 할인 바우처·생존의 이정표)과 오만(체험형 플랜 가이드·하츠 파워드 쥬얼·과충전된 배터리·휴대용 역장 배터리)이 각각 정확히 4개다. 둘 다 세 묶음에 흩어져 있고, 죄악 속성은 묶음 기준이 아니라서 그대로 둔다 (D-005).

### 6. 칼끝

| 난이도 | 라벨 | 기프트 (영어 키, 티어, 키워드) | 해설 |
|---|---|---|---|
| 0 | 이름에 '검' | 신검합일 (One with the Blade, III, 무), 깨어진 대검 (Broken Greatsword, IV, 참격), 창포검 (Flagroot Cane Sword, II, 참격), 누군가의 푸른 검 (Someone's Azure Blade, II, 호흡) | 검은 장부와 본국검보에도 검이 있음 |
| 1 | 육참골단 테마팩 고유 기프트 | 해진 삿갓 (Ragged Bamboo Hat (MD), IV, 호흡), 녹슨 칼자루 (Rusted Hilt (MD), III, 참격), 조각난 칼날 (Fractured Blade, III, 출혈), 검은 장부 (Black Ledger, II, 무) | 절경은 낡은 칼자루(BokGak)와 조각난 칼날로 만드는 융합 결과라 테마팩 고유가 아님 |
| 2 | 융합으로만 나옴 | 탁마 (Cultivation, IV, 참격), 절차탁마(切磋琢磨) (Cultivation: Cut, File, Carve, Polish, IV, 파열), 절경 (Resplendence, IV, 출혈), 본국검보[本國劍譜] (The Book of the Homeland Swordplay [本國劍譜], IV, 참격) | 탁마·절경은 육참골단 BokGak의 낡은 칼자루로 만든다. 본국검보에도 검 |
| 3 | E.G.O 자원을 얻는 기프트 | 플라스크 속의 아이 (Child within a Flask, II, 무), 도착증 (Perversion, I, 무), 가치처분 (Value Disposal, II, 무), 먹어치우는 큐브 (Devouring Cube (MD), II, 무) | 검은 장부도 E.G.O 자원을 얻지만 육참골단 고유 |

함정: 검은 장부(이름에 검, 효과도 E.G.O 자원 획득, 실제로는 육참골단), 본국검보(이름에 검, 융합 결과), 절경(육참골단 재료로 만드는 융합). 장관(`Sublimity (MD)`)은 데이터 함정 기프트(PUZZLE_DESIGN.md)라 절경으로 대신했다.

## 다음 세트 후보 (미검증)

아이디어 단계다. 쓰기 전에 생성 데이터와 위키 문서로 다시 확인한다.

### 쉬운 묶음 풀 (사람이 계속 늘린다)

'매우 쉬움'·'쉬움' 지식으로 묶을 수 있는 조합이다 (D-037). 첫 두 줄의 종류가 세트마다 같아지지 않도록 생각날 때마다 여기에 더한다. 판에 쓸 때는 `puzzles:draft`로 장수와 라벨을 확인한다.

- 기프트 키워드 10개 (7대 키워드 + 참격·관통·타격). 미끼를 얹어 뒤 `level`로 보내도 된다 (세트 8 침잠, 세트 9 출혈).
- 테마가 한 갈래인 테마팩 (`pack`). 여러 조직이 섞인 테마팩은 한 단계 어렵다.
- 편성 1·2번 전용 효과 (`slots 1`, `slots 2`).
- 소속을 챙기는 기프트 (`factions`). 2026-12-11 장수: 검계 10, 중지 8, 흑운회 8, 약지 7, 흑수 5, 가주 후보 4, 사무소 4. 테마팩과 겹치는 소속(흑운회 ≈ 육참골단, 가주 후보 = 절차탁춘 덕목)은 그 테마팩 묶음과 한 판에 두지 않는다. 중지 8장은 모두 타격이라 판에 중지가 아닌 타격 카드를 하나 더 둔다 (세트 9).
- 겉 단서가 강한 넷: 이름이나 아이콘이 넷을 묶는다. 예: 회중시계 타입 L·E·Y·P(융합이지만 이름만 봐도 한 묶음). 그림으로 묶는 묶음은 사람이 직접 고른다.
- 판에 경쟁 카드가 없는 효과: 지식은 '어려움'이어도 판에 그 효과를 가진 다른 카드가 없고 라벨 문구가 설명문 그대로면 앞 `level`이 될 수 있다 (세트 5 상점 비용 30% 감소, 세트 9 코인 위력).

### 출처: 융합으로만 나오는 기프트

`gifts.json`의 `fusionOf`와 대조한 레시피 (T12, 2026-12-09). [사용]은 세트 4~6에 쓴 것이다.

- 요리 비법 전서 = 융해된 파라핀 + 만 년 동안 끓는 솥
- 훔쳐온 불꽃 = 타오르는 지성 + 만년 화롯불 + 그을린 원반 [사용: 세트 4]
- 진원점 = 보석 진동자 + 흔들리는 술통 [사용: 세트 4]
- 캐스크 스피리츠 = 데블스 셰어 + 엔젤스 컷 + 엔도르핀 키트 (전에 적힌 추억의 펜던트 + 어느 날의 기억은 추억의 레시피)
- 기쁜 봉제인형 = 털방울 모자 + 거대한 선물 보따리 + 슬픈 봉제인형 (전에 적힌 포장용 상자 + 포장용 끈은 선물의 레시피)
- 과충전된 배터리 = 생체 발전형 배터리 + 결정화된 혈액 [사용: 세트 5] (전에 적힌 생체 발전형 배터리 + 의체관절 서보모터는 자율 작동식 관절의 레시피)

재료 기프트를 같은 판에 함정으로 깔 수 있다. 융합 결과는 어느 테마팩의 고유 기프트도 아니다 (D-024). 융합으로만 나오는 기프트 전체는 `fusionOf`가 있는 58개다.

### 출처: 테마팩·이벤트

한국어 테마팩 이름은 `KR/MirrorDungeonTheme-*.json`에서 확인해야 한다.

실제 소속은 `docs/TASKS.md` T12 결과의 소속표를 따른다. 원판과 BokGak판은 다른 테마팩이고 (D-025), 융합 결과는 어느 테마팩의 고유 기프트도 아니다.

- LCB 정기검진 계열: 점화 장갑, 가시 전투화, 재점화 플러그, 강화제 Mk.4, 잔불, 잔가지, 통상 작전용 장비, 작전 승인 카드. 고위험 작전용 장비는 통상 작전용 장비 + 작전 승인 카드의 융합 결과다. [사용: 세트 4]
- 시계 계열 (시간살인시간): 은빛·빛바랜 시계 케이스, 에칭·녹슨 시계침, 낙수의 잔, 선불 시간 영수증, 경고장. 회중시계 타입 L·E·Y·P는 케이스 + 시계침의 융합 결과다. 엇낀 시간 등 넷은 BokGak판에만 있다 (D-028). [선불 시간 영수증만 세트 4의 '불' 묶음에 사용]
- 20구의 기적 계열: 원판은 털방울 모자, 거대한 선물 보따리, 슬픈 봉제인형. 포장용 상자·끈, 불 꺼진 랜턴·촛대는 BokGak판에만 있다. 선물·기쁜 봉제인형·그림자 괴물은 융합 결과다. [불 꺼진 랜턴·촛대, 그림자 괴물을 세트 4에 사용]
- WARP 열차 계열 (워프특급 살인사건): 일반석 할인 바우처, 아이스크림 통조림, 결정화된 혈액, E식 차원 단검, 휴대용 역장 배터리, 생체 발전형 배터리, 심장 리액트 모듈, 의체관절 서보모터. 자율 작동식 관절·과충전된 배터리·영구동력 서보모터·하츠 파워드 쥬얼은 융합 결과다. [사용: 세트 5]
- 육참골단 [사용: 세트 6]

### 효과

설명문을 전부 대조해야 해서 검증 시간이 가장 많이 든다.

- 상점·코스트 (리베이트 토큰 계열 + 리뉴얼 굿즈 등) [사용: 세트 5의 '상점 비용 30% 감소'·'코스트가 늘어나는 기프트']
- 체력 회복 (혈액 포집팩은 적중 시 회복이라 '피' 묶음과 겹치는 함정으로 쓸 수 있음)
- 속도 조건 (탱고 닭양념장, 깨진 안경 등)
