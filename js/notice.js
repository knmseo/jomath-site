// 공지: 펼쳐 보는 목록.
(function () {
  const list = document.getElementById('n-list');
  const TAG = { '수업': '', '특강': 'red', '시험': 'ink' };
  let open = 0;
  function draw() {
    list.innerHTML = NOTICES.map((n, i) => `<div class="item${open === i ? ' open' : ''}"><button type="button" aria-expanded="${open === i}" data-i="${i}"><span class="tag ${TAG[n[0]] || ''}">${esc(n[0])}</span><span class="ttl">${esc(n[1])}</span><span class="meta">${esc(n[2])}</span><span class="chev" aria-hidden="true">+</span></button><div class="body">${esc(n[3])}</div></div>`).join('');
  }
  list.addEventListener('click', (e) => { const b = e.target.closest('button[data-i]'); if (b) { const i = +b.dataset.i; open = open === i ? -1 : i; draw(); } });
  draw();
})();
