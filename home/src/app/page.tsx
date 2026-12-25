import Link from 'next/link';
import { ENTRIES, type Entry } from '../lib';

/**
 * 더비서 데모 안내 화면. 사이트 전체는 더비서 브랜드이고,
 * 들어가는 화면은 고객 브랜드 안성깍두기 셋, 더비서 라이트 셋, 고객 브랜드 엘케이빌더 둘이다.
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
          고객 브랜드 안성깍두기 · 엘케이빌더에 맞춘 실제 화면과 개인 매장용 더비서 라이트를 볼 수 있어요. 매장 · 매출 · 현장 같은 데이터는 모두 지어낸 값이에요.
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
          <b>더비서 라이트</b> · 개인 매장 사장님용 · 네이버 · 배달앱 리뷰와 인스타 · 스레드 답글, 게시글을 더비서가
        </span>
      </div>

      <section className="nav-grid">
        {ENTRIES.filter((e) => e.product === 'lite').map((e) => (
          <Card key={e.key} e={e} />
        ))}
      </section>

      <div className="nav-brand nav-lk">
        <img src="/logo-lk.png" alt="" />
        <span>
          <b>엘케이빌더</b> · 인테리어 회사 · 계정 없이 로그인만 누르면 들어가요
        </span>
      </div>

      <section className="nav-grid two">
        {ENTRIES.filter((e) => e.product === 'lk').map((e) => (
          <Card key={e.key} e={e} />
        ))}
      </section>

      <footer className="nav-foot">
        저장 · 수정해도 이 브라우저에서만 바뀌어요 · 엘케이빌더는 2026년 12월 25일 화면으로 맞춰 뒀어요 · 이름 · 전화번호 · 사업자번호는 모두 가상
      </footer>
    </main>
  );
}

function Card({ e }: { e: Entry }) {
  return (
    <Link href={e.href} className={`nav-card k-${e.key}`}>
      <div className="nav-art">{e.key === 'lite-intro' ? <LandingArt /> : e.pc ? <WebArt /> : <PhoneArt owner={e.key === 'owner'} />}</div>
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

/** 랜딩페이지 그림 (떠 있는 헤더 + 제품 화면 + 큰 제목) */
function LandingArt() {
  return (
    <div className="art-web art-landing">
      <div className="aw-bar">
        <i />
        <i />
        <i />
      </div>
      <div className="al-body">
        <div className="al-head">
          <b />
          <s />
          <s />
          <s />
          <em />
        </div>
        <div className="al-shot">
          <span />
          <span />
          <span />
        </div>
        <div className="al-title">
          <b />
          <s />
          <em />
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
