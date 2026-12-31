"use client";

import { useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from "react";
import { flushSync } from "react-dom";
import { beginnerLessons } from "./beginner-lessons";
import { glossary, hexagrams } from "./content";
import { hexagramDetails } from "./hexagram-details";
import { Icon } from "./icons";
import { scenarios } from "./scenarios";
import { topics } from "./yi-topics";

/** open：由分頁列的搜尋鈕打開（iPhone 與直放的 iPad）。 */
export type SearchHandle = { open: () => void };
const ideas = ["乾卦", "飛龍在天", "離職", "无咎", "陰陽"];

type Props = { ref?: Ref<SearchHandle>; onLesson: (id: number) => void; onHexagram: (number: number) => void; onScenario: (id: number) => void; onGlossary: () => void; onTopic: (id: number) => void };
type Result = { key: string; title: string; note: string; open: () => void };
const LIMIT = 6;

/** 原文裡的異體字與標點，搜尋時當成一樣，例如「無咎」也找得到「无咎」。 */
const plain = (text: string) => text.replace(/[\s\p{P}]/gu, "").replaceAll("无", "無").replaceAll("于", "於").toLowerCase();

/** 一次找遍課程、六十四卦（含每一條爻辭）、術語與情境。 */
export function Search({ ref, onLesson, onHexagram, onScenario, onGlossary, onTopic }: Props) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const keyword = plain(query);
  // iOS 只在點擊的當下允許叫出鍵盤，所以要先把畫面更新完，馬上移入焦點。
  useImperativeHandle(ref, () => ({ open: () => { flushSync(() => setOpen(true)); input.current?.focus(); } }), []);

  const groups = useMemo(() => {
    if (!keyword) return [];
    const has = (...texts: string[]) => texts.some((text) => plain(text).includes(keyword));
    const found: { name: string; items: Result[] }[] = [
      { name: "六十四卦", items: hexagrams.flatMap(({ number, name, theme, summary }) => {
        const detail = hexagramDetails[number - 1];
        const line = [...detail.lines, ...detail.extra ? [detail.extra] : []].find(({ name: label, text, plain: meaning }) => has(label + text, meaning));
        const direct = has(`${name}卦`, String(number), theme, summary);
        if (!direct && !line && !has(detail.judgment, detail.judgmentPlain, detail.image, detail.imagePlain)) return [];
        const note = direct ? summary : line ? `${line.name}：${line.text}` : has(detail.image, detail.imagePlain) ? detail.image : detail.judgment;
        // 卦名完全相同的排最前面，其次是卦名、主題相符。
        const rank = plain(name) === keyword || plain(`${name}卦`) === keyword ? 0 : direct ? 1 : 2;
        return [{ key: `h${number}`, title: `${name}卦 · ${theme}`, note, open: () => onHexagram(number), rank }];
      }).sort((a, b) => a.rank - b.rank) },
      { name: "課程", items: beginnerLessons.flatMap(({ title, answer, points, example }, index) => has(title, answer, example.body, ...points.map((point) => point.title + point.body)) ? [{ key: `l${index}`, title: `第 ${index + 1} 課 · ${title}`, note: answer, open: () => onLesson(index + 1) }] : []) },
      { name: "易學知識", items: topics.flatMap(({ title, answer, sections, table, quote }, index) => has(title, answer, quote?.text ?? "", ...sections.map((section) => section.title + section.body), ...table?.rows.map((row) => row.join(" ")) ?? []) ? [{ key: `t${index}`, title, note: answer, open: () => onTopic(index + 1) }] : []) },
      { name: "術語", items: glossary.flatMap(([term, meaning]) => has(term, meaning) ? [{ key: term, title: term, note: meaning, open: onGlossary }] : []) },
      { name: "實占情境", items: scenarios.flatMap(({ id, title, asker, quote, topic }) => has(title, asker, quote, topic) ? [{ key: `s${id}`, title, note: asker, open: () => onScenario(id) }] : []) },
    ];
    return found.filter(({ items }) => items.length);
  }, [keyword, onGlossary, onHexagram, onLesson, onScenario, onTopic]);

  useEffect(() => {
    // Safari 點按鈕時不會移動焦點，所以用「點到外面」判斷關閉，不用 blur。
    const onDown = (event: PointerEvent) => { if (!box.current?.contains(event.target as Node)) setOpen(false); };
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); input.current?.focus(); input.current?.select(); }
      if (event.key === "Escape") { setOpen(false); input.current?.blur(); }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onDown); document.removeEventListener("keydown", onKey); };
  }, []);

  function pick(result: Result) {
    setOpen(false);
    setQuery("");
    input.current?.blur();
    result.open();
  }

  return <div className={`search ${open ? "is-open" : ""}`} ref={box} role="search">
    <label className="search-wrap"><Icon name="search" /><input ref={input} type="search" value={query} onChange={(event) => { setQuery(event.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onKeyDown={(event) => { if (event.key === "Enter" && !event.nativeEvent.isComposing && groups[0]) pick(groups[0].items[0]); }} aria-label="搜尋課程、卦、爻辭與術語" placeholder="搜尋卦、課程" enterKeyHint="search" autoComplete="off" autoCorrect="off" /></label>
    <button className="search-cancel" onClick={() => { setOpen(false); setQuery(""); }}>取消</button>
    {open && !keyword && <div className="search-ideas"><h3>可以試試</h3>{ideas.map((idea) => <button onClick={() => { setQuery(idea); input.current?.focus(); }} key={idea}>{idea}</button>)}</div>}
    {open && keyword && <div className="search-results">
      {groups.map(({ name, items }) => <section key={name}><h3>{name}<small>{items.length > LIMIT ? `前 ${LIMIT} 筆，共 ${items.length} 筆` : ""}</small></h3>{items.slice(0, LIMIT).map((item) => <button className="row" onClick={() => pick(item)} key={item.key}><span className="row-text"><b>{item.title}</b><small>{item.note}</small></span></button>)}</section>)}
      {!groups.length && <p role="status">找不到「{query.trim()}」。可以試試卦名、爻辭裡的字，或「離職」「感情」這類情境。</p>}
    </div>}
  </div>;
}
