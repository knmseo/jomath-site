// 질의응답: 상태 탭, 검색, 펼쳐 보기, 질문 쓰기(수강생 로그인 필요, 이 브라우저에만 저장).
(function () {
  const KEY = 'jomath_demo_qna';
  const $ = (id) => document.getElementById(id);
  const CLS = CLASSES.map((c) => c.name);
  let mine = []; try { mine = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) {}
  let tab = 'all', q = '', open = 0, cls = (Auth.user() || {}).cls || CLS[0];
  const all = () => mine.concat(QNA);
  function drawTabs() {
    const a = all(), w = a.filter((x) => !x.answer).length;
    $('q-tabs').innerHTML = [['all', '전체 ' + a.length], ['wait', '답변 대기 ' + w], ['done', '답변 완료 ' + (a.length - w)]].map(([k, t]) => `<button type="button" role="tab" aria-selected="${k === tab}" data-k="${k}">${t}</button>`).join('');
  }
  function draw() {
    drawTabs();
    const list = all().filter((x) => (tab === 'all' || (tab === 'done' ? !!x.answer : !x.answer)) && (!q || (x.title + x.body).includes(q)));
    $('q-list').innerHTML = list.length ? list.map((x, i) => `<div class="item${open === i ? ' open' : ''}"><button type="button" aria-expanded="${open === i}" data-i="${i}"><span class="tag ${x.answer ? 'ink' : 'red'}">${x.answer ? '답변 완료' : '답변 대기'}</span><span class="ttl">${esc(x.title)}<small>${esc(x.cls)} · ${esc(x.date)} · ${esc(x.who)}</small></span><span class="meta"></span><span class="chev" aria-hidden="true">+</span></button>
      <div class="body"><div><div class="in">${esc(x.body)}${x.answer ? `<div class="answer"><i>조</i><div><b>조경래 선생님</b>${esc(x.answer)}</div></div>` : '<div class="answer wait">선생님 답변을 기다리고 있어요. 답변이 달리면 문자로 알려드려요.</div>'}</div></div></div></div>`).join('') : '<p class="empty">조건에 맞는 질문이 없어요.</p>';
  }
  $('q-tabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { tab = b.dataset.k; open = -1; draw(); } });
  $('q-search').addEventListener('input', (e) => { q = e.target.value.trim(); open = -1; draw(); });
  // 펼치기/접기: 다시 그리지 않고 클래스만 바꿔서 부드럽게 열리고 닫힙니다
  $('q-list').addEventListener('click', (e) => { const b = e.target.closest('button[data-i]'); if (!b) return; const i = +b.dataset.i; open = open === i ? -1 : i;
    $('q-list').querySelectorAll('.item').forEach((it, j) => { it.classList.toggle('open', j === open); it.firstElementChild.setAttribute('aria-expanded', j === open); }); });
  // 질문 쓰기
  const box = $('q-compose');
  function drawCls() { $('q-cls').innerHTML = CLS.map((c) => `<button type="button" aria-pressed="${c === cls}" data-c="${c}">${c}</button>`).join(''); }
  $('q-cls').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { cls = b.dataset.c; drawCls(); } });
  $('q-ask').addEventListener('click', () => {
    if (!box.classList.contains('open') && !Auth.user()) { Auth.open('질문은 수강생만 남길 수 있어요.'); return; }
    const o = box.classList.toggle('open');
    $('q-ask').firstChild.textContent = o ? '취소' : '질문하기';
    if (o) { drawCls(); $('q-title').focus(); }
  });
  $('q-body').addEventListener('input', (e) => { $('q-count').textContent = e.target.value.length + ' / 800'; });
  $('q-send').addEventListener('click', () => {
    const t = $('q-title').value.trim(), b = $('q-body').value.trim(), err = $('q-err');
    $('q-title').classList.toggle('err', !t); $('q-body').classList.toggle('err', !!t && !b);
    if (!t || !b) { err.textContent = !t ? '질문 제목을 적어 주세요.' : '질문 내용을 적어 주세요.'; err.hidden = false; return; }
    err.hidden = true;
    const d = new Date(), date = String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0');
    mine = [{ title: t, cls, date, who: '나', body: b, answer: '' }].concat(mine);
    try { localStorage.setItem(KEY, JSON.stringify(mine)); } catch (e) {}
    $('q-title').value = ''; $('q-body').value = ''; $('q-count').textContent = '0 / 800';
    box.classList.remove('open'); $('q-ask').firstChild.textContent = '질문하기';
    tab = 'all'; q = ''; $('q-search').value = ''; open = 0; draw();
  });
  draw();
})();
