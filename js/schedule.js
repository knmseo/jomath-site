// 시간표: 학년 필터(고3·N수에는 수리논술 포함), 주간 시간표, 반 목록.
(function () {
  const DAYS = ['월', '화', '수', '목', '금', '토', '일'];
  const F = [['all', '전체'], ['g1', '고1'], ['g2', '고2'], ['g3', '고3·N수']];
  const hit = (c) => f === 'all' || f === c.g || (f === 'g3' && c.g === 'gx');
  const PX = 60;
  let H0 = 9, H1 = 22;
  const toH = (t) => { const [h, m] = t.split(':').map(Number); return h + m / 60; };
  const tabs = document.getElementById('sch-tabs'), week = document.getElementById('week'), tbody = document.getElementById('cls');
  let f = 'all';
  function draw() {
    // 반 시간이 9시~22시 밖이면 시간표를 늘림
    CLASSES.forEach((c) => { const [a, b] = c.time.split('–').map(toH); H0 = Math.min(H0, Math.floor(a)); H1 = Math.max(H1, Math.ceil(b)); });
    tabs.innerHTML = F.map(([k, t]) => `<button type="button" role="tab" aria-selected="${k === f}" data-k="${k}">${t}</button>`).join('');
    let h = '<div></div>' + DAYS.map((d) => `<div class="dh">${d}</div>`).join('');
    h += `<div class="hcol" style="height:${(H1 - H0) * PX}px">${Array.from({ length: H1 - H0 + 1 }, (_, i) => `<span style="top:${i * PX}px">${String(H0 + i).padStart(2, '0')}:00</span>`).join('')}</div>`;
    h += DAYS.map((_, di) => `<div class="dcol" style="height:${(H1 - H0) * PX}px">${CLASSES.filter((c) => c.days.includes(di)).map((c) => {
      const [a, b] = c.time.split('–').map(toH);
      return `<div class="blk ${c.g}${c.tone ? ' t-' + c.tone : ''}${hit(c) ? '' : ' dim'}" style="top:${(a - H0) * PX + 3}px;height:${(b - a) * PX - 6}px"><b>${esc(c.name)}</b><span class="mono">${esc(c.time)}</span><span>${esc(c.subject)}</span></div>`;
    }).join('')}</div>`).join('');
    week.innerHTML = h;
    // 목록: 학년을 고르면 그 학년 반만 보여 줍니다
    tbody.innerHTML = CLASSES.filter(hit).map((c) => `<tr><td>${esc(c.name)}</td><td>${c.days.map((d) => DAYS[d]).join(' · ')}</td><td class="num">${esc(c.time)}</td><td>${esc(c.subject)}</td></tr>`).join('');
  }
  tabs.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { f = b.dataset.k; draw(); } });
  (window.ClassesReady || Promise.resolve()).then(draw);
})();
