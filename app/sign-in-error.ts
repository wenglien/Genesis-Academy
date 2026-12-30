/** Google 登入失敗時會帶著 ?error=代碼 回到網站。把代碼換成看得懂的說明；不是登入失敗就回傳 null。 */
export function signInError(search: string): string | null {
  const code = new URLSearchParams(search).get("error");
  // 代碼來自網址，任何人都能改，所以只認得英文代碼，不顯示其他文字。
  if (!code || !/^[a-zA-Z_]{1,60}$/.test(code)) return null;
  if (code === "access_denied") return "你取消了登入。想登入時，隨時可以再試一次。";
  if (/^(state_|please_restart)/.test(code)) return "登入沒有完成，可能是等太久，或中途換了瀏覽器。請再試一次。";
  return `登入沒有成功，請再試一次。如果一直不行，請過一陣子再來。（代碼：${code}）`;
}

/** 看過之後把代碼從網址拿掉，重新整理或分享連結時才不會又出現。 */
export function withoutSignInError(url: string): string {
  const { pathname, searchParams, hash } = new URL(url);
  for (const name of ["error", "error_description"]) searchParams.delete(name);
  return pathname + (searchParams.size ? `?${searchParams}` : "") + hash;
}
