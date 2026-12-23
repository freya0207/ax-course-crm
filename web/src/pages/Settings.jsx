import { useEffect, useState } from "react";
import { doc, setDoc } from "firebase/firestore";
import { db } from "../firebase.js";
import { useAuth } from "../auth.jsx";
import { useData } from "../data.jsx";
import { Field, useToast } from "../ui.jsx";
import { friendlyError } from "../util.js";

export default function Settings() {
  const { isOwner } = useAuth();
  const { lateDays } = useData();
  const notify = useToast();
  const [value, setValue] = useState(String(lateDays));
  const [busy, setBusy] = useState(false);

  useEffect(() => setValue(String(lateDays)), [lateDays]);

  async function save(e) {
    e.preventDefault();
    const n = Number(value);
    if (!Number.isInteger(n) || n < 0 || n > 365) {
      notify("0에서 365 사이의 숫자로 적어 주세요.", "error");
      return;
    }
    setBusy(true);
    try {
      await setDoc(doc(db, "settings", "main"), { lateDays: n }, { merge: true });
      notify("저장했습니다.");
    } catch (err) {
      notify(friendlyError(err, "저장"), "error");
    }
    setBusy(false);
  }

  return (
    <section>
      <div className="head">
        <h1>설정</h1>
      </div>
      <form className="card" onSubmit={save}>
        <Field
          label="입금 지연 기준 날수"
          hint={
            isOwner
              ? "거래일로부터 이 날수를 넘겨도 입금이 없으면 챙길 일에 올라옵니다."
              : "읽기만 할 수 있습니다. 고치려면 사장에게 문의하세요."
          }
        >
          <input
            type="number"
            min="0"
            max="365"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            disabled={!isOwner}
          />
        </Field>
        {isOwner && (
          <button className="primary" disabled={busy}>
            {busy ? "저장하는 중…" : "저장"}
          </button>
        )}
      </form>
    </section>
  );
}
