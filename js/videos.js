// 강의 영상 페이지 전용
{
class Component extends DCLogic {
  constructor(props) { super(props); this.state = { f: 'all' }; }
  renderVals() {
    const V = [
      ['g2', '고2 A반', '로그함수의 그래프', '11.25 (수)', '48:12'],
      ['g2', '고2 A반', '지수·로그 단원평가 해설', '11.23 (월)', '35:40'],
      ['g3', '고3 수능반', '수열의 합 실전 문제', '11.20 (목)', '61:05'],
      ['g1', '고1 A반', '항등식과 나머지정리', '11.20 (목)', '52:30'],
      ['g3', '고3 수능반', '삼각함수 그래프 고난도', '11.18 (화)', '58:22'],
      ['g1', '고1 B반', '다항식의 나눗셈', '11.15 (토)', '74:10'],
      ['g2', '고2 B반', '지수함수와 로그함수', '11.16 (일)', '66:45'],
      ['g1', '고1 A반', '인수분해 심화', '11.13 (목)', '49:58'],
      ['g2', '고2 A반', '로그의 성질 정리', '11.13 (목)', '44:16']
    ];
    const TH = { g1: 'url(https://i.ytimg.com/vi/a3bfpjYywLM/hqdefault.jpg) center / cover', g2: 'url(https://i.ytimg.com/vi/a3bfpjYywLM/hqdefault.jpg) center / cover', g3: 'url(https://i.ytimg.com/vi/a3bfpjYywLM/hqdefault.jpg) center / cover' };
    const f = this.state.f;
    const mk = (key) => V.filter((v) => key === 'all' || v[0] === key).map(([g, cls, title, date, len]) => ({ cls, title, date, len, thumb: TH[g], play: (e) => { e.preventDefault(); if (!window.JoAuth.user()) { window.JoAuth.open('영상은 수강생만 볼 수 있어요.'); return; } this.setState({ open: { title, cls, date } }); } }));
    const list = mk(f);
    const F = [['all', '전체'], ['g1', '고1'], ['g2', '고2'], ['g3', '고3']];
    const filters = F.map(([k, label]) => ({ label, on: f === k ? 'true' : 'false', pick: () => this.setState({ f: k }), style: 'min-height: 44px; padding: 0 20px; border: 0; border-radius: 999px; font: inherit; font-size: 15px; cursor: pointer; ' + (f === k ? 'background: var(--bg); color: var(--ink); font-weight: 600; box-shadow: 0 1px 3px var(--ink-a12)' : 'background: transparent; color: var(--mute)') }));
    const idx = F.findIndex(([k]) => k === f);
    const o = this.state.open;
    return { isOpen: !!o, openTitle: o ? o.title : '', openMeta: o ? o.cls + ' · ' + o.date : '', close: () => this.setState({ open: null }), stop: (e) => e.stopPropagation(), trackStyle: 'display: flex; gap: 48px; transition: transform .5s cubic-bezier(.2,.7,.2,1); transform: translateX(calc(' + (-idx * 100) + '% - ' + (idx * 48) + 'px))', panels: F.map(([k], i) => ({ hidden: i === idx ? 'false' : 'true', list: mk(k) })), filters, countLabel: '영상 ' + list.length + '개' };
  }
}
window.Component = Component;
}
