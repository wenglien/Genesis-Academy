"use client";

import { useEffect, useRef, useState } from "react";
import { beginnerLessons } from "./beginner-lessons";
import { hexagrams } from "./content";
import { Gua, codeOf, lineNames } from "./gua";
import { Icon, topicIcons } from "./icons";
import { Mascot } from "./mascot";
import { HexagramScene } from "./scenery";
import { scenarioStepLabels, scenarios, type Scenario } from "./scenarios";

const kinds = ["全部", "生活提問", "棘手狀況"] as const;

type Props = {
  scenarioId: number | null;
  scores: Record<number, number>;
  onOpen: (id: number | null) => void;
  onFinish: (id: number, score: number) => void;
  onHexagram: (number: number) => void;
  onLesson: (id: number) => void;
};

export function ScenarioPractice({ scenarioId, scores, onOpen, onFinish, onHexagram, onLesson }: Props) {
  const [kind, setKind] = useState<(typeof kinds)[number]>("全部");
  const scenario = scenarios.find((item) => item.id === scenarioId);

  if (scenario) return <ScenarioCase key={scenario.id} scenario={scenario} onOpen={onOpen} onFinish={onFinish} onHexagram={onHexagram} onLesson={onLesson} />;

  const visible = scenarios.filter((item) => kind === "全部" || item.kind === kind);
  return <>
    <div className="section-title"><div><p className="section-kicker">換你當解卦的人</p><h2>實占情境練習</h2></div><p>對方坐在你面前，你會怎麼問、怎麼看、怎麼說？每題約三分鐘。</p></div>
    <div className="stage-tabs practice-tabs" role="group" aria-label="情境類型">{kinds.map((item) => <button className={kind === item ? "selected" : ""} onClick={() => setKind(item)} aria-pressed={kind === item} key={item}>{item}</button>)}</div>
    <div className="list practice-list">{visible.map((item) => <button className="row" onClick={() => onOpen(item.id)} key={item.id}>
      <span className="topic-seal"><Icon name={topicIcons[item.topic]} /></span>
      <span className="row-text"><b>{item.title}</b><small>{item.topic} · {item.asker}</small></span>
      {scores[item.id] !== undefined && <em>{scores[item.id]}／3</em>}<Icon name="forward" />
    </button>)}</div>
    <p className="practice-note">情境與人物皆為教學編寫，不是真實個案。解讀是現代教學詮釋，不是唯一答案。</p>
  </>;
}

function ScenarioCase({ scenario, onOpen, onFinish, onHexagram, onLesson }: Omit<Props, "scenarioId" | "scores"> & { scenario: Scenario }) {
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<number[][]>([[], [], []]);
  const [draft, setDraft] = useState("");
  const [showDemo, setShowDemo] = useState(false);
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const stepList = useRef<HTMLOListElement>(null);
  const moved = useRef(false);

  useEffect(() => {
    if (!moved.current) return;
    stepHeading.current?.focus({ preventScroll: true });
    // 讀卦這一步先停在剛出現的卦象，其餘直接到題目。
    (step === 1 ? stepList : stepHeading).current?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [step]);

  const { cast } = scenario;
  const from = hexagrams[cast.hexagram - 1];
  const to = hexagrams[cast.becomes - 1];
  const done = step === 3;
  const current = done ? null : scenario.steps[step];
  const choices = done ? [] : picked[step];
  const solved = current ? choices.includes(current.answer) : false;
  const score = scenario.steps.filter((item, index) => picked[index][0] === item.answer).length;
  const next = scenarios[scenario.id % scenarios.length];

  function choose(option: number) {
    if (solved || choices.includes(option)) return;
    setPicked((previous) => previous.map((list, index) => index === step ? [...list, option] : list));
  }

  function advance() {
    moved.current = true;
    if (step === 2) onFinish(scenario.id, score);
    setStep(step + 1);
  }

  function restart() {
    setPicked([[], [], []]);
    setShowDemo(false);
    setStep(0);
  }

  return <article className="practice-case">
    <button className="back-button" onClick={() => onOpen(null)}>← 所有情境</button>
    <header>
      <p className="section-kicker">{scenario.kind} · {scenario.topic}</p>
      <h2>{scenario.title}</h2>
      <div className="speech"><span className="topic-seal"><Icon name={topicIcons[scenario.topic]} /></span><blockquote><p>{scenario.quote}</p><footer>{scenario.asker}</footer></blockquote></div>
      <p className="practice-background"><b>你知道的背景</b>{scenario.background}</p>
    </header>

    <ol className="practice-steps" ref={stepList}>{scenarioStepLabels.map((label, index) => <li className={step === index ? "active" : step > index ? "done" : ""} aria-current={step === index ? "step" : undefined} key={label}><b>{step > index ? "✓" : index + 1}</b>{label}</li>)}</ol>

    {step > 0 && <section className="cast-panel" aria-label="起卦結果">
      <div className="cast-figures">
        <figure><Gua code={codeOf(cast.hexagram)} hot={[cast.line]} label={`本卦${from.name}，${lineNames[cast.line - 1]}爻動`} /><figcaption><small>本卦</small><b>{from.name}</b></figcaption></figure>
        <span aria-hidden="true">→</span>
        <figure><Gua code={codeOf(cast.becomes)} label={`之卦${to.name}`} /><figcaption><small>之卦</small><b>{to.name}</b></figcaption></figure>
      </div>
      <div className="cast-scenes"><HexagramScene number={cast.hexagram} badge={false} /><HexagramScene number={cast.becomes} badge={false} /></div>
      <div className="cast-text"><p className="cast-line">{cast.lineText}</p><p>{from.name}：{from.summary}</p><p>動在{lineNames[cast.line - 1]}爻，變成{to.name}：{to.summary}</p></div>
    </section>}

    {current && <section className="practice-question">
      <h3 ref={stepHeading} tabIndex={-1}>{current.prompt}</h3>
      <Options options={current.options} picked={choices} answer={current.answer} onChoose={choose} />
      {solved ? <button className="primary-button" onClick={advance}>{["看起卦結果", "練習怎麼說", "完成並看示範"][step]}<span>→</span></button> : <p className="practice-hint">{choices.length ? "再選一次，看看另一種做法。" : "選一個你真的會做的反應。"}</p>}
    </section>}

    {done && <section className="practice-result">
      <h3 ref={stepHeading} tabIndex={-1}>第一次就選對 {score}／3</h3>
      <label htmlFor="practice-draft"><b>換你說一遍</b><span>假設對方就在面前，用自己的話寫三到五句。</span></label>
      <textarea id="practice-draft" rows={5} value={draft} onChange={(event) => setDraft(event.target.value)} />
      {showDemo ? <>
        <div className="practice-demo"><b>示範說法</b><p>{scenario.demo}</p></div>
        <div className="practice-followups"><b>可以接著問</b><ul>{scenario.followUps.map((item) => <li key={item}>{item}</li>)}</ul></div>
      </> : <button className="primary-button" onClick={() => setShowDemo(true)}>對照示範說法<span>→</span></button>}
      <div className="practice-boundary"><b>這一題的界線</b><p>{scenario.boundary}</p></div>
      <div className="practice-links"><b>回到基礎</b>
        {[from, to].map((item) => <button onClick={() => onHexagram(item.number)} key={item.number}>{item.symbol} {item.name}卦完整解讀</button>)}
        {scenario.lessons.map((id) => <button onClick={() => onLesson(id)} key={id}>第 {id} 課 · {beginnerLessons[id - 1].title}</button>)}
      </div>
      <div className="practice-actions"><button onClick={restart}>再練一次</button><button className="primary-button" onClick={() => onOpen(next.id)}>下一個情境<span>→</span></button></div>
    </section>}
  </article>;
}

type OptionsProps = { options: readonly { text: string; feedback: string }[]; picked: number[]; answer: number; onChoose: (index: number) => void; /** 小點要不要跳出來回應。只給課程和複習用，情境裡談的是別人的難處。 */ cheer?: boolean };

/** 情境與課程小測共用：選錯可以再選，選對才往下走。 */
export function Options({ options, picked, answer, onChoose, cheer }: OptionsProps) {
  const solved = picked.includes(answer);
  return <div>{options.map((option, index) => {
    const chosen = picked.includes(index);
    const correct = index === answer;
    return <div className={`practice-option ${chosen ? correct ? "correct" : "wrong" : ""}`} key={option.text}>
      <button onClick={() => onChoose(index)} disabled={solved || chosen}><span aria-hidden="true">{chosen ? correct ? "✓" : "✕" : ["甲", "乙", "丙"][index]}</span>{option.text}</button>
      <div role="status" className={cheer && chosen ? "is-cheering" : undefined}>{chosen && <>{cheer && <Mascot mood={correct ? "joy" : "wow"} size={58} />}<p>{option.feedback}</p></>}</div>
    </div>;
  })}</div>;
}
