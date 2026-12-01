// 상점 물건 목록 (프로필 사진 · 프레임 · 칭호 · 카드 배경 · 이름 꾸미기 · 타일 테마)
// 상점 관리 프로그램(tools/shop-admin)이 이 파일을 고쳐요. 손으로 고쳐도 돼요.
// - price 가 없으면 무료예요 (테마도 price 가 있으면 골드로 사야 바꿀 수 있어요) (칭호는 price 도 cond 도 없으면 미션 보상 같은 특별 칭호)
// - off: true 는 '판매 중지'예요. 상점에서는 사라지지만, 이미 가진 사람은 계속 쓸 수 있어요.
// - ver: 그림을 바꿀 때마다 올라가는 번호예요 (옛 그림이 앱에 남지 않게 주소 뒤에 붙어요).
// - titles 의 cond 는 업적 조건 이름이에요 (win2048 / dexHalf / dexFull) — app.js 의 CONDS 에서 정해요.
// - frames / bgs / nameFx 의 모양(CSS)은 css/app.css 의 .fr-<id> / .bg-<id> / .nm-<id> 에 있어요.
// - themes: max 는 이 테마에 그림이 있는 가장 큰 타일 숫자, cat 은 상점 분류(귀멸/일본/기본), dir 은 이미지 폴더예요.
window.SHOP = {
  avatars: [
    { id: 'tanjiro', name: '탄지로' },
    { id: 'nezuko', name: '네즈코' },
    { id: 'zenitsu', name: '젠이츠' },
    { id: 'inosuke', name: '이노스케' },
    { id: 'mitsuri', name: '미츠리' },
    { id: 'rengoku', name: '렌고쿠' },
    { id: 'murata', name: '무라타', price: 50 },
    { id: 'rui', name: '루이', price: 100 },
    { id: 'enmu', name: '엔무', price: 100 },
    { id: 'daki', name: '다키', price: 120 },
    { id: 'gyutaro', name: '규타로', price: 120 },
    { id: 'tamayo', name: '타마요', price: 150 },
    { id: 'akaza', name: '아카자', price: 150 },
    { id: 'douma', name: '도우마', price: 150 },
    { id: 'kokushibo', name: '코쿠시보', price: 200 },
    { id: 'muzan', name: '키부츠지 무잔', price: 300 },
    { id: 'shinobu', name: '시노부', price: 150 },
    { id: 'muichiro', name: '무이치로', price: 150 },
    { id: 'sanemi', name: '사네미', price: 200 },
    { id: 'obanai', name: '오바나이', price: 200 },
    { id: 'giyu', name: '기유', price: 200 },
    { id: 'tengen', name: '텐겐', price: 250 },
    { id: 'gyomei', name: '교메이', price: 300 },
    { id: 'tanjiro-nezuko', name: '탄지로·네즈코', price: 150 },
    { id: 'yushiro-tamayo', name: '유시로·타마요', price: 200 },
    { id: 'hakuji-koyuki', name: '하쿠지·코유키', price: 200 },
    { id: 'tengen-wives', name: '텐겐의 아내들', price: 250 },
    { id: 'me', name: '나', price: 10 },
    { id: 'gf', name: '김혜원', price: 10 },
    { id: 'sis', name: '예똥', price: 10 },
    { id: 'luffy', name: '루피', price: 100 },
    { id: 'naruto', name: '나루토', price: 100 },
    { id: 'ukong', name: '손오공', price: 100 },
    { id: 'ichigo', name: '이치고', price: 100 },
    { id: 'tanji', name: '탄지로', price: 100 },
    { id: 'midoriya', name: '미도리야', price: 100 },
    { id: 'eren', name: '에렌 예거', price: 100 },
    { id: 'gon', name: '곤', price: 100 },
    { id: 'saitama', name: '사이타마', price: 100 },
    { id: 'edword', name: '에드워드', price: 100 },
    { id: 'natch', name: '나츠', price: 100 },
    { id: 'itadori', name: '이타도리', price: 100 },
    { id: 'denji', name: '덴지', price: 100 },
    { id: 'asta', name: '아스타', price: 100 },
    { id: 'roroshu', name: '를르슈', price: 100 },
    { id: 'sailor', name: '세일러문', price: 100 }
  ],
  frames: [
    { id: 'silver', name: '은색' },
    { id: 'gold', name: '금색', price: 80 },
    { id: 'sakura', name: '벚꽃', price: 120 },
    { id: 'wave', name: '물결', price: 120 },
    { id: 'flame', name: '불꽃', price: 200 },
    { id: 'ice', name: '서리', price: 120 },
    { id: 'wisteria', name: '등꽃', price: 130 },
    { id: 'rainbow', name: '무지개', price: 150 },
    { id: 'moon', name: '달빛', price: 160 },
    { id: 'thunder', name: '번개', price: 180 },
    { id: 'blood', name: '혈귀', price: 220 },
    { id: 'sun', name: '일륜', price: 350 },
    { id: 'bamboo', name: '대나무', price: 120 },
    { id: 'ink', name: '먹', price: 100 },
    { id: 'neon', name: '네온', price: 170 },
    { id: 'starlight', name: '별빛', price: 180 },
    { id: 'aurora', name: '오로라', price: 220 },
    { id: 'stitch', name: '바느질', price: 100 },
    { id: 'candy', name: '캔디', price: 150 },
    { id: 'steel', name: '강철', price: 140 },
    { id: 'heart', name: '하트', price: 160 },
    { id: 'sunset', name: '석양', price: 180 },
    { id: 'gilded', name: '금박', price: 190 },
    { id: 'glass', name: '유리', price: 150 },
    { id: 'pixel', name: '도트', price: 110 },
    { id: 'leaf', name: '새싹', price: 130 },
    { id: 'choco', name: '초코', price: 110 },
    { id: 'ember', name: '불씨', price: 210 },
    { id: 'prism', name: '프리즘', price: 240 },
    { id: 'round', name: '동글', price: 110 },
    { id: 'squish', name: '말랑', price: 120 },
    { id: 'cane', name: '사탕지팡이', price: 130 },
    { id: 'circuit', name: '회로', price: 170 },
    { id: 'royal', name: '로열', price: 200 },
    { id: 'vine', name: '덩굴', price: 120 },
    { id: 'spark', name: '반짝', price: 190 },
    { id: 'ghost', name: '유령불', price: 210 },
    { id: 'scroll', name: '두루마리', price: 130 },
    { id: 'glitch', name: '글리치', price: 240 },
    { id: 'film', name: '필름', price: 120 },
    { id: 'stamp', name: '우표', price: 130 },
    { id: 'rope', name: '밧줄', price: 110 },
    { id: 'bulb', name: '전구', price: 190 },
    { id: 'double', name: '액자', price: 150 },
    { id: 'target', name: '과녁', price: 120 },
    { id: 'gem', name: '보석', price: 190 },
    { id: 'lace', name: '레이스', price: 110 },
    { id: 'chain', name: '사슬', price: 130 },
    { id: 'wood', name: '나무 액자', price: 100 },
    { id: 'tape', name: '주의 테이프', price: 120 },
    { id: 'pearl', name: '진주', price: 170 }
  ],
  titles: [
    { id: 'beginner', name: '귀살대 신입', price: 50, group: '일반' },
    { id: 'hashira', name: '주 보좌', price: 100, group: '일반' },
    { id: 'flame', name: '불꽃의 후예', price: 150, group: '일반' },
    { id: 'n2048', name: '2048 도전자', price: 60, group: '일반' },
    { id: 'commute', name: '오늘도 출근', price: 90, group: '일반' },
    { id: 'nightwatch', name: '야간 순찰대', price: 130, group: '일반' },
    { id: 'tilemaker', name: '타일 장인', price: 120, group: '일반' },
    { id: 'fan', name: '귀멸 덕후', price: 150, group: '일반' },
    { id: 'hunter', name: '숫자 사냥꾼', price: 180, group: '일반' },
    { id: 'merger', name: '합치기 달인', price: 200, group: '일반' },
    { id: 'focus', name: '전집중의 호흡', price: 250, group: '일반' },
    { id: 'p-mushi', name: '蟲柱 충주', price: 200, group: '주(柱)' },
    { id: 'p-kasumi', name: '霞柱 하주', price: 250, group: '주(柱)' },
    { id: 'p-sound', name: '音柱 음주', price: 250, group: '주(柱)' },
    { id: 'p-stone', name: '岩柱 암주', price: 300, group: '주(柱)' },
    { id: 'p-flame', name: '炎柱 염주', price: 300, group: '주(柱)' },
    { id: 'p-water', name: '水柱 수주', price: 300, group: '주(柱)' },
    { id: 'p-wind', name: '風柱 풍주', price: 350, group: '주(柱)' },
    { id: 'p-love', name: '戀柱 연주', price: 350, group: '주(柱)' },
    { id: 'p-snake', name: '蛇柱 사주', price: 350, group: '주(柱)' },
    { id: 'u6', name: '上弦 陸 상현6', price: 500, group: '상현(上弦)' },
    { id: 'u5', name: '上弦 伍 상현5', price: 600, group: '상현(上弦)' },
    { id: 'u4', name: '上弦 肆 상현4', price: 700, group: '상현(上弦)' },
    { id: 'u3', name: '上弦 參 상현3', price: 800, group: '상현(上弦)' },
    { id: 'u2', name: '上弦 貳 상현2', price: 1000, group: '상현(上弦)' },
    { id: 'u1', name: '上弦 壹 상현1', price: 1500, group: '상현(上弦)' },
    { id: 'win2048', name: '2048 달성자', cond: 'win2048', how: '2048 타일 만들기' },
    { id: 'collector', name: '수집가', cond: 'dexHalf', how: '도감 절반 채우기' },
    { id: 'master', name: '도감 마스터', cond: 'dexFull', how: '도감 전부 채우기' },
    { id: 'diligent', name: '성실한 대원', how: '하루 미션 전부 받기' },
    { id: 'x-mergebug', name: '합치기 중독자', price: 60, group: '웃긴 칭호' },
    { id: 'x-undo', name: '한 번만 되돌릴게요', price: 70, group: '웃긴 칭호' },
    { id: 'x-corner', name: '구석 지박령', price: 80, group: '웃긴 칭호' },
    { id: 'x-oneMore', name: '딱 한 판만 병', price: 90, group: '웃긴 칭호' },
    { id: 'x-lag', name: '손가락이 먼저 나감', price: 100, group: '웃긴 칭호' },
    { id: 'x-4096', name: '4096은 꿈속에서', price: 120, group: '웃긴 칭호' },
    { id: 'x-sleep', name: '내일 출근 어쩌지', price: 150, group: '웃긴 칭호' },
    { id: 'c-bun', name: '말랑 호빵', price: 60, group: '귀여운 칭호' },
    { id: 'c-kitten', name: '꼬물 아기고양이', price: 80, group: '귀여운 칭호' },
    { id: 'c-chick', name: '삐약 병아리', price: 80, group: '귀여운 칭호' },
    { id: 'c-candy', name: '솜사탕 한 입', price: 100, group: '귀여운 칭호' },
    { id: 'c-clover', name: '네잎클로버', price: 120, group: '귀여운 칭호' },
    { id: 'c-star', name: '반짝 별똥별', price: 150, group: '귀여운 칭호' },
    { id: 'k-shadow', name: '그림자 검객', price: 200, group: '멋진 칭호' },
    { id: 'k-lone', name: '고독한 사냥꾼', price: 250, group: '멋진 칭호' },
    { id: 'k-night', name: '밤을 걷는 자', price: 300, group: '멋진 칭호' },
    { id: 'k-dawn', name: '새벽을 가르는 칼날', price: 350, group: '멋진 칭호' },
    { id: 'k-legend', name: '전설의 합병가', price: 450, group: '멋진 칭호' },
    { id: 'k-emperor', name: '타일의 황제', price: 600, group: '멋진 칭호' },
    { id: 'k-abyss', name: '심연의 지배자', price: 800, group: '멋진 칭호' }
  ],
  bgs: [
    { id: 'check', name: '이치마쓰', price: 80 },
    { id: 'asanoha', name: '삼베잎', price: 80 },
    { id: 'sakura', name: '벚꽃', price: 100 },
    { id: 'butterfly', name: '나비 저택', price: 100 },
    { id: 'water', name: '물의 호흡', price: 120 },
    { id: 'flame', name: '불의 호흡', price: 150 },
    { id: 'thunder', name: '천둥의 호흡', price: 150 },
    { id: 'infinity', name: '무한성', price: 200 },
    { id: 'moon', name: '상현의 밤', price: 200 },
    { id: 'blood', name: '혈귀', price: 250 },
    { id: 'sun', name: '일륜도', price: 300 },
    { id: 'dusk', name: '노을', price: 120 },
    { id: 'seigaiha', name: '청해파', price: 130 },
    { id: 'snow', name: '눈 내리는 밤', price: 100 },
    { id: 'lantern', name: '등불 거리', price: 150 },
    { id: 'grove', name: '대숲', price: 100 },
    { id: 'deep', name: '심해', price: 110 },
    { id: 'galaxy', name: '은하', price: 160 },
    { id: 'neon', name: '네온 시티', price: 150 },
    { id: 'autumn', name: '단풍', price: 120 },
    { id: 'berry', name: '딸기밭', price: 110 },
    { id: 'cloud', name: '구름', price: 100 },
    { id: 'sunrise', name: '일출', price: 130 },
    { id: 'firefly', name: '반딧불 숲', price: 150 },
    { id: 'rain', name: '비 오는 날', price: 120 },
    { id: 'hanji', name: '한지', price: 90 },
    { id: 'meteor', name: '별똥별', price: 170 },
    { id: 'polar', name: '극광의 밤', price: 170 },
    { id: 'lava', name: '용암', price: 160 },
    { id: 'circuit', name: '회로판', price: 140 },
    { id: 'synth', name: '레트로 석양', price: 190 },
    { id: 'bubble', name: '비눗방울', price: 120 },
    { id: 'dune', name: '사막 노을', price: 130 },
    { id: 'mist', name: '안개 숲', price: 110 },
    { id: 'crystal', name: '수정 동굴', price: 150 },
    { id: 'kraft', name: '크래프트', price: 90 },
    { id: 'tidal', name: '밀물', price: 120 },
    { id: 'blueprint', name: '청사진', price: 130 },
    { id: 'chalk', name: '칠판', price: 110 },
    { id: 'diner', name: '다이너 체크', price: 120 },
    { id: 'carbon', name: '카본', price: 140 },
    { id: 'denim', name: '데님', price: 100 },
    { id: 'crt', name: '구형 모니터', price: 160 },
    { id: 'vinyl', name: '레코드판', price: 170 },
    { id: 'marble', name: '대리석', price: 180 },
    { id: 'latte', name: '라떼', price: 100 },
    { id: 'notebook', name: '모눈 노트', price: 90 },
    { id: 'cotton', name: '솜사탕 구름', price: 120 },
    { id: 'comic', name: '만화 점무늬', price: 140 },
    { id: 'picnic', name: '피크닉', price: 110 },
    { id: 'tatami', name: '다다미', price: 100 }
  ],
  nameFx: [
    { id: 'gold', name: '금빛', price: 80 },
    { id: 'sakura', name: '벚꽃빛', price: 80 },
    { id: 'water', name: '물빛', price: 80 },
    { id: 'wisteria', name: '등꽃빛', price: 80 },
    { id: 'red', name: '핏빛', price: 100 },
    { id: 'flame', name: '불꽃', price: 200 },
    { id: 'thunder', name: '번개', price: 200 },
    { id: 'rainbow', name: '무지개', price: 250 },
    { id: 'moon', name: '달빛', price: 250 },
    { id: 'sun', name: '일륜', price: 300 },
    { id: 'mint', name: '민트빛', price: 80 },
    { id: 'orange', name: '귤빛', price: 80 },
    { id: 'silver', name: '은빛', price: 150 },
    { id: 'dusk', name: '노을빛', price: 220 },
    { id: 'neon', name: '네온', price: 200 },
    { id: 'pink', name: '분홍빛', price: 80 },
    { id: 'sky', name: '하늘빛', price: 80 },
    { id: 'lime', name: '라임빛', price: 80 },
    { id: 'ember', name: '불씨빛', price: 180 },
    { id: 'ocean', name: '바다빛', price: 180 },
    { id: 'candy', name: '솜사탕', price: 230 },
    { id: 'lavender', name: '라벤더', price: 80 },
    { id: 'peach', name: '복숭아', price: 80 },
    { id: 'emerald', name: '에메랄드', price: 90 },
    { id: 'coral', name: '산호', price: 80 },
    { id: 'lemon', name: '레몬', price: 80 },
    { id: 'ice', name: '얼음', price: 110 },
    { id: 'violet', name: '보랏빛', price: 100 },
    { id: 'twilight', name: '황혼', price: 160 },
    { id: 'boreal', name: '극광빛', price: 200 },
    { id: 'gilt', name: '금박', price: 260 },
    { id: 'chrome', name: '크롬', price: 190 },
    { id: 'glitchfx', name: '글리치', price: 240 },
    { id: 'duo', name: '투톤', price: 140 },
    { id: 'holo', name: '홀로그램', price: 250 },
    { id: 'outline', name: '외곽선', price: 150 },
    { id: 'popfx', name: '입체', price: 170 },
    { id: 'twinkle', name: '별빛', price: 180 },
    { id: 'retro3d', name: '레트로 입체', price: 170 },
    { id: 'candycane', name: '사탕 줄무늬', price: 200 },
    { id: 'magma', name: '용암', price: 190 },
    { id: 'fog', name: '안개', price: 150 },
    { id: 'emboss', name: '양각', price: 120 },
    { id: 'horizon', name: '수평선', price: 140 },
    { id: 'marker', name: '형광펜', price: 130 },
    { id: 'squiggle', name: '물결 밑줄', price: 100 },
    { id: 'cherry', name: '체리', price: 100 },
    { id: 'jelly', name: '젤리', price: 180 },
    { id: 'cream', name: '크림', price: 120 },
    { id: 'sapphire', name: '사파이어', price: 200 },
    { id: 'spotlight', name: '스포트라이트', price: 220 },
    { id: 'matcha', name: '말차', price: 90 }
  ],
  themes: [
    { id: 'default', name: '12귀월', desc: '십이귀월과 싸워 올라가요', cat: '기본', dir: './images/', full: false, max: 16384, bigName: '', ver: 1,
      names: {
        2: '엔무', 4: '루이', 8: '나키메', 16: '카이가쿠', 32: '아카자', 64: '한텐구', 128: '교코',
        256: '다키규타로', 512: '도우마', 1024: '코쿠시보', 2048: '무잔'
      } },
    { id: 'corps', name: '귀살대', desc: '함께 싸우는 대원들이에요', cat: '귀멸', dir: './images/themes/corps/', full: true, max: 8192, bigName: '귀살대',
      names: {
        2: '아가츠마 젠이츠', 4: '하시비라 이노스케', 8: '카마도 네즈코', 16: '칸로지 미츠리', 32: '코쵸 시노부', 64: '토키토 무이치로', 128: '이구로 오바나이',
        256: '시나즈가와 사네미', 512: '우즈이 텐겐', 1024: '렌고쿠 쿄주로', 2048: '카마도 탄지로', 4096: '토미오카 기유', 8192: '히메지마 교메이'
      } },
    { id: 'school', name: '귀멸학원', desc: '교복을 입은 학원 버전이에요', cat: '귀멸', dir: './images/themes/school/', full: true, max: 8192, bigName: '귀멸학원 단체',
      names: {
        2: '아가츠마 젠이츠', 4: '하시비라 이노스케', 8: '카마도 네즈코', 16: '시나즈가와 겐야', 32: '토키토 무이치로', 64: '칸로지 미츠리', 128: '코쵸 시노부',
        256: '이구로 오바나이', 512: '시나즈가와 사네미', 1024: '우즈이 텐겐', 2048: '카마도 탄지로', 4096: '렌고쿠 쿄주로', 8192: '토미오카 기유'
      } },
    { id: 'items', name: '귀멸 도구', desc: '귀멸의 칼날에 나오는 도구와 동물이에요', cat: '귀멸', dir: './images/themes/items/', full: true, max: 8192, bigName: '도구 모음',
      names: {
        2: '숯', 4: '대나무 입마개', 8: '하나후다 귀걸이', 16: '참새 츄타로', 32: '카스가가라스', 64: '멧돼지 가면', 128: '여우 가면',
        256: '등꽃', 512: '무한열차', 1024: '비파', 2048: '일륜도', 4096: '쓰즈미 북', 8192: '태양'
      } },
    { id: 'hwatu', name: '화투', desc: '1월부터 12월까지, 화투 그림이에요', cat: '일본', dir: './images/themes/hwatu/', full: true, max: 8192, bigName: '화투판',
      names: {
        2: '1월 송학', 4: '2월 매조', 8: '3월 벚꽃', 16: '4월 흑싸리', 32: '5월 난초', 64: '6월 모란', 128: '7월 홍싸리',
        256: '8월 공산', 512: '9월 국화', 1024: '10월 단풍', 2048: '11월 오동', 4096: '12월 비', 8192: '광'
      } },
    { id: 'yokai', name: '요괴', desc: '일본 전설 속 요괴들이 숫자가 커질수록 강해져요', cat: '일본', dir: './images/themes/yokai/', full: true, max: 8192, bigName: '백귀야행',
      names: {
        2: '카라카사 오바케', 4: '츠쿠모가미 등롱', 8: '카파', 16: '타누키', 32: '로쿠로쿠비', 64: '유키온나', 128: '텐구',
        256: '구미호', 512: '츠치구모', 1024: '오니', 2048: '야마타노오로치', 4096: '가샤도쿠로', 8192: '용신'
      } },
    { id: 'food', name: '일본 음식', desc: '주먹밥에서 가이세키 정식까지, 점점 호화로워져요', cat: '일본', dir: './images/themes/food/', full: true, max: 8192, bigName: '일본 음식 한 상',
      names: {
        2: '오니기리', 4: '타코야키', 8: '미소시루', 16: '타마고야키', 32: '라멘', 64: '카레라이스', 128: '돈카츠',
        256: '우나기 덮밥', 512: '덴푸라 모둠', 1024: '스시 모둠', 2048: '사시미 모둠', 4096: '스키야키', 8192: '가이세키 정식'
      } },
    { id: 'wagashi', name: '일본 전통 과자', desc: '단고에서 다과 정식까지, 달콤한 와가시예요', cat: '일본', dir: './images/themes/wagashi/', full: true, max: 8192, bigName: '와가시 가게',
      names: {
        2: '미타라시 단고', 4: '타이야키', 8: '도라야키', 16: '센베이', 32: '딸기 다이후쿠', 64: '사쿠라 모찌', 128: '양갱',
        256: '호지차와 와가시', 512: '네리키리', 1024: '하나미 단고', 2048: '와가시 모듬', 4096: '금박 와가시', 8192: '다과 정식'
      } },
    { id: 'japan', name: '일본 명물 여행', desc: '홋카이도에서 후지산까지, 일본 곳곳의 명물이에요', cat: '일본', dir: './images/themes/japan/', full: true, max: 8192, bigName: '일본 지도',
      names: {
        2: '홋카이도 털게', 4: '아오모리 사과', 8: '센다이 칠석', 16: '도쿄 타워', 32: '닛코 도쇼구', 64: '가나자와 겐로쿠엔', 128: '후시미 이나리',
        256: '나라 사슴', 512: '오사카 성', 1024: '이쓰쿠시마 신사', 2048: '오키나와 슈리성', 4096: '하코네 온천', 8192: '후지산'
      } },
    { id: 'ninja', name: '닌자', desc: '쿠나이에서 인술까지, 색이 또렷한 닌자 세계예요', cat: '일본', dir: './images/themes/ninja/', full: true, max: 8192, bigName: '닌자 마을',
      names: {
        2: '쿠나이', 4: '수리검', 8: '닌자 두루마리', 16: '폭죽 부적', 32: '닌자 라멘', 64: '이마 보호대', 128: '복면 닌자',
        256: '차크라 구슬', 512: '화둔 인술', 1024: '수둔 인술', 2048: '뇌둔 인술', 4096: '닌자 성', 8192: '지붕 위의 대장'
      } },
    { id: 'irezumi', name: '이레즈미', desc: '일본 전통 문신 도안, 색마다 그림이 달라요', cat: '일본', dir: './images/themes/irezumi/', full: true, max: 8192, bigName: '등판 도안',
      names: {
        2: '벚꽃', 4: '파도', 8: '단풍', 16: '잉어', 32: '모란', 64: '뱀', 128: '하니야 가면',
        256: '호랑이', 512: '봉황', 1024: '오니', 2048: '용', 4096: '등용문', 8192: '용호상박'
      } },
    { id: 'animals', name: '일본의 귀여운 동물', desc: '귀여운 일본의 동물들이에요', cat: '일본', dir: './images/themes/animals/', full: true, max: 8192, bigName: '귀여운 일본 동물들', ver: 1,
      names: {
        2: '병아리', 4: '금붕어', 8: '개구리', 16: '다람쥐', 32: '시바이누', 64: '마네키네코', 128: '토끼',
        256: '너구리', 512: '나라 사슴', 1024: '눈 원숭이', 2048: '두루미', 4096: '여우', 8192: '호랑이 또는 용'
      } },
    { id: 'hanja', name: '한자', desc: '귀여운 한자 타일이에요.', cat: '일본', dir: './images/themes/hanja/', full: true, max: 8192, bigName: '무', ver: 1,
      names: {
        2: '물', 4: '불', 8: '나무', 16: '흙', 32: '금', 64: '바람', 128: '번개',
        256: '구름', 512: '달', 1024: '마음', 2048: '용', 4096: '하늘', 8192: '복'
      } },
    { id: 'onpicee', name: '루피의 숙적들', desc: '해적왕 루피와 자웅을 겨룬 해적들이에요.', cat: '일본', dir: './images/themes/onpicee/', full: true, max: 8192, bigName: '이무', ver: 1,
      names: {
        2: '아론', 4: '크로커다일', 8: '에넬', 16: '로브루치', 32: '마젤란', 64: '삼대장', 128: '시저크라운',
        256: '도플라밍고', 512: '카타쿠리', 1024: '빅맘', 2048: '카이도우', 4096: '티치', 8192: '샹크스'
      } },
    { id: 'narutovivlan', name: '나루토의숙적들', desc: '나루토의 숙적들이에요', cat: '일본', dir: './images/themes/narutovivlan/', full: true, max: 8192, bigName: '', ver: 1,
      names: {
        2: '하쿠', 4: '자부자', 8: '오로치마루', 16: '가아라', 32: '주인 사스케', 64: '이타치', 128: '페인',
        256: '카부토', 512: '단조', 1024: '토비', 2048: '오비토', 4096: '마다라', 8192: '카구야'
      } },
    { id: 'hunters', name: '헌터', desc: '헌터헌터의 멋진 헌터들이에요.', cat: '일본', dir: './images/themes/hunters/', full: true, max: 8192, bigName: 'x', ver: 1,
      names: {
        2: '곤', 4: '키르아', 8: '크라피카', 16: '레오리오', 32: '네테로', 64: '비스케', 128: '히소카',
        256: '카이토', 512: '클로로', 1024: '파이탄', 2048: '메르엠', 4096: '네페르피트', 8192: '우보긴'
      } },
    { id: 'jutchu', name: '주술회전의 캐릭터', desc: '주술회전에 등장하는 등장인물들이에요', cat: '일본', dir: './images/themes/jutchu/', full: true, max: 8192, bigName: '죠고', ver: 1,
      names: {
        2: '고죠', 4: '이타도리', 8: '메구미', 16: '노바라', 32: '유타', 64: '마키', 128: '토게',
        256: '켄토', 512: '스쿠나', 1024: '쵸소', 2048: '토우지', 4096: '마히토', 8192: '켄자쿠'
      } },
    { id: 'aimyon', name: '아이묭 앨범', desc: '아이묭의 귀여운 앨범 테마들이에요.', cat: '일본', dir: './images/themes/aimyon/', full: true, max: 8192, bigName: 'aimyon', ver: 1,
      names: {
        2: '타마고', 4: '벨트오브비너스', 8: '럭키컬러', 16: '굿나잇베이비', 32: '너는록을듣지않아', 64: '사츠키', 128: '마리골드',
        256: '벚꽃', 512: '사랑의 꽃', 1024: '도라에몽', 2048: '벌거벗은 마음', 4096: '3636', 8192: 'onyourmakrs'
      } },
    { id: 'yoasobi', name: '요아소비', desc: '요아소비의 귀여운 앨범커버에요', cat: '일본', dir: './images/themes/yoasobi/', full: true, max: 8192, bigName: '하트비트', ver: 1,
      names: {
        2: '핑크', 4: '블루', 8: '옐로우', 16: '그린', 32: '화이트', 64: '레드', 128: '머그컵',
        256: '퍼플', 512: '조금씩만', 1024: '마이클', 2048: '그밤에', 4096: '밤을달리다', 8192: '아이돌'
      } },
    { id: 'sultan', name: '술탄오브더디스코', desc: '술탄오브더디스코의 명반 모음이에요.', cat: '일본', dir: './images/themes/sultan/', full: true, max: 8192, bigName: '끝', ver: 1,
      names: {
        2: '숱한밤들', 4: '술탄', 8: '웨팅폴유', 16: '샤이닝로드', 32: '요술왕자', 64: '오리엔탈', 128: '풍류고생',
        256: 'UFO', 512: '네온', 1024: '에스큐', 2048: '잘못된인생', 4096: 'waaaa', 8192: '퉁배권'
      } },
    { id: 'pokemin', name: '인기 포켓몬들', desc: '귀여운 포켓몬들이에요', cat: '일본', dir: './images/themes/pokemin/', full: true, max: 8192, bigName: '레쿠쟈', ver: 1,
      names: {
        2: '이브이', 4: '피카츄', 8: '리자몽', 16: '팬텀', 32: '루카리오', 64: '개굴닌자', 128: '블래키',
        256: '가디안', 512: '님피아', 1024: '따라큐', 2048: '잠만보', 4096: '다크라이', 8192: '망나뇽'
      } },
    { id: 'lolol', name: '리그오브레전드', desc: '리그오브레전드의 인기 챔피언들이에요.', cat: '일본', dir: './images/themes/lolol/', full: true, max: 8192, bigName: '비에고', ver: 1,
      names: {
        2: '케이틀린', 4: '바이', 8: '징크스', 16: '멜', 32: '가렌', 64: '럭스', 128: '사일러스',
        256: '자르반', 512: '아칼리', 1024: '아리', 2048: '야스오', 4096: '요네', 8192: '벨베스'
      } },
    { id: 'ironsulsa', name: '강철의연금술사', desc: '강연금의 멋진 등장인물이에요.', cat: '일본', dir: './images/themes/ironsulsa/', full: true, max: 8192, bigName: '파더', ver: 1,
      names: {
        2: '에드워드', 4: '알폰스', 8: '로이', 16: '리자', 32: '록벨', 64: '스카', 128: '링 야오',
        256: '란팡', 512: '매스 휴즈', 1024: '러스트', 2048: '글러트니', 4096: '엔비', 8192: '킹'
      } },
    { id: 'kerby', name: '커비', desc: '커비의 다양한 능력들이에요.', cat: '일본', dir: './images/themes/kerby/', full: true, max: 8192, bigName: '메타나이트', ver: 2,
      names: {
        2: '노멀', 4: '빔', 8: '휠', 16: '아이스', 32: '스파크', 64: '파이어', 128: '챔피언',
        256: '카피', 512: '스워드', 1024: '미러', 2048: '쿡', 4096: '락', 8192: '킹'
      } },
    { id: 'ramen', name: '맛있는라멘들', desc: '다양한 라멘맛집 그림이에요.', cat: '일본', dir: './images/themes/ramen/', full: true, max: 8192, bigName: '쿠로마유라멘', ver: 1,
      names: {
        2: '소유라멘', 4: '미소라멘', 8: '시오라멘', 16: '돈코츠라멘', 32: '탄탄멘', 64: '카라이미소라멘', 128: '블랙라멘',
        256: '토리파이탄', 512: '츠케멘', 1024: '아부라소바', 2048: '마제소바', 4096: '니보시라멘', 8192: '카레라멘'
      } },
    { id: 'gyegueb', name: '밤티 계급장', desc: '충성! 사랑합니다!', cat: '일본', dir: './images/themes/gyegueb/', full: true, max: 8192, bigName: '대령', ver: 1,
      names: {
        2: '이등병', 4: '일병', 8: '상병', 16: '병장', 32: '하사', 64: '중사', 128: '상사',
        256: '원사', 512: '소위', 1024: '중위', 2048: '대위', 4096: '소령', 8192: '중령'
      } },
    { id: 'blackgomu', name: '검정고무신', desc: '검정고무신의 캐릭터들이에요', cat: '일본', dir: './images/themes/blackgomu/', full: true, max: 8192, bigName: '바보', ver: 1,
      names: {
        2: '기영', 4: '기철', 8: '엄마', 16: '아빠', 32: '땡구', 64: '할아버지', 128: '할머니',
        256: '오덕이', 512: '경주', 1024: '다혜', 2048: '라면형제', 4096: '똥퍼아저씨', 8192: '라면아저씨'
      } },
    { id: 'zzangguvi', name: '짱구빌런', desc: '짱구의 숙적들이에요.', cat: '일본', dir: './images/themes/zzangguvi/', full: true, max: 8192, bigName: '구루메포이', ver: 1,
      names: {
        2: '그레그레마왕', 4: '미스터 허브', 8: '헥슨', 16: '조커', 32: '파라다이스 킹', 64: '마카오 죠마', 128: '켄',
        256: '타카토라', 512: '보스', 1024: '마우스', 2048: '블랙 짱구맨', 4096: '저스티스 러브', 8192: '다크'
      } },
    { id: 'zzanggufr', name: '짱구의조력자들', desc: '짱구의 든든한 조력자들이에요.', cat: '일본', dir: './images/themes/zzanggufr/', full: true, max: 8192, bigName: '드라이버', ver: 1,
      names: {
        2: '액션가면', 4: '찡구', 8: '미녀구슬삼총사', 16: '하리용', 32: '비룡', 64: '토페마', 128: '덩치',
        256: '미래맨', 512: '온천장', 1024: '미래짱아', 2048: '부리부리맨', 4096: '로봇아빠', 8192: '유보라'
      } },
    { id: 'baku', name: '한마바키', desc: '한마바키의 등장인물들이에요.', cat: '일본', dir: './images/themes/baku/', full: true, max: 8192, bigName: '무사시', ver: 1,
      names: {
        2: '바키', 4: '잭', 8: '레츠', 16: '고키', 32: '돗포', 64: '주니어', 128: '카오루',
        256: '카즈미', 512: '카쿠', 1024: '체게바루', 2048: '올리버', 4096: '피클', 8192: '유지로'
      } },
    { id: 'rythmheaven', name: '리듬세상', desc: '리듬세상이에요~', cat: '일본', dir: './images/themes/rythmheaven/', full: true, max: 8192, bigName: '뤼믹스~', ver: 1,
      names: {
        2: '공장', 4: '코러스', 8: '아이돌', 16: '축구', 32: '아이돌2', 64: '펀치', 128: '탁구',
        256: '두더지잡기', 512: '댄스클럽', 1024: '닌자', 2048: '디제잉', 4096: '두루미', 8192: '공장2'
      } },
    { id: 'plain', name: '기본 숫자', desc: '그림 없이 숫자만 보이는 깔끔한 타일이에요', cat: '기본', dir: '', full: false, plain: true, bigName: '', names: {} }
  ]
};
