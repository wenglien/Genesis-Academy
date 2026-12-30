import { betterAuth } from "better-auth";
import { Pool } from "pg";

const { BETTER_AUTH_SECRET, BETTER_AUTH_URL, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, POSTGRES_URL, VERCEL_ENV, VERCEL_PROJECT_PRODUCTION_URL, VERCEL_URL } = process.env;
const connectionString = process.env.DATABASE_URL ?? POSTGRES_URL;

/** Google 只接受事先登記的網址，所以正式站固定用同一個網域登入。 */
const host = VERCEL_ENV === "production" ? VERCEL_PROJECT_PRODUCTION_URL : VERCEL_URL;

/** 還沒設定的環境變數名稱。只有名稱，不含內容，給站長檢查用。 */
export const missingSettings = Object.entries({ DATABASE_URL: connectionString, BETTER_AUTH_SECRET, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET }).filter(([, value]) => !value).map(([name]) => name);

function start() {
  if (!connectionString || !BETTER_AUTH_SECRET || !GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) return null;
  const pool = new Pool({ connectionString, max: 5, idleTimeoutMillis: 5000 });
  // 閒置連線被資料庫關掉時會發出 error，沒有人接的話整個伺服器會中止。
  pool.on("error", (error) => console.error("database connection closed", error.message));
  const auth = betterAuth({
    database: pool,
    secret: BETTER_AUTH_SECRET,
    baseURL: BETTER_AUTH_URL ?? (host ? `https://${host}` : "http://localhost:3000"),
    socialProviders: { google: { clientId: GOOGLE_CLIENT_ID, clientSecret: GOOGLE_CLIENT_SECRET, prompt: "select_account" } },
    account: { encryptOAuthTokens: true },
    session: { expiresIn: 60 * 60 * 24 * 90, updateAge: 60 * 60 * 24 },
    // 預設同一個 IP 十秒只能登入三次，一整班共用 Wi-Fi 會被擋。這裡沒有密碼可猜，可以放寬。
    rateLimit: { customRules: { "/sign-in/social": { window: 10, max: 60 } } },
    // 登入逾時這類錯誤也回到網站，由 app/sign-in-error.ts 說明，不要停在套件內建的英文錯誤頁。
    onAPIError: { errorURL: "/#/progress" },
    telemetry: { enabled: false },
  });
  return { auth, pool };
}

let started: ReturnType<typeof start> | undefined;

/** 環境變數沒設齊時是 null：網站照常使用，只是沒有登入與同步。 */
export const accounts = () => started === undefined ? started = start() : started;
