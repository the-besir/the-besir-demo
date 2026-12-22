import { PLANS, TRIAL_DAYS, won } from '@lite/shared';
import { Article, Fill, LegalPage, Ol, Table } from '@/components/legal';
import { COMPANY, EFFECTIVE, SERVICE } from '@/lib/legal';

export const metadata = { title: `환불 정책 · ${SERVICE}` };

export default function RefundPage() {
  const ex = PLANS.pro;
  const used = 3;
  const refund = ex.yearly - ex.monthly * used;
  return (
    <LegalPage
      title="환불 정책"
      path="/refund"
      intro={<p>{SERVICE} 유료 요금제의 해지, 청약철회, 환불 기준입니다. 「전자상거래 등에서의 소비자보호에 관한 법률」 등 관련 법령이 이 정책보다 회원에게 유리하면 법령을 따릅니다.</p>}
    >
      <Article n={1} title="무료 체험">
        <p>처음 가입하면 {TRIAL_DAYS}일 동안 {PLANS.pro.name} 요금제를 무료로 씁니다. 체험에는 결제가 없고, 체험이 끝나도 자동으로 결제되지 않으므로 환불할 금액이 없습니다.</p>
      </Article>

      <Article n={2} title="구독 해지">
        <Ol>
          <li>설정 &gt; 요금제에서 언제든 해지할 수 있습니다. 해지하면 다음 결제가 되지 않습니다.</li>
          <li>해지해도 이미 결제한 기간이 끝날 때까지 유료 기능을 그대로 쓸 수 있고, 그 뒤 무료 요금제로 바뀝니다. 데이터는 지우지 않습니다.</li>
          <li>기간이 끝나기 전에는 해지를 취소하고 구독을 이어 갈 수 있습니다.</li>
        </Ol>
      </Article>

      <Article n={3} title="결제 후 7일 이내 (청약철회)">
        <Ol>
          <li>결제한 날부터 7일 이내에 유료 기능을 쓰지 않았다면 전액 환불합니다.</li>
          <li>&lsquo;유료 기능을 쓴 것&rsquo;은 결제 뒤 유료 요금제에서만 되는 기능(AI 답글 무료 한도 초과 사용, 자동 답글 등록, 게시물 게시 · 예약, 추가 매장 연결 등)을 한 번이라도 쓴 경우를 말합니다.</li>
          <li>유료 기능을 썼다면 아래 제4조에 따릅니다.</li>
        </Ol>
      </Article>

      <Article n={4} title="이용 중 환불">
        <Table
          head={['구분', '환불 기준']}
          rows={[
            ['월간 요금제', '이미 시작한 달은 환불하지 않으며, 해지하면 그 달 말일(결제 주기 끝)까지 씁니다.'],
            ['연간 요금제', '결제 금액에서 이미 쓴 달 수 × 월간 정가를 뺀 금액을 환불합니다. 쓴 날이 한 달이 안 되면 한 달로 셉니다. 뺀 금액이 0원 이하면 환불액은 없습니다.'],
            ['요금제 올리기 차액', '올린 요금제의 남은 기간에 대한 차액은 원래 요금제와 같은 기준으로 계산합니다.'],
            ['매장 추가 요금', '해당 결제 주기의 요금제 기준을 따릅니다.'],
          ]}
        />
        <p className="rounded-xl bg-muted px-4 py-3 text-[14px]">
          예시: {ex.name} 연간 {won(ex.yearly)}을 결제하고 {used}개월 쓴 뒤 환불하면 {won(ex.yearly)} − ({won(ex.monthly)} × {used}개월) = <b>{won(refund)}</b>을 환불합니다.
        </p>
      </Article>

      <Article n={5} title="회사 잘못으로 쓰지 못한 경우">
        <Ol>
          <li>회사 잘못으로 유료 서비스를 연속 24시간 넘게 쓰지 못하면, 쓰지 못한 기간만큼 이용 기간을 늘리거나 그 기간 요금을 일할 계산하여 환불합니다. 회원이 고를 수 있습니다.</li>
          <li>회사가 알린 서비스 내용과 실제 서비스가 크게 다른 경우, 그 사실을 안 날부터 30일(서비스를 받은 날부터 3개월) 이내에 전액 환불을 요청할 수 있습니다.</li>
          <li>네이버 · 인스타그램 · 스레드 등 외부 플랫폼의 정책 변경 · 장애 · 차단으로 일부 기능을 쓰지 못한 경우에는 회사가 복구에 노력하며, 7일 넘게 복구하지 못하면 제1항에 준하여 처리합니다.</li>
        </Ol>
      </Article>

      <Article n={6} title="결제 실패">
        <p>정기결제가 실패하면 1일, 3일, 5일 뒤 다시 결제를 시도합니다. 모두 실패하면 추가 청구 없이 무료 요금제로 바뀌며, 실패한 결제에 대해서는 돈이 빠져나가지 않습니다.</p>
      </Article>

      <Article n={7} title="환불 요청과 처리">
        <Ol>
          <li>
            환불은 고객센터(<Fill v={COMPANY.email} label="이메일" /> · <Fill v={COMPANY.phone} label="전화" />)로 가입한 계정과 결제 일시를 알려 요청합니다.
          </li>
          <li>회사는 요청을 받은 날부터 3영업일 이내에 환불 여부와 금액을 알리고, 결제 수단(카드 결제 취소 등)으로 돌려드립니다. 카드사 사정에 따라 실제 반영까지 3~7영업일이 더 걸릴 수 있습니다.</li>
          <li>환불이 끝나면 해당 결제 기간의 유료 이용은 바로 끝나고 무료 요금제로 바뀝니다.</li>
          <li>회원의 약관 위반으로 이용계약이 해지된 경우에도 이 정책에 따라 환불하되, 회사에 끼친 손해가 있으면 빼고 환불할 수 있습니다.</li>
        </Ol>
      </Article>

      <Article title="부칙">
        <p>이 정책은 {EFFECTIVE}부터 시행합니다.</p>
      </Article>
    </LegalPage>
  );
}
