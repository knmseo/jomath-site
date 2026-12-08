// 홈 전용: 바로가기 카드 펼치기, 최근 공지 카드.
(function () {
  // 최근 공지 3개
  const box = document.getElementById('home-notices');
  if (box) box.innerHTML = NOTICES.slice(0, 3).map((n, i) =>
    `<a class="ncard" href="notice.html"><span class="mono"><span>0${i + 1} · ${esc(n[0])}</span><span>${esc(n[2])}</span></span><h3>${esc(n[1])}</h3><p>${esc(n[3].split('\n')[0])}</p></a>`).join('');

  // 바로가기: 마우스를 올리거나 키보드로 오면 그 카드가 검정으로 펼쳐지고, 벗어나면 모두 닫힙니다
  const fold = document.getElementById('fold');
  if (fold) {
    const pick = (a) => fold.querySelectorAll('a').forEach((x) => x.classList.toggle('open', x === a));
    fold.addEventListener('mouseover', (e) => { const a = e.target.closest('a'); if (a) pick(a); });
    fold.addEventListener('focusin', (e) => { const a = e.target.closest('a'); if (a) pick(a); });
    fold.addEventListener('mouseleave', () => { if (!fold.contains(document.activeElement)) pick(null); });
    fold.addEventListener('focusout', (e) => { if (!fold.contains(e.relatedTarget) && !fold.matches(':hover')) pick(null); });
  }

})();
