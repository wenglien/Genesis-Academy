"use client";

import { useState } from "react";
import { Icon } from "./icons";
import type { Account } from "./use-account";

/** 學習紀錄最上面的帳號區塊。網站還沒開放登入時不顯示。 */
export function AccountCard({ account }: { account: Account }) {
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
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
      <p>{expired ? "進度和筆記先存在這台裝置，重新登入後就會同步。" : user ? <>{user.email}<br />課程進度、占問日記和手寫筆記都會自動同步到這個帳號。</> : "課程進度、錯題複習、占問日記和手寫筆記都會跟著帳號。換手機、換平板，都能接著學。"}</p>
      {problem && <p role="alert">{problem}</p>}
    </div>
    {user && !expired
      ? <button className="write-button is-plain" onClick={() => void act(account.signOut)} disabled={busy}>登出</button>
      : <button className="primary-button" onClick={() => void act(account.signIn)} disabled={busy}>{expired ? "重新登入" : "使用 Google 登入"}</button>}
    <footer>
      <a href="/privacy">隱私權政策</a><a href="/terms">服務條款</a>
      {user && !expired && !deleting && <button onClick={() => setDeleting(true)}>刪除帳號</button>}
    </footer>
    {user && !expired && deleting && <div className="account-delete" role="group" aria-label="確認刪除帳號">
      <p><b>確定要刪除帳號嗎？</b>雲端和這台裝置上的進度、測驗成績、占問日記與手寫筆記都會永久刪除，無法復原。想留下來的話，請先在占問日記按「匯出全部日記」，並到書本的「帳號與備份」下載筆記備份檔。</p>
      <button className="write-button is-plain" onClick={() => setDeleting(false)} disabled={busy}>取消</button>
      <button className="write-button is-plain is-danger" onClick={() => void act(async () => { const failed = await account.deleteAccount(); if (!failed) setDeleting(false); return failed; })} disabled={busy}>{busy ? "刪除中…" : "永久刪除"}</button>
    </div>}
  </section>;
}

/** 從 Google 回來卻沒登入成功時的提示。從哪一頁按登入，就會回到那一頁，所以每一頁都要能顯示。 */
export function SignInNotice({ account, className }: { account: Account; className: string }) {
  const [problem, setProblem] = useState("");
  if (!account.failure) return null;
  return <div className={className} role="alert">
    <p>{problem || account.failure}</p>
    <button onClick={() => void account.signIn().then((reason) => setProblem(reason ?? ""))}>再試一次</button>
    <button onClick={account.dismissFailure}>關閉</button>
  </div>;
}
