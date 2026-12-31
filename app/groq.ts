import { toTraditional } from "./traditional";

export const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
export const GROQ_MODEL = "qwen/qwen3.8-27b";

/** 把 AI 一小段一小段送來的資料（server-sent events）轉成純文字，邊收邊給畫面。 */
export function readDeltas(source: ReadableStream<Uint8Array>): ReadableStream<Uint8Array> {
  const decoder = new TextDecoder(), encoder = new TextEncoder();
  let rest = "";
  return source.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      rest += decoder.decode(chunk, { stream: true });
      const lines = rest.split("\n");
      rest = lines.pop()!;
      for (const line of lines) {
        const data = line.startsWith("data:") ? line.slice(5).trim() : "";
        if (!data || data === "[DONE]") continue;
        const part = JSON.parse(data) as { choices?: { delta?: { content?: string } }[]; error?: { message?: string } };
        if (part.error) { console.error("Groq stream failed", part.error.message); controller.error(new Error("stream failed")); return; }
        const text = part.choices?.[0]?.delta?.content;
        if (text) controller.enqueue(encoder.encode(toTraditional(text)));
      }
    },
  }));
}
