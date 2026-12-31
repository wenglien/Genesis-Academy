"use client";

import { useEffect, useState } from "react";
import { hexagrams, trigrams } from "./content";
import { pairStudies } from "./deep-content";
import { Gua, codeOf } from "./gua";
import { hexagramDetails } from "./hexagram-details";
import { relationsOf } from "./hexagram-relations";
import { Icon } from "./icons";
import { HexagramScene } from "./scenery";
import { useSheet } from "./use-sheet";

type Props = {
  number: number;
  /** 手機上以全螢幕開啟時為 true。 */
  open: boolean;
  onTurn: (number: number) => void;
  onClose: () => void;
  onOpen: (number: number) => void;
  onWrite: (number: number) => void;
  onLesson: (id: number) => void;
};

// 彖傳與小象傳用到才下載，第一次打開網站不必等它。
let ready: typeof import("./hexagram-wings") | null = null;
function useWings(number: number) {
  const [wings, setWings] = useState(ready);
  useEffect(() => { if (!ready) import("./hexagram-wings").then((module) => { ready = module; setWings(module); }, () => { /* 沒有網路時，先只顯示經文 */ }); }, []);
  return wings?.hexagramWings[number - 1];
}

const natureOf = (name: string) => trigrams.find((item) => item.name === name)?.nature;

export function HexagramDetail({ number, open, onTurn, onClose, onOpen, onWrite, onLesson }: Props) {
  const item = hexagrams[number - 1];
  const detail = hexagramDetails[number - 1];
  const code = codeOf(number);
  const wings = useWings(number);
  const why = (index: number) => wings && <p className="hex-why"><em>小象：{wings.lines[index].text}</em>{wings.lines[index].plain}</p>;
  const { sheet, close } = useSheet(open, onClose);
  const pairInsight = pairStudies[Math.floor((number - 1) / 2)][2];

  return <article ref={sheet} className={`hexagram-detail ${open ? "mobile-open" : ""}`} id="hexagram-detail" role={open ? "dialog" : undefined} aria-modal={open || undefined} aria-label={`${item.name}卦解讀`} tabIndex={open ? -1 : undefined}>
    <nav className="mobile-modal-actions" aria-label="卦象閱讀控制">
      <button onClick={() => onTurn(number - 1)} disabled={number === 1} aria-label="上一卦"><Icon name="back" />{hexagrams[number - 2]?.name}</button>
      <button onClick={close} aria-label="關閉卦象解讀">完成</button>
      <button onClick={() => onTurn(number + 1)} disabled={number === 64} aria-label="下一卦">{hexagrams[number]?.name}<Icon name="forward" /></button>
    </nav>

    <header className="hex-header">
      <HexagramScene number={number} badge={false} />
      <div>
        <p className="section-kicker">第 {number} 卦 · {item.upper}上{item.lower}下</p>
        <h3><Gua code={code} /><span>{item.name}<small>{detail.zhuyin}</small></span></h3>
        <p className="hex-summary">{item.summary}</p>
        <button className="write-button" onClick={() => onWrite(number)}><Icon name="pen" />在書本上寫筆記</button>
      </div>
    </header>

    <div className="hex-body">
      <section>
        <h4>{item.name}卦代表什麼？</h4>
        <p>{detail.tension}</p>
        <h5>放進生活裡怎麼理解？</h5>
        <p>{detail.everydayScene}</p>
      </section>

      <section className="hex-advice">
        <div><h5>可以這樣做</h5><p>{detail.application}</p></div>
        <div><h5>最容易誤會什麼？</h5><p>{detail.misreading}</p></div>
      </section>

      <section>
        <h4>讀原文</h4>
        <div className="hex-quote"><small>本經 · 卦辭</small><blockquote>{detail.judgment}</blockquote><p>{detail.judgmentPlain}</p></div>
        {wings && <div className="hex-quote"><small>易傳 · 彖傳（為什麼這樣說）</small><blockquote>{wings.judgment.text}</blockquote><p>{wings.judgment.plain}</p></div>}
        <div className="hex-quote"><small>易傳 · 大象</small><blockquote>{detail.image}</blockquote><p>{detail.imagePlain}</p></div>
      </section>

      <section>
        <h4>從六爻看變化</h4>
        <p className="hex-note">六個階段，由下往上讀。紅色是正在看的那一爻，「小象」說明為什麼。</p>
        <ol className="hex-lines">
          {detail.lines.map((line, index) => <li key={line.name}><Gua code={code} hot={[index + 1]} /><div><b>{line.name}</b><blockquote>{line.text}</blockquote><p>{line.plain}</p>{why(index)}</div></li>)}
          {detail.extra && <li><Gua code={code} hot={[1, 2, 3, 4, 5, 6]} /><div><b>{detail.extra.name}</b><blockquote>{detail.extra.text}</blockquote><p>{detail.extra.plain}</p>{why(6)}</div></li>}
        </ol>
      </section>

      <section>
        <h4>上下卦怎麼形成這個處境</h4>
        <dl className="hex-parts">
          <div><Gua code={code.slice(3)} /><dt>外面 · {item.upper}</dt><dd>{natureOf(item.upper)}，{detail.outer}</dd></div>
          <div><Gua code={code.slice(0, 3)} /><dt>裡面 · {item.lower}</dt><dd>{natureOf(item.lower)}，{detail.inner}</dd></div>
        </dl>
      </section>

      <section>
        <h4>換個角度看</h4>
        <p>{pairInsight}</p>
        <div className="list">{relationsOf(number).map((relation) => <button className="row" onClick={() => onOpen(relation.number)} key={relation.kind}>
          <Gua code={codeOf(relation.number)} />
          <span className="row-text"><b>{hexagrams[relation.number - 1].name}卦</b><small>{relation.kind}：{relation.note}</small></span>
          <Icon name="forward" />
        </button>)}</div>
      </section>

      <footer className="hex-footer">
        <p>白話與舉例是本站的教學詮釋。卦義是處境與提醒，不是對結果的判決。</p>
        <button onClick={() => onLesson(10)}>學習讀卦方法</button>
        <a href={detail.url} target="_blank" rel="noreferrer">查看原典全文 ↗</a>
      </footer>
    </div>
  </article>;
}
