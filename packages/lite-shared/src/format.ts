/** 화면 공용 표시 함수 */

export function ago(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return '-';
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return '방금';
  const m = Math.round(s / 60);
  if (m < 60) return `${m}분 전`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}시간 전`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d}일 전`;
  if (d < 31) return `${Math.round(d / 7)}주 전`;
  return new Date(iso).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' });
}

export function num(n: number | null | undefined): string {
  if (n == null) return '-';
  return n.toLocaleString('ko-KR');
}

/** 원 → '1,284만원'. 만 원이 안 되면 '9,800원' */
export function man(n: number | null | undefined): string {
  if (n == null) return '-';
  return Math.abs(n) < 10_000 ? `${num(Math.round(n))}원` : `${num(Math.round(n / 10_000))}만원`;
}

export function signed(n: number | null | undefined, digits = 0): string {
  if (n == null) return '';
  const v = digits ? n.toFixed(digits) : Math.round(n).toLocaleString('ko-KR');
  return n > 0 ? `+${v}` : `${v}`;
}

export function maskId(id: string): string {
  if (id.startsWith('@')) return id;
  return id.length <= 2 ? id[0] + '*' : id.slice(0, 2) + '*'.repeat(Math.min(4, id.length - 2));
}

/** 받침에 맞는 조사: josa('스레드', '을/를') → '스레드를' */
export function josa(word: string, pair: '을/를' | '이/가' | '은/는' | '과/와' | '으로/로'): string {
  const last = word.trim().charCodeAt(word.trim().length - 1);
  const [withBatchim, without] = pair.split('/');
  if (last < 0xac00 || last > 0xd7a3) return word + without; // 한글이 아니면 받침 없음으로
  const jong = (last - 0xac00) % 28;
  // '으로/로': 받침 ㄹ(8)도 '로'
  const useWith = pair === '으로/로' ? jong !== 0 && jong !== 8 : jong !== 0;
  return word + (useWith ? withBatchim : without);
}
