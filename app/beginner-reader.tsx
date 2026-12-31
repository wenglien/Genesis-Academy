"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { beginnerLessons, type LessonFigure } from "./beginner-lessons";
import { hexagrams } from "./content";
import { deeperLessons } from "./deeper-lessons";
import { Figure, Gua, codeOf } from "./gua";
import { Icon } from "./icons";
import { HexagramScene } from "./scenery";
import { Options } from "./scenario-practice";

type Props = {
  id: number;
  /** 直接從第幾步開始；null 是從頭。 */
  startAt?: number | null;
  done: boolean;
  deeperDone: boolean;
  /** 第一次作答的結果，給錯題複習用。key 見 review.ts。 */
  onAnswer: (key: string, right: boolean) => void;
  onFinish: (id: number) => void;
  onDeeper: (id: number) => void;
  onBack: () => void;
  onLesson: (id: number) => void;
  onQuiz: (id: number) => void;
  onHexagram: (number: number) => void;
  onWrite: (id: number) => void;
  /** 原本的深度教材，放在「原典資料」。 */
  children: ReactNode;
};
type Page = { name: string; title: string; body: string; figure?: LessonFigure };

/** 0–5 是基礎六步，6 是完成頁，7–11 是深入五步，12 是原典資料。 */
const DEEPER = 7;
const SOURCE = 12;
const deeperNames = ["背後的道理", "讀一句原文", "跟著解一次", "常見誤會", "進階兩題"];

/** 在書裡的哪一種頁，對到課程的第幾步。 */
const stepOfPart: Record<string, number> = { open: 0, points: 1, example: 3, check: 5, why: 7, text: 8, walk: 9, result: 9, myths: 10, tests: 11 };
export const stepOf = (part: string) => stepOfPart[part] ?? 0;
type Place = { step: number; reached: number; picked: number[]; deeperPicked: number[][] };
/** 每一課讀到哪一步。只在記憶體裡，讓使用者從別處回來時接著讀。 */
const places = new Map<number, Place>();
export const lessonStep = (id: number) => places.get(id)?.step ?? 0;

/** 一課六步，對應六條爻：每完成一步，就由下往上畫好一條。深入部分不上鎖，想看隨時可以看。 */
export function BeginnerReader({ id, startAt = null, done, deeperDone, onAnswer, onFinish, onDeeper, onBack, onLesson, onQuiz, onHexagram, onWrite, children }: Props) {
  const lesson = beginnerLessons[id - 1];
  const deeper = deeperLessons[id - 1];
  const hexagram = hexagrams[lesson.hexagram - 1];
  const kept = startAt === null ? undefined : places.get(id);
  const [step, setStep] = useState(startAt ?? 0);
  const [reached, setReached] = useState(Math.max(done ? 6 : 0, kept?.reached ?? 0, startAt !== null && startAt < 6 ? startAt : 0));
  const [picked, setPicked] = useState<number[]>(kept?.picked ?? []);
  const [deeperPicked, setDeeperPicked] = useState<number[][]>(kept?.deeperPicked ?? [[], []]);
  useEffect(() => { places.set(id, { step, reached, picked, deeperPicked }); }, [deeperPicked, id, picked, reached, step]);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  const pages: Page[] = [
    { name: "一句話答案", title: "先用一句話說", body: lesson.answer, figure: lesson.figure },
    ...lesson.points.map((point, index) => ({ name: `重點${"一二三"[index]}`, ...point })),
    { name: "生活例子", title: "放進生活裡看", ...lesson.example },
  ];
  const names = [...pages.map((page) => page.name), "小測一題"];
  const finished = step === 6;
  const solved = picked.includes(lesson.check.answer);
  const inDeeper = step >= DEEPER && step < SOURCE;
  const deeperSolved = deeper.tests.every((test, index) => deeperPicked[index].includes(test.answer));
  const parts = [
    { name: "基礎", note: "六步", start: 0, active: step < DEEPER },
    { name: "深入", note: "五步", start: DEEPER, active: inDeeper },
    { name: "原典資料", note: "", start: SOURCE, active: step === SOURCE },
  ];

  useEffect(() => {
    if (!moved.current) return;
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [step]);

  function goTo(next: number) {
    moved.current = true;
    if (next === 6) onFinish(id);
    if (step === SOURCE - 1 && next === SOURCE && deeperSolved) onDeeper(id);
    setStep(next);
    if (next < DEEPER) setReached(Math.max(reached, next));
  }

  return <section className="lesson-reader beginner-reader">
    <aside>
      <button className="back-button" onClick={onBack}>← 返回課程列表</button>
      <span>第 {String(id).padStart(2, "0")} 課</span>
      <h2>{lesson.title}</h2>
      <Gua code={codeOf(lesson.hexagram)} drawn={finished ? 6 : step < 6 ? Math.max(step, reached) : reached} hot={step < 6 ? [step + 1] : []} label={`這一課共六步，已完成 ${reached} 步`} />
      {step >= DEEPER ? <ol className="reader-steps">{deeperNames.map((name, index) => <li key={name}><button className={step === DEEPER + index ? "active" : ""} onClick={() => goTo(DEEPER + index)} aria-current={step === DEEPER + index ? "step" : undefined}>{name}{deeperDone && <b>✓</b>}</button></li>)}</ol>
        : <ol className="reader-steps">{names.map((name, index) => <li key={name}><button className={step === index ? "active" : ""} onClick={() => goTo(index)} disabled={index > reached} aria-current={step === index ? "step" : undefined}>{name}{index < reached && <b>✓</b>}</button></li>)}</ol>}
      <button className="write-button" onClick={() => onWrite(id)}><Icon name="pen" />在書本上寫筆記</button>
    </aside>
    <article>
      <nav className="reader-parts" aria-label="這一課的三個部分">{parts.map((part) => <button className={part.active ? "selected" : ""} onClick={() => goTo(part.start)} aria-current={part.active ? "true" : undefined} key={part.name}>{part.name}{part.note && <small>{part.note}</small>}</button>)}</nav>
      {step < 5 && <div className="beginner-page">
        <p className="section-kicker">{pages[step].name} · {step + 1}／6</p>
        <h3 ref={heading} tabIndex={-1}>{pages[step].title}</h3>
        {pages[step].figure && <Figure figure={pages[step].figure!} />}
        <p className={step === 0 ? "beginner-answer" : ""}>{pages[step].body}</p>
      </div>}
      {step === 5 && <div className="beginner-page">
        <p className="section-kicker">小測一題 · 6／6</p>
        <h3 ref={heading} tabIndex={-1}>{lesson.check.q}</h3>
        <Options cheer options={lesson.check.options.map((text, index) => ({ text, feedback: index === lesson.check.answer ? lesson.check.why : "不是這個，再想一下。" }))} picked={picked} answer={lesson.check.answer} onChoose={(index) => { if (!picked.length) onAnswer(`c${id}`, index === lesson.check.answer); setPicked([...picked, index]); }} />
      </div>}
      {step < 6 && <div className="reader-actions"><button onClick={() => goTo(step - 1)} disabled={step === 0}>← 上一步</button><button className="complete-button" onClick={() => goTo(step + 1)} disabled={step === 5 && !solved && !done}>{step === 5 ? "完成這一課 ✓" : step === 4 ? "試一題 →" : "下一步 →"}</button></div>}

      {finished && <div className="beginner-page">
        <p className="section-kicker">完成第 {id} 課</p>
        <h3 ref={heading} tabIndex={-1}>你畫好了{hexagram.name}卦</h3>
        <HexagramScene number={lesson.hexagram} />
        <p className="beginner-answer">{hexagram.summary}</p>
        <dl>{lesson.words.map(([term, meaning]) => <div key={term}><dt>{term}</dt><dd>{meaning}</dd></div>)}</dl>
        <div className="lesson-practice"><b>今天可以試試</b><p>{lesson.task}</p></div>
        <div className="beginner-links"><button onClick={() => onHexagram(lesson.hexagram)}>認識{hexagram.name}卦</button><button onClick={() => onQuiz(id)}>做本階段測驗</button></div>
        <div className="deeper-invite"><div><b>接著把這一課讀透</b><p>{deeper.why.title}</p></div><button className="complete-button" onClick={() => goTo(DEEPER)}>{deeperDone ? "再讀一次深入" : "繼續深入"} →</button></div>
        <LessonNav id={id} onLesson={onLesson} onBack={onBack} />
      </div>}

      {inDeeper && <div className="beginner-page deeper-page">
        <p className="section-kicker">{deeperNames[step - DEEPER]} · {step - DEEPER + 1}／5</p>
        {step === DEEPER && <>
          <h3 ref={heading} tabIndex={-1}>{deeper.why.title}</h3>
          {deeper.why.figure && <Figure figure={deeper.why.figure} />}
          {deeper.why.body.map((text) => <p key={text}>{text}</p>)}
        </>}
        {step === DEEPER + 1 && <>
          <h3 ref={heading} tabIndex={-1}>先看字，再看整句</h3>
          <blockquote><p>{deeper.text.quote}</p><footer>{deeper.text.source}</footer></blockquote>
          <dl>{deeper.text.words.map(([term, meaning]) => <div key={term}><dt>{term}</dt><dd>{meaning}</dd></div>)}</dl>
          <h4>白話</h4><p>{deeper.text.plain}</p>
          <h4>這句話多告訴我們什麼</h4><p>{deeper.text.insight}</p>
        </>}
        {step === DEEPER + 2 && <>
          <h3 ref={heading} tabIndex={-1}>{deeper.walk.title}</h3>
          <p>{deeper.walk.setting}</p>
          {deeper.walk.figure && <Figure figure={deeper.walk.figure} />}
          <ol className="deeper-steps">{deeper.walk.steps.map((item, index) => <li key={item.title}><span>{index + 1}</span><div><b>{item.title}</b><p>{item.body}</p></div></li>)}</ol>
          <div className="deeper-result"><b>最後怎麼說</b><p>{deeper.walk.result}</p></div>
        </>}
        {step === DEEPER + 3 && <>
          <h3 ref={heading} tabIndex={-1}>很多人會這樣想</h3>
          <div className="deeper-myths">{deeper.myths.map((item) => <div key={item.wrong}><p><b>誤會</b>{item.wrong}</p><p><b>其實</b>{item.right}</p></div>)}</div>
        </>}
        {step === DEEPER + 4 && <>
          <h3 ref={heading} tabIndex={-1}>換你想一想</h3>
          {deeper.tests.map((test, index) => <section className="deeper-test" key={test.q}><h4>{index + 1}. {test.q}</h4><Options cheer options={test.options} picked={deeperPicked[index]} answer={test.answer} onChoose={(choice) => { if (!deeperPicked[index].length) onAnswer(`d${id}-${index + 1}`, choice === test.answer); setDeeperPicked(deeperPicked.map((list, at) => at === index ? [...list, choice] : list)); }} /></section>)}
        </>}
      </div>}
      {inDeeper && <div className="reader-actions"><button onClick={() => goTo(step - 1)} disabled={step === DEEPER}>← 上一步</button><button className="complete-button" onClick={() => goTo(step + 1)} disabled={step === SOURCE - 1 && !deeperSolved && !deeperDone}>{step === SOURCE - 1 ? "完成深入 ✓" : "下一步 →"}</button></div>}

      {step === SOURCE && <div className="beginner-page source-page">
        <p className="section-kicker">{deeperDone ? `第 ${id} 課已經讀透` : "給想查原文的你"}</p>
        <h3 ref={heading} tabIndex={-1}>原典、推導與完整案例</h3>
        <p>這裡用語比較深，不必一次讀完。需要查出處或準備教別人時，再回來看。</p>
        <div className="beginner-source">{children}</div>
        <LessonNav id={id} onLesson={onLesson} onBack={onBack} />
      </div>}
    </article>
  </section>;
}

function LessonNav({ id, onLesson, onBack }: Pick<Props, "id" | "onLesson" | "onBack">) {
  const last = id === beginnerLessons.length;
  return <div className="reader-actions"><button onClick={() => onLesson(id - 1)} disabled={id === 1}>← 上一課</button><button onClick={() => last ? onBack() : onLesson(id + 1)}>{last ? "回課程列表" : "下一課 →"}</button></div>;
}
