// 선생님 화면: 수강 신청 확인 → 반 배정·가입 코드 발급(학생이 가입하면 신청은 목록에서 빠짐), 질문 답변, 오답노트, 학생 반 변경·삭제, 교재(오답노트용), 반별 재생목록 연결.
// 권한은 서버(DB 규칙)가 확인합니다. 이 화면은 선생님 계정이 아니면 아무 데이터도 받지 못합니다.
(function () {
  const $ = (id) => document.getElementById(id);
  const GR = Object.fromEntries(GRADES);
  const STATUS = [['new', '새 신청'], ['contacted', '상담 중'], ['enrolled', '등록'], ['closed', '종료']];
  const TABS = [['apps', '수강 신청'], ['codes', '가입 코드'], ['qna', '질문 답변'], ['notes', '오답노트'], ['students', '학생'], ['classes', '반'], ['books', '교재'], ['pl', '재생목록']];
  const params = new URLSearchParams(location.search);
  const questionId = /^[1-9]\d{0,14}$/.test(params.get('question') || '') ? params.get('question') : '';
  let tab = questionId ? 'qna' : (TABS.some(([k]) => k === params.get('tab')) ? params.get('tab') : 'apps');
  const d8 = (t) => { const d = new Date(t); return `${d.getMonth() + 1}.${String(d.getDate()).padStart(2, '0')}`; };
  // 반 고르기: 열린 반만 (학생의 지금 반이 닫혔으면 그 반도 보여 줌)
  const clsOpts = (sel, g) => {
    const list = CLASSES.filter((c) => !g || c.g === g || c.g === 'gx').map((c) => c.name);
    if (sel && !list.includes(sel)) list.unshift(sel);
    return list.map((c) => `<option${c === sel ? ' selected' : ''}>${esc(c)}${c === sel && !CLASSES.some((x) => x.name === c) ? ' (닫힘)' : ''}</option>`).join('');
  };
  const body = () => $('t-body');
  const fail = (msg) => { body().innerHTML = `<p class="empty">${msg || '불러오지 못했어요. 새로고침해 주세요.'}</p>`; };
  const msgFor = (c) => `[조경래 수학] ${c.student_name} 학생 가입 코드: ${c.code}\n${location.origin}/join.html 에서 가입해 주세요. (${d8(c.expires_at)}까지)`;

  let gate = function () {
    const u = Auth.user();
    const ok = u && u.role === 'teacher';
    $('t-app').hidden = !ok;
    $('t-gate').innerHTML = ok ? '' : `<div class="v-note"><span class="mono">선생님 전용</span><h3>선생님 계정으로 로그인해 주세요.</h3><div class="v-note-act"><button class="btn btn-ink" type="button" data-login>로그인<span class="dot">↗</span></button></div></div>`;
    if (ok) { drawTabs(); (window.ClassesReady || Promise.resolve()).then(show); }
  }
  function drawTabs() { $('t-tabs').innerHTML = TABS.map(([k, t]) => `<button type="button" role="tab" aria-selected="${k === tab}" data-k="${k}">${t}</button>`).join(''); }
  $('t-tabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { tab = b.dataset.k; drawTabs(); show(); } });
  $('t-gate').addEventListener('click', (e) => { if (e.target.closest('[data-login]')) Auth.open('선생님 전용'); });

  function show() { body().innerHTML = '<p class="empty mono">불러오는 중…</p>'; ({ apps, codes, qna, students, pl, books, notes, classes })[tab](); }

  // ----- 수강 신청 -----
  async function apps() {
    const { data, error } = await sb.from('applications').select('*').order('created_at', { ascending: false }).limit(300);
    if (error) return fail();
    if (!data.length) return fail('아직 신청이 없어요.');
    body().innerHTML = `<div class="t-list">${data.map((a) => `<div class="t-row" data-id="${a.id}">
      <div class="t-main"><b>${esc(a.student_name)}</b><span class="mono">${GR[a.grade] || ''} · ${d8(a.created_at)} 신청</span><a href="tel:${a.phone.replace(/\D/g, '')}">${esc(a.phone)}</a></div>
      <select class="input t-sel" data-status aria-label="상태">${STATUS.map(([k, t]) => `<option value="${k}"${k === a.status ? ' selected' : ''}>${t}</option>`).join('')}</select>
      <div class="t-issue"><select class="input t-sel" data-cls aria-label="배정할 반">${clsOpts('', a.grade)}</select><button class="btn btn-ink btn-sm" type="button" data-issue>코드 발급<span class="dot">↗</span></button></div>
      <div class="t-out" hidden></div></div>`).join('')}</div>`;
  }

  // ----- 가입 코드 -----
  async function codes() {
    const { data, error } = await sb.from('invite_codes').select('*').order('created_at', { ascending: false }).limit(300);
    if (error) return fail();
    body().innerHTML = `<div class="t-new"><b>신청 없이 바로 발급</b><input class="input" id="t-nm" placeholder="학생 이름" maxlength="30"><select class="input t-sel" id="t-nc">${clsOpts('')}</select><button class="btn btn-ink btn-sm" type="button" data-issue-direct>코드 발급<span class="dot">↗</span></button><div class="t-out" hidden></div></div>
      <div class="t-new t-bulk"><b>여러 명 한 번에 발급</b><p class="t-help">명단을 한 줄에 한 명씩 붙여 넣으세요. "(고1)", "[12/02]" 같은 표시는 자동으로 빠지고, 이미 코드가 있는 이름은 건너뜁니다.</p>
        <textarea class="input" id="t-bulk" rows="6" placeholder="김도현3 (고1)&#10;박민준 (고1)"></textarea><select class="input t-sel" id="t-bc">${clsOpts('')}</select><button class="btn btn-ink btn-sm" type="button" data-bulk>한 번에 발급<span class="dot">↗</span></button><div class="t-out" id="t-bout" hidden></div></div>
      <div class="t-list">${data.length ? data.map((c) => `<div class="t-row" data-code="${esc(c.code)}">
        <div class="t-main"><b class="t-code">${esc(c.code)}</b><span>${esc(c.student_name)} · ${esc(c.cls)}</span>
        <span class="mono">${c.used_by ? d8(c.used_at) + ' 가입 완료' : new Date(c.expires_at) < new Date() ? '만료' : d8(c.expires_at) + '까지 사용 가능'}</span></div>
        ${c.used_by ? '' : `<button class="btn-plain" type="button" data-copy>안내 문구 복사</button><button class="btn-plain" type="button" data-delcode>삭제</button>`}</div>`).join('') : '<p class="empty">발급한 코드가 없어요.</p>'}</div>`;
    body()._codes = data;
  }

  // 명단 한 줄 → 이름 ("[12/02] 이사랑 (중3)" → "이사랑")
  const cleanName = (l) => l.replace(/\[[^\]]*\]/g, '').replace(/\([^)]*\)/g, '').replace(/\s+/g, '').slice(0, 30);
  async function bulkIssue(names, cls) {
    const [{ data: cs }, { data: ps }] = await Promise.all([sb.from('invite_codes').select('student_name'), sb.from('profiles').select('name').eq('role', 'student')]);
    const have = new Set([...(cs || []).map((c) => c.student_name), ...(ps || []).map((p) => p.name)]);
    const todo = names.filter((n) => !have.has(n)), skipped = names.filter((n) => have.has(n));
    if (!todo.length) return { made: [], skipped };
    const { data, error } = await sb.from('invite_codes').insert(todo.map((n) => ({ student_name: n, cls, expires_at: new Date(Date.now() + 90 * 864e5).toISOString() }))).select();
    if (error) return { error };
    const order = new Map(todo.map((n, i) => [n, i]));
    return { made: data.sort((a, b) => order.get(a.student_name) - order.get(b.student_name)), skipped };
  }

  async function issue(name, cls, appId, out) {
    const { data, error } = await sb.from('invite_codes').insert({ student_name: name, cls, application_id: appId || null }).select().single();
    if (error) { out.hidden = false; out.textContent = '발급하지 못했어요. 다시 시도해 주세요.'; return; }
    if (appId) await sb.from('applications').update({ status: 'enrolled' }).eq('id', appId);
    out.hidden = false;
    out.innerHTML = `<span class="mono">가입 코드</span><b class="t-code big">${esc(data.code)}</b><pre class="t-msg">${esc(msgFor(data))}</pre><button class="btn btn-line btn-sm" type="button" data-copytext>안내 문구 복사<span class="dot">↗</span></button>`;
    out.dataset.text = msgFor(data);
  }

  // ----- 질문 답변 -----
  async function qna() {
    let query = sb.from('questions').select('*').order('created_at', { ascending: false }).limit(300);
    if (questionId) query = query.eq('id', questionId);
    const { data, error } = await query;
    if (tab !== 'qna') return;
    if (error) return fail();
    const allQuestions = questionId ? '<p class="t-help"><a href="?tab=qna">전체 질문 보기</a></p>' : '';
    if (!data.length) {
      body().innerHTML = allQuestions + '<p class="empty">해당 질문이 없어요.</p>';
      return;
    }
    const ids = [...new Set(data.map((q) => q.author))];
    const { data: ps } = await sb.from('profiles').select('id,name').in('id', ids);
    if (tab !== 'qna') return;
    const nm = Object.fromEntries((ps || []).map((p) => [p.id, p.name]));
    data.sort((a, b) => (!!a.answer - !!b.answer) || b.created_at.localeCompare(a.created_at));
    body().innerHTML = allQuestions + `<div class="t-list">${data.map((q) => `<div class="t-row t-q" data-id="${q.id}">
      <div class="t-main"><span class="tag ${q.answer ? 'ink' : 'red'}">${q.answer ? '답변 완료' : '답변 대기'}</span><b>${esc(q.title)}</b><span class="mono">#${q.id} · ${esc(q.cls)} · ${esc(nm[q.author] || q.author_name)} · ${d8(q.created_at)}</span></div>
      <p class="t-qbody">${esc(q.body)}</p>
      <textarea class="input" data-ans maxlength="2000" placeholder="답변을 적어 주세요">${esc(q.answer || '')}</textarea>
      <div class="t-act"><button class="btn btn-ink btn-sm" type="button" data-save>${q.answer ? '답변 수정' : '답변 등록'}<span class="dot">↗</span></button><button class="btn-plain" type="button" data-delq>질문 삭제</button><span class="mono t-ok" hidden>저장됨</span></div></div>`).join('')}</div>`;
  }

  // ----- 학생 -----
  async function students() {
    const [{ data, error }, { data: wait }] = await Promise.all([
      sb.from('profiles').select('id,name,login_id,cls,classes,role,created_at').eq('role', 'student').order('cls').order('name'),
      sb.from('invite_codes').select('*').is('used_by', null).order('cls').order('student_name')]);
    if (error) return fail();
    body()._codes = wait || []; body()._stu = data;
    const pend = (wait || []).filter((c) => new Date(c.expires_at) > new Date());
    body().innerHTML = `<h3 class="t-h">가입한 학생 <span class="mono">${data.length}</span></h3>
      ${data.length ? '' : '<p class="empty">아직 가입한 학생이 없어요.</p>'}<div class="t-list">${data.map((p) => `<div class="t-row" data-id="${p.id}">
      <div class="t-main"><b>${esc(p.name)}</b><span class="mono">아이디 ${esc(p.login_id || '')} · ${d8(p.created_at)} 가입</span></div>
      <span class="s-cls">${(p.classes || []).map((c) => `<span class="s-chip${CLASSES.some((x) => x.name === c) ? '' : ' off'}">${esc(c)}<button type="button" data-rmcls="${esc(c)}" aria-label="${esc(c)} 빼기">×</button></span>`).join('') || '<span class="s-none">반 없음</span>'}
        <select class="input t-sel s-add" data-addcls aria-label="반 추가"><option value="">+ 반 추가</option>${CLASSES.filter((c) => !(p.classes || []).includes(c.name)).map((c) => `<option>${esc(c.name)}</option>`).join('')}</select></span><span class="mono t-ok" hidden>저장됨</span><button class="btn-plain" type="button" data-delstu>학생 삭제</button></div>`).join('')}</div>
      <h3 class="t-h">가입 대기 <span class="mono">${pend.length}</span></h3><p class="t-help">코드를 받았지만 아직 가입하지 않은 학생입니다. 가입하면 위 목록으로 옮겨집니다.</p>
      <div class="t-list">${pend.map((c) => `<div class="t-row" data-code="${esc(c.code)}"><div class="t-main"><b>${esc(c.student_name)}</b><span>${esc(c.cls)}</span><span class="mono">코드 ${esc(c.code)} · ${d8(c.expires_at)}까지</span></div>
        <button class="btn-plain" type="button" data-copy>안내 문구 복사</button><button class="btn-plain" type="button" data-delcode>삭제</button></div>`).join('') || '<p class="empty">없음</p>'}</div>`;
  }

  // ----- 재생목록 -----
  const plId = (v) => { v = v.trim(); const m = /[?&]list=([A-Za-z0-9_-]+)/.exec(v); return m ? m[1] : v; };
  async function pl() {
    const { data, error } = await sb.from('playlists').select('*');
    if (error) return fail();
    const by = Object.fromEntries(data.map((p) => [p.cls, p.playlist_id]));
    body().innerHTML = `<p class="t-help">유튜브에서 반별 재생목록을 만들고, 재생목록 링크를 붙여 넣으세요. 영상을 그 재생목록에 넣으면 그 반 학생에게 자동으로 보입니다. (재생목록은 '일부 공개'로 두면 됩니다)</p>
      <div class="t-list">${CLASSES.map((c) => c.name).map((c) => `<div class="t-row" data-cls="${esc(c)}"><div class="t-main"><b>${esc(c)}</b></div>
      <input class="input t-pl" value="${esc(by[c] || '')}" placeholder="https://www.youtube.com/playlist?list=…"><button class="btn btn-ink btn-sm" type="button" data-savepl>저장<span class="dot">↗</span></button><span class="mono t-ok" hidden>저장됨</span></div>`).join('')}</div>`;
  }

  // ----- 반: 새 반 열기, 닫기, 요일·시간·과목 바꾸기 -----
  const DAYN = ['월', '화', '수', '목', '금', '토', '일'];
  const GOPT = [['g1', '고1'], ['g2', '고2'], ['g3', '고3'], ['gx', '학년 무관']];
  const TONES = [['', '학년 색'], ['pink', '분홍'], ['blue', '파랑'], ['green', '초록'], ['gray', '회색']];
  const opt = (list, v) => list.map(([k, t]) => `<option value="${k}"${k === (v || '') ? ' selected' : ''}>${t}</option>`).join('');
  const clsForm = (c) => `
    <div class="c-f"><label>이름<input class="input" data-f="name" maxlength="30" value="${esc(c.name || '')}" placeholder="예: 고2 미적분"></label>
      <label>학년<select class="input" data-f="g">${opt(GOPT, c.g || 'g1')}</select></label>
      <label>과목<input class="input" data-f="subject" maxlength="40" value="${esc(c.subject || '')}" placeholder="예: 미적분Ⅰ"></label></div>
    <div class="c-f"><span class="c-lab">요일</span><span class="c-days">${DAYN.map((d, i) => `<label class="c-day"><input type="checkbox" data-day="${i}"${(c.days || []).includes(i) ? ' checked' : ''}><span>${d}</span></label>`).join('')}</span>
      <label>시작<input class="input" type="time" step="600" data-f="start" value="${esc(c.start || '13:00')}"></label>
      <label>끝<input class="input" type="time" step="600" data-f="end" value="${esc(c.end || '17:00')}"></label>
      <label>색<select class="input" data-f="tone">${opt(TONES, c.tone)}</select></label></div>`;
  const readForm = (row) => {
    const v = (f) => row.querySelector(`[data-f="${f}"]`).value.trim();
    return { name: v('name'), g: v('g'), subject: v('subject'), start_time: v('start'), end_time: v('end'), tone: v('tone') || null,
      days: [...row.querySelectorAll('[data-day]:checked')].map((x) => +x.dataset.day) };
  };
  const checkForm = (d) => !d.name ? '반 이름을 적어 주세요.' : !d.days.length ? '요일을 하나 이상 골라 주세요.' : !/^\d\d:\d\d$/.test(d.start_time) || !/^\d\d:\d\d$/.test(d.end_time) ? '시간을 확인해 주세요.' : d.end_time <= d.start_time ? '끝 시간이 시작 시간보다 늦어야 해요.' : '';
  async function classes() {
    await loadClasses();
    if (tab !== 'classes') return;
    const { data: ps } = await sb.from('profiles').select('cls,classes').eq('role', 'student');
    const cnt = {}; (ps || []).forEach((p) => (p.classes || (p.cls ? [p.cls] : [])).forEach((c) => { cnt[c] = (cnt[c] || 0) + 1; }));
    const row = (c) => `<div class="t-row c-row${c.open ? '' : ' c-closed'}" data-cid="${c.id}">
      <div class="t-main"><b>${esc(c.name)}</b><span class="tag ${c.open ? 'ink' : ''}">${c.open ? '열림' : '닫힘'}</span><span class="mono">${c.days.map((d) => DAYN[d]).join('·')} ${esc(c.time)} · 학생 ${cnt[c.name] || 0}명</span></div>
      <button class="btn-plain" type="button" data-cup aria-label="위로">↑</button><button class="btn-plain" type="button" data-cdown aria-label="아래로">↓</button>
      <button class="btn btn-line btn-sm" type="button" data-cedit>수정</button>
      <button class="btn-plain" type="button" data-copen>${c.open ? '반 닫기' : '다시 열기'}</button>
      ${cnt[c.name] ? '' : '<button class="btn-plain" type="button" data-cdel>삭제</button>'}
      <div class="c-edit" hidden>${clsForm(c)}<div class="t-act"><button class="btn btn-ink btn-sm" type="button" data-csave>저장<span class="dot">↗</span></button><span class="mono t-ok" hidden>저장됨</span><span class="c-err"></span></div></div></div>`;
    const open = ALL_CLASSES.filter((c) => c.open), closed = ALL_CLASSES.filter((c) => !c.open);
    body().innerHTML = `<p class="t-help">여기서 바꾸면 시간표, 수강 신청, 가입 코드, 교재 반 선택에 바로 반영돼요. <b>반 닫기</b>를 하면 시간표와 선택 목록에서 빠지지만 학생과 기록은 그대로 남고, 언제든 다시 열 수 있어요. 반 이름을 바꾸면 그 반 학생·재생목록·교재 설정도 새 이름으로 같이 바뀌어요.</p>
      <div class="t-new c-new"><b>새 반 열기</b>${clsForm({})}<div class="t-act"><button class="btn btn-ink btn-sm" type="button" data-cnew>반 열기<span class="dot">↗</span></button><span class="c-err"></span></div></div>
      <h3 class="t-h">열린 반 <span class="mono">${open.length}</span></h3><div class="t-list">${open.map(row).join('') || '<p class="empty">열린 반이 없어요.</p>'}</div>
      <h3 class="t-h">닫힌 반 <span class="mono">${closed.length}</span></h3><div class="t-list">${closed.map(row).join('') || '<p class="empty">없음</p>'}</div>`;
  }
  async function clsAction(t, row) {
    const err = (m) => { const e = (row || t.closest('.t-new')).querySelector('.c-err'); if (e) e.textContent = m || ''; };
    if (t.matches('[data-cnew]')) {
      const box = t.closest('.t-new'), d = readForm(box), bad = checkForm(d);
      if (bad) return err(bad);
      if (ALL_CLASSES.some((c) => c.name === d.name)) return err('같은 이름의 반이 이미 있어요.');
      t.disabled = true;
      const { error } = await sb.from('classes').insert({ ...d, sort: Math.max(0, ...ALL_CLASSES.map((c) => c.sort || 0)) + 10 });
      t.disabled = false;
      if (error) return err('열지 못했어요. 다시 시도해 주세요.');
      return classes();
    }
    if (!row || !row.dataset.cid) return;
    const c = ALL_CLASSES.find((x) => String(x.id) === row.dataset.cid);
    if (!c || !c.id) return alert('반 표가 아직 없어요. backend/007_classes.sql을 먼저 실행해 주세요.');
    if (t.matches('[data-cedit]')) { const e = row.querySelector('.c-edit'); e.hidden = !e.hidden; return; }
    if (t.matches('[data-csave]')) {
      const d = readForm(row), bad = checkForm(d);
      if (bad) return err(bad);
      if (d.name !== c.name && ALL_CLASSES.some((x) => x.name === d.name)) return err('같은 이름의 반이 이미 있어요.');
      t.disabled = true;
      if (d.name !== c.name) {
        const { error } = await sb.rpc('rename_class', { p_id: c.id, p_name: d.name });
        if (error) { t.disabled = false; return err('이름을 바꾸지 못했어요.'); }
      }
      const { name, ...rest } = d;
      const { error } = await sb.from('classes').update(rest).eq('id', c.id);
      t.disabled = false;
      if (error) return err('저장하지 못했어요.');
      return classes();
    }
    if (t.matches('[data-copen]')) {
      if (c.open && !confirm(`'${c.name}' 반을 닫을까요?\n시간표와 선택 목록에서 빠져요. 학생과 기록은 남고 언제든 다시 열 수 있어요.`)) return;
      await sb.from('classes').update({ open: !c.open }).eq('id', c.id);
      return classes();
    }
    if (t.matches('[data-cdel]')) {
      if (!confirm(`'${c.name}' 반을 삭제할까요? 학생이 없는 반만 삭제할 수 있어요.`)) return;
      await sb.from('classes').delete().eq('id', c.id);
      return classes();
    }
    if (t.matches('[data-cup], [data-cdown]')) {
      const list = ALL_CLASSES.filter((x) => x.open === c.open), i = list.indexOf(c), j = i + (t.matches('[data-cup]') ? -1 : 1);
      if (j < 0 || j >= list.length) return;
      [list[i], list[j]] = [list[j], list[i]];
      await Promise.all(list.map((x, k) => sb.from('classes').update({ sort: (k + 1) * 10 }).eq('id', x.id)));
      return classes();
    }
  }

  // ----- 교재 (오답노트용 PDF와 문제 위치) -----
  const dt = (t) => { const d = new Date(t); return `${d8(t)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  async function books() {
    const { data, error } = await sb.from('books').select('id,title,page_count,problems,active,classes,file_path,created_at').order('created_at', { ascending: false });
    if (tab !== 'books') return;
    if (error) return fail('교재 목록을 불러오지 못했어요. backend/005_wrongnote.sql을 실행했는지 확인해 주세요.');
    body()._books = data;
    body().innerHTML = `<p class="t-help">교재 PDF를 올리면 문제 번호를 자동으로 찾아 문제마다 상자를 칩니다. 상자를 한 번 확인하고 저장하면, 수강생이 <b>오답노트</b> 화면에서 틀린 번호를 보내고 그 문제만 모은 PDF가 선생님 이메일로 갑니다. 교재 파일은 수강생에게 보이지 않아요.</p>
      <div class="t-new"><b>교재 올리기</b><input class="input" id="b-title" placeholder="교재 이름 (예: Beginning 공통수학1 Part 1)" maxlength="60" style="flex:1;min-width:240px"><input class="input" id="b-file" type="file" accept="application/pdf,.pdf"><button class="btn btn-ink btn-sm" type="button" data-bup>올리고 문제 찾기<span class="dot">↗</span></button><div class="t-out" id="b-out" hidden></div></div>
      <div class="t-list">${data.length ? data.map((b) => `<div class="t-row" data-id="${b.id}">
        <div class="t-main"><b>${esc(b.title)}</b><span class="mono">${b.page_count}쪽 · 문제 ${(b.problems || []).length}개 · ${(b.classes || []).length ? esc(b.classes.join(', ')) : '모든 반'}${b.active ? '' : ' · 수강생에게 숨김'}</span></div>
        <button class="btn btn-line btn-sm" type="button" data-bedit>문제 위치 확인·수정<span class="dot">↗</span></button>
        <span class="b-try"><input class="input t-sel" data-bnums placeholder="미리보기 번호 (예: 1, 5-8)"><button class="btn-plain" type="button" data-bprev>미리보기</button></span>
        <button class="btn-plain" type="button" data-bdel>삭제</button><div class="t-out" hidden></div></div>`).join('') : '<p class="empty">올린 교재가 없어요.</p>'}</div>`;
  }
  async function editBook(book, bytes) {
    body().innerHTML = '<div id="b-ed"></div>';
    await Books.openEditor(document.getElementById('b-ed'), { book, bytes, onClose: () => { tab = 'books'; show(); } });
  }

  // ----- 오답노트 (수강생이 보낸 것) -----
  async function notes() {
    const { data, error } = await sb.from('wrong_notes').select('*').order('created_at', { ascending: false }).limit(300);
    if (tab !== 'notes') return;
    if (error) return fail('오답노트를 불러오지 못했어요. backend/005_wrongnote.sql을 실행했는지 확인해 주세요.');
    if (!data.length) return fail('아직 받은 오답노트가 없어요.');
    body().innerHTML = `<p class="t-help">수강생이 보낸 오답노트입니다. 이메일로도 같은 PDF가 갑니다.</p><div class="t-list">${data.map((n) => `<div class="t-row" data-id="${n.id}">
      <div class="t-main"><b>${esc(n.student_name)}</b><span>${esc(n.cls)}</span><span>${esc(n.book_title)} · ${n.nums.length}문제</span><span class="mono">${dt(n.created_at)}${n.emailed ? ' · 이메일 보냄' : n.student_name === '미리보기' ? '' : ' · 이메일 못 보냄'}</span>
      <span class="t-nums mono">${esc(n.nums.join(', '))}</span></div>
      ${n.file_path ? '<button class="btn btn-line btn-sm" type="button" data-nget>PDF 받기<span class="dot">↗</span></button>' : ''}<button class="btn-plain" type="button" data-ndel>삭제</button></div>`).join('')}</div>`;
    body()._notes = data;
  }

  const flash = (row) => { const o = row.querySelector('.t-ok'); if (o) { o.hidden = false; setTimeout(() => { o.hidden = true; }, 1600); } };
  const copy = async (t, btn) => { try { await navigator.clipboard.writeText(t); const n = btn.firstChild, o = n.textContent; n.textContent = '복사됨'; setTimeout(() => { n.textContent = o; }, 1400); } catch (e) { prompt('복사해 주세요', t); } };

  body().addEventListener('change', async (e) => {
    const row = e.target.closest('.t-row'); if (!row) return;
    if (e.target.matches('[data-status]')) { await sb.from('applications').update({ status: e.target.value }).eq('id', +row.dataset.id); }
    if (e.target.matches('[data-addcls]') && e.target.value) {
      const p = (body()._stu || []).find((x) => x.id === row.dataset.id); if (!p) return;
      await setClasses(p, [...(p.classes || []), e.target.value], row);
    }
  });
  // 학생의 반 목록 바꾸기 (한 학생이 여러 반)
  async function setClasses(p, list, row) {
    const { error } = await sb.from('profiles').update({ classes: [...new Set(list)] }).eq('id', p.id);
    if (error) return alert('바꾸지 못했어요. backend/008_multi_class.sql을 실행했는지 확인해 주세요.');
    students();
  }
  body().addEventListener('click', async (e) => {
    const t = e.target.closest('button'); if (!t) return;
    const row = t.closest('.t-row');
    if (t.matches('[data-rmcls]')) {
      const p = (body()._stu || []).find((x) => x.id === row.dataset.id); if (!p) return;
      if ((p.classes || []).length === 1 && !confirm(`${p.name} 학생의 마지막 반을 빼면 반 없음이 돼요. 뺄까요?`)) return;
      return setClasses(p, (p.classes || []).filter((c) => c !== t.dataset.rmcls), row);
    }
    if (t.matches('[data-issue]')) { t.disabled = true; await issue(row.querySelector('.t-main b').textContent, row.querySelector('[data-cls]').value, +row.dataset.id, row.querySelector('.t-out')); t.disabled = false; row.querySelector('[data-status]').value = 'enrolled'; }
    if (t.matches('[data-issue-direct]')) {
      const nm = $('t-nm').value.trim(); if (!nm) { $('t-nm').classList.add('err'); $('t-nm').focus(); return; }
      $('t-nm').classList.remove('err'); t.disabled = true; await issue(nm, $('t-nc').value, null, t.parentElement.querySelector('.t-out')); t.disabled = false; $('t-nm').value = '';
    }
    if (t.matches('[data-bulk]')) {
      const names = [...new Set($('t-bulk').value.split(/\n/).map(cleanName).filter(Boolean))];
      const out = $('t-bout'); if (!names.length) { $('t-bulk').focus(); return; }
      t.disabled = true;
      const res = await bulkIssue(names, $('t-bc').value);
      t.disabled = false; out.hidden = false;
      if (res.error) { out.textContent = '발급하지 못했어요. 다시 시도해 주세요.'; return; }
      out.dataset.text = res.made.map((c) => `${c.student_name}\t${c.code}`).join('\n');
      out.innerHTML = `<span class="mono">${res.made.length}명 발급${res.skipped.length ? ` · 건너뜀 ${res.skipped.length}명 (${esc(res.skipped.join(', '))})` : ''}</span>
        <pre class="t-msg">${esc(out.dataset.text)}</pre>${res.made.length ? '<button class="btn btn-line btn-sm" type="button" data-copytext>이름·코드 전체 복사<span class="dot">↗</span></button>' : ''}`;
      $('t-bulk').value = '';
    }
    if (t.matches('[data-copytext]')) copy(t.closest('.t-out').dataset.text, t);
    if (t.matches('[data-copy]')) { const c = (body()._codes || []).find((x) => x.code === row.dataset.code); if (c) copy(msgFor(c), t); }
    if (t.matches('[data-delcode]')) { if (confirm('이 코드를 삭제할까요? 이 코드로는 가입할 수 없게 됩니다.')) { await sb.from('invite_codes').delete().eq('code', row.dataset.code); show(); } }
    if (t.matches('[data-save]')) {
      const a = row.querySelector('[data-ans]').value.trim();
      const { error } = await sb.from('questions').update({ answer: a || null }).eq('id', +row.dataset.id);
      if (error) return alert('저장하지 못했어요.');
      flash(row); const tag = row.querySelector('.tag'); tag.className = 'tag ' + (a ? 'ink' : 'red'); tag.textContent = a ? '답변 완료' : '답변 대기'; t.firstChild.textContent = a ? '답변 수정' : '답변 등록';
    }
    if (t.matches('[data-delstu]')) {
      const nm = row.querySelector('.t-main b').textContent;
      if (!confirm(`${nm} 학생 계정을 삭제할까요?\n로그인할 수 없게 되고, 이 학생이 남긴 질문도 함께 지워집니다. 되돌릴 수 없습니다.`)) return;
      t.disabled = true;
      const { error } = await sb.rpc('delete_student', { p_id: row.dataset.id });
      if (error) { t.disabled = false; return alert('삭제하지 못했어요.'); }
      row.remove();
    }
    if (t.matches('[data-delq]')) { if (confirm('이 질문을 삭제할까요?')) { await sb.from('questions').delete().eq('id', +row.dataset.id); qna(); } }
    if (t.matches('[data-cnew], [data-cedit], [data-csave], [data-copen], [data-cdel], [data-cup], [data-cdown]')) return clsAction(t, row);
    if (t.matches('[data-bup]')) {
      const f = $('b-file').files[0], title = $('b-title').value.trim(), out = $('b-out');
      if (!title) { $('b-title').classList.add('err'); $('b-title').focus(); return; }
      if (!f) { $('b-file').focus(); return; }
      t.disabled = true; out.hidden = false; out.textContent = '올리는 중… (큰 파일은 1~2분 걸릴 수 있어요)';
      try { const r = await Books.upload(f, title); await editBook(r.book, r.bytes); }
      catch (err) { t.disabled = false; out.textContent = err && err.message === 'too_big' ? '50MB보다 큰 파일은 올릴 수 없어요. PDF를 나눠서 올려 주세요.' : '올리지 못했어요. 다시 시도해 주세요.'; }
    }
    if (t.matches('[data-bedit]')) {
      const b = (body()._books || []).find((x) => x.id === +row.dataset.id); if (!b) return;
      t.disabled = true; t.firstChild.textContent = '여는 중…';
      try { await editBook(b, await Books.download(b)); } catch (err) { t.disabled = false; t.firstChild.textContent = '문제 위치 확인·수정'; alert('교재 파일을 열지 못했어요.'); }
    }
    if (t.matches('[data-bprev]')) {
      const out = row.querySelector('.t-out'), nums = row.querySelector('[data-bnums]').value.trim();
      if (!nums) { row.querySelector('[data-bnums]').focus(); return; }
      t.disabled = true; out.hidden = false; out.textContent = '만드는 중…';
      const { data, error } = await sb.functions.invoke('wrongnote', { body: { book_id: +row.dataset.id, nums } });
      t.disabled = false;
      const ctx = error && error.context && error.context.json ? await error.context.json().catch(() => ({})) : {};
      if (error) { out.textContent = ctx.error === 'unknown' ? `없는 번호: ${ctx.missing.join(', ')}` : '만들지 못했어요. 서버 설정(Edge Function wrongnote)을 확인해 주세요.'; return; }
      out.innerHTML = `<span class="mono">${data.count}문제</span><a class="btn btn-ink btn-sm" href="${esc(data.url)}" target="_blank" rel="noopener">미리보기 PDF 열기<span class="dot">↗</span></a>`;
    }
    if (t.matches('[data-bdel]')) {
      const b = (body()._books || []).find((x) => x.id === +row.dataset.id); if (!b) return;
      if (!confirm(`'${b.title}' 교재를 삭제할까요? 수강생이 이 교재로 오답노트를 보낼 수 없게 됩니다. (이미 보낸 오답노트는 남아요)`)) return;
      await sb.storage.from('books').remove([b.file_path]);
      const { error } = await sb.from('books').delete().eq('id', b.id);
      if (error) return alert('삭제하지 못했어요.');
      books();
    }
    if (t.matches('[data-nget]')) {
      const n = (body()._notes || []).find((x) => x.id === +row.dataset.id); if (!n) return;
      const { data, error } = await sb.storage.from('notes').createSignedUrl(n.file_path, 300, { download: `오답노트_${n.student_name}_${n.book_title}_${n.id}.pdf` });
      if (error) return alert('파일을 찾지 못했어요.');
      location.href = data.signedUrl;
    }
    if (t.matches('[data-ndel]')) {
      const n = (body()._notes || []).find((x) => x.id === +row.dataset.id); if (!n || !confirm('이 오답노트를 삭제할까요?')) return;
      if (n.file_path) await sb.storage.from('notes').remove([n.file_path]);
      await sb.from('wrong_notes').delete().eq('id', n.id); notes();
    }
    if (t.matches('[data-savepl]')) {
      const v = plId(row.querySelector('.t-pl').value), cls = row.dataset.cls;
      const { error } = v ? await sb.from('playlists').upsert({ academy_id: 'jomath', cls, playlist_id: v, updated_at: new Date().toISOString() })
        : await sb.from('playlists').delete().eq('cls', cls);
      if (error) return alert('재생목록 링크를 확인해 주세요.');
      row.querySelector('.t-pl').value = v; flash(row);
      try { Object.keys(sessionStorage).filter((k) => k.startsWith('yt:')).forEach((k) => sessionStorage.removeItem(k)); } catch (err) {}
    }
  });

  // ----- 알림 (웹 푸시): 새 수강 신청이 오면 이 기기로 알림 -----
  const pushBox = $('t-push');
  const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const keyBytes = (b64) => { const p = '='.repeat((4 - b64.length % 4) % 4); const r = atob((b64 + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, (c) => c.charCodeAt(0)); };
  const canPush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  async function currentSub() { const r = await navigator.serviceWorker.getRegistration('/'); return r && r.pushManager.getSubscription(); }
  async function drawPush(msg) {
    let h;
    if (!canPush) {
      h = isIOS && !standalone
        ? `<b>휴대폰으로 새 수강 신청 알림 받기</b><p>아이폰은 이 화면을 홈 화면에 추가한 뒤, 그 아이콘으로 열어야 알림을 받을 수 있어요. Safari 아래 <b>공유</b> 버튼 → <b>홈 화면에 추가</b>를 눌러 주세요.</p>`
        : `<b>이 브라우저는 알림을 지원하지 않아요.</b><p>휴대폰 Chrome이나 Safari(홈 화면에 추가)에서 열어 주세요.</p>`;
    } else if (Notification.permission === 'denied') {
      h = `<b>알림이 차단돼 있어요.</b><p>휴대폰(또는 브라우저) 설정에서 이 사이트의 알림을 허용한 뒤 다시 열어 주세요.</p>`;
    } else {
      const sub = await currentSub();
      h = sub
        ? `<b>이 기기에서 새 수강 신청 알림을 받고 있어요.</b><div class="t-act"><button class="btn btn-line btn-sm" type="button" data-push-test>테스트 알림 보내기<span class="dot">↗</span></button><button class="btn-plain" type="button" data-push-off>이 기기 알림 끄기</button></div>`
        : `<b>새 수강 신청이 오면 이 기기로 알림을 받을 수 있어요.</b><div class="t-act"><button class="btn btn-ink btn-sm" type="button" data-push-on>알림 켜기<span class="dot">↗</span></button></div>`;
    }
    pushBox.innerHTML = h + (msg ? `<p class="t-ok-msg">${esc(msg)}</p>` : '');
  }
  pushBox.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    b.disabled = true;
    try {
      if (b.matches('[data-push-on]')) {
        const reg = await navigator.serviceWorker.register('/sw.js');
        if ((await Notification.requestPermission()) !== 'granted') return drawPush();
        await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(SITE.vapidPublic) });
        const j = sub.toJSON();
        const { error } = await sb.from('push_subs').upsert({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, user_id: Auth.user().id }, { onConflict: 'endpoint' });
        if (error) { await sub.unsubscribe(); return drawPush('알림을 켜지 못했어요. 다시 시도해 주세요.'); }
        return drawPush('알림을 켰어요. 테스트 알림으로 확인해 보세요.');
      }
      if (b.matches('[data-push-test]')) {
        const { data, error } = await sb.functions.invoke('notify', { body: { test: true } });
        return drawPush(error ? '테스트 알림을 보내지 못했어요. 서버 설정을 확인해 주세요.' : data && data.sent ? '테스트 알림을 보냈어요. 몇 초 안에 도착합니다.' : '보낼 기기를 찾지 못했어요. 알림을 껐다가 다시 켜 주세요.');
      }
      if (b.matches('[data-push-off]')) {
        const sub = await currentSub();
        if (sub) { await sb.from('push_subs').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe(); }
        return drawPush('이 기기의 알림을 껐어요.');
      }
    } catch (err) { drawPush('알림을 설정하지 못했어요. 다시 시도해 주세요.'); }
    finally { b.disabled = false; }
  });

  const gate0 = gate;
  gate = function () { gate0(); const u = Auth.user(); if (u && u.role === 'teacher') drawPush(); };
  Auth.on(gate); gate();
})();
