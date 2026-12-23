import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { AuthProvider } from "./auth.jsx";
import { ToastProvider } from "./ui.jsx";
import { configured } from "./firebase.js";
import "./styles.css";

// 설정값이 없으면 로그인 부품을 켜지 않는다(안내 화면만 보인다).
const app = configured ? (
  <AuthProvider>
    <App />
  </AuthProvider>
) : (
  <App />
);

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <ToastProvider>{app}</ToastProvider>
  </StrictMode>
);

// 홈 화면 앱(PWA): https 주소에서만 서비스 워커를 켠다.
if ("serviceWorker" in navigator && location.protocol === "https:") {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
}
