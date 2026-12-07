// 수강 신청 페이지 전용
{
class Component extends DCLogic {
  constructor(props) {
    super(props);
    this.state = { name: '', phone: '', fgrade: 'g2', form: 'idle', nameErr: false, phoneErr: '' };
  }
  renderVals() {
    const s = this.state;
    const LABEL = { g1: '고1', g2: '고2', g3: '고3' };
    const keys = ['g1', 'g2', 'g3'];
    const pill = (on) => 'flex: 1; min-height: 48px; border-radius: var(--r); font: inherit; font-size: 16px; cursor: pointer; ' + (on ? 'background: var(--bg); color: var(--ink); font-weight: 600; border: 1px solid var(--bg)' : 'background: transparent; color: var(--line-4); border: 1px solid var(--ink-5)');
    const formGrades = keys.map((k) => ({ label: LABEL[k], on: s.fgrade === k ? 'true' : 'false', style: pill(s.fgrade === k), pick: () => this.setState({ fgrade: k }) }));
    const field = (err) => 'min-height: 48px; box-sizing: border-box; padding: 0 16px; border-radius: var(--r); background: var(--ink); color: var(--bg); font-size: 16px; border: 1px solid ' + (err ? 'var(--warn-light)' : 'var(--ink-5)');

    const submit = () => {
      if (this.state.form !== 'idle') return;
      const nm = (this.state.name || '').trim();
      const d = (this.state.phone || '').replace(/\D/g, '');
      const phoneErr = d.length === 0 ? '연락처를 입력해 주세요.' : d.length < 10 ? '번호가 짧아요. 010으로 시작하는 11자리인지 확인해 주세요.' : '';
      if (!nm || phoneErr) { this.setState({ nameErr: !nm, phoneErr }); return; }
      this.setState({ form: 'sending', nameErr: false, phoneErr: '' });
      setTimeout(() => this.setState({ form: 'done' }), 1200);
    };
    const sending = s.form === 'sending';
    const nm = (s.name || '').trim();

    return {
      
      
      
      done: s.form === 'done', open: s.form !== 'done',
      name: s.name, phone: s.phone, formGrades,
      onName: (e) => this.setState({ name: e.target.value, nameErr: false }),
      onPhone: (e) => { const d = e.target.value.replace(/\D/g, '').slice(0, 11); const f = d.length < 4 ? d : d.length < 8 ? d.slice(0, 3) + '-' + d.slice(3) : d.slice(0, 3) + '-' + d.slice(3, 7) + '-' + d.slice(7); this.setState({ phone: f, phoneErr: '' }); },
      nameErr: s.nameErr, nameStyle: field(s.nameErr),
      phoneErr: !!s.phoneErr, phoneErrText: s.phoneErr, phoneStyle: field(!!s.phoneErr),
      submit, sending, submitLabel: sending ? '신청하는 중…' : '특강 신청하기',
      doneTitle: (nm || '학생') + ' 학생 신청이 접수됐어요',
      doneBody: LABEL[s.fgrade] + ' 반으로 접수했습니다. 선생님이 확인한 뒤 ' + (s.phone || '') + ' 번호로 상담 일정을 보내드려요.',
      reset: () => this.setState({ form: 'idle', name: '', phone: '' })
    };
  }
}
window.Component = Component;
}
