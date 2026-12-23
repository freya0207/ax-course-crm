// 동의 문구 판본 이름. 문구를 고치면 새 이름을 쓴다. (데이터 문서 참고)
export const CONSENT_VERSION = "2026-12-연습";

function pad(n) {
  return String(n).padStart(2, "0");
}

// 오늘 날짜 "YYYY-MM-DD" (이 컴퓨터의 시간 기준)
export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// 두 날짜("YYYY-MM-DD") 사이 날수. a가 b보다 나중이면 양수.
export function daysBetween(a, b) {
  const ms = new Date(a + "T00:00:00") - new Date(b + "T00:00:00");
  return Math.round(ms / 86400000);
}

export function won(n) {
  return Number(n).toLocaleString("ko-KR") + "원";
}

// 카카오톡 같은 앱 안 브라우저인지
export function isInAppBrowser() {
  return /KAKAOTALK|NAVER\(inapp|Instagram|FBAN|FBAV|Line\/|DaumApps|; wv\)/i.test(
    navigator.userAgent
  );
}

// 오류를 쉬운 말로. 불러오기 실패 / 권한 없음 / 인터넷 끊김은 각각 다른 글을 쓴다.
export function friendlyError(err, what = "처리") {
  const code = err?.code || "";
  if (!navigator.onLine || code.includes("unavailable") || code.includes("network")) {
    return "인터넷 연결이 끊겼습니다. 연결을 확인한 뒤 다시 해 주세요.";
  }
  if (code.includes("permission-denied") || code.includes("unauthenticated")) {
    return "권한이 없습니다. 사장에게 문의하세요.";
  }
  if (what === "불러오기") return "불러오지 못했습니다. 잠시 뒤 다시 해 주세요.";
  return `${what}하지 못했습니다. 잠시 뒤 다시 해 주세요.`;
}
