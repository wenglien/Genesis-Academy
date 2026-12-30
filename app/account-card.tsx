"use client";

import { useState } from "react";
import { Icon } from "./icons";
import type { Account } from "./use-account";

/** 學習紀錄最上面的帳號區塊。網站還沒開放登入時不顯示。 */
export function AccountCard({ account }: { account: Account }) {
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  if (!account.enabled) return null;

  async function act(work: () => Promise<string | null>) {
    setBusy(true);
    setProblem(await work() ?? "");
    setBusy(false);
  }

  const { user, expired } = account;
  return <section className="account-card" aria-label="帳號">
    <span className="account-face">{user ? [...user.name][0] : <Icon name="user" />}</span>
    <div>
      <h3>{expired ? "登入已經過期" : user ? user.name : "登入，把進度帶著走"}</h3>
      <p>{expired ? "進度和筆記先存在這台裝置，重新登入後就會同步。" : user ? <>{user.email}<br />課程進度和手寫筆記都會自動同步到這個帳號。</> : "課程進度、測驗成績和手寫筆記都會跟著帳號。換手機、換平板，都能接著學。"}</p>
      {problem && <p role="alert">{problem}</p>}
    </div>
    {user && !expired
      ? <button className="write-button is-plain" onClick={() => void act(account.signOut)} disabled={busy}>登出</button>
      : <button className="primary-button" onClick={() => void act(account.signIn)} disabled={busy}>{expired ? "重新登入" : "使用 Google 登入"}</button>}
  </section>;
}
