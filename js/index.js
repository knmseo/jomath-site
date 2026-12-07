// 홈 페이지 전용
{
class Component extends DCLogic {
  renderVals() {
    const NOTICES = [
      { title: '12월 시간표 변경 안내', date: '11.27' },
      { title: '겨울방학 특강 신청 시작', date: '11.20' },
      { title: '기말고사 대비 주말 보강 일정', date: '11.13' }
    ];
    return {
      quick: [
        { kicker: '커리큘럼', title: '학년별 1년 로드맵', body: '방학엔 다음 학기를, 학기 중엔 내신을. 고1·고2·고3 순서를 한눈에.', href: 'curriculum.html' },
        { kicker: '시간표', title: '겨울방학 반과 시간', body: '요일별 수업 시간과 반 구성을 주간 시간표로 확인하세요.', href: 'schedule.html' },
        { kicker: '강의 영상', title: '결석해도 다시 보기', body: '수강생은 지난 수업 영상을 반별로 다시 볼 수 있습니다.', href: 'videos.html' },
        { kicker: '수강 신청', title: '상담 후 반 배정', body: '신청하시면 학부모님 번호로 상담 일정을 안내드립니다.', href: 'apply.html' }
      ],
      notices: NOTICES,
      latest: NOTICES[0]
    };
  }
}
window.Component = Component;
}
