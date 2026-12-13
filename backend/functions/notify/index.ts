// Supabase Edge Function "notify": 새 수강 신청 → 그 학원 선생님 기기로 웹 푸시.
// 1) DB 트리거(backend/004_push.sql)가 x-webhook-secret 헤더와 함께 새 신청을 보냅니다.
// 2) 선생님 화면의 "테스트 알림"은 로그인한 선생님 토큰으로 호출합니다 (그 선생님 기기에만).
// 필요한 Secrets: VAPID_PUBLIC, VAPID_PRIVATE, VAPID_SUBJECT(mailto:…), WEBHOOK_SECRET
// 함수 설정에서 "Verify JWT"는 끕니다 (위 두 경우를 이 코드가 직접 확인합니다).
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2';

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT')!, Deno.env.get('VAPID_PUBLIC')!, Deno.env.get('VAPID_PRIVATE')!);

const GRADE: Record<string, string> = { g1: '고1', g2: '고2', g3: '고3' };
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  let academy = '', onlyUser: string | null = null, payload: Record<string, string>;

  const secret = Deno.env.get('WEBHOOK_SECRET');
  if (secret && req.headers.get('x-webhook-secret') === secret) {
    const { record: r } = await req.json();
    if (!r) return json({ skip: true });
    academy = r.academy_id;
    payload = { title: '새 수강 신청', body: `${r.student_name} 학생 · ${GRADE[r.grade] || ''}`, url: '/teacher.html', tag: 'apply-' + r.id };
  } else {
    const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: { user } } = await sb.auth.getUser(token);
    if (!user) return json({ error: 'unauthorized' }, 401);
    const { data: p } = await sb.from('profiles').select('role, academy_id').eq('id', user.id).single();
    if (!p || p.role !== 'teacher') return json({ error: 'forbidden' }, 403);
    academy = p.academy_id; onlyUser = user.id;
    payload = { title: '알림 테스트', body: '새 수강 신청이 오면 이렇게 알려 드립니다.', url: '/teacher.html' };
  }

  let q = sb.from('push_subs').select('id, endpoint, p256dh, auth').eq('academy_id', academy);
  if (onlyUser) q = q.eq('user_id', onlyUser);
  const { data: subs, error } = await q;
  if (error) return json({ error: error.message }, 500);

  let sent = 0;
  await Promise.all((subs || []).map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 86400, urgency: 'high' });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await sb.from('push_subs').delete().eq('id', s.id); // 끊긴 기기 정리
    }
  }));
  return json({ sent });
});
