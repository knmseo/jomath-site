// 공지 페이지 전용
{
class Component extends DCLogic {
  constructor(props) { super(props); this.state = { open: 0 }; }
  renderVals() {
    const N = [
      ['수업', '12월 시간표 변경 안내', '11.27', '12월부터 고3 수능반은 화·목 15:00–18:00에 수업합니다.\n다른 반은 그대로입니다. 자세한 시간은 시간표 페이지를 확인해 주세요.'],
      ['특강', '겨울방학 특강 신청 시작', '11.20', '겨울방학 특강은 12월 22일에 개강합니다.\n수강 신청 페이지에서 신청하시면 학부모님 번호로 상담 일정을 안내드립니다.'],
      ['시험', '기말고사 대비 주말 보강 일정', '11.13', '[보강 일정 — 선생님 확인 후 작성]'],
      ['수업', '11월 단원평가 리포트 발송', '11.06', '11월 단원평가 결과와 다시 볼 유형을 학부모님께 문자로 보내드렸습니다.'],
      ['수업', '추석 연휴 휴강 안내', '09.30', '[휴강 일정 — 선생님 확인 후 작성]']
    ];
    const TAG = { '수업': ['var(--panel)', 'var(--ink-6)'], '특강': ['var(--acc-soft-3)', 'var(--acc-dark)'], '시험': ['var(--warn-soft)', 'var(--warn-dark-2)'] };
    const o = this.state.open;
    const items = N.map(([tag, title, date, body], i) => ({ tag, title, date, body, isOpen: o === i, open: o === i ? 'true' : 'false', chev: 'display: flex; justify-content: center; transition: transform .3s cubic-bezier(.2,.7,.2,1); transform: rotate(' + (o === i ? 180 : 0) + 'deg)',
      toggle: () => this.setState({ open: this.state.open === i ? -1 : i }),
      tagStyle: 'justify-self: start; font-size: 13px; font-weight: 600; padding: 5px 10px; border-radius: var(--r); background: ' + TAG[tag][0] + '; color: ' + TAG[tag][1] }));
    return { items };
  }
}
window.Component = Component;
}
