"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { beginnerLessons, type LessonFigure } from "./beginner-lessons";
import { hexagrams } from "./content";
import { Figure, Gua, codeOf } from "./gua";
import { HexagramScene } from "./scenery";
import { Options } from "./scenario-practice";

type Props = {
  id: number;
  done: boolean;
  onFinish: (id: number) => void;
  onBack: () => void;
  onLesson: (id: number) => void;
  onQuiz: (id: number) => void;
  onHexagram: (number: number) => void;
  /** 原本的深度教材，收在最後的展開區。 */
  children: ReactNode;
};
type Page = { name: string; title: string; body: string; figure?: LessonFigure };

/** 一課六步，對應六條爻：每完成一步，就由下往上畫好一條。 */
export function BeginnerReader({ id, done, onFinish, onBack, onLesson, onQuiz, onHexagram, children }: Props) {
  const lesson = beginnerLessons[id - 1];
  const hexagram = hexagrams[lesson.hexagram - 1];
  const [step, setStep] = useState(0);
  const [reached, setReached] = useState(done ? 6 : 0);
  const [picked, setPicked] = useState<number[]>([]);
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

  useEffect(() => {
    if (!moved.current) return;
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [step]);

  function goTo(next: number) {
    moved.current = true;
    if (next === 6) onFinish(id);
    setStep(next);
    setReached(Math.max(reached, next));
  }

  return <section className="lesson-reader beginner-reader">
    <aside>
      <button className="back-button" onClick={onBack}>← 返回課程列表</button>
      <span>第 {String(id).padStart(2, "0")} 課</span>
      <h2>{lesson.title}</h2>
      <Gua code={codeOf(lesson.hexagram)} drawn={finished ? 6 : Math.max(step, reached)} hot={finished ? [] : [step + 1]} label={`這一課共六步，已完成 ${reached} 步`} />
      <ol className="reader-steps">{names.map((name, index) => <li key={name}><button className={step === index ? "active" : ""} onClick={() => goTo(index)} disabled={index > reached} aria-current={step === index ? "step" : undefined}>{name}{index < reached && <b>✓</b>}</button></li>)}</ol>
    </aside>
    <article>
      {step < 5 && <div className="beginner-page">
        <p className="section-kicker">{pages[step].name} · {step + 1}／6</p>
        <h3 ref={heading} tabIndex={-1}>{pages[step].title}</h3>
        {pages[step].figure && <Figure figure={pages[step].figure!} />}
        <p className={step === 0 ? "beginner-answer" : ""}>{pages[step].body}</p>
      </div>}
      {step === 5 && <div className="beginner-page">
        <p className="section-kicker">小測一題 · 6／6</p>
        <h3 ref={heading} tabIndex={-1}>{lesson.check.q}</h3>
        <Options options={lesson.check.options.map((text, index) => ({ text, feedback: index === lesson.check.answer ? lesson.check.why : "不是這個，再想一下。" }))} picked={picked} answer={lesson.check.answer} onChoose={(index) => setPicked([...picked, index])} />
      </div>}
      {!finished && <div className="reader-actions"><button onClick={() => goTo(step - 1)} disabled={step === 0}>← 上一步</button><button className="complete-button" onClick={() => goTo(step + 1)} disabled={step === 5 && !solved && !done}>{step === 5 ? "完成這一課 ✓" : step === 4 ? "試一題 →" : "下一步 →"}</button></div>}

      {finished && <div className="beginner-page">
        <p className="section-kicker">完成第 {id} 課</p>
        <h3 ref={heading} tabIndex={-1}>你畫好了{hexagram.name}卦</h3>
        <HexagramScene number={lesson.hexagram} />
        <p className="beginner-answer">{hexagram.summary}</p>
        <dl>{lesson.words.map(([term, meaning]) => <div key={term}><dt>{term}</dt><dd>{meaning}</dd></div>)}</dl>
        <div className="lesson-practice"><b>今天可以試試</b><p>{lesson.task}</p></div>
        <div className="beginner-links"><button onClick={() => onHexagram(lesson.hexagram)}>認識{hexagram.name}卦</button><button onClick={() => onQuiz(id)}>做本階段測驗</button></div>
        <details className="beginner-deep"><summary><span>想學更深：原典、推導與完整案例</span><b>＋</b></summary>{children}</details>
        <div className="reader-actions"><button onClick={() => onLesson(id - 1)} disabled={id === 1}>← 上一課</button><button className="complete-button" onClick={() => id < beginnerLessons.length ? onLesson(id + 1) : onBack()}>{id < beginnerLessons.length ? "下一課 →" : "回課程列表"}</button></div>
      </div>}
    </article>
  </section>;
}
