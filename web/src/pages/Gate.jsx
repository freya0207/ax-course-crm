import { useState } from "react";
import { httpsCallable } from "firebase/functions";
import { functions } from "../firebase.js";
import { useAuth } from "../auth.jsx";
import { Notice } from "../ui.jsx";
import { CONSENT_VERSION, friendlyError, isInAppBrowser } from "../util.js";

// 설정값이 아직 없을 때
export function SetupNeeded() {
  return (
    <div className="center-card">
      <h1>새벽정밀 고객관리</h1>
      <Notice kind="warn">
        <b>Firebase 설정값이 아직 없습니다.</b>
        <ol>
          <li>
            <code>web/env.sample</code> 파일을 복사해서 이름을 <code>.env.local</code>로 바꿉니다.
          </li>
          <li>Firebase 콘솔의 웹 앱 설정에서 값을 복사해 채웁니다.</li>
          <li>화면을 다시 엽니다.</li>
        </ol>
      </Notice>
    </div>
  );
}

export function Loading({ text = "불러오는 중입니다…" }) {
  return (
    <div className="center-card">
      <p>{text}</p>
    </div>
  );
}

// 처음 접속: 구글 로그인 버튼
export function Login() {
  const { signIn } = useAuth();
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const inApp = isInAppBrowser();

  async function go() {
    setBusy(true);
    setMsg(await signIn());
    setBusy(false);
  }

  return (
    <div className="center-card">
      <h1>새벽정밀 고객관리</h1>
      <p className="sub">고객과 거래를 한 곳에서 챙깁니다.</p>
      {inApp && (
        <Notice kind="warn">
          <b className="big">바깥 브라우저(크롬·사파리 등)로 열어 주세요.</b>
          <br />
          지금 보고 계신 앱 안 브라우저에서는 구글 로그인이 막힙니다. 오른쪽 위 메뉴에서
          "다른 브라우저로 열기"를 눌러 주세요.
        </Notice>
      )}
      <button className="primary wide" onClick={go} disabled={busy || inApp}>
        {busy ? "로그인하는 중…" : "구글로 로그인"}
      </button>
      {msg && <Notice kind="error">{msg}</Notice>}
    </div>
  );
}

// 처음 로그인한 사람만: 개인정보·이용약관 동의 (문구는 연습용 예시)
export function Consent() {
  const { logOut, user } = useAuth();
  const [privacy, setPrivacy] = useState(false);
  const [terms, setTerms] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function submit() {
    setBusy(true);
    setMsg("");
    try {
      await httpsCallable(functions, "saveConsent")({
        privacy: true,
        terms: true,
        privacyVersion: CONSENT_VERSION,
        termsVersion: CONSENT_VERSION,
      });
      // 저장되면 사용자 문서가 바뀌고, 화면이 알아서 다음으로 넘어간다.
    } catch (e) {
      setMsg(friendlyError(e, "동의를 저장"));
      setBusy(false);
    }
  }

  return (
    <div className="center-card wide-card">
      <h1>처음 오셨네요</h1>
      <p className="sub">{user?.displayName || user?.email} 님, 아래 두 가지에 동의해 주세요.</p>
      <Notice>이 문구는 수업용 연습 예시입니다. 실제로 쓰기 전에는 법적 검토가 필요합니다.</Notice>

      <div className="consent-box">
        <h3>개인정보 수집·이용 동의 (연습용)</h3>
        <p>
          로그인한 사람의 이름과 이메일을 업무 권한 확인을 위해 모읍니다. 업무를 그만두면 지웁니다.
        </p>
        <label className="check">
          <input type="checkbox" checked={privacy} onChange={(e) => setPrivacy(e.target.checked)} />
          개인정보 수집·이용에 동의합니다. (필수)
        </label>
      </div>

      <div className="consent-box">
        <h3>이용약관 동의 (연습용)</h3>
        <p>
          고객 정보와 금액은 업무에만 쓰고, 밖으로 보내거나 다른 사람에게 알려 주지 않습니다.
        </p>
        <label className="check">
          <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} />
          이용약관에 동의합니다. (필수)
        </label>
      </div>

      {msg && <Notice kind="error">{msg}</Notice>}
      <div className="row">
        <button className="primary" disabled={!(privacy && terms) || busy} onClick={submit}>
          {busy ? "저장하는 중…" : "들어가기"}
        </button>
        <button onClick={logOut}>로그아웃</button>
      </div>
    </div>
  );
}
