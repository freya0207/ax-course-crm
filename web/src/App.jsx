import { useEffect, useState } from "react";
import { configured } from "./firebase.js";
import { useAuth } from "./auth.jsx";
import { DataProvider, useData } from "./data.jsx";
import { Notice } from "./ui.jsx";
import { Consent, Loading, Login, SetupNeeded } from "./pages/Gate.jsx";
import Customers from "./pages/Customers.jsx";
import Deals from "./pages/Deals.jsx";
import Alerts from "./pages/Alerts.jsx";
import Settings from "./pages/Settings.jsx";

const MENUS = [
  { key: "customers", label: "고객 목록" },
  { key: "deals", label: "거래 표" },
  { key: "alerts", label: "챙길 일 알림" },
  { key: "settings", label: "설정" },
];

function useOnline() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);
  return online;
}

// "앱으로 설치" 버튼: 설치가 가능할 때만 나타난다(https, 크롬·엣지 등).
function useInstall() {
  const [evt, setEvt] = useState(null);
  useEffect(() => {
    const on = (e) => {
      e.preventDefault();
      setEvt(e);
    };
    const done = () => setEvt(null);
    window.addEventListener("beforeinstallprompt", on);
    window.addEventListener("appinstalled", done);
    return () => {
      window.removeEventListener("beforeinstallprompt", on);
      window.removeEventListener("appinstalled", done);
    };
  }, []);
  return evt ? async () => { evt.prompt(); await evt.userChoice; setEvt(null); } : null;
}

function Shell() {
  const { user, profile, isOwner, logOut } = useAuth();
  const data = useData();
  const online = useOnline();
  const install = useInstall();
  const [page, setPage] = useState("customers"); // 동의 후 첫 화면은 고객 목록
  const [open, setOpen] = useState(false); // 좁은 화면에서 메뉴 열기

  return (
    <div className="shell">
      <aside className={`sidebar ${open ? "open" : ""}`}>
        <div className="brand">새벽정밀</div>
        <nav>
          {MENUS.map((m) => (
            <button
              key={m.key}
              className={page === m.key ? "active" : ""}
              onClick={() => {
                setPage(m.key);
                setOpen(false);
              }}
            >
              {m.label}
            </button>
          ))}
        </nav>
        <div className="me">
          <div>{profile?.name || user?.displayName || user?.email}</div>
          <div className="role">{isOwner ? "사장" : "직원"}</div>
          {install && (
            <button onClick={install} style={{ marginBottom: ".5rem" }}>
              앱으로 설치
            </button>
          )}
          <button onClick={logOut}>로그아웃</button>
        </div>
      </aside>

      <main>
        <button className="menu-btn" onClick={() => setOpen((v) => !v)}>
          메뉴
        </button>
        {!online && <Notice kind="error">인터넷 연결이 끊겼습니다. 연결되면 자동으로 이어집니다.</Notice>}
        {online && data.error && <Notice kind="error">{data.error}</Notice>}
        {page === "customers" && <Customers />}
        {page === "deals" && <Deals />}
        {page === "alerts" && <Alerts />}
        {page === "settings" && <Settings />}
      </main>
    </div>
  );
}

export default function App() {
  // 설정값이 없으면 AuthProvider가 없어 useAuth()가 비어 있다.
  const { status, profile, agreed, error, logOut, retry } = useAuth() || {};

  if (!configured) return <SetupNeeded />;
  if (status === "loading") return <Loading />;
  if (status === "out") return <Login />;

  if (error && !profile) {
    return (
      <div className="center-card">
        <Notice kind="error">{error}</Notice>
        <div className="row">
          <button className="primary" onClick={retry}>
            다시 해 보기
          </button>
          <button onClick={logOut}>로그아웃</button>
        </div>
      </div>
    );
  }
  if (!profile) return <Loading text="사용자 정보를 준비하는 중입니다…" />;
  if (!agreed) return <Consent />; // 동의 전에는 고객·거래 화면으로 못 간다.

  return (
    <DataProvider>
      <Shell />
    </DataProvider>
  );
}
