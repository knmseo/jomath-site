// 사이트 내용 데이터: 여러 페이지에서 함께 씁니다. 글을 바꾸려면 여기 값만 고치면 됩니다.
// 바꾼 뒤에는 모든 html 파일의 ?v= 숫자를 하나 올려 주세요.
window.SITE = {
  name: '조경래 수학',
  address: 'PGA 오목관',          // 학원명과 주소
  contact: '02-2644-1657',        // 문의 전화번호
  video: 'a3bfpjYywLM',           // 로그인 전 강의 영상 미리보기 썸네일 (유튜브 영상 ID)
  // 서버(Supabase): 공개용 값이라 페이지에 있어도 됩니다. 데이터는 DB 규칙(backend/001_init.sql)으로 보호합니다.
  supabase: { url: 'https://sxtavlbglhspabhbbsyz.supabase.co', key: 'sb_publishable_ACA9g8v6B8UoBU3U3PjuIg_SnTEKKzy' },
  studentDomain: 'students.jomath.kr', // 학생 아이디 → 아이디@students.jomath.kr 로 로그인 (실제 메일 아님)
  vapidPublic: 'BJ3ihEMD2jE5BaQAIuq8lA4sKAqjwF60J0R0uImV3WgeFj6KmrLSH8eLf1VVfBL0zT8zUnHaG55yXvXhYYscdEQ', // 선생님 화면 알림(웹 푸시) 공개 키
  youtubeKey: ''                  // YouTube Data API 키 (jomath.kr에서만 쓰이도록 제한한 키)
};

// 공지: 맨 위가 최신. [분류, 제목, 날짜, 내용]
window.NOTICES = [
  ['수업', '겨울방학 시간표 안내', '11.27', '겨울방학 시간표를 올렸습니다.\n학년별 반과 시간은 시간표 페이지에서 확인해 주세요.'],
  ['특강', '겨울방학 특강 신청 시작', '11.20', '겨울방학 특강은 1월 2일에 개강합니다.\n수강 신청 페이지에서 신청하시면 학부모님 번호로 상담 일정을 안내드립니다.'],
  ['수업', '11월 단원평가 리포트 발송', '11.06', '11월 단원평가 결과와 다시 볼 유형을 학부모님께 문자로 보내드렸습니다.'],
  ['수업', '추석 연휴 휴강 안내', '09.30', '[휴강 일정 — 선생님 확인 후 작성]']
];

// 학년별 로드맵 (첫 단계 = 지금 모집 중). topics: 선행 과목 등. body는 비워 두어도 됩니다.
window.ROAD = {
  g1: [
    { season: '겨울방학', months: '12–2월', title: '공통수학1 필수', topics: ['선행 · 공통수학2', '선행 · 대수', '선행 · 미적분Ⅰ'], body: '' },
    { season: '1학기', months: '3–7월', title: '학교별 내신', topics: [], body: '' },
    { season: '여름방학', months: '7–8월', title: '공통수학2 필수', topics: ['선행 · 대수'], body: '' },
    { season: '2학기', months: '9–12월', title: '학교별 내신', topics: [], body: '' }
  ],
  g2: [
    { season: '겨울방학', months: '12–2월', title: '대수 필수', topics: ['선행 · 미적분Ⅰ', '선행 · 확률과 통계', '선행 · 기하'], body: '' },
    { season: '1학기', months: '3–7월', title: '학교별 내신', topics: [], body: '' },
    { season: '여름방학', months: '7–8월', title: '미적분Ⅰ 필수', topics: ['선행 · 확률과 통계', '선행 · 기하'], body: '' },
    { season: '2학기', months: '9–12월', title: '학교별 내신', topics: [], body: '' }
  ],
  g3: [
    { season: '시즌1', months: '1–2월', title: '개념 정리 & 기출 분석', topics: [], body: '' },
    { season: '시즌2', months: '3–6월', title: '실전 개념 & N제', topics: [], body: '' },
    { season: '시즌3', months: '7–10월', title: '실전 모의고사', topics: ['강대 K', '조경래 모의고사'], body: '' }
  ]
};
window.ROAD_NOTE = { g3: '고3은 확률과 통계만 수업합니다.' };
window.GRADES = [['g1', '고1'], ['g2', '고2'], ['g3', '고3']];

// 겨울방학 반 (요일: 0=월 … 6=일). g: 학년 ('gx' = 수리논술처럼 학년 구분 없음, 시간표에서는 '고3·N수'에 보임). tone: 시간표 색을 따로 줄 때 (pink = 밝은 빨강)
window.CLASSES = [
  { g: 'g1', name: '고1 대수, 미적분', days: [0, 2, 4], time: '09:00–13:00', subject: '대수 · 미적분Ⅰ' },
  { g: 'g1', name: '고1 공수1', days: [1, 3], time: '09:00–13:00', subject: '공통수학1' },
  { g: 'g1', name: '양정고1 공수2', days: [2, 5], time: '18:00–22:00', subject: '공통수학2', tone: 'pink' },
  { g: 'g2', name: '고2 미적분, 확통', days: [0, 2, 4], time: '13:00–17:00', subject: '미적분Ⅰ · 확률과 통계' },
  { g: 'g2', name: '고2 대수', days: [1, 3], time: '13:00–17:00', subject: '대수' },
  { g: 'g2', name: '기하', days: [6], time: '19:00–22:00', subject: '기하' },
  { g: 'g3', name: '고3 미적분2', days: [0, 4], time: '18:00–22:00', subject: '미적분Ⅱ' },
  { g: 'g3', name: '고3 확통', days: [5], time: '13:00–17:00', subject: '확률과 통계' },
  { g: 'gx', name: '수리논술', days: [5], time: '09:00–12:30', subject: '수리논술' }
];

