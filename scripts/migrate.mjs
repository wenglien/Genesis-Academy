import { readFile } from "node:fs/promises";
import pg from "pg";

/** Vercel 建置前執行：建立登入與筆記需要的資料表。還沒接資料庫時直接略過，網站照常部署。 */
const connectionString = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
if (!connectionString) {
  console.log("沒有 DATABASE_URL，略過建立資料表（帳號同步不會啟用）。");
} else {
  const client = new pg.Client({ connectionString });
  await client.connect();
  try {
    // 同時有兩個部署在跑時，輪流執行。
    await client.query("begin; select pg_advisory_xact_lock(64018);");
    await client.query(await readFile(new URL("../db/schema.sql", import.meta.url), "utf8"));
    await client.query("commit");
    console.log("資料表已就緒。");
  } finally {
    await client.end();
  }
}
