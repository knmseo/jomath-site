// Supabase Edge Function "wrongnote": 수강생이 보낸 틀린 문제 번호 → 그 문제만 잘라 모은 오답노트 PDF → 선생님 이메일.
// - 교재 PDF(저장소 books)에서 선생님이 정해 둔 문제 위치만 잘라, 교재와 같은 쪽 크기·같은 크기로 단을 나눠 배치합니다.
//   잘라 붙인 부분은 그림이 아니라 원본 그대로(벡터)라 인쇄해도 선명합니다.
// - 만든 PDF는 저장소 notes에 남기고(선생님 화면 > 오답노트에서 다시 받기), 선생님 이메일로 첨부해 보냅니다.
// 필요한 Secrets: RESEND_API_KEY, NOTE_FROM (예: 조경래 수학 <note@jomath.kr>, Resend에서 인증한 도메인)
//   선택: NOTE_TO (받을 주소, 쉼표로 여러 개. 비우면 선생님 계정 이메일로)
// 함수 설정에서 "Verify JWT"는 끕니다 (로그인 토큰을 이 코드가 직접 확인합니다).
import { PDFDocument, StandardFonts, rgb } from 'npm:pdf-lib@1.17.1';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { encodeBase64 } from 'jsr:@std/encoding@1/base64';

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const MAX_PER_NOTE = 80, MAX_PER_DAY = 20;

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

type Prob = { n: string; p: number; x: number; y: number; w: number; h: number };

// "3, 7 12-15" → ['3','7','12','13','14','15'] (교재에 "1-03" 같은 번호가 있으면 범위로 풀지 않고 그대로)
export function parseNums(input: string, labels: Set<string>): string[] {
  const out: string[] = [];
  for (const raw of String(input).split(/[\s,，、·]+/)) {
    const t = raw.trim().replace(/번$/, '');
    if (!t) continue;
    const m = /^(\d{1,4})\s*[-~]\s*(\d{1,4})$/.exec(t);
    if (m && !labels.has(t) && +m[2] >= +m[1] && +m[2] - +m[1] < 200) {
      const w = m[1].length === m[2].length ? m[1].length : 0;
      for (let i = +m[1]; i <= +m[2]; i++) out.push(w ? String(i).padStart(w, '0') : String(i));
    } else out.push(t);
  }
  return [...new Set(out)];
}

// 번호 맞추기: "7"과 "07"·"007"은 같은 문제로 봅니다
const norm = (s: string) => /^\d+$/.test(s) ? String(+s) : s.toLowerCase();

export async function buildNote(bookBytes: Uint8Array, picks: Prob[]): Promise<Uint8Array> {
  const src = await PDFDocument.load(bookBytes, { ignoreEncryption: true, updateMetadata: false });
  const out = await PDFDocument.create();
  const pages = src.getPages();
  const first = pages[picks[0].p] || pages[0];
  const { width: PW, height: PH } = first.getSize();
  const box0 = first.getMediaBox();

  // 교재와 같은 여백·단 수: 문제 상자의 가장 왼쪽 위치를 여백으로, 가장 넓은 상자로 단 수를 정합니다
  const M = Math.min(72, Math.max(24, Math.min(...picks.map((q) => q.x - box0.x))));
  const GAP = 18, VGAP = 16, top = PH - M, bottom = M + 14;
  const usable = PW - 2 * M;
  const maxW = Math.max(...picks.map((q) => q.w));
  const cols = Math.max(1, Math.min(3, Math.floor((usable + GAP) / (maxW + GAP))));
  const colW = (usable - GAP * (cols - 1)) / cols;

  const embedded = await Promise.all(picks.map((q) => out.embedPage(pages[q.p], { left: q.x, bottom: q.y, right: q.x + q.w, top: q.y + q.h })));
  let page = out.addPage([PW, PH]), col = 0, y = top;
  const font = await out.embedFont(StandardFonts.Helvetica);
  picks.forEach((q, i) => {
    let s = Math.min(1, colW / q.w);
    if (q.h * s > top - bottom) s = (top - bottom) / q.h; // 한 쪽보다 긴 문제는 줄여서
    const w = q.w * s, h = q.h * s;
    if (y - h < bottom && y < top) { // 이 단에 안 들어가면 다음 단, 다음 쪽
      col++; y = top;
      if (col >= cols) { page = out.addPage([PW, PH]); col = 0; }
    }
    const x = M + col * (colW + GAP);
    page.drawPage(embedded[i], { x, y: y - h, width: w, height: h });
    y -= h + VGAP;
  });
  const n = out.getPageCount();
  out.getPages().forEach((pg, i) => {
    if (cols > 1) for (let c = 1; c < cols; c++) { const lx = M + c * (colW + GAP) - GAP / 2; pg.drawLine({ start: { x: lx, y: top }, end: { x: lx, y: bottom }, thickness: 0.4, color: rgb(0.75, 0.75, 0.75) }); }
    const t = `${i + 1} / ${n}`;
    pg.drawText(t, { x: PW / 2 - font.widthOfTextAtSize(t, 8) / 2, y: M / 2, size: 8, font, color: rgb(0.45, 0.45, 0.45) });
  });
  return await out.save();
}

const ymd = (d: Date) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
const escHtml = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

async function teacherEmails(academy: string): Promise<string[]> {
  const fixed = (Deno.env.get('NOTE_TO') || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (fixed.length) return fixed;
  const { data } = await sb.from('profiles').select('id').eq('academy_id', academy).eq('role', 'teacher');
  const out: string[] = [];
  for (const p of data || []) { const { data: u } = await sb.auth.admin.getUserById(p.id); if (u?.user?.email) out.push(u.user.email); }
  return out;
}

async function sendMail(to: string[], subject: string, html: string, filename: string, pdf: Uint8Array) {
  const key = Deno.env.get('RESEND_API_KEY'), from = Deno.env.get('NOTE_FROM');
  if (!key || !from || !to.length) return false;
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to, subject, html, attachments: [{ filename, content: encodeBase64(pdf) }] }),
  });
  if (!r.ok) console.error('resend', r.status, await r.text());
  return r.ok;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: { user } } = await sb.auth.getUser(token);
    if (!user) return json({ error: 'unauthorized' }, 401);
    const { data: me } = await sb.from('profiles').select('role, academy_id, name, cls').eq('id', user.id).single();
    if (!me || !['student', 'teacher'].includes(me.role)) return json({ error: 'forbidden' }, 403);
    const isTeacher = me.role === 'teacher';

    const { book_id, nums } = await req.json();
    const { data: book } = await sb.from('books').select('*').eq('id', book_id).eq('academy_id', me.academy_id).maybeSingle();
    if (!book || (!isTeacher && (!book.active || ((book.classes || []).length && !book.classes.includes(me.cls))))) return json({ error: 'no_book' }, 404);
    const probs: Prob[] = book.problems || [];
    const labels = new Set(probs.map((q) => q.n));
    const want = parseNums(Array.isArray(nums) ? nums.join(',') : String(nums || ''), labels);
    if (!want.length) return json({ error: 'empty' }, 400);
    if (want.length > MAX_PER_NOTE) return json({ error: 'too_many', max: MAX_PER_NOTE }, 400);
    const byNorm = new Map(probs.map((q, i) => [norm(q.n), i]));
    const missing = want.filter((n) => !byNorm.has(norm(n)));
    if (missing.length) return json({ error: 'unknown', missing }, 400);

    if (!isTeacher) {
      const since = new Date(Date.now() - 864e5).toISOString();
      const { count } = await sb.from('wrong_notes').select('id', { count: 'exact', head: true }).eq('student_id', user.id).gte('created_at', since);
      if ((count || 0) >= MAX_PER_DAY) return json({ error: 'daily_limit', max: MAX_PER_DAY }, 429);
    }

    // 교재 순서대로 (같은 문제는 한 번만)
    const idx = [...new Set(want.map((n) => byNorm.get(norm(n))!))].sort((a, b) => a - b);
    const picks = idx.map((i) => probs[i]);
    const { data: file, error: dlErr } = await sb.storage.from('books').download(book.file_path);
    if (dlErr || !file) return json({ error: 'book_file' }, 500);
    const pdf = await buildNote(new Uint8Array(await file.arrayBuffer()), picks);

    const who = isTeacher ? '미리보기' : me.name;
    const { data: row, error: insErr } = await sb.from('wrong_notes').insert({
      academy_id: me.academy_id, student_id: user.id, student_name: who, cls: me.cls || '',
      book_id: book.id, book_title: book.title, nums: picks.map((q) => q.n),
    }).select().single();
    if (insErr) return json({ error: 'save' }, 500);
    const path = `${me.academy_id}/${row.id}.pdf`;
    await sb.storage.from('notes').upload(path, pdf, { contentType: 'application/pdf', upsert: true });

    const filename = `오답노트_${who}_${book.title}_${ymd(new Date(Date.now() + 9 * 3600e3))}.pdf`.replace(/[\\/:*?"<>|]/g, '');
    let emailed = false;
    if (!isTeacher) {
      const list = picks.map((q) => q.n).join(', ');
      emailed = await sendMail(await teacherEmails(me.academy_id),
        `[오답노트] ${me.name} (${me.cls || '반 없음'}) · ${book.title} · ${picks.length}문제`,
        `<p><b>${escHtml(me.name)}</b> 학생${me.cls ? ` (${escHtml(me.cls)})` : ''}이 오답노트를 보냈어요.</p><p>교재: ${escHtml(book.title)}<br>문제 ${picks.length}개: ${escHtml(list)}</p><p>첨부한 PDF를 확인해 주세요. 선생님 화면 &gt; 오답노트에서도 다시 받을 수 있어요.</p>`,
        filename, pdf);
    }
    await sb.from('wrong_notes').update({ file_path: path, emailed }).eq('id', row.id);
    const { data: signed } = isTeacher ? await sb.storage.from('notes').createSignedUrl(path, 600, { download: filename }) : { data: null };
    return json({ ok: true, id: row.id, count: picks.length, nums: picks.map((q) => q.n), emailed, url: signed?.signedUrl || null });
  } catch (e) {
    console.error(e);
    return json({ error: 'server' }, 500);
  }
});
