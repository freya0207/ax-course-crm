import { useState } from "react";
import { collection, deleteDoc, doc, setDoc } from "firebase/firestore";
import { db } from "../firebase.js";
import { useAuth } from "../auth.jsx";
import { useData } from "../data.jsx";
import { Empty, Field, Modal, useToast } from "../ui.jsx";
import { friendlyError, today, won } from "../util.js";

const BLANK = {
  id: "",
  name: "",
  manager: "",
  phone: "",
  nextContactDate: "",
  contactConsent: true,
  history: "",
  newEntry: "",
};

export default function Customers() {
  const { isOwner } = useAuth();
  const { customers, deals, phones, amounts, loading } = useData();
  const notify = useToast();
  const [editing, setEditing] = useState(null);

  // 고객별 합계: 거래 금액을 하나씩 더한다. (사장만 계산·표시, 저장하지 않는다)
  function totalOf(customerId) {
    let sum = 0;
    for (const d of deals || []) {
      if (d.customerId === customerId) sum += Number(amounts[d.id]) || 0;
    }
    return sum;
  }

  async function remove(c) {
    if ((deals || []).some((d) => d.customerId === c.id)) {
      notify("거래가 있어 지울 수 없습니다.", "error");
      return;
    }
    if (!window.confirm(`"${c.name}" 고객을 지울까요?`)) return;
    try {
      await deleteDoc(doc(db, "customers", c.id));
      await deleteDoc(doc(db, "customersPrivate", c.id));
      notify("지웠습니다.");
    } catch (e) {
      notify(friendlyError(e, "지우기"), "error");
    }
  }

  if (loading) return <p>불러오는 중입니다…</p>;

  const list = [...customers].sort((a, b) => (a.name || "").localeCompare(b.name || "", "ko"));

  return (
    <section>
      <div className="head">
        <h1>고객 목록</h1>
        <button className="primary" onClick={() => setEditing({ ...BLANK })}>
          고객 추가
        </button>
      </div>

      {list.length === 0 ? (
        <Empty>아직 고객이 없습니다. "고객 추가"를 눌러 첫 고객을 넣어 보세요.</Empty>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>거래처명</th>
                <th>담당자</th>
                {isOwner && <th>연락처</th>}
                <th>연락할 날</th>
                <th>수신 동의</th>
                <th>상담·문의 이력</th>
                {isOwner && <th className="num">거래 합계</th>}
                <th />
              </tr>
            </thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.id} className={c.contactConsent === false ? "no-contact" : ""}>
                  <td>
                    {c.name}
                    {c.contactConsent === false && <span className="badge red">연락 불가</span>}
                  </td>
                  <td>{c.manager}</td>
                  {isOwner && (
                    <td>{phones[c.id] || <span className="badge gray">연락처 미입력</span>}</td>
                  )}
                  <td>{c.nextContactDate}</td>
                  <td>{c.contactConsent === false ? "아니오" : "예"}</td>
                  <td className="memo">{(c.history || "").split("\n")[0]}</td>
                  {isOwner && <td className="num">{won(totalOf(c.id))}</td>}
                  <td className="actions">
                    <button
                      onClick={() =>
                        setEditing({
                          ...BLANK,
                          ...c,
                          phone: phones[c.id] || "",
                          contactConsent: c.contactConsent !== false,
                          history: c.history || "",
                        })
                      }
                    >
                      수정
                    </button>
                    {isOwner && <button onClick={() => remove(c)}>지우기</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!isOwner && list.length > 0 && <p className="hint">연락처는 사장에게 문의하세요.</p>}

      {editing && (
        <CustomerForm
          initial={editing}
          hasPhoneDoc={editing.id in phones}
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  );
}

function CustomerForm({ initial, hasPhoneDoc, onClose }) {
  const { isOwner } = useAuth();
  const notify = useToast();
  const [f, setF] = useState(initial);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) =>
    setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  async function save(e) {
    e.preventDefault();
    if (!f.name.trim()) {
      notify("거래처명을 적어 주세요.", "error");
      return;
    }
    setBusy(true);
    try {
      const id = f.id || doc(collection(db, "customers")).id;
      // 새 이력은 날짜를 붙여 맨 위에 쌓는다.
      const history = f.newEntry.trim()
        ? `${today()} ${f.newEntry.trim()}\n${f.history}`.trim()
        : f.history;
      await setDoc(
        doc(db, "customers", id),
        {
          name: f.name.trim(),
          manager: f.manager.trim(),
          nextContactDate: f.nextContactDate,
          contactConsent: f.contactConsent,
          history,
        },
        { merge: true }
      );
      // 연락처는 사장만 따로 저장한다. 직원이 만든 고객은 연락처 없이 저장된다.
      if (isOwner && (f.phone.trim() || hasPhoneDoc)) {
        await setDoc(doc(db, "customersPrivate", id), { phone: f.phone.trim() }, { merge: true });
      }
      notify("저장했습니다.");
      onClose();
    } catch (err) {
      notify(friendlyError(err, "저장"), "error");
      setBusy(false);
    }
  }

  return (
    <Modal title={f.id ? "고객 수정" : "고객 추가"} onClose={onClose}>
      <form onSubmit={save}>
        <Field label="거래처명">
          <input value={f.name} onChange={set("name")} autoFocus />
        </Field>
        <Field label="담당자">
          <input value={f.manager} onChange={set("manager")} />
        </Field>
        {isOwner && (
          <Field label="연락처" hint="가짜 번호만 쓰세요. 예: 010-0000-xxxx">
            <input value={f.phone} onChange={set("phone")} inputMode="tel" />
          </Field>
        )}
        <Field label="연락할 날">
          <input type="date" value={f.nextContactDate} onChange={set("nextContactDate")} />
        </Field>
        <label className="check">
          <input type="checkbox" checked={f.contactConsent} onChange={set("contactConsent")} />
          연락해도 됩니다 (수신 동의)
        </label>
        <Field label="새 상담·문의 이력 한 줄" hint="저장하면 오늘 날짜가 붙어 맨 위에 쌓입니다.">
          <input value={f.newEntry} onChange={set("newEntry")} />
        </Field>
        <Field label="이력 전체 (고칠 수 있습니다)">
          <textarea rows={4} value={f.history} onChange={set("history")} />
        </Field>
        <div className="row">
          <button className="primary" disabled={busy}>
            {busy ? "저장하는 중…" : "저장"}
          </button>
          <button type="button" onClick={onClose}>
            닫기
          </button>
        </div>
      </form>
    </Modal>
  );
}
