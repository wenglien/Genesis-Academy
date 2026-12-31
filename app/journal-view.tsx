"use client";

import { useEffect, useRef, useState } from "react";
import { needsCare } from "./ask";
import { Care } from "./care";
import { hexagrams } from "./content";
import { Gua, codeOf } from "./gua";
import { Icon } from "./icons";
import { JOURNAL_LIMITS, dateOf, frequentCards, isDue, journalText, positions, type JournalEntry } from "./journal";
import { dayNumber } from "./study-log.mjs";
import type { Journal } from "./use-journal";

const reminders: [label: string, days: number | null][] = [["一週後", 7], ["兩週後", 14], ["一個月後", 30], ["不用提醒", null]];

function Reminders({ value, onChange, name }: { value: number | null; onChange: (days: number | null) => void; name: string }) {
  return <fieldset className="journal-remind"><legend>什麼時候回來看？</legend>{reminders.map(([label, days]) => <label key={label}><input type="radio" name={name} checked={value === days} onChange={() => onChange(days)} /><span>{label}</span></label>)}</fieldset>;
}

type SaveProps = { signedIn: boolean; saved: boolean; problem: string; onSave: (plan: string, days: number | null) => void; onView: () => void };

/** 抽完牌之後，把這一次存進日記。要自己按才會存。 */
export function JournalSave({ signedIn, saved, problem, onSave, onView }: SaveProps) {
  const [plan, setPlan] = useState("");
  const [days, setDays] = useState<number | null>(14);
  if (saved) return <section className="journal-save is-saved" aria-live="polite">
    <Icon name="check" /><div><h4>已經存進占問日記</h4><p>到了約好的日子，首頁會提醒你回來看看。</p></div>
    <button className="write-button is-plain" onClick={onView}>看這一則</button>
  </section>;
  return <section className="journal-save">
    <h4>存進占問日記</h4>
    <p>過一陣子回來對照：當初想的，和後來發生的，有什麼不同？</p>
    <label htmlFor="journal-plan">我打算先做的一小步</label>
    <textarea id="journal-plan" rows={2} value={plan} maxLength={JOURNAL_LIMITS.plan} onChange={(event) => setPlan(event.target.value)} placeholder="例如：這週先和主管談一次，問清楚期望。" />
    <Reminders name="journal-save-remind" value={days} onChange={setDays} />
    {problem && <p className="journal-problem" role="alert">{problem}</p>}
    <button className="primary-button" onClick={() => onSave(plan.trim(), days)}>存進日記</button>
    <small>{signedIn ? "問題、三張牌和解讀會存到你的帳號，只有你看得到，隨時可以刪除。" : "先存在這台裝置，只有你看得到。登入後會跟著帳號走。"}</small>
  </section>;
}

type ViewProps = {
  journal: Journal;
  /** 正在看哪一則；null 是清單。 */
  id: number | null;
  today: number;
  signedIn: boolean;
  onOpen: (id: number) => void;
  onList: () => void;
  onCast: () => void;
  onHexagram: (number: number) => void;
};

export function JournalView({ journal, id, today, signedIn, onOpen, onList, onCast, onHexagram }: ViewProps) {
  const { entries, problem } = journal;
  const entry = id === null ? undefined : entries.find((item) => item.id === id);
  if (entry) return <EntryView key={entry.id} journal={journal} entry={entry} today={today} onList={onList} onHexagram={onHexagram} />;

  const due = entries.filter((item) => isDue(item, today));
  const others = entries.filter((item) => !isDue(item, today));
  const months = [...new Set(others.map((item) => dateOf(item.id).month))];
  const often = frequentCards(entries);
  const looked = entries.filter(({ outcome }) => outcome.trim()).length;

  async function download() {
    const name = `占問日記-${dateOf(Date.now()).stamp}.txt`;
    const file = new File([journalText(entries)], name, { type: "text/plain" });
    // 從主畫面開啟的 iPhone、iPad 不能直接下載，改用系統分享存到「檔案」。
    if (window.matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; } catch (error) { if (error instanceof DOMException && error.name === "AbortError") return; }
    }
    const link = Object.assign(document.createElement("a"), { href: URL.createObjectURL(file), download: name });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
  }

  return <section className="section-block journal" id="journal">
    <div className="section-title"><div><p className="section-kicker">寫下來，再回頭看</p><h2>占問日記</h2></div><p>{signedIn ? "只有你看得到，會自動同步到你的帳號。" : "目前只存在這台裝置的瀏覽器裡，登入後會跟著帳號走。"}</p></div>
    {problem && <p className="journal-problem" role="alert">{problem}</p>}
    {id !== null && entries.length > 0 && <p className="journal-problem" role="status">找不到這一則，可能已經在別的裝置刪掉了。</p>}

    {!entries.length ? <div className="journal-empty">
      <span aria-hidden="true">{[3, 5, 64].map((number) => <Gua code={codeOf(number)} key={number} />)}</span>
      <h3>還沒有日記</h3>
      <p>抽完三張牌之後，按「存進日記」，寫下打算先做的一小步。過一兩週，再回來看後來怎麼了。</p>
      <button className="primary-button" onClick={onCast}>去抽三張牌</button>
    </div> : <>
      {due.length > 0 && <section className="journal-due"><h3>該回頭看看了</h3><div className="list">{due.map((item) => <Row entry={item} today={today} onOpen={onOpen} key={item.id} />)}</div></section>}
      {entries.length >= 3 && <dl className="journal-sum">
        <div><dt>問過</dt><dd>{entries.length}<small>件事</small></dd></div>
        <div><dt>回頭看過</dt><dd>{looked}<small>件</small></dd></div>
        {often.length > 0 && <div><dt>常抽到</dt><dd className="journal-often">{often.map(({ number, count }) => <button onClick={() => onHexagram(number)} key={number}><Gua code={codeOf(number)} />{hexagrams[number - 1].name}<small>{count} 次</small></button>)}</dd></div>}
      </dl>}
      {months.map((month) => <section className="journal-month" key={month}><h3>{month}</h3><div className="list">{others.filter((item) => dateOf(item.id).month === month).map((item) => <Row entry={item} today={today} onOpen={onOpen} key={item.id} />)}</div></section>)}
      <div className="journal-tools"><button className="primary-button" onClick={onCast}>再抽一次</button><button className="write-button is-plain" onClick={() => void download()}>匯出全部日記</button></div>
    </>}
  </section>;
}

function Row({ entry, today, onOpen }: { entry: JournalEntry; today: number; onOpen: (id: number) => void }) {
  const { id, question, cards, remind, outcome } = entry;
  const state = outcome.trim() ? "已經回顧" : isDue(entry, today) ? "該回顧了" : remind !== null ? `${remind - today} 天後回顧` : "";
  return <button className="row journal-row" onClick={() => onOpen(id)}>
    <span className="row-text"><small>{dateOf(id).day}{state && <em className={isDue(entry, today) ? "is-due" : ""}>{state}</em>}</small><b>{question}</b></span>
    <span className="journal-cards" role="img" aria-label={cards.map((card) => `${hexagrams[card - 1].name}卦`).join("、")}>{cards.map((card, index) => <Gua code={codeOf(card)} key={index} />)}</span>
    <Icon name="forward" />
  </button>;
}

const SAVE_AFTER = 700;

function EntryView({ journal, entry, today, onList, onHexagram }: { journal: Journal; entry: JournalEntry; today: number; onList: () => void; onHexagram: (number: number) => void }) {
  const [draft, setDraft] = useState({ plan: entry.plan, outcome: entry.outcome });
  const [state, setState] = useState("");
  const [deleting, setDeleting] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** 還沒存的內容。停筆一下就存；離開這一頁、切到別的 App 之前也會先存。 */
  const waiting = useRef<Partial<JournalEntry> | null>(null);
  const newest = useRef({ entry, save: journal.save });
  useEffect(() => { newest.current = { entry, save: journal.save }; }, [entry, journal.save]);

  function flush() {
    clearTimeout(timer.current);
    const change = waiting.current;
    if (!change) return;
    waiting.current = null;
    const done = newest.current.save({ ...newest.current.entry, ...change });
    if (!done) waiting.current = change;
    setState(done ? "已儲存" : "");
  }
  const latestFlush = useRef(flush);
  useEffect(() => { latestFlush.current = flush; });
  useEffect(() => {
    const onHide = () => { if (document.hidden) latestFlush.current(); };
    const onLeave = () => latestFlush.current();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onLeave);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onLeave);
      latestFlush.current();
    };
  }, []);

  function write(change: Partial<JournalEntry>, now = false) {
    waiting.current = { ...waiting.current, ...change };
    setState("儲存中…");
    clearTimeout(timer.current);
    if (now) flush(); else timer.current = setTimeout(() => latestFlush.current(), SAVE_AFTER);
  }

  const { id, question, cards, reading, remind } = entry;
  const passed = Math.max(0, today - dayNumber(new Date(id)));
  return <article className="topic journal-entry" id="journal" aria-labelledby="journal-question">
    <header>
      <button className="link-button" onClick={onList}><Icon name="back" />占問日記</button>
      <p className="section-kicker">{dateOf(id).stamp.slice(0, 4)} 年 {dateOf(id).day}{passed ? ` · ${passed} 天前` : " · 今天"}</p>
      <h2 id="journal-question">{question}</h2>
    </header>
    <div className="list journal-draw">{cards.map((card, index) => { const item = hexagrams[card - 1]; return <button className="row" onClick={() => onHexagram(card)} key={index}><Gua code={codeOf(card)} /><span className="row-text"><small>{positions[index]}</small><b>{item.name} · {item.theme}</b><small>{item.summary}</small></span><Icon name="forward" /></button>; })}</div>
    {reading && <details className="journal-reading"><summary>AI 當時的解讀</summary><p>{reading}</p></details>}
    <section>
      <label htmlFor="journal-entry-plan">當時打算先做的一小步</label>
      <textarea id="journal-entry-plan" rows={2} value={draft.plan} maxLength={JOURNAL_LIMITS.plan} onChange={(event) => { setDraft({ ...draft, plan: event.target.value }); write({ plan: event.target.value }); }} onBlur={flush} placeholder="還沒寫下打算做什麼。" />
    </section>
    <section className={isDue(entry, today) ? "is-due" : ""}>
      <label htmlFor="journal-entry-outcome">後來怎麼了？</label>
      <p>做了那一小步嗎？事情和當初想的，哪裡一樣、哪裡不一樣？</p>
      <textarea id="journal-entry-outcome" rows={5} value={draft.outcome} maxLength={JOURNAL_LIMITS.outcome} onChange={(event) => { setDraft({ ...draft, outcome: event.target.value }); write({ outcome: event.target.value }); }} onBlur={flush} placeholder="照實寫就好，不必證明卦準不準。" />
      {!draft.outcome.trim() && <div className="journal-later"><span>{remind === null ? "沒有設定提醒" : remind <= today ? "約好的日子到了" : `${remind - today} 天後提醒`}</span>{([["一週後再問我", 7], ["一個月後再問我", 30], ["不用提醒", null]] as const).map(([label, days]) => <button onClick={() => write({ remind: days === null ? null : today + days }, true)} key={label}>{label}</button>)}</div>}
    </section>
    {needsCare(`${question}${draft.plan}${draft.outcome}`) && <Care />}
    <p className="journal-state" role="status">{journal.problem ? "" : state}</p>
    {journal.problem && <p className="journal-problem" role="alert">{journal.problem}</p>}
    <footer>{deleting
      ? <><p>確定要刪除這一則嗎？所有裝置上的都會刪掉，無法復原。</p><button className="write-button is-plain" onClick={() => setDeleting(false)}>取消</button><button className="write-button is-plain is-danger" onClick={() => { clearTimeout(timer.current); waiting.current = null; if (journal.remove(id)) onList(); }}>刪除</button></>
      : <button className="link-button" onClick={() => setDeleting(true)}>刪除這一則</button>}</footer>
  </article>;
}
