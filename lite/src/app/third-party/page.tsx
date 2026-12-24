import Link from 'next/link';
import { Article, Fill, LegalPage, Ol, Table } from '@/components/legal';
import { COMPANY, EFFECTIVE, SERVICE } from '@/lib/legal';

export const metadata = { title: `개인정보 제3자 제공 동의 · ${SERVICE}` };

export default function ThirdPartyPage() {
  return (
    <LegalPage
      title="개인정보 제3자 제공 동의"
      path="/third-party"
      intro={
        <p>
          <Fill v={COMPANY.name} label="상호" />(이하 &lsquo;회사&rsquo;)는 회원이 외부 계정을 연결하고 요청한 일을 처리하기 위해 아래와 같이 개인정보를 제3자에게 제공합니다. 이 제공은 외부 계정을 연결해 리뷰 · 댓글에 답하고 게시물을 올리는 서비스의 핵심 기능에 꼭 필요하므로, 카카오 · 네이버 간편가입 때 필수 항목으로 동의를 받습니다. 회원은 동의를 거부할 수 있으나, 이 경우 가입할 수 없습니다.
        </p>
      }
    >
      <Article n={1} title="제공 내용">
        <Table
          head={['제공받는 자', '제공 목적', '제공 항목', '보유 · 이용 기간']}
          rows={[
            [
              '네이버㈜',
              '회원의 네이버 스마트플레이스 로그인, 매장 목록 · 리뷰 · 통계 조회, 회원이 요청하거나 자동 답글로 정한 리뷰 답글 등록',
              '네이버 아이디 · 비밀번호, 로그인 상태(세션), 답글 내용, 매장 정보(플레이스 번호)',
              '제공받는 자의 개인정보 처리방침에 따름 (회사는 회원이 연결을 끊거나 탈퇴하면 즉시 제공을 멈추고 보관 정보를 파기)',
            ],
            [
              'Meta Platforms, Inc. (인스타그램 · 스레드)',
              '회원 계정 연결 확인, 회원이 요청한 게시물 게시 · 예약 게시, 댓글 조회와 답글 등록, 게시물 통계 조회',
              '연결 권한(토큰), 계정 식별값, 게시할 사진 · 영상 · 글, 답글 내용',
              '제공받는 자의 개인정보 처리방침에 따름 (회사는 회원이 연결을 끊거나 탈퇴하면 즉시 제공을 멈추고 보관 정보를 파기)',
            ],
          ]}
        />
        <p className="text-label text-ink-2">Meta Platforms, Inc. 는 미국 회사로, 위 제공은 국외로 이전됩니다. 이전 국가: 미국 · 이전 방법: 서비스 이용 시 암호화된 통신망으로 전송.</p>
      </Article>

      <Article n={2} title="동의를 거부할 권리">
        <Ol>
          <li>회원은 위 제공에 동의하지 않을 수 있으나, 서비스의 핵심 기능에 필요한 동의이므로 거부하면 가입할 수 없습니다.</li>
          <li>가입한 뒤에는 네이버 · 인스타그램 · 스레드 중 연결하지 않은 플랫폼에는 정보를 제공하지 않습니다.</li>
          <li>동의한 뒤에도 설정 &gt; 연결에서 연결을 끊어 언제든 동의를 철회할 수 있습니다. 철회하면 그때부터 제공을 멈춥니다.</li>
        </Ol>
      </Article>

      <Article n={3} title="그 밖의 사항">
        <p>
          회사가 서비스 운영을 위해 맡기는 처리(결제, 서버, AI 등)는 제3자 제공이 아닌 처리 위탁으로,{' '}
          <Link href="/privacy" className="font-semibold text-brand-mark underline">
            개인정보 처리방침
          </Link>
          에 적습니다. 이 동의는 {EFFECTIVE}부터 적용합니다.
        </p>
      </Article>
    </LegalPage>
  );
}
