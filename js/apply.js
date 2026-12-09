// 수강 신청: 학년 선택, 연락처 자동 하이픈, 입력 확인 → 서버에 저장(선생님 화면에서 확인) → 접수 완료 화면.
(function () {
  const $ = (id) => document.getElementById(id);
  let g = 'g2';
  const drawG = () => { $('a-grade').innerHTML = GRADES.map(([k, t]) => `<button type="button" role="radio" aria-checked="${k === g}" aria-selected="${k === g}" data-k="${k}">${t}</button>`).join(''); };
  $('a-grade').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { g = b.dataset.k; drawG(); } });
  drawG();
  const phone = $('a-phone');
  phone.addEventListener('input', () => {
    const d = phone.value.replace(/\D/g, '').slice(0, 11);
    phone.value = d.length < 4 ? d : d.length < 8 ? d.slice(0, 3) + '-' + d.slice(3) : d.slice(0, 3) + '-' + d.slice(3, 7) + '-' + d.slice(7);
  });
  const form = $('apply-form');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const nm = $('a-name').value.trim(), d = phone.value.replace(/\D/g, '');
    const pErr = d.length === 0 ? '연락처를 입력해 주세요.' : d.length < 10 ? '번호가 짧아요. 010으로 시작하는 11자리인지 확인해 주세요.' : '';
    $('a-name').classList.toggle('err', !nm); $('a-name-err').hidden = !!nm;
    phone.classList.toggle('err', !!pErr); $('a-phone-err').textContent = pErr; $('a-phone-err').hidden = !pErr;
    const ok = $('a-ok').checked; $('a-ok-err').hidden = ok;
    if (!nm || pErr || !ok) return;
    $('a-label').textContent = '보내는 중…'; $('a-send').disabled = true;
    const send = window.sb ? sb.from('applications').insert({ student_name: nm.slice(0, 30), grade: g, phone: phone.value }) : Promise.resolve({ error: new Error('offline') });
    send.then(({ error }) => {
      if (error) {
        $('a-label').textContent = '특강 신청하기'; $('a-send').disabled = false;
        $('a-phone-err').textContent = '신청을 보내지 못했어요. 잠시 후 다시 시도하거나 ' + SITE.contact + '로 전화 주세요.'; $('a-phone-err').hidden = false;
        return;
      }
      const label = (GRADES.find((x) => x[0] === g) || [])[1];
      $('a-done-t').textContent = nm + ' 학생 신청이 접수됐어요';
      $('a-done-b').textContent = label + ' 반으로 접수했습니다. 선생님이 확인한 뒤 ' + phone.value + ' 번호로 상담 일정을 보내드려요.';
      form.style.display = 'none'; $('a-done').classList.add('open');
      $('a-label').textContent = '특강 신청하기'; $('a-send').disabled = false;
    });
  });
  $('a-again').addEventListener('click', () => { form.reset(); form.style.display = ''; $('a-done').classList.remove('open'); $('a-name').focus(); });
})();
