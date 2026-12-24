/**
 * 배포용 한 사이트 만들기 (Vercel 프로젝트 하나: the-besir-demo).
 * 세 앱을 정적 파일로 만든 뒤 home/out 아래에 합친다.
 *   home/out/          더비서 안내 화면 · /web · /app/hq · /app/owner
 *   home/out/hq/       본사 콘솔 (admin/out)
 *   home/out/owner/    점주 포털 (portal/out)
 *   home/out/lite/     더비서 라이트 사장님 앱 (lite/out, API 는 lite/src/lib/demo.ts)
 *   home/out/lk/       엘케이빌더 콘솔 (lk/out, API 는 packages/lk-web/src/demo.ts)
 * /api/* 는 브라우저 안에서 가짜 데이터로 답하므로(packages/web/src/demo-fetch.ts) 서버가 필요 없다.
 */
import { execSync } from 'node:child_process';
import { cpSync, existsSync, rmSync } from 'node:fs';

const run = (cmd) => execSync(cmd, { stdio: 'inherit', env: { ...process.env, DEMO_EXPORT: '1' } });

for (const d of ['home/out', 'admin/out', 'portal/out', 'lite/out', 'lk/out']) rmSync(d, { recursive: true, force: true });
// 캐시를 쓰면 out/ 이 다시 생기지 않으니 늘 새로 만든다
run('pnpm turbo run build --force --filter=home --filter=admin --filter=portal --filter=lite --filter=lk');

for (const [from, to] of [
  ['admin/out', 'home/out/hq'],
  ['portal/out', 'home/out/owner'],
  ['lite/out', 'home/out/lite'],
  ['lk/out', 'home/out/lk'],
]) {
  if (!existsSync(from)) throw new Error(`${from} 이 없어요 (정적 빌드 실패)`);
  cpSync(from, to, { recursive: true });
}
console.log('\n✓ 한 사이트로 합침: home/out (hq · owner 포함)');
