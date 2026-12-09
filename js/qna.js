// 질의응답: 로그인한 수강생·선생님이 질문과 답변을 봅니다. 수강생은 질문을 남기고, 선생님은 선생님 화면에서 답변합니다.
(function () {
  const $ = (id) => document.getElementById(id);
  let rows = [], tab = 'all', q = '', open = -1, mineOnly = false;
  const fmt = (t) => { const d = new Date(t); return `${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`; };

  function drawTabs() {
    const w = rows.filter((x) => !x.answer).length;
    $('q-tabs').innerHTML = [['all', '전체 ' + rows.length], ['wait', '답변 대기 ' + w], ['done', '답변 완료 ' + (rows.length - w)]].map(([k, t]) => `<button type="button" role="tab" aria-selected="${k === tab}" data-k="${k}">${t}</button>`).join('');
  }
  function draw() {
    const u = Auth.user();
    $('q-tabs').hidden = !u; $('q-search').hidden = !u;
    if (!u) {
      $('q-list').innerHTML = `<div class="v-note"><span class="mono">수강생 전용</span><h3>로그인하면 질문을 남기고 답변을 볼 수 있어요.</h3><p>처음이면 수강 등록 때 받은 가입 코드로 먼저 가입해 주세요.</p>
        <div class="v-note-act"><button class="btn btn-ink" type="button" data-login>로그인<span class="dot">↗</span></button><a class="btn btn-line" href="join.html">가입하기<span class="dot">↗</span></a></div></div>`;
      return;
    }
    drawTabs();
    const list = rows.filter((x) => (tab === 'all' || (tab === 'done' ? !!x.answer : !x.answer)) && (!q || (x.title + x.body).includes(q)));
    $('q-list').innerHTML = list.length ? list.map((x) => `<div class="item${open === x.id ? ' open' : ''}"><button type="button" aria-expanded="${open === x.id}" data-i="${x.id}"><span class="tag ${x.answer ? 'ink' : 'red'}">${x.answer ? '답변 완료' : '답변 대기'}</span><span class="ttl">${esc(x.title)}<small>${esc(x.cls)} · ${fmt(x.created_at)} · ${x.author === u.id ? '나' : esc(x.author_name)}</small></span><span class="meta"></span><span class="chev" aria-hidden="true">+</span></button>
      <div class="body"><div><div class="in">${esc(x.body)}${x.answer ? `<div class="answer"><i>조</i><div><b>조경래 선생님</b>${esc(x.answer)}</div></div>` : '<div class="answer wait">선생님 답변을 기다리고 있어요.</div>'}${x.author === u.id && !x.answer ? `<div><button class="btn-plain" type="button" data-del="${x.id}" style="margin-top:10px;color:var(--mute)">질문 삭제</button></div>` : ''}</div></div></div></div>`).join('')
      : `<p class="empty">${rows.length ? '조건에 맞는 질문이 없어요.' : '아직 질문이 없어요. 첫 질문을 남겨 보세요.'}</p>`;
  }
  async function load() {
    const u = Auth.user();
    if (!u || !window.sb) { rows = []; return draw(); }
    $('q-list').innerHTML = '<p class="empty mono">불러오는 중…</p>';
    const { data, error } = await sb.from('questions').select('id,author,author_name,cls,title,body,answer,answered_at,created_at').order('created_at', { ascending: false }).limit(300);
    rows = error ? [] : data;
    if (error) { $('q-list').innerHTML = '<p class="empty">질문을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.</p>'; return; }
    draw();
  }

  $('q-tabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { tab = b.dataset.k; open = -1; draw(); } });
  $('q-search').addEventListener('input', (e) => { q = e.target.value.trim(); open = -1; draw(); });
  $('q-list').addEventListener('click', async (e) => {
    if (e.target.closest('[data-login]')) { Auth.open('질문은 수강생만 볼 수 있어요.'); return; }
    const d = e.target.closest('[data-del]');
    if (d) { if (!confirm('이 질문을 삭제할까요?')) return; await sb.from('questions').delete().eq('id', +d.dataset.del); return load(); }
    // 펼치기/접기: 다시 그리지 않고 클래스만 바꿔서 부드럽게 열리고 닫힙니다
    const b = e.target.closest('button[data-i]'); if (!b) return; const i = +b.dataset.i; open = open === i ? -1 : i;
    $('q-list').querySelectorAll('.item').forEach((it) => { const on = +it.firstElementChild.dataset.i === open; it.classList.toggle('open', on); it.firstElementChild.setAttribute('aria-expanded', on); });
  });

  // 질문 쓰기 (반은 계정에 등록된 반으로 자동)
  const box = $('q-compose');
  $('q-ask').addEventListener('click', () => {
    const u = Auth.user();
    if (!box.classList.contains('open') && (!u || u.role !== 'student')) { if (!u) Auth.open('질문은 수강생만 남길 수 있어요.'); else alert('선생님은 선생님 화면에서 답변을 달아 주세요.'); return; }
    const o = box.classList.toggle('open');
    $('q-ask').firstChild.textContent = o ? '취소' : '질문하기';
    if (o) { $('q-cls').textContent = u.cls || ''; $('q-title').focus(); }
  });
  $('q-body').addEventListener('input', (e) => { $('q-count').textContent = e.target.value.length + ' / 800'; });
  let sending = false;
  $('q-send').addEventListener('click', async () => {
    const t = $('q-title').value.trim(), b = $('q-body').value.trim(), err = $('q-err');
    $('q-title').classList.toggle('err', !t); $('q-body').classList.toggle('err', !!t && !b);
    if (!t || !b) { err.textContent = !t ? '질문 제목을 적어 주세요.' : '질문 내용을 적어 주세요.'; err.hidden = false; return; }
    if (sending) return; sending = true; err.hidden = true;
    const { error } = await sb.from('questions').insert({ title: t, body: b });
    sending = false;
    if (error) { err.textContent = '질문을 올리지 못했어요. 다시 로그인한 뒤 시도해 주세요.'; err.hidden = false; return; }
    $('q-title').value = ''; $('q-body').value = ''; $('q-count').textContent = '0 / 800';
    box.classList.remove('open'); $('q-ask').firstChild.textContent = '질문하기';
    tab = 'all'; q = ''; $('q-search').value = ''; open = -1;
    await load();
  });
  Auth.on(() => { box.classList.remove('open'); $('q-ask').firstChild.textContent = '질문하기'; load(); });
  load();
})();
