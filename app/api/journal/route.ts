import { accounts } from "../../auth";
import { cleanRow, isEntry } from "../../journal";

const PER_REQUEST = 40, PER_REPLY = 200, MOST = 3000;

/** 收下這台裝置改過的日記，再回傳上次同步之後別台裝置改的。同一則以修改時間較晚的為準。 */
export async function POST(request: Request) {
  const ready = accounts();
  if (!ready) return Response.json({ error: "帳號功能尚未啟用。" }, { status: 503 });
  // 只收 JSON，別的網站就無法用表單冒名送出。
  if (!request.headers.get("content-type")?.startsWith("application/json")) return Response.json({ error: "請求格式不正確。" }, { status: 415 });
  const session = await ready.auth.api.getSession({ headers: request.headers });
  if (!session) return Response.json({ error: "請先登入。" }, { status: 401 });
  const userId = session.user.id;

  const text = await request.text();
  if (text.length > 1_000_000) return Response.json({ error: "內容太多。" }, { status: 413 });
  let body: { user?: unknown; since?: unknown; changes?: unknown } | null;
  try { body = JSON.parse(text); } catch { return Response.json({ error: "請求格式不正確。" }, { status: 400 }); }
  // 換帳號的瞬間，不能把前一個人的日記存進來。
  if (body?.user !== userId) return Response.json({ error: "登入的帳號已經改變。" }, { status: 409 });
  const { since, changes } = body;
  if (!Number.isSafeInteger(since) || (since as number) < 0 || !Array.isArray(changes) || changes.length > PER_REQUEST) return Response.json({ error: "請求格式不正確。" }, { status: 400 });
  // 時鐘快很多的裝置，不能讓它的版本永遠蓋過別人。
  const latest = Date.now() + 5 * 60_000;
  const sent = changes.flatMap((change) => cleanRow(change) ?? []);
  const rows = sent.map((row) => ({ ...row, updated: Math.min(row.updated, latest) }));
  /** 時間被修正過的，要把修正後的版本送回去；不然那台裝置會一直以為自己的比較新，不接受別人的修改。 */
  const adjusted = new Set(sent.filter(({ updated }) => updated > latest).map(({ id }) => id));

  const client = await ready.pool.connect();
  try {
    await client.query("begin");
    // 鎖住這個帳號的那一列，同一帳號的異動才會依序編號，不會漏傳。
    await client.query("insert into journal_state (user_id, seq) values ($1, 0) on conflict (user_id) do nothing", [userId]);
    const { rows: [state] } = await client.query("select seq from journal_state where user_id = $1 for update", [userId]);
    let seq = Number(state.seq);
    const { rows: [{ count }] } = await client.query("select count(*) from journal_entries where user_id = $1", [userId]);
    if (Number(count) + rows.length > MOST) { await client.query("rollback"); return Response.json({ error: "日記已經太多了。" }, { status: 413 }); }
    const mine = new Set<number>();
    for (const row of rows) {
      const { id, updated, ...data } = row;
      const { rowCount } = await client.query(
        `insert into journal_entries (user_id, id, data, updated, seq) values ($1, $2, $3, $4, $5)
         on conflict (user_id, id) do update set data = excluded.data, updated = excluded.updated, seq = excluded.seq where journal_entries.updated < excluded.updated`,
        [userId, id, isEntry(row) ? JSON.stringify(data) : null, updated, seq + 1],
      );
      if (rowCount) { seq += 1; if (!adjusted.has(id)) mine.add(id); }
    }
    await client.query("update journal_state set seq = $2 where user_id = $1", [userId, seq]);
    const { rows: changed } = await client.query("select id, data, updated, seq from journal_entries where user_id = $1 and seq > $2 order by seq limit $3", [userId, since, PER_REPLY]);
    await client.query("commit");
    const more = changed.length === PER_REPLY;
    return Response.json({
      seq: more ? Number(changed[changed.length - 1].seq) : seq, more,
      // 剛剛送來、照原樣收下的，不用再送回去。
      rows: changed.filter((row) => !mine.has(Number(row.id))).map((row) => row.data ? { ...row.data, id: Number(row.id), updated: Number(row.updated) } : { id: Number(row.id), updated: Number(row.updated), deleted: true }),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    await client.query("rollback").catch(() => undefined);
    console.error("journal sync failed", error);
    return Response.json({ error: "暫時無法同步。" }, { status: 500 });
  } finally {
    client.release();
  }
}
