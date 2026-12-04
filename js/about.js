// 선생님 소개 페이지 전용
{
class Component extends DCLogic {
  renderVals() {
    const wrong = [4, 9, 17];
    return { marks: Array.from({ length: 20 }, (_, i) => { const n = i + 1; const bad = wrong.includes(n); return { n, style: 'height: 34px; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 13px; font-weight: 600; ' + (bad ? 'background: var(--warn-soft); color: var(--warn-dark-2)' : 'background: var(--acc-soft-3); color: var(--acc-dark)') }; }) };
  }
}
window.Component = Component;
}
