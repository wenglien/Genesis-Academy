import { useCallback, useEffect, useState } from "react";
import { forgetJournal, syncJournal } from "./journal-store";
import { forgetProgress, syncProgress } from "./progress-store";
import { signInError, withoutSignInError } from "./sign-in-error";
import { forgetNotes, hasUnsynced, notebookOf, syncNotes } from "./ink-store";

export type User = { id: string; name: string; email: string };
/** enabled：網站有沒有開放登入。expired：這台裝置登入過，但登入已經過期。failure：剛才從 Google 回來時沒登入成功的原因。 */
export type Account = { enabled: boolean; user: User | null; expired: boolean; failure: string | null; dismissFailure: () => void; signIn: () => Promise<string | null>; signOut: () => Promise<string | null>; deleteAccount: () => Promise<string | null> };

const KEY = "taiyi-account";

function remembered(): User | null {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "null"); } catch { return null; }
}

/** ready 之前還不知道是誰的書，不要先打開。沒網路時沿用上次登入的帳號，照樣能讀能寫。 */
export function useAccount(): Account & { ready: boolean } {
  const [failure, setFailure] = useState<string | null>(null);
  const [state, setState] = useState<{ ready: boolean; enabled: boolean; user: User | null; expired: boolean }>({ ready: false, enabled: false, user: null, expired: false });

  useEffect(() => {
    const user = remembered();
    const problem = signInError(location.search);
    if (problem) history.replaceState(history.state, "", withoutSignInError(location.href));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the last account is kept outside React.
    setState({ ready: true, enabled: Boolean(user), user, expired: false });
    void (async () => {
      try {
        const response = await fetch("/api/account");
        if (!response.ok) return;
        const { enabled, user: current } = await response.json() as { enabled: boolean; user: User | null };
        if (current) localStorage.setItem(KEY, JSON.stringify(current));
        setState((now) => ({ ready: true, enabled, user: current ? (current.id === now.user?.id ? now.user : current) : now.user, expired: !current && Boolean(now.user) }));
        // 其實已經登入的話，例如重新打開舊的網址，就不用再說失敗。
        if (problem && enabled && !current) setFailure(problem);
      } catch { /* 沒網路：沿用上次的帳號 */ }
    })();
  }, []);

  /** 成功時會離開這一頁；留在原地就回傳原因。 */
  const signIn = useCallback(async () => {
    try {
      const response = await fetch("/api/auth/sign-in/social", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ provider: "google", callbackURL: `/${location.hash}`, errorCallbackURL: `/${location.hash}` }) });
      const { url } = await response.json() as { url?: string };
      if (!response.ok || !url) return "暫時無法登入，請稍後再試。";
      location.assign(url);
      return null;
    } catch {
      return "現在沒有網路，連上之後再登入。";
    }
  }, []);

  /** 清掉這台裝置上屬於這個帳號的一切，回到沒登入的狀態。 */
  const forget = useCallback(async (userId: string) => {
    localStorage.removeItem(KEY);
    forgetProgress(userId);
    forgetJournal(userId);
    setState((now) => ({ ...now, user: null, expired: false }));
    await forgetNotes(notebookOf(userId)).catch(() => undefined);
  }, []);

  /** 還有筆記、日記或進度沒送出就不登出，免得留在這台裝置上沒人知道。 */
  const signOut = useCallback(async () => {
    const { user } = state;
    if (!user) return null;
    const name = notebookOf(user.id);
    try {
      if (!state.expired) await syncNotes(name, user.id, () => undefined);
      if (await hasUnsynced(name)) return "還有筆記沒同步到帳號，請先連上網路並確認已登入，再登出。";
      if (state.expired) return "登入已經過期，請先重新登入，讓進度和日記同步之後再登出。";
      try { await syncProgress(user.id); } catch { return "課程進度還沒同步到帳號，請確認網路後再登出。"; }
      try { await syncJournal(user.id); } catch { return "占問日記還沒同步到帳號，請確認網路後再登出。"; }
      const response = await fetch("/api/auth/sign-out", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
      if (!response.ok) return "暫時無法登出，請稍後再試。";
    } catch {
      return "現在沒有網路，連上之後再登出。";
    }
    await forget(user.id);
    return null;
  }, [forget, state]);

  /** 永久刪除帳號與雲端的所有資料，這台裝置上的那一份也一起清掉。 */
  const deleteAccount = useCallback(async () => {
    const { user } = state;
    if (!user) return null;
    try {
      const response = await fetch("/api/account", { method: "DELETE", headers: { "X-Account": user.id } });
      if (!response.ok) return (await response.json() as { error?: string }).error ?? "暫時無法刪除，請稍後再試。";
      // 帳號已經不在了，順便清掉瀏覽器裡失效的登入 Cookie。
      await fetch("/api/auth/sign-out", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }).catch(() => undefined);
    } catch {
      return "現在沒有網路，帳號還沒有刪除。";
    }
    await forget(user.id);
    return null;
  }, [forget, state]);

  return { ...state, failure, dismissFailure: useCallback(() => setFailure(null), []), signIn, signOut, deleteAccount };
}
