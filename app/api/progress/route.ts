import { accounts } from "../../auth";
import { cleanProgress, mergeProgress } from "../../progress";

/** 把這台裝置的進度併進帳號，再回傳合併後的結果。只會增加，不會刪掉任何一項。 */
export async function POST(request: Request) {
  const ready = accounts();
  if (!ready) return Response.json({ error: "帳號功能尚未啟用。" }, { status: 503 });
  // 只收 JSON，別的網站就無法用表單冒名送出。
  if (!request.headers.get("content-type")?.startsWith("application/json")) return Response.json({ error: "請求格式不正確。" }, { status: 415 });
  const session = await ready.auth.api.getSession({ headers: request.headers });
  if (!session) return Response.json({ error: "請先登入。" }, { status: 401 });
  const userId = session.user.id;

  const text = await request.text();
  if (text.length > 400_000) return Response.json({ error: "內容太多。" }, { status: 413 });
  let body: { user?: unknown; progress?: unknown } | null;
  try { body = JSON.parse(text); } catch { return Response.json({ error: "請求格式不正確。" }, { status: 400 }); }
  // 換帳號的瞬間，不能把前一個人的進度併進來。
  if (body?.user !== userId) return Response.json({ error: "登入的帳號已經改變。" }, { status: 409 });
  const incoming = cleanProgress(body.progress);

  const client = await ready.pool.connect();
  try {
    await client.query("begin");
    // 鎖住這個帳號的那一列，兩台裝置同時送來也會一前一後合併。
    await client.query("insert into user_progress (user_id, data) values ($1, '{}') on conflict (user_id) do nothing", [userId]);
    const { rows } = await client.query("select data from user_progress where user_id = $1 for update", [userId]);
    const progress = mergeProgress(cleanProgress(rows[0]?.data), incoming);
    await client.query("update user_progress set data = $2, updated_at = now() where user_id = $1", [userId, JSON.stringify(progress)]);
    await client.query("commit");
    return Response.json({ progress }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    await client.query("rollback").catch(() => undefined);
    console.error("progress sync failed", error);
    return Response.json({ error: "暫時無法同步。" }, { status: 500 });
  } finally {
    client.release();
  }
}
