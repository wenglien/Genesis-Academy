import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

async function render() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);
  return worker.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }), { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } }, { waitUntil() {}, passThroughOnException() {} });
}

test("renders the complete Taiyi curriculum and study tools", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /太易學堂/);
  assert.match(html, /不只知道名詞，還要會推導/);
  assert.match(html, /六十四卦全庫/);
  assert.match(html, /本經 · 卦辭/);
  assert.match(html, /六爻發展主線/);
  assert.match(html, /實務運用/);
  assert.match(html, /手機導覽/);
  assert.match(html, /關閉卦象解讀/);
  assert.match(html, /三錢起卦/);
  assert.match(html, /綜合測驗/);
  assert.match(html, /四條知識主線/);
  assert.match(html, /原典錨點/);
  assert.match(html, /一步一步推導/);
  assert.match(html, /完整案例/);
  assert.match(html, /精熟檢核/);
  assert.match(html, /三十二組卦對/);
  assert.match(html, /多動爻沒有唯一通行規則/);
  assert.match(html, /觀之否/);
  assert.match(html, /艮之隨/);
  assert.doesNotMatch(html, /codex-preview|Building your site|react-loading-skeleton/);
});

test("keeps mobile navigation touch-friendly and safe-area aware", async () => {
  const css = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");
  assert.match(css, /bottom: max\(10px, env\(safe-area-inset-bottom\)\)/);
  assert.match(css, /\.mobile-nav button \{ flex: 1;[^}]*min-height: 48px/);
  assert.match(css, /\.line-development > div \{ grid-template-columns: 1fr; \}/);
  assert.match(css, /\.hexagram-detail\.mobile-open \{ display: block; position: fixed;[^}]*max-height: 88dvh/);
});
