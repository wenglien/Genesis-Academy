export function stripReasoning(content = "") {
  return content
    .replace(/<think>[\s\S]*?<\/think>\s*/gi, "")
    .replace(/^[\s\S]*?<\/think>\s*/i, "")
    .replace(/<think>[\s\S]*$/i, "")
    .trim();
}

/** 畫面以純文字顯示，因此去掉模型常用的 Markdown 標記。 */
export function toPlainText(content = "") {
  return content
    .replace(/^[ \t]*#{1,6}[ \t]+/gm, "")
    .replace(/^([ \t]*)[*-][ \t]+/gm, "$1・")
    .replace(/\*\*([^*\n]+)\*\*/g, "$1");
}

/** Groq 的用量限制以秒數告知何時恢復；等待很久代表當日額度已用完。 */
export function busyMessage(retryAfter) {
  const seconds = Math.ceil(Number(retryAfter));
  if (seconds > 600) return "今天的 AI 解讀額度已經用完，請晚一點或明天再試。上方三張卦的解說仍可閱讀。";
  return `現在使用 AI 解讀的人比較多，請等 ${seconds > 0 ? Math.max(seconds, 5) : 60} 秒再試一次。`;
}

/** 「問小點」的版本：AI 忙不過來時，書裡的段落照樣查得到。 */
export function askBusyMessage(retryAfter) {
  const seconds = Math.ceil(Number(retryAfter));
  if (seconds > 600) return "今天 AI 的額度用完了，明天會恢復。先看書裡怎麼寫。";
  return `現在問的人比較多，請等 ${seconds > 0 ? Math.max(seconds, 5) : 60} 秒再問。先看書裡怎麼寫。`;
}
