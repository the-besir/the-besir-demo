import { InboxView } from '@/components/inbox-view';

/** 리뷰함: 네이버 방문자 리뷰 (답 안 한 것 먼저) */
export default function ReviewsPage() {
  return <InboxView kind="review" />;
}
