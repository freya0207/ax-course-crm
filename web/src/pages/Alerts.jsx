import { useState } from "react";
import { httpsCallable } from "firebase/functions";
import { functions } from "../firebase.js";
import { useAuth } from "../auth.jsx";
import { useData } from "../data.jsx";
import { Empty, Modal, useToast } from "../ui.jsx";
import { daysBetween, today, won } from "../util.js";

// AI 기능 오류를 쉬운 말로. 함수가 없거나 키가 없을 때와 일시 오류를 구분한다.
function aiErrorText(e) {
  const code = e?.code || "";
  if (!navigator.onLine || code.includes("unavailable")) return "인터넷 연결이 끊겼습니다. 연결을 확인한 뒤 다시 해 주세요.";
  if (code.includes("permission-denied")) return "권한이 없습니다. 사장에게 문의하세요.";
  if (code.includes("not-found")) return "AI 문장 만들기를 아직 쓸 수 없습니다. 사장에게 문의하세요.";
  if (code.includes("failed-precondition") || code.includes("resource-exhausted")) return e.message;
  return "AI 문장을 만들지 못했습니다. 잠시 뒤 다시 해 주세요.";
}

// 챙길 일: 불러온 고객·거래를 화면에서 비교해 골라낸다.
export default function Alerts() {
  const { isOwner } = useAuth();
  const { customers, deals, amounts, lateDays, loading } = useData();
  const notify = useToast();
  const [draft, setDraft] = useState(null); // { name, text } 또는 { name, busy: true }

  async function makeDraft(c) {
    setDraft({ name: c.name, busy: true });
    try {
      const res = await httpsCallable(functions, "askAssistant")({ customerId: c.id });
      setDraft({ name: c.name, text: res.data.text });
    } catch (e) {
      setDraft(null);
      notify(aiErrorText(e), "error");
    }
  }
  if (loading) return <p>불러오는 중입니다…</p>;

  const now = today();
  const nameOf = (id) => customers.find((c) => c.id === id)?.name || "(없는 고객)";

  // 1. 입금이 N일 넘게 늦은 거래
  const lateDeals = deals
    .filter((d) => !d.paid && d.dealDate && daysBetween(now, d.dealDate) > lateDays)
    .map((d) => ({ ...d, late: daysBetween(now, d.dealDate) }))
    .sort((a, b) => b.late - a.late);

  // 2. 연락할 날이 된(지난) 고객
  const dueCustomers = customers
    .filter((c) => c.nextContactDate && c.nextContactDate <= now)
    .sort((a, b) => a.nextContactDate.localeCompare(b.nextContactDate));

  return (
    <section>
      <div className="head">
        <h1>챙길 일 알림</h1>
      </div>

      {lateDeals.length === 0 && dueCustomers.length === 0 && (
        <Empty>오늘 챙길 일이 없습니다.</Empty>
      )}

      {lateDeals.length > 0 && (
        <div className="card">
          <h2>입금이 {lateDays}일 넘게 늦은 거래</h2>
          <ul className="alert-list">
            {lateDeals.map((d) => (
              <li key={d.id}>
                <b>{nameOf(d.customerId)}</b> · 거래일 {d.dealDate}
                <span className="badge red">{d.late}일 지남</span>
                {/* 금액은 사장 화면에만 나온다. */}
                {isOwner && d.id in amounts && <span> · {won(amounts[d.id])}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}

      {dueCustomers.length > 0 && (
        <div className="card">
          <h2>연락할 날이 된 고객</h2>
          <ul className="alert-list">
            {dueCustomers.map((c) => (
              <li key={c.id}>
                <b>{c.name}</b> · {c.manager} · 연락할 날 {c.nextContactDate}
                {c.contactConsent === false ? (
                  <span className="badge red">연락 불가</span>
                ) : (
                  <button className="mini" onClick={() => makeDraft(c)}>
                    AI로 연락 문장 만들기
                  </button>
                )}
              </li>
            ))}
          </ul>
          {!isOwner && <p className="hint">연락처는 사장에게 문의하세요.</p>}
        </div>
      )}

      {draft && (
        <Modal title={`${draft.name} — 연락 문장 초안`} onClose={() => setDraft(null)}>
          {draft.busy ? (
            <p>문장을 만드는 중입니다…</p>
          ) : (
            <>
              <textarea rows={7} value={draft.text} onChange={(e) => setDraft({ ...draft, text: e.target.value })} />
              <p className="hint">AI가 쓴 초안입니다. 보내기 전에 꼭 읽고 고쳐 주세요.</p>
              <div className="row">
                <button
                  className="primary"
                  onClick={() => navigator.clipboard.writeText(draft.text).then(() => notify("복사했습니다."))}
                >
                  복사
                </button>
                <button onClick={() => setDraft(null)}>닫기</button>
              </div>
            </>
          )}
        </Modal>
      )}
    </section>
  );
}
