// 공지: 펼쳐 보는 목록.
(function () {
  const list = document.getElementById('n-list');
  const TAG = { '수업': '', '특강': 'red', '시험': 'ink' };
  let notices = NOTICES;
  let open = 0;
  function draw() {
    list.innerHTML = notices.map((n, i) => `<div class="item${open === i ? ' open' : ''}"><button type="button" aria-expanded="${open === i}" data-i="${i}"><span class="tag ${TAG[n[0]] || ''}">${esc(n[0])}</span><span class="ttl">${esc(n[1])}</span><span class="meta">${esc(n[2])}</span><span class="chev" aria-hidden="true">+</span></button><div class="body"><div><div class="in">${esc(n[3])}</div></div></div></div>`).join('');
  }
  // 펼치기/접기: 다시 그리지 않고 클래스만 바꿔서 부드럽게 열리고 닫힙니다
  list.addEventListener('click', (e) => { const b = e.target.closest('button[data-i]'); if (!b) return; const i = +b.dataset.i; open = open === i ? -1 : i;
    list.querySelectorAll('.item').forEach((it, j) => { it.classList.toggle('open', j === open); it.firstElementChild.setAttribute('aria-expanded', j === open); }); });
  draw();
  window.loadYehanNotices?.().then((published) => {
    if (!published.length) return;
    const active = document.activeElement?.closest('#n-list button[data-i]');
    const focusedIndex = active ? Number(active.dataset.i) + published.length : null;
    if (open >= 0 && (active || open !== 0)) open += published.length;
    notices = [...published, ...NOTICES];
    draw();
    if (focusedIndex !== null) list.querySelector(`button[data-i="${focusedIndex}"]`)?.focus({ preventScroll: true });
  });
})();
