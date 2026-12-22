import Link from 'next/link';
import { ENTRIES, type Entry } from '../lib';

/**
 * 더비서 데모 안내 화면. 사이트 전체는 더비서 브랜드이고,
 * 들어가는 세 화면(본사 웹 · 본사 앱 · 점주 웹앱)은 고객 브랜드 안성깍두기 버전이다.
 */
export default function Home() {
  return (
    <main className="nav-page">
      <header className="nav-head">
        <span className="nav-word">더비서</span>
        <span className="nav-chip">DEMO</span>
        <span className="nav-tag">프랜차이즈 브랜드의 24시간 AI 비서</span>
      </header>

      <section className="nav-hero">
        <h1>어떤 화면으로 들어갈까요?</h1>
        <p>
          프랜차이즈 본사를 위한 AI 비서, 더비서의 데모예요. 위 세 화면은 고객 브랜드 안성깍두기에 맞춘 실제 화면, 아래 두 화면은 개인 매장 사장님용 더비서 라이트이고, 매장 · 매출 · 리뷰 같은 데이터는 모두 지어낸 값이에요.
        </p>
      </section>

      <div className="nav-brand">
        <img src="/logo-w.png" alt="안성깍두기" />
        <span>
          <b>안성깍두기</b> · 쭈꾸미 프랜차이즈 · 직영 2 · 가맹 15 · 오픈 준비 2
        </span>
      </div>

      <section className="nav-grid">
        {ENTRIES.filter((e) => e.product === 'erp').map((e) => (
          <Card key={e.key} e={e} />
        ))}
      </section>

      <div className="nav-brand nav-lite">
        <span className="nav-lite-mark">LITE</span>
        <span>
          <b>더비서 라이트</b> · 개인 매장 사장님용 · 네이버 리뷰 · 인스타 · 스레드 답글과 게시글을 AI 가
        </span>
      </div>

      <section className="nav-grid two">
        {ENTRIES.filter((e) => e.product === 'lite').map((e) => (
          <Card key={e.key} e={e} />
        ))}
      </section>

      <footer className="nav-foot">
        저장 · 수정 버튼은 눌러도 데모 서버를 다시 켜면 처음으로 돌아가요 · 이름 · 전화번호 · 사업자번호는 모두 가상
      </footer>
    </main>
  );
}

function Card({ e }: { e: Entry }) {
  return (
    <Link href={e.href} className={`nav-card k-${e.key}`}>
      <div className="nav-art">{e.pc ? <WebArt /> : <PhoneArt owner={e.key === 'owner'} />}</div>
      <div className="nav-body">
        <div className="nav-who">{e.who}</div>
        <h2>{e.title}</h2>
        <p>{e.desc}</p>
        <ul>
          {e.points.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
        <span className="nav-go">
          들어가기 <span aria-hidden>→</span>
        </span>
      </div>
    </Link>
  );
}

/** PC 화면 그림 (사이드 메뉴 + 카드) */
function WebArt() {
  return (
    <div className="art-web">
      <div className="aw-bar">
        <i />
        <i />
        <i />
      </div>
      <div className="aw-body">
        <div className="aw-side">
          <b />
          <s />
          <s />
          <s />
          <s />
          <s />
        </div>
        <div className="aw-main">
          <div className="aw-kpi">
            <span className="hot" />
            <span />
            <span />
          </div>
          <div className="aw-chart">
            {[38, 52, 44, 61, 57, 70, 64, 82, 75, 90].map((h, i) => (
              <em key={i} style={{ height: `${h}%` }} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** 휴대폰 화면 그림 (카드 + 아래 탭) */
function PhoneArt({ owner }: { owner: boolean }) {
  return (
    <div className="art-phone">
      <div className="ap-island" />
      <div className="ap-screen">
        {owner ? (
          <>
            <div className="ap-banner" />
            <div className="ap-row">
              <span />
              <b>+</b>
            </div>
            <div className="ap-row">
              <span />
              <b>+</b>
            </div>
            <div className="ap-row">
              <span />
              <b>+</b>
            </div>
            <div className="ap-btn" />
          </>
        ) : (
          <>
            <div className="ap-big" />
            <div className="ap-two">
              <span />
              <span />
            </div>
            <div className="ap-list">
              <s />
              <s />
              <s />
            </div>
          </>
        )}
        <div className="ap-tab">
          <i className="on" />
          <i />
          <i />
          <i />
          <i />
        </div>
      </div>
    </div>
  );
}
