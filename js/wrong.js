// 오답노트: 수강생이 교재를 고르고 틀린 문제 번호를 적어 보내면,
// 서버(Edge Function "wrongnote")가 그 문제만 잘라 모은 PDF를 만들어 선생님 이메일로 보냅니다.
(function () {
  const app = document.getElementById('w-app');
  let books = [], book = null, mine = [];
  const d8 = (t) => { const d = new Date(t); return `${d.getMonth() + 1}.${String(d.getDate()).padStart(2, '0')}`; };
  // 서버와 같은 규칙: "3, 7 12-15" → 3, 7, 12, 13, 14, 15. "7"과 "007"은 같은 문제.
  const norm = (s) => /^\d+$/.test(s) ? String(+s) : s.toLowerCase();
  function parse(input, labels) {
    const out = [];
    for (const raw of input.split(/[\s,，、·]+/)) {
      const t = raw.trim().replace(/번$/, ''); if (!t) continue;
      const m = /^(\d{1,4})\s*[-~]\s*(\d{1,4})$/.exec(t);
      if (m && !labels.has(t) && +m[2] >= +m[1] && +m[2] - +m[1] < 200) {
        const w = m[1].length === m[2].length ? m[1].length : 0;
        for (let i = +m[1]; i <= +m[2]; i++) out.push(w ? String(i).padStart(w, '0') : String(i));
      } else out.push(t);
    }
    return [...new Set(out)];
  }

  function locked() {
    app.innerHTML = `<div class="v-note"><span class="mono">수강생 전용</span><h3>로그인하면 오답노트를 보낼 수 있어요.</h3><p>교재에서 틀린 문제 번호만 적으면 됩니다.</p>
      <div class="v-note-act"><button class="btn btn-ink" type="button" data-login>로그인<span class="dot">↗</span></button><a class="btn btn-line" href="join.html">가입하기<span class="dot">↗</span></a></div></div>`;
  }

  function form() {
    const u = Auth.user();
    if (!books.length) { app.innerHTML = '<div class="v-note"><h3>아직 오답노트를 보낼 수 있는 교재가 없어요.</h3><p>선생님이 교재를 올리면 여기에서 고를 수 있어요.</p></div>'; return drawMine(); }
    app.innerHTML = `<div class="w-form">
      <label class="w-lab" for="w-book">교재</label>
      ${books.length > 1 ? `<select class="input" id="w-book">${books.map((b) => `<option value="${b.id}"${book && b.id === book.id ? ' selected' : ''}>${esc(b.title)}</option>`).join('')}</select>` : `<p class="w-book" id="w-book">${esc(books[0].title)}</p>`}
      <label class="w-lab" for="w-nums">틀린 문제 번호</label>
      <textarea class="input" id="w-nums" rows="3" placeholder="예: 3, 7, 12-15" inputmode="numeric" autocomplete="off"></textarea>
      <p class="w-hint">쉼표나 띄어쓰기로 나눠 적고, 이어진 번호는 12-15처럼 적어도 돼요.</p>
      <div class="w-chips" aria-live="polite"></div>
      <div class="w-act"><button class="btn btn-ink" type="button" data-send disabled>선생님께 보내기<span class="dot">↗</span></button><span class="w-msg" aria-live="polite"></span></div>
    </div>
    <h3 class="t-h w-h">보낸 오답노트</h3><div class="t-list" id="w-mine"></div>
    ${u.role === 'teacher' ? '<p class="t-help" style="margin-top:20px">선생님 계정입니다. 받은 오답노트와 교재 관리는 <a href="teacher.html?tab=notes">선생님 화면</a>에서 할 수 있어요.</p>' : ''}`;
    if (!book) book = books[0];
    check(); drawMine();
  }

  function check() {
    const el = document.getElementById('w-nums'); if (!el) return;
    const labels = new Set((book.problems || []).map((q) => q.n));
    const have = new Set([...labels].map(norm));
    const list = parse(el.value, labels);
    const bad = list.filter((n) => !have.has(norm(n)));
    app.querySelector('.w-chips').innerHTML = list.length
      ? list.slice(0, 120).map((n) => `<span class="chip${have.has(norm(n)) ? '' : ' red'}">${esc(n)}</span>`).join('') + `<span class="w-count mono">${list.length - bad.length}문제${bad.length ? ` · 없는 번호 ${bad.length}개` : ''}</span>`
      : '';
    const btn = app.querySelector('[data-send]');
    btn.disabled = !list.length || bad.length > 0 || list.length > 80;
    app.querySelector('.w-msg').textContent = list.length > 80 ? '한 번에 80문제까지 보낼 수 있어요.' : bad.length ? `교재에 없는 번호예요: ${bad.slice(0, 8).join(', ')}` : '';
    app.querySelector('.w-msg').className = 'w-msg' + (bad.length || list.length > 80 ? ' err' : '');
  }

  async function drawMine() {
    const box = document.getElementById('w-mine'); if (!box) return;
    const u = Auth.user();
    const { data } = await sb.from('wrong_notes').select('id,book_title,nums,created_at').eq('student_id', u.id).order('created_at', { ascending: false }).limit(30);
    mine = data || [];
    box.innerHTML = mine.length ? mine.map((n) => `<div class="t-row"><div class="t-main"><b>${esc(n.book_title)}</b><span class="mono">${d8(n.created_at)} · ${n.nums.length}문제</span><span class="t-nums mono">${esc(n.nums.join(', '))}</span></div></div>`).join('') : '<p class="empty">아직 보낸 오답노트가 없어요.</p>';
  }

  async function draw() {
    const u = Auth.user();
    if (!u || !window.sb) return locked();
    app.innerHTML = '<p class="empty mono">불러오는 중…</p>';
    const q = sb.from('books').select('id,title,problems,classes').order('created_at', { ascending: true });
    const { data, error } = u.role === 'teacher' ? await q.eq('active', true) : await q;
    if (error) { app.innerHTML = '<p class="empty">불러오지 못했어요. 새로고침해 주세요.</p>'; return; }
    books = (data || []).filter((b) => (b.problems || []).length);
    // 선생님 계정은 모든 교재, 수강생은 서버가 자기 반 교재만 돌려줌. 자기 반 교재가 앞에 오도록.
    const mine = u.classes || [];
    if (mine.length) books.sort((a, b) => ((b.classes || []).some((c) => mine.includes(c)) - (a.classes || []).some((c) => mine.includes(c))));
    book = books.find((b) => book && b.id === book.id) || books[0] || null;
    form();
  }

  app.addEventListener('input', (e) => { if (e.target.id === 'w-nums') check(); });
  app.addEventListener('change', (e) => { if (e.target.id === 'w-book') { book = books.find((b) => b.id === +e.target.value); check(); } });
  app.addEventListener('click', async (e) => {
    if (e.target.closest('[data-login]')) return Auth.open('오답노트는 수강생만 보낼 수 있어요.');
    const b = e.target.closest('[data-send]'); if (!b) return;
    const el = document.getElementById('w-nums'), msg = app.querySelector('.w-msg');
    b.disabled = true; msg.className = 'w-msg'; msg.textContent = '오답노트를 만드는 중… (10초쯤 걸려요)';
    const { data, error } = await sb.functions.invoke('wrongnote', { body: { book_id: book.id, nums: el.value } });
    if (error) {
      const ctx = error.context && error.context.json ? await error.context.json().catch(() => ({})) : {};
      msg.className = 'w-msg err';
      msg.textContent = ctx.error === 'unknown' ? `교재에 없는 번호예요: ${ctx.missing.join(', ')}` : ctx.error === 'daily_limit' ? '오늘은 더 보낼 수 없어요. 내일 다시 보내 주세요.' : ctx.error === 'too_many' ? '한 번에 80문제까지 보낼 수 있어요.' : '보내지 못했어요. 잠시 후 다시 시도해 주세요.';
      b.disabled = false; return;
    }
    el.value = ''; check();
    msg.className = 'w-msg ok';
    msg.innerHTML = data.url ? `미리보기 ${data.count}문제 · <a href="${esc(data.url)}" target="_blank" rel="noopener">PDF 열기</a> (선생님 계정은 이메일을 보내지 않아요)` : `${data.count}문제를 선생님께 보냈어요.`;
    drawMine();
  });
  Auth.on(draw); draw();
})();
