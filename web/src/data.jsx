import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { collection, doc, onSnapshot } from "firebase/firestore";
import { db } from "./firebase.js";
import { useAuth } from "./auth.jsx";
import { friendlyError } from "./util.js";

const DataContext = createContext(null);
export const useData = () => useContext(DataContext);

// 컬렉션 하나를 실시간으로 불러온다. enabled가 false면 아예 부르지 않는다.
function useCollection(name, enabled) {
  const [state, setState] = useState({ docs: null, error: null });
  useEffect(() => {
    if (!enabled) {
      setState({ docs: null, error: null });
      return undefined;
    }
    return onSnapshot(
      collection(db, name),
      (snap) =>
        setState({ docs: snap.docs.map((d) => ({ id: d.id, ...d.data() })), error: null }),
      (error) => setState({ docs: null, error })
    );
  }, [name, enabled]);
  return state;
}

// 고객·거래·설정을 한 번만 불러와 모든 화면이 나눠 쓴다.
// 금액·연락처 문서는 사장일 때만 부른다. (직원은 보안 규칙에서도 막힌다.)
export function DataProvider({ children }) {
  const { isOwner } = useAuth();
  const customersS = useCollection("customers", true);
  const dealsS = useCollection("deals", true);
  const customersPrivS = useCollection("customersPrivate", isOwner);
  const dealsPrivS = useCollection("dealsPrivate", isOwner);

  const [settings, setSettings] = useState({ lateDays: 7 });
  const [settingsError, setSettingsError] = useState(null);
  useEffect(
    () =>
      onSnapshot(
        doc(db, "settings", "main"),
        (snap) => {
          const n = Number(snap.data()?.lateDays);
          setSettings({ lateDays: Number.isFinite(n) && n >= 0 ? n : 7 });
          setSettingsError(null);
        },
        (e) => setSettingsError(e)
      ),
    []
  );

  const value = useMemo(() => {
    const phones = {};
    (customersPrivS.docs || []).forEach((d) => (phones[d.id] = d.phone));
    const amounts = {};
    (dealsPrivS.docs || []).forEach((d) => (amounts[d.id] = d.amount));

    const firstError =
      customersS.error || dealsS.error || customersPrivS.error || dealsPrivS.error || settingsError;

    return {
      customers: customersS.docs,
      deals: dealsS.docs,
      phones, // 고객id -> 연락처 (사장만)
      amounts, // 거래id -> 금액 (사장만)
      lateDays: settings.lateDays,
      loading: customersS.docs === null || dealsS.docs === null,
      error: firstError ? friendlyError(firstError, "불러오기") : "",
    };
  }, [customersS, dealsS, customersPrivS, dealsPrivS, settings, settingsError]);

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}
