import assert from "node:assert/strict";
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
  assert.match(html, /六階十八課/);
  assert.match(html, /六十四卦全庫/);
  assert.match(html, /三錢起卦/);
  assert.match(html, /綜合測驗/);
  assert.doesNotMatch(html, /codex-preview|Building your site|react-loading-skeleton/);
});
