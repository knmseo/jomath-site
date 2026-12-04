// Q&A 페이지 전용
{
class Component extends DCLogic {
  constructor(props) {
    super(props);
    this.state = { tab: 'all', q: '', open: 0, composing: false, cls: '고2 A반', title: '', body: '', err: '', sending: false, mine: (() => { try { return JSON.parse(localStorage.getItem('jomath_demo_qna') || '[]'); } catch (e) { return []; } })() };
  }
  renderVals() {
    const s = this.state;
    const BASE = [
      { title: 'y = log₂(x − 1) + 3 의 점근선이 헷갈려요', cls: '고2 A반', date: '11.26', who: '박**', body: '그래프를 그리면 점근선이 x = 0 인지 x = 1 인지 모르겠어요.', answer: 'x축 방향으로 1만큼 평행이동했으니 점근선도 x = 0 에서 x = 1 로 옮겨져요.\ny축 방향으로 +3 이동한 건 세로선인 점근선에는 영향이 없어요.' },
      { title: '4ˣ − 3·2ˣ + 2 = 0 치환할 때 범위를 꼭 써야 하나요?', cls: '고2 A반', date: '11.25', who: '김**', body: '2ˣ = t 로 놓고 풀었는데 해설에 t > 0 조건이 있어서요.', answer: '' },
      { title: '나머지정리에서 왜 f(1)을 넣나요?', cls: '고1 A반', date: '11.24', who: '이**', body: 'x − 1 로 나눈 나머지를 구할 때 f(1)을 계산하는 이유가 궁금해요.', answer: 'f(x) = (x − 1)Q(x) + R 에 x = 1 을 넣으면 (x − 1)Q(x) 가 0 이 되어서 f(1) = R 만 남기 때문이에요.' },
      { title: '1 + 3 + 5 + … + (2n − 1) = n² 유도 과정', cls: '고3 수능반', date: '11.22', who: '최**', body: '공식은 외웠는데 왜 n² 이 되는지 모르겠어요.', answer: 'Σ(2k − 1) = 2·Σk − Σ1 = 2 · n(n + 1)/2 − n = n² 이에요.\n홀수를 n개 더하면 항상 n² 이 됩니다.' },
      { title: '인수분해할 때 공통인수부터 묶는 이유', cls: '고1 B반', date: '11.20', who: '정**', body: '바로 공식에 넣으면 안 되나요?', answer: '공통인수를 먼저 묶으면 남은 식의 차수가 낮아져 공식을 쓰기 쉬워지고, 빠뜨리는 인수도 없어요.' },
      { title: '로그의 밑 변환 공식은 언제 쓰나요?', cls: '고2 B반', date: '11.19', who: '윤**', body: '밑이 다른 로그끼리 계산할 때만 쓰는 건가요?', answer: '' }
    ];
    const all = s.mine.concat(BASE);
    const q = (s.q || '').trim();
    const list = all.filter((x) => (s.tab === 'all' || (s.tab === 'done' ? !!x.answer : !x.answer)) && (!q || (x.title + x.body).indexOf(q) >= 0));
    const tabStyle = (on) => 'min-height: 40px; padding: 0 18px; border: 0; border-radius: 999px; font: inherit; font-size: 14px; cursor: pointer; ' + (on ? 'background: var(--bg); color: var(--ink); font-weight: 700; box-shadow: 0 1px 3px var(--ink-a12)' : 'background: transparent; color: var(--mute)');
    const waitingN = all.filter((x) => !x.answer).length;
    const tabs = [['all', '전체 ' + all.length], ['wait', '답변 대기 ' + waitingN], ['done', '답변 완료 ' + (all.length - waitingN)]].map(([k, label]) => ({ label, on: s.tab === k ? 'true' : 'false', style: tabStyle(s.tab === k), pick: () => this.setState({ tab: k, open: -1 }) }));
    const items = list.map((x, i) => ({ ...x, answered: !!x.answer, waiting: !x.answer, status: x.answer ? '답변 완료' : '답변 대기',
      isOpen: s.open === i, open: s.open === i ? 'true' : 'false', toggle: () => this.setState({ open: this.state.open === i ? -1 : i }),
      badge: 'justify-self: start; font-size: 12px; font-weight: 700; padding: 5px 10px; border-radius: 999px; ' + (x.answer ? 'background: var(--acc-soft); color: var(--acc-dark)' : 'background: var(--warn-soft-2); color: var(--warn-dark)'),
      chev: 'display: flex; justify-content: center; transition: transform .3s cubic-bezier(.2,.7,.2,1); transform: rotate(' + (s.open === i ? 180 : 0) + 'deg)' }));
    const field = (err) => 'width: 100%; box-sizing: border-box; padding: 14px 16px; border-radius: 12px; background: var(--bg); font: inherit; font-size: 15px; border: 1px solid ' + (err ? 'var(--warn)' : 'var(--line-2)');
    const opt = (on) => 'min-height: 38px; padding: 0 14px; border-radius: 999px; font: inherit; font-size: 13px; cursor: pointer; ' + (on ? 'background: var(--ink); color: var(--bg); font-weight: 700; border: 1px solid var(--ink)' : 'background: var(--bg); color: var(--ink-6); border: 1px solid var(--line-2)');
    const submit = () => {
      if (this.state.sending) return;
      const t = (this.state.title || '').trim(), b = (this.state.body || '').trim();
      if (!t || !b) { this.setState({ err: !t ? '질문 제목을 적어 주세요.' : '질문 내용을 적어 주세요.' }); return; }
      this.setState({ sending: true, err: '' });
      setTimeout(() => {
        const d = new Date(); const date = String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0');
        this.setState({ sending: false, composing: false, title: '', body: '', tab: 'all', q: '', open: 0, mine: [{ title: t, cls: this.state.cls, date, who: '나', body: b, answer: '' }].concat(this.state.mine) }); try { localStorage.setItem('jomath_demo_qna', JSON.stringify(this.state.mine)); } catch (e) {}
      }, 800);
    };
    return {
      tabs, items, empty: items.length === 0, q: s.q, onQ: (e) => this.setState({ q: e.target.value, open: -1 }),
      composing: s.composing,
      toggleAsk: () => { if (!this.state.composing && !window.JoAuth.user()) { window.JoAuth.open('질문은 수강생만 남길 수 있어요.'); return; } this.setState({ composing: !this.state.composing, err: '' }); },
      askBtnLabel: s.composing ? '취소' : '질문하기',
      askBtnStyle: 'min-height: 48px; padding: 0 22px; border-radius: 999px; font: inherit; font-size: 15px; font-weight: 700; cursor: pointer; ' + (s.composing ? 'background: var(--bg); color: var(--ink); border: 1px solid var(--line-2)' : 'background: var(--ink); color: var(--bg); border: 1px solid var(--ink)'),
      classOpts: ['고1 A반', '고1 B반', '고2 A반', '고2 B반', '고3 수능반'].map((c) => ({ label: c, on: s.cls === c ? 'true' : 'false', style: opt(s.cls === c), pick: () => this.setState({ cls: c }) })),
      title: s.title, body: s.body, bodyCount: (s.body || '').length,
      onTitle: (e) => this.setState({ title: e.target.value, err: '' }),
      onBody: (e) => this.setState({ body: e.target.value, err: '' }),
      titleStyle: field(s.err && !(s.title || '').trim()), bodyStyle: field(s.err && (s.title || '').trim() && !(s.body || '').trim()) + '; resize: vertical; line-height: 1.6',
      hasErr: !!s.err, err: s.err, submit, sending: s.sending, submitLabel: s.sending ? '등록하는 중…' : '질문 등록'
    };
  }
}
window.Component = Component;
}
