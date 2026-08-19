export function stripReasoning(content = "") {
  return content
    .replace(/<think>[\s\S]*?<\/think>\s*/gi, "")
    .replace(/^[\s\S]*?<\/think>\s*/i, "")
    .replace(/<think>[\s\S]*$/i, "")
    .trim();
}
