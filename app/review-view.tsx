"use client";

import { useEffect, useRef, useState } from "react";
import { Mascot } from "./mascot";
import { Pips } from "./study-record";
import { LEARNED, type Progress } from "./progress";
import { PER_SESSION, dueKeys, reviewQuestions, reviewSummary, shuffledOptions } from "./review";
import { Options } from "./scenario-practice";

type Props = {
  review: Progress["review"];
  today: number;
  onAnswer: (key: string, right: boolean) => void;
  onLesson: (id: number) => void;
  onQuiz: () => void;
};
type Session = { keys: string[]; at: number; picked: number[]; right: boolean[] };

/** 錯題複習：一次三題，只看第一次選的對不對；選錯可以再選到對為止。 */
export function ReviewView({ review, today, onAnswer, onLesson, onQuiz }: Props) {
  const [session, setSession] = useState<Session | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const at = session?.at;
  useEffect(() => { if (at !== undefined) { heading.current?.focus({ preventScroll: true }); window.scrollTo({ top: 0, behavior: "instant" }); } }, [at]);

  const { due, learning, learned, next } = reviewSummary(review, today);
  const start = () => setSession({ keys: dueKeys(review, today).slice(0, PER_SESSION), at: 0, picked: [], right: [] });

  if (session && session.at < session.keys.length) {
    const { keys, picked, right } = session;
    const question = reviewQuestions.get(keys[session.at])!;
    const { options, answer } = shuffledOptions(question, today);
    const solved = picked.includes(answer);
    const choose = (index: number) => {
      if (!picked.length) onAnswer(question.key, index === answer);
      setSession({ ...session, picked: [...picked, index], right: picked.length ? right : [...right, index === answer] });
    };
    return <article className="topic review" id="review">
      <p className="section-kicker">第 {session.at + 1} 題，共 {keys.length} 題 · {question.from}</p>
      <h2 ref={heading} tabIndex={-1}>{question.q}</h2>
      <Options cheer options={options} picked={picked} answer={answer} onChoose={choose} />
      {solved && <div className="review-next">
        <button className="link-button" onClick={() => onLesson(question.lessonId)}>回到第 {question.lessonId} 課看看</button>
        <button className="primary-button" onClick={() => setSession({ ...session, at: session.at + 1, picked: [] })}>{session.at + 1 < keys.length ? "下一題" : "看結果"}</button>
      </div>}
    </article>;
  }

  if (session) return <article className="topic review" id="review">
    <p className="section-kicker">今天的複習</p>
    <Mascot mood={session.right.every(Boolean) ? "joy" : "wink"} size={104} />
    <h2 ref={heading} tabIndex={-1}>答對 {session.right.filter(Boolean).length} 題，共 {session.keys.length} 題</h2>
    <ol className="review-result">{session.keys.map((key, index) => { const question = reviewQuestions.get(key)!, [level, day] = review[key] ?? [0, today + 1]; return <li className={session.right[index] ? "is-right" : ""} key={key}><span aria-label={session.right[index] ? "答對" : "答錯"}>{session.right[index] ? "✓" : "✕"}</span><p>{question.q}<small>{level >= LEARNED ? "記牢了，不再出現" : `${Math.max(1, day - today)} 天後再考一次`}</small></p><Pips value={level} total={LEARNED} /></li>; })}</ol>
    <div className="review-next">{due > 0 ? <button className="primary-button" onClick={start}>再複習 {Math.min(PER_SESSION, due)} 題</button> : <button className="write-button is-plain" onClick={() => setSession(null)}>完成</button>}</div>
  </article>;

  return <section className="section-block review" id="review">
    <div className="section-title"><div><p className="section-kicker">忘記之前，再考一次</p><h2>錯題複習</h2></div><p>答錯的題目隔天再考；答對就隔更久。連續答對四次，就算記牢了。</p></div>
    <dl className="journal-sum">
      <div><dt>今天要複習</dt><dd>{due}<small>題</small></dd></div>
      <div><dt>還在學</dt><dd>{learning}<small>題</small></dd></div>
      <div><dt>記牢了</dt><dd>{learned}<small>題</small></dd></div>
    </dl>
    <div className="review-start">{due > 0
      ? <><p>一次 {Math.min(PER_SESSION, due)} 題，大約一分鐘。</p><button className="primary-button" onClick={start}>開始複習</button></>
      : <><Mascot mood="calm" size={72} /><p>{next !== null ? `今天沒有要複習的。下一次在 ${next - today} 天後。` : learned ? "錯題都記牢了，很厲害。" : "目前沒有錯題。課程小測和綜合測驗裡答錯的題目，會自動放到這裡。"}</p><button className="primary-button" onClick={onQuiz}>去做綜合測驗</button></>}</div>
  </section>;
}
