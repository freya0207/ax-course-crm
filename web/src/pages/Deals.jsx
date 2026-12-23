import { useState } from "react";
import { collection, deleteDoc, doc, setDoc } from "firebase/firestore";
import { db } from "../firebase.js";
import { useAuth } from "../auth.jsx";
import { useData } from "../data.jsx";
import { Empty, Field, Modal, useToast } from "../ui.jsx";
import { friendlyError, today, won } from "../util.js";

const BLANK = {
  id: "",
  customerId: "",
  dealDate: "",
  amount: "",
  paid: false,
  paidDate: "",
  memo: "",
};

export default function Deals() {
  const { isOwner } = useAuth();
  const { customers, deals, amounts, loading } = useData();
  const notify = useToast();
  const [editing, setEditing] = useState(null);

  if (loading) return <p>불러오는 중입니다…</p>;

  const nameOf = (id) => customers.find((c) => c.id === id)?.name || "(없는 고객)";
  const list = [...deals].sort((a, b) => (b.dealDate || "").localeCompare(a.dealDate || ""));

  async function remove(d) {
    if (!window.confirm("이 거래를 지울까요?")) return;
    try {
      await deleteDoc(doc(db, "deals", d.id));
      await deleteDoc(doc(db, "dealsPrivate", d.id));
      notify("지웠습니다.");
    } catch (e) {
      notify(friendlyError(e, "지우기"), "error");
    }
  }

  return (
    <section>
      <div className="head">
        <h1>거래 표</h1>
        <button
          className="primary"
          disabled={customers.length === 0}
          onClick={() => setEditing({ ...BLANK, dealDate: today() })}
        >
          거래 추가
        </button>
      </div>
      {customers.length === 0 && <Empty>먼저 고객 목록에서 고객을 넣어 주세요.</Empty>}

      {customers.length > 0 && list.length === 0 && (
        <Empty>아직 거래가 없습니다. "거래 추가"를 눌러 넣어 보세요.</Empty>
      )}
      {list.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>고객</th>
                <th>거래일</th>
                {isOwner && <th className="num">금액</th>}
                <th>입금</th>
                <th>입금일</th>
                <th>메모</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {list.map((d) => (
                <tr key={d.id}>
                  <td>{nameOf(d.customerId)}</td>
                  <td>{d.dealDate}</td>
                  {isOwner && (
                    <td className="num">
                      {d.id in amounts ? (
                        won(amounts[d.id])
                      ) : (
                        <span className="badge gray">금액 미입력</span>
                      )}
                    </td>
                  )}
                  <td>{d.paid ? "입금함" : <span className="badge red">아직</span>}</td>
                  <td>{d.paidDate}</td>
                  <td className="memo">{d.memo}</td>
                  <td className="actions">
                    <button
                      onClick={() =>
                        setEditing({
                          ...BLANK,
                          ...d,
                          amount: d.id in amounts ? String(amounts[d.id]) : "",
                          paid: Boolean(d.paid),
                          paidDate: d.paidDate || "",
                          memo: d.memo || "",
                        })
                      }
                    >
                      수정
                    </button>
                    {isOwner && <button onClick={() => remove(d)}>지우기</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <DealForm
          initial={editing}
          customers={customers}
          hasAmountDoc={editing.id in amounts}
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  );
}

function DealForm({ initial, customers, hasAmountDoc, onClose }) {
  const { isOwner } = useAuth();
  const notify = useToast();
  const [f, setF] = useState(initial);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) =>
    setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  async function save(e) {
    e.preventDefault();
    if (!f.customerId) {
      notify("고객을 골라 주세요.", "error");
      return;
    }
    if (!f.dealDate) {
      notify("거래일을 적어 주세요.", "error");
      return;
    }
    if (isOwner && f.amount !== "" && !(Number(f.amount) >= 0)) {
      notify("금액은 0 이상의 숫자로 적어 주세요.", "error");
      return;
    }
    setBusy(true);
    try {
      const id = f.id || doc(collection(db, "deals")).id;
      // 입금 전에는 입금일을 비운다. 입금했는데 날짜가 없으면 오늘로 넣는다.
      const paidDate = f.paid ? f.paidDate || today() : "";
      await setDoc(
        doc(db, "deals", id),
        {
          customerId: f.customerId,
          dealDate: f.dealDate,
          paid: f.paid,
          paidDate,
          memo: f.memo.trim(),
        },
        { merge: true }
      );
      // 금액은 사장만 따로 저장한다. 직원이 만든 거래는 금액 없이 저장된다.
      if (isOwner && (f.amount !== "" || hasAmountDoc)) {
        await setDoc(doc(db, "dealsPrivate", id), { amount: Number(f.amount) || 0 }, { merge: true });
      }
      notify("저장했습니다.");
      onClose();
    } catch (err) {
      notify(friendlyError(err, "저장"), "error");
      setBusy(false);
    }
  }

  return (
    <Modal title={f.id ? "거래 수정" : "거래 추가"} onClose={onClose}>
      <form onSubmit={save}>
        <Field label="고객">
          <select value={f.customerId} onChange={set("customerId")}>
            <option value="">고객을 고르세요</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="거래일">
          <input type="date" value={f.dealDate} onChange={set("dealDate")} />
        </Field>
        {isOwner && (
          <Field label="금액 (원)">
            <input type="number" min="0" value={f.amount} onChange={set("amount")} />
          </Field>
        )}
        <label className="check">
          <input type="checkbox" checked={f.paid} onChange={set("paid")} />
          입금했습니다
        </label>
        {f.paid && (
          <Field label="입금일" hint="비워 두면 오늘로 저장합니다.">
            <input type="date" value={f.paidDate} onChange={set("paidDate")} />
          </Field>
        )}
        <Field label="메모">
          <textarea rows={3} value={f.memo} onChange={set("memo")} />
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
