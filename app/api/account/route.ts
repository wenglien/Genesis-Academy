import { accounts, missingSettings } from "../../auth";

export const dynamic = "force-dynamic";

/** 給畫面判斷要不要顯示登入，以及目前是誰。還沒開放時，missing 會列出缺少哪些設定。 */
export async function GET(request: Request) {
  const ready = accounts();
  const session = await ready?.auth.api.getSession({ headers: request.headers });
  const user = session ? { id: session.user.id, name: session.user.name, email: session.user.email } : null;
  return Response.json({ enabled: Boolean(ready), user, ...ready ? {} : { missing: missingSettings } }, { headers: { "Cache-Control": "no-store" } });
}
