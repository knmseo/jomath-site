// 커리큘럼: 학년 탭과 1년 로드맵(위: 한 줄 흐름, 아래: 단계별 막대와 카드).
(function () {
  const tabs = document.getElementById('grade-tabs'), road = document.getElementById('road');
  let g = 'g2';
  function draw() {
    tabs.innerHTML = GRADES.map(([k, t]) => `<button type="button" role="tab" aria-selected="${k === g}" data-k="${k}">${t}</button>`).join('');
    const R = ROAD[g];
    road.style.setProperty('--n', R.length);
    const note = (window.ROAD_NOTE || {})[g];
    road.innerHTML = `${note ? `<p class="road-note">${esc(note)}</p>` : ''}<div class="road-labels">${R.map((r, i) => `<div><b style="${i === 0 ? 'color:var(--red)' : ''}">${esc(r.season)}</b><span class="mono">${esc(r.months)}</span></div>`).join('')}</div>
      <div class="road-line" aria-hidden="true"></div>
      <div class="road-seg" aria-hidden="true">${R.map((_, i) => `<i class="${i === 0 ? 'now' : ''}"></i>`).join('')}</div>
      <div class="road-cards">${R.map((r, i) => `<div class="stage${i === 0 ? ' now' : ''}"><span class="mono-s">${esc(r.season)} · ${esc(r.months)}</span>${i === 0 ? '<span class="badge">지금 모집 중</span>' : ''}<h3>${esc(r.title)}</h3>${r.topics.length ? `<div class="chips">${r.topics.map((t) => `<span class="chip">${esc(t)}</span>`).join('')}</div>` : ''}${r.body ? `<p>${esc(r.body)}</p>` : ''}</div>`).join('')}</div>`;
  }
  tabs.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && b.dataset.k !== g) { g = b.dataset.k; draw(); tabs.querySelector('[aria-selected="true"]').focus(); } });
  draw();
})();
