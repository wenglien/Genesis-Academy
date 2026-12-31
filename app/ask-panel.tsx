"use client";

import { createPortal } from "react-dom";
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { stripReasoning, toPlainText } from "./ai-response.mjs";
import { PASSAGE_HEADER, QUESTION_LIMIT, citedIn, needsCare, readAnswer, suggestionsFor, type AnswerPart, type AskRequest } from "./ask";
import { pageOf } from "./book-outline";
import { excerpt, passageOf, searchBook, type Passage } from "./book-search";
import { Emblem } from "./brand";
import { Icon } from "./icons";

type Turn = {
  id: number;
  question: string;
  passages: Passage[];
  answer: string;
  state: "asking" | "done" | "care";
  /** AI 沒有回答完的原因。 */
  note?: string;
};

/** 這次打開網站期間的對話。換課、開關書本都還在，重新整理就清空，不存到任何地方。 */
let kept: Turn[] = [];
/** 便箋放在書的旁邊；畫面不夠寬就從底下升起。和 ask.css 相同。 */
const beside = "(min-width: 1000px) and (orientation: landscape)";

type Props = {
  place: "book" | "lesson";
  /** 正翻開的書頁，見 book-outline.ts。 */
  page: string;
  onOpen: (passage: Passage) => void;
  /** 從答案翻到別處之後，怎麼回到原本讀的地方。 */
  origin?: { label: string; onReturn: () => void } | null;
  /** 打開或收起之前通知書本，讓書平順地縮放。 */
  onToggle?: () => void;
};

/** 問小點：先在書裡找，再請 AI 根據找到的段落回答，並附上在哪一頁。 */
export function AskPanel({ place, page, onOpen, origin, onToggle }: Props) {
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>(kept);
  const [draft, setDraft] = useState("");
  const request = useRef<AbortController | null>(null);
  const panel = useRef<HTMLElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const tab = useRef<HTMLButtonElement>(null);
  const busy = turns.at(-1)?.state === "asking";

  useEffect(() => { kept = turns; }, [turns]);
  useEffect(() => () => { request.current?.abort(); kept = kept.map((turn) => turn.state === "asking" ? { ...turn, state: "done", note: turn.answer ? undefined : "剛才離開了，還沒有回答完。" } : turn); }, []);

  function toggle(next: boolean) {
    onToggle?.();
    setOpen(next);
    if (!next) requestAnimationFrame(() => tab.current?.focus({ preventScroll: true }));
  }

  const latestToggle = useRef(toggle);
  useEffect(() => { latestToggle.current = toggle; });

  useEffect(() => {
    if (!open) return;
    // 有鍵盤的裝置直接可以打字；觸控裝置等使用者點了再叫出鍵盤。
    if (window.matchMedia("(hover: hover)").matches) field.current?.focus({ preventScroll: true });
    // 先把書的索引準備好，第一個問題才不會頓一下。
    const warm = setTimeout(() => searchBook("易經"), 400);
    const element = panel.current!;
    const view = window.visualViewport;
    // iOS 的鍵盤會蓋住固定在底部的東西，要自己讓開。
    const lift = () => { if (view) element.style.setProperty("--keyboard", `${Math.max(0, Math.round(window.innerHeight - view.height - view.offsetTop))}px`); };
    const onEscape = (event: globalThis.KeyboardEvent) => { if (event.key === "Escape") latestToggle.current(false); };
    element.addEventListener("keydown", onEscape);
    lift();
    view?.addEventListener("resize", lift);
    view?.addEventListener("scroll", lift);
    return () => { clearTimeout(warm); element.removeEventListener("keydown", onEscape); view?.removeEventListener("resize", lift); view?.removeEventListener("scroll", lift); };
  }, [open]);

  // 新的問題捲到最上面，回答從那裡往下長，不必一直追著捲。
  const latest = turns.at(-1)?.id;
  useLayoutEffect(() => {
    const box = log.current, last = box?.querySelector<HTMLElement>(".ask-turn:last-of-type");
    if (open && box && last) box.scrollTo({ top: last.offsetTop - 12, behavior: "instant" });
  }, [latest, open]);

  async function ask(text: string) {
    const question = text.trim().slice(0, QUESTION_LIMIT);
    if (!question || busy) return;
    setDraft("");
    const id = (turns.at(-1)?.id ?? 0) + 1;
    if (needsCare(question)) { setTurns([...turns, { id, question, passages: [], answer: "", state: "care" }]); return; }
    const before = turns.filter((turn) => turn.state === "done" && turn.answer).slice(-2).map(({ question: asked, answer }) => ({ question: asked, answer }));
    const passages = searchBook(question, { page, before: before.at(-1)?.question });
    setTurns([...turns, { id, question, passages, answer: "", state: "asking" }]);
    const change = (next: Partial<Turn>) => setTurns((now) => now.map((turn) => turn.id === id ? { ...turn, ...next } : turn));
    const controller = request.current = new AbortController();
    let answer = "";
    try {
      const response = await fetch("/api/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question, page, before } satisfies AskRequest), signal: controller.signal });
      if (!response.ok || !response.body) {
        const { error } = await response.json().catch(() => ({})) as { error?: string };
        change({ state: "done", note: error ?? "AI 暫時沒有回應，請稍後再試。" });
        return;
      }
      // 編號以伺服器找到的段落為準，網站剛更新時兩邊才不會對錯。
      const keys = response.headers.get(PASSAGE_HEADER)?.split(",") ?? [];
      change({ passages: keys.flatMap((key) => passageOf(key) ?? []) });
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      for (let raw = ""; ;) {
        const { value, done } = await reader.read();
        if (done) break;
        raw += value;
        answer = toPlainText(stripReasoning(raw));
        change({ answer });
      }
      change({ state: "done", note: answer ? undefined : "AI 這次沒有回答，請換個問法再試一次。" });
    } catch {
      if (controller.signal.aborted) change({ state: "done", note: answer ? undefined : "已經停止。" });
      else change({ state: "done", note: !navigator.onLine ? "現在沒有網路，AI 沒辦法回答。書裡的段落照樣查得到。" : answer ? "回答到一半斷線了。" : "AI 連線中斷，請稍後再試。" });
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void ask(draft);
  }
  function onKeyDown(event: KeyboardEvent) {
    // 注音、拼音選字時也會按 Enter，那時候不能送出。
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void ask(draft); }
  }

  function show(passage: Passage) {
    onOpen(passage);
    if (!window.matchMedia(beside).matches) toggle(false);
  }

  const button = !open && <button className={`ask-tab is-${place}`} ref={tab} onClick={() => toggle(true)} aria-label="問小點：查書或問 AI" title="問小點" aria-expanded="false"><Emblem kind="mark" size={36} /></button>;
  // 課程頁的圓鈕放進最上方的玻璃列；這個元件載入時，玻璃列一定已經在畫面上。
  const slot = place === "lesson" ? document.getElementById("ask-slot") : null;
  return <>
    {slot ? createPortal(button, slot) : button}
    {open && <section className={`ask-panel is-${place}`} ref={panel} role="dialog" aria-label="問小點">
      <header>
        <span className={`ask-face ${busy ? "is-thinking" : ""}`}><Emblem kind="mark" size={40} /></span>
        <div><h2>問小點</h2><p>先翻書，再請 AI 幫你整理</p></div>
        {turns.length > 0 && !busy && <button onClick={() => { setTurns([]); field.current?.focus(); }}>清空</button>}
        <button onClick={() => toggle(false)}>收起</button>
      </header>
      {origin && <button className="ask-return" onClick={origin.onReturn}><Icon name="back" />{origin.label}</button>}
      <div className="ask-log" ref={log} role="log" aria-label="問答" aria-busy={busy}>
        {!turns.length && <div className="ask-welcome">
          <p>讀到不懂的地方，問我就好。我會告訴你書裡哪一頁有寫，點一下就能翻過去。</p>
          <h3>可以這樣問</h3>
          {suggestionsFor(page).map((text) => <button onClick={() => void ask(text)} key={text}>{text}</button>)}
        </div>}
        {turns.map((turn) => <TurnView turn={turn} onShow={show} key={turn.id} />)}
      </div>
      <form onSubmit={submit}>
        <div className="ask-field">
          <textarea ref={field} rows={1} value={draft} maxLength={QUESTION_LIMIT} onChange={(event) => setDraft(event.target.value)} onKeyDown={onKeyDown} placeholder={turns.length ? "接著問" : "想問什麼？"} aria-label="你的問題" enterKeyHint="send" />
          {busy ? <button type="button" onClick={() => request.current?.abort()} aria-label="停止回答"><Icon name="stop" /></button> : <button disabled={!draft.trim()} aria-label="送出問題"><Icon name="send" /></button>}
        </div>
        <small>AI 可能會說錯，原文以書頁為準。問題會送到 AI 服務，不會保存，請不要寫個人資料。</small>
      </form>
    </section>}
  </>;
}

/** 出處編號和前面兩個字、後面的標點綁在一起，換行時才不會單獨掉到下一行。 */
function withSeals(parts: AnswerPart[]) {
  const runs: { text: string; cites: number[]; end: string }[] = [];
  for (const part of parts) {
    const last = runs.at(-1);
    if (typeof part !== "string") { if (last) { if (!last.cites.includes(part.cite)) last.cites.push(part.cite); } else runs.push({ text: "", cites: [part.cite], end: "" }); continue; }
    const mark = last?.cites.length ? part.match(/^\s*[，。、；：！？」』）]+/)?.[0] ?? "" : "";
    if (last && mark) last.end = mark.trim();
    if (part.slice(mark.length).trim()) runs.push({ text: part.slice(mark.length).trim(), cites: [], end: "" });
  }
  return runs;
}

function TurnView({ turn: { question, passages, answer, state, note }, onShow }: { turn: Turn; onShow: (passage: Passage) => void }) {
  if (state === "care") return <article className="ask-turn">
    <p className="ask-question">{question}</p>
    <div className="ask-care">
      <p>謝謝你願意說出來。這件事比讀易經重要得多，而我只是程式，沒辦法好好陪你。</p>
      <p>請現在就找一個真的人說說話，家人、朋友，或是下面的專線都可以。</p>
      <a href="tel:1925"><b>1925</b>安心專線，24 小時免費</a>
      <a href="tel:119"><b>119</b>有立即的危險時</a>
      <small>不在台灣的話，請撥打當地的緊急電話。</small>
    </div>
  </article>;
  const cited = citedIn(answer, passages.length);
  // 回答完之後，只留真的用到的出處；AI 沒回答，就把找到的都列出來。
  const listed = state === "done" && cited.length ? cited.sort((a, b) => a - b) : passages.map((_, index) => index + 1);
  let extra = false;
  return <article className="ask-turn">
    <p className="ask-question">{question}</p>
    {state === "asking" && !answer && <p className="ask-status" role="status">{passages.length ? `在書裡找到 ${passages.length} 段，正在整理…` : "書裡沒有直接寫到，正在想…"}</p>}
    {answer && <div className={`ask-answer ${state === "asking" ? "is-writing" : ""}`}>{readAnswer(answer, passages.length).map(({ parts, beyond }, index) => {
      const first = beyond && !extra;
      extra ||= beyond;
      return <p className={beyond ? "is-beyond" : ""} key={index}>{first && <b>書裡沒寫，由 AI 補充，請再查證</b>}{withSeals(parts).map(({ text, cites, end }, at) => <Fragment key={at}>{text.slice(0, -2)}<span className="ask-together">{text.slice(-2)}{cites.map((cite) => <button className="ask-seal" onClick={() => onShow(passages[cite - 1])} aria-label={`出處 ${cite}：${passages[cite - 1].title}`} key={cite}>{cite}</button>)}{end}</span></Fragment>)}</p>;
    })}</div>}
    {note && <p className="ask-note" role="status">{note}</p>}
    {listed.length > 0 && <div className="ask-sources">
      <h3>{state === "done" && answer && cited.length ? "書裡的出處" : "書裡相關的段落"}</h3>
      {listed.map((number) => { const passage = passages[number - 1]; return <button onClick={() => onShow(passage)} key={passage.key}>
        <i className="ask-seal">{number}</i>
        <span><b>{passage.title}</b><em>第 {pageOf(passage.page)} 頁</em><small>{excerpt(passage, question)}</small></span>
      </button>; })}
    </div>}
    {state === "done" && !answer && !passages.length && <p className="ask-note">書裡也沒有找到相關的段落。可以換個說法，或直接寫卦名、爻名，例如「屯卦六二」。</p>}
  </article>;
}
