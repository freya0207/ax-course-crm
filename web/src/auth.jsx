import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { onAuthStateChanged, signInWithPopup, signOut } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { auth, db, functions, googleProvider } from "./firebase.js";
import { friendlyError } from "./util.js";

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

// status: "loading" 확인 중 / "out" 로그인 안 함 / "ready" 로그인함
export function AuthProvider({ children }) {
  const [status, setStatus] = useState("loading");
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null); // users/{uid} 문서
  const [error, setError] = useState("");
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let unsubProfile = null;
    const unsubAuth = onAuthStateChanged(auth, async (u) => {
      if (unsubProfile) unsubProfile();
      unsubProfile = null;
      setProfile(null);
      setError("");
      if (!u) {
        setUser(null);
        setStatus("out");
        return;
      }
      setUser(u);
      setStatus("ready");
      try {
        // 처음 로그인한 사람의 사용자 문서를 서버가 만든다(역할 기본값은 직원).
        await httpsCallable(functions, "ensureUser")();
      } catch (e) {
        setError(friendlyError(e, "사용자 정보를 준비"));
        return;
      }
      unsubProfile = onSnapshot(
        doc(db, "users", u.uid),
        (snap) => setProfile(snap.exists() ? snap.data() : null),
        (e) => setError(friendlyError(e, "불러오기"))
      );
    });
    return () => {
      unsubAuth();
      if (unsubProfile) unsubProfile();
    };
  }, [retryKey]);

  const signIn = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      return "";
    } catch (e) {
      if (e?.code === "auth/popup-closed-by-user" || e?.code === "auth/cancelled-popup-request") {
        return "";
      }
      return friendlyError(e, "로그인");
    }
  }, []);

  const logOut = useCallback(() => signOut(auth), []);
  const retry = useCallback(() => setRetryKey((k) => k + 1), []);

  const role = profile?.role === "owner" ? "owner" : "staff";
  const value = {
    status,
    user,
    profile,
    error,
    role,
    isOwner: role === "owner",
    agreed: Boolean(profile?.consent?.agreedAt),
    signIn,
    logOut,
    retry,
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
