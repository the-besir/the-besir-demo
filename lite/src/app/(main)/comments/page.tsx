import { InboxView } from '@/components/inbox-view';

/** 댓글함: 인스타그램 · 스레드 게시물 댓글 (답 안 한 것 먼저) */
export default function CommentsPage() {
  return <InboxView kind="comment" />;
}
