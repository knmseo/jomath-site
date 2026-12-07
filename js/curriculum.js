// 커리큘럼 페이지 전용
{
class Component extends DCLogic {
  constructor(props) { super(props); this.state = { grade: 'g2' }; }
  renderVals() {
    const s = this.state;
    const ROAD = {
      g1: [
        { season: '겨울방학', months: '12–2월', title: '공통수학1 선행', topics: ['다항식', '방정식과 부등식', '경우의 수', '행렬'], body: '입학 전 1학기 범위를 한 바퀴 끝냅니다.' },
        { season: '1학기', months: '3–7월', title: '공통수학1 내신', topics: ['학교별 기출', '서술형'], body: '시험 3주 전부터 주말 보강.' },
        { season: '여름방학', months: '7–8월', title: '공통수학2 선행', topics: ['도형의 방정식', '집합과 명제', '함수'], body: '2학기 범위 미리 완성.' },
        { season: '2학기', months: '9–12월', title: '공통수학2 내신', topics: ['단원평가', '전 범위 모의고사'], body: '약한 유형을 매주 다시 확인합니다.' }
      ],
      g2: [
        { season: '겨울방학', months: '12–2월', title: '대수 선행', topics: ['지수와 로그', '삼각함수', '수열'], body: '수능 공통 범위의 기초를 겨울에 다집니다.' },
        { season: '1학기', months: '3–7월', title: '대수 내신', topics: ['학교별 기출', '변형 문항'], body: '내신 1등급 목표.' },
        { season: '여름방학', months: '7–8월', title: '미적분Ⅰ 선행', topics: ['극한과 연속', '미분', '적분'], body: '2학기 범위 미리 완성.' },
        { season: '2학기', months: '9–12월', title: '미적분Ⅰ 내신', topics: ['내신 대비', '수능 기출 유형'], body: '내신과 수능을 함께 준비합니다.' }
      ],
      g3: [
        { season: '겨울방학', months: '12–2월', title: '수능 범위 총정리', topics: ['대수', '미적분Ⅰ'], body: '빈 개념을 메우는 마지막 기회.' },
        { season: '1학기', months: '3–7월', title: '확률과 통계 + 기출', topics: ['확률과 통계', '평가원 기출'], body: '세 과목을 모두 마치고 기출을 문항 단위로 분석.' },
        { season: '여름방학', months: '7–8월', title: '실전 모의고사', topics: ['주간 모의고사', '오답 클리닉'], body: '실전 감각을 만듭니다.' },
        { season: '2학기', months: '9–11월', title: '파이널', topics: ['시간 배분', '고난도 문항'], body: '수능 직전 마지막 점검.' }
      ]
    };
    const LABEL = { g1: '고1', g2: '고2', g3: '고3' };
    const keys = ['g1', 'g2', 'g3'];
    const tab = (on) => 'min-height: 44px; padding: 0 22px; border: 0; border-radius: var(--r); font: inherit; font-size: 15px; cursor: pointer; ' + (on ? 'background: var(--bg); color: var(--ink); font-weight: 600' : 'background: transparent; color: var(--mute)');
    const grades = keys.map((k) => ({
      label: LABEL[k], on: s.grade === k ? 'true' : 'false', style: tab(s.grade === k),
      pick: () => {
        if (this.state.grade === k) return;
        this.setState({ grade: k });
      }
    }));
    
    const steps = [
      { n: 1, title: '개념 설명', body: '오늘 단원의 핵심 개념을 왜 그런지부터 설명합니다.' },
      { n: 2, title: '문제 풀이', body: '기본 유형에서 고난도 유형까지 순서대로 풉니다.' },
      { n: 3, title: '단원 시험', body: '수업 끝에 짧은 시험으로 오늘 내용을 확인합니다.' },
      { n: 4, title: '분석과 리포트', body: '문항별 결과와 다시 볼 유형을 그날 학부모님께 보냅니다.' }
    ];
    const deco = (r, i) => {
        const now = i === 0;
        return { ...r, now,
          labelColor: now ? 'var(--acc)' : 'var(--ink)',
          barStyle: 'position: relative; height: 8px; border-radius: var(--r); transform-origin: left; animation: grow .2s linear ' + (0.15 + i * 0.2).toFixed(2) + 's backwards, ' + (i < 3 ? 'flowsplit' : 'flowend') + ' .55s cubic-bezier(.2,.7,.2,1) 1.2s backwards; background: ' + (now ? 'var(--acc)' : ['var(--acc-light-2)', 'var(--acc-soft-2)', 'var(--acc-soft-4)'][i - 1]),
          cardStyle: 'display: flex; flex-direction: column; gap: 14px; padding: 24px; border-radius: var(--r-lg); box-sizing: border-box; ' + (now ? 'background: var(--block); color: var(--on-block)' : 'background: var(--block-soft); color: var(--ink)'),
          chipStyle: 'font-size: 13px; padding: 5px 10px; border-radius: var(--r); ' + (now ? 'background: var(--white-a22); color: var(--on-block)' : 'background: var(--bg); color: var(--ink-6)'),
          bodyColor: now ? 'var(--white-a85)' : 'var(--ink-6)' };
      };
    const idx = keys.indexOf(s.grade);
    return {
      grades, steps,
      trackStyle: 'display: flex; gap: 48px; transition: transform .5s cubic-bezier(.2,.7,.2,1); transform: translateX(calc(' + (-idx * 100) + '% - ' + (idx * 48) + 'px))',
      panels: keys.map((k, gi) => ({ hidden: gi === idx ? 'false' : 'true', road: ROAD[k].map(deco) }))
    };
  }
}
window.Component = Component;
}
