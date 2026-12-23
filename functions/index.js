const { onRequest, onCall, HttpsError } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const Anthropic = require("@anthropic-ai/sdk");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");

initializeApp();
const db = getFirestore();
const REGION = "asia-northeast3"; // 서울
// Claude API 키는 코드·파일에 없다. 터미널에서 `firebase functions:secrets:set ANTHROPIC_API_KEY`로 직접 넣는다.
const ANTHROPIC_API_KEY = defineSecret("ANTHROPIC_API_KEY");

// 연결 확인용 함수: 주소를 열면 문장이 보입니다.
exports.hello = onRequest({ region: REGION }, (req, res) => {
  res.send("AX Lecture 서버 함수가 연결되었습니다.");
});

// ---- 공통 확인 ----
function requireLogin(request) {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "로그인이 필요합니다.");
  }
  return request.auth;
}

async function readUser(uid) {
  const snap = await db.doc(`users/${uid}`).get();
  return snap.exists ? snap.data() : null;
}

// 사용자 문서가 없으면 만든다. 역할 기본값은 "직원".
async function createUserIfMissing(auth) {
  const ref = db.doc(`users/${auth.uid}`);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (snap.exists) return snap.data();
    const doc = {
      name: auth.token.name || "",
      email: auth.token.email || "",
      role: "staff",
      createdAt: FieldValue.serverTimestamp(),
    };
    tx.set(ref, doc);
    return doc;
  });
}

// 1. 사용자 만들기 — 로그인한 누구나
exports.ensureUser = onCall({ region: REGION }, async (request) => {
  const auth = requireLogin(request);
  const user = await createUserIfMissing(auth);
  return { role: user.role };
});

// 2. 동의 저장 — 둘 다 true가 아니면 거절. 시각은 서버 시각.
exports.saveConsent = onCall({ region: REGION }, async (request) => {
  const auth = requireLogin(request);
  const data = request.data || {};
  if (data.privacy !== true || data.terms !== true) {
    throw new HttpsError("invalid-argument", "두 가지 동의가 모두 필요합니다.");
  }
  const okVersion = (v) => typeof v === "string" && v.length > 0 && v.length <= 40;
  if (!okVersion(data.privacyVersion) || !okVersion(data.termsVersion)) {
    throw new HttpsError("invalid-argument", "동의 문구 판본이 올바르지 않습니다.");
  }
  await createUserIfMissing(auth);
  await db.doc(`users/${auth.uid}`).set(
    {
      consent: {
        privacyVersion: data.privacyVersion,
        termsVersion: data.termsVersion,
        agreedAt: FieldValue.serverTimestamp(),
      },
    },
    { merge: true }
  );
  return { ok: true };
});

// 3. 역할 바꾸기 — 사장만. 본인 역할은 바꿀 수 없다.
exports.setRole = onCall({ region: REGION }, async (request) => {
  const auth = requireLogin(request);
  const me = await readUser(auth.uid);
  if (!me || me.role !== "owner" || !me.consent?.agreedAt) {
    throw new HttpsError("permission-denied", "권한이 없습니다. 사장에게 문의하세요.");
  }
  const { uid, role } = request.data || {};
  if (typeof uid !== "string" || !uid || (role !== "owner" && role !== "staff")) {
    throw new HttpsError("invalid-argument", "대상 사용자와 역할을 확인해 주세요.");
  }
  if (uid === auth.uid) {
    throw new HttpsError("failed-precondition", "본인의 역할은 바꿀 수 없습니다.");
  }
  const target = await readUser(uid);
  if (!target) {
    throw new HttpsError("not-found", "그 사용자를 찾을 수 없습니다.");
  }
  await db.doc(`users/${uid}`).update({ role });
  return { ok: true };
});

// 4. AI 도우미 — 고객에게 보낼 연락 문장 초안을 만든다. 사장·직원 모두 부를 수 있다.
// 금액·연락처는 사장이 불러도 AI에게 보내지 않는다. 고객 공개 정보(거래처명·담당자·이력 메모)만 쓴다.
exports.askAssistant = onCall(
  { region: REGION, secrets: [ANTHROPIC_API_KEY], timeoutSeconds: 90, maxInstances: 3 },
  async (request) => {
    const auth = requireLogin(request);
    const me = await readUser(auth.uid);
    if (!me || !me.consent?.agreedAt || (me.role !== "owner" && me.role !== "staff")) {
      throw new HttpsError("permission-denied", "권한이 없습니다. 사장에게 문의하세요.");
    }
    const customerId = request.data?.customerId;
    if (typeof customerId !== "string" || !customerId || customerId.includes("/")) {
      throw new HttpsError("invalid-argument", "고객을 골라 주세요.");
    }
    const snap = await db.doc(`customers/${customerId}`).get();
    if (!snap.exists) throw new HttpsError("not-found", "그 고객을 찾을 수 없습니다.");
    const c = snap.data();
    if (c.contactConsent === false) {
      throw new HttpsError("failed-precondition", "수신 동의가 없는 고객이라 연락 문장을 만들지 않습니다.");
    }
    // 이력은 최근 5줄까지만 보낸다.
    const history = String(c.history || "").split("\n").filter(Boolean).slice(0, 5).join("\n");

    const client = new Anthropic(); // 키는 비밀 보관함에서 환경변수 ANTHROPIC_API_KEY로 들어온다.
    let response;
    try {
      response = await client.beta.messages.create({
        model: "claude-opus-5-5",
        max_tokens: 1200,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: { effort: "low" },
        system:
          "당신은 제조업 거래처 관리를 돕는 비서입니다. 거래처 담당자에게 보낼 짧고 정중한 연락 문장(문자 또는 카카오톡) 초안을 한국어로 3~4문장 씁니다. " +
          "주어진 정보에 없는 금액·날짜·약속을 지어내지 않습니다. 인사, 용건, 마무리 순서로 쓰고 초안만 출력합니다.",
        messages: [
          {
            role: "user",
            content:
              `거래처명: ${c.name || ""}\n담당자: ${c.manager || ""}\n연락할 날: ${c.nextContactDate || ""}\n` +
              `최근 상담·문의 이력:\n${history || "(이력 없음)"}`,
          },
        ],
      });
    } catch (e) {
      console.error("askAssistant 실패", e?.status, e?.message);
      if (e?.status === 401) throw new HttpsError("failed-precondition", "AI 키가 올바르지 않습니다.");
      if (e?.status === 429) throw new HttpsError("resource-exhausted", "지금은 사용이 몰렸습니다. 잠시 뒤 다시 해 주세요.");
      throw new HttpsError("internal", "AI 문장을 만들지 못했습니다.");
    }
    if (response.stop_reason === "refusal") {
      throw new HttpsError("failed-precondition", "AI가 이 요청에는 답하지 않았습니다.");
    }
    const text = response.content
      .filter((b) => b.type === "text")
      .map((b) => b.text)
      .join("\n")
      .trim();
    if (!text) throw new HttpsError("internal", "AI 문장을 만들지 못했습니다.");
    return { text };
  }
);
