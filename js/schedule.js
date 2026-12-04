// 시간표 페이지 전용
{
class Component extends DCLogic {
  constructor(props) { super(props); this.state = { f: 'all' }; }
  renderVals() {
    const DAYS = ['월', '화', '수', '목', '금', '토', '일'];
    const C = [
      { g: 'g1', name: '고1 A반', days: [1, 3], time: '19:00–22:00', subject: '공통수학1' },
      { g: 'g1', name: '고1 B반', days: [5], time: '13:00–17:00', subject: '공통수학1' },
      { g: 'g2', name: '고2 A반', days: [0, 2, 4], time: '19:00–22:00', subject: '대수' },
      { g: 'g2', name: '고2 B반', days: [6], time: '10:00–14:00', subject: '대수' },
      { g: 'g3', name: '고3 수능반', days: [1, 3], time: '15:00–18:00', subject: '대수 · 미적분Ⅰ 총정리' }
    ];
    const COL = { g1: ['var(--acc-soft-2)', 'var(--acc-deep)'], g2: ['var(--acc)', 'var(--bg)'], g3: ['var(--ink)', 'var(--bg)'] };
    const H0 = 10, PX = 60;
    const toH = (t) => { const [h, m] = t.split(':').map(Number); return h + m / 60; };
    const f = this.state.f;
    const cols = DAYS.map((_, di) => ({ blocks: C.filter((c) => c.days.includes(di)).map((c) => {
      const [a, b] = c.time.split('–').map(toH); const dim = f !== 'all' && f !== c.g;
      return { name: c.name, time: c.time, subject: c.subject, style: 'position: absolute; left: 6px; right: 6px; top: ' + ((a - H0) * PX + 3) + 'px; height: ' + ((b - a) * PX - 6) + 'px; border-radius: 12px; padding: 10px 12px; box-sizing: border-box; display: flex; flex-direction: column; gap: 2px; overflow: hidden; transition: opacity .3s, transform .3s; transform: scale(' + (dim ? 0.96 : 1) + '); animation: rise .5s cubic-bezier(.2,.7,.2,1) ' + (0.15 + di * 0.05) + 's backwards; background: ' + COL[c.g][0] + '; color: ' + COL[c.g][1] + '; opacity: ' + (dim ? 0.15 : 1) };
    }) }));
    const hours = Array.from({ length: 13 }, (_, i) => ({ label: String(H0 + i).padStart(2, '0') + ':00', style: 'position: absolute; right: 10px; top: ' + (i * PX - 8) + 'px; font-size: 12px; color: var(--mute-3)' }));
    const F = [['all', '전체'], ['g1', '고1'], ['g2', '고2'], ['g3', '고3']];
    const filters = F.map(([k, label]) => ({ label, on: f === k ? 'true' : 'false', pick: () => this.setState({ f: k }), style: 'min-height: 44px; padding: 0 20px; border: 0; border-radius: 999px; font: inherit; font-size: 15px; cursor: pointer; ' + (f === k ? 'background: var(--bg); color: var(--ink); font-weight: 600; box-shadow: 0 1px 3px var(--ink-a12)' : 'background: transparent; color: var(--mute)') }));
    const mk = (key) => C.filter((c) => key === 'all' || c.g === key).map((c) => ({ ...c, daysLabel: c.days.map((d) => DAYS[d]).join(' · ') }));
    const idx = F.findIndex(([k]) => k === f);
    const panels = F.map(([k], i) => ({ hidden: i === idx ? 'false' : 'true', classes: mk(k) }));
    const trackStyle = 'display: flex; gap: 48px; align-items: flex-start; transition: transform .5s cubic-bezier(.2,.7,.2,1); transform: translateX(calc(' + (-idx * 100) + '% - ' + (idx * 48) + 'px))';
    return { days: DAYS, cols, hours, filters, panels, trackStyle };
  }
}
window.Component = Component;
}
