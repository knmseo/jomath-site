// 수강생 가입: 가입 코드 확인 → 아이디·비밀번호 → 계정 생성 (반은 코드에 따라 서버가 정합니다).
(function () {
  const $ = (id) => document.getElementById(id);
  let code = '';
  const show = (id, t) => { $(id).textContent = t || ''; $(id).hidden = !t; };
  $('j-code').addEventListener('input', (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); });

  async function check() {
    const c = $('j-code').value.trim();
    if (c.length !== 6) return show('j-code-err', '6자리 가입 코드를 입력해 주세요.');
    if (!window.sb) return show('j-code-err', '지금은 확인할 수 없어요. 잠시 후 다시 시도해 주세요.');
    $('j-check').disabled = true;
    const { data, error } = await sb.rpc('check_invite', { p_code: c });
    $('j-check').disabled = false;
    if (error) return show('j-code-err', '확인하지 못했어요. 잠시 후 다시 시도해 주세요.');
    if (!data || !data.length) { $('j-step2').hidden = true; return show('j-code-err', '맞지 않거나 이미 쓴 코드예요. 선생님께 확인해 주세요.'); }
    code = c; show('j-code-err', '');
    $('j-who').textContent = `${data[0].student_name} · ${data[0].cls}`;
    $('j-step2').hidden = false; $('j-id').focus();
  }
  $('j-check').addEventListener('click', check);
  $('j-code').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); check(); } });

  let busy = false;
  $('j-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!code) return check();
    const id = $('j-id').value.trim().toLowerCase(), pw = $('j-pw').value, pw2 = $('j-pw2').value;
    const idErr = /^[a-z0-9]{4,20}$/.test(id) ? '' : '아이디는 영문 소문자와 숫자 4–20자로 만들어 주세요.';
    const pwErr = pw.length < 8 ? '비밀번호는 8자 이상이어야 해요.' : pw !== pw2 ? '비밀번호 확인이 다릅니다.' : '';
    show('j-id-err', idErr); show('j-pw-err', pwErr); show('j-err', '');
    if (idErr || pwErr || busy) return;
    busy = true; $('j-label').textContent = '만드는 중…';
    const { data, error } = await sb.auth.signUp({ email: Auth.email(id), password: pw, options: { data: { invite_code: code, login_id: id } } });
    busy = false; $('j-label').textContent = '가입하기';
    if (error) {
      const m = error.message || '';
      return show('j-err', /already|registered|exists/i.test(m) ? '이미 쓰이는 아이디예요. 다른 아이디를 골라 주세요.'
        : /database|saving/i.test(m) ? '가입 코드가 이미 쓰였거나 만료됐어요. 선생님께 확인해 주세요.'
        : /password/i.test(m) ? '비밀번호가 너무 쉬워요. 다른 비밀번호로 해 주세요.' : '가입하지 못했어요. 잠시 후 다시 시도해 주세요.');
    }
    if (!data.session) return show('j-err', '가입은 됐지만 바로 로그인하지 못했어요. 로그인 버튼으로 다시 로그인해 주세요.');
    await Auth.load();
    location.href = 'videos.html';
  });
})();
