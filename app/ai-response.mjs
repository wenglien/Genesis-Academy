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
