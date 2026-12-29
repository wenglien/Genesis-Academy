import { accounts } from "../../../auth";

const handler = (request: Request) => accounts()?.auth.handler(request) ?? Response.json({ error: "帳號功能尚未啟用。" }, { status: 503 });

export { handler as GET, handler as POST };
