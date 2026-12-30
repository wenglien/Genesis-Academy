import { accounts, missingSettings } from "../../auth";

export const dynamic = "force-dynamic";

/** 給畫面判斷要不要顯示登入，以及目前是誰。還沒開放時，missing 會列出缺少哪些設定。 */
export async function GET(request: Request) {
  const ready = accounts();
  const session = await ready?.auth.api.getSession({ headers: request.headers });
  const user = session ? { id: session.user.id, name: session.user.name, email: session.user.email } : null;
  return Response.json({ enabled: Boolean(ready), user, ...ready ? {} : { missing: missingSettings } }, { headers: { "Cache-Control": "no-store" } });
}

/** 刪除帳號。登入資料、進度與筆記的資料表都設定了連帶刪除，所以刪掉使用者就會一起清空。 */
export async function DELETE(request: Request) {
  const ready = accounts();
  if (!ready) return Response.json({ error: "帳號功能尚未啟用。" }, { status: 503 });
  const session = await ready.auth.api.getSession({ headers: request.headers });
  if (!session) return Response.json({ error: "請先登入。" }, { status: 401 });
  // 畫面上的帳號要和登入的帳號相同，避免在另一個分頁換了帳號後刪錯。
  if (request.headers.get("x-account") !== session.user.id) return Response.json({ error: "登入的帳號已經改變，請重新整理後再試。" }, { status: 409 });
  try {
    await ready.pool.query('delete from "user" where id = $1', [session.user.id]);
    return Response.json({ deleted: true });
  } catch (error) {
    console.error("account deletion failed", error);
    return Response.json({ error: "暫時無法刪除，請稍後再試。" }, { status: 500 });
  }
}
