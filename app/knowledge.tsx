"use client";

import { Icon } from "./icons";
import { Figure } from "./gua";
import { TopicChart } from "./topic-chart";
import { topicGroups, topics } from "./yi-topics";

type Props = { id: number | null; onOpen: (id: number) => void; onList: () => void; onWrite: (id: number) => void };

/** 易學知識：沒有編號時是清單，有編號時是一篇。 */
export function Knowledge({ id, onOpen, onList, onWrite }: Props) {
  const topic = id ? topics[id - 1] : null;
  if (!id || !topic) return <section className="section-block" id="knowledge">
    <div className="section-title"><div><p className="section-kicker">課程之外</p><h2>易學知識</h2></div><p>書的來歷、讀原文的工具，還有你可能聽過的太極圖。想到再讀，不必照順序。</p></div>
    <div className="course-stages topic-groups">{topicGroups.map(({ title, note, from, to }) => <section key={title}>
      <h3>{title}<small>{note}</small></h3>
      <div className="list">{topics.slice(from - 1, to).map(({ title: name, answer }, index) => <button className="row" onClick={() => onOpen(from + index)} key={name}>
        <i className="topic-number">{from + index}</i>
        <span className="row-text"><b>{name}</b><small>{answer}</small></span>
        <Icon name="forward" />
      </button>)}</div>
    </section>)}</div>
  </section>;

  const { title, answer, quote, sections, table, remember } = topic;
  return <article className="topic" id="knowledge" aria-labelledby="topic-title">
    <header>
      <button className="link-button" onClick={onList}><Icon name="back" />易學知識</button>
      <p className="section-kicker">{topicGroups.find(({ from, to }) => id >= from && id <= to)?.title}</p>
      <h2 id="topic-title">{title}</h2>
      <p className="topic-answer">{answer}</p>
      <button className="write-button tablet-only" onClick={() => onWrite(id)}><Icon name="pen" />在書本上寫筆記</button>
    </header>
    {quote && <div className="hex-quote"><small>{quote.source}</small><blockquote>{quote.text}</blockquote><p>{quote.plain}</p></div>}
    {sections.map(({ title: name, body, figure }) => <section key={name}><h3>{name}</h3><p>{body}</p>{figure && <Figure figure={figure} />}</section>)}
    {table && <TopicChart table={table} />}
    <div className="topic-remember"><b>記得這一句</b><p>{remember}</p></div>
    <nav className="topic-turn" aria-label="上一篇與下一篇">
      {id > 1 ? <button onClick={() => onOpen(id - 1)}><Icon name="back" /><span><small>上一篇</small>{topics[id - 2].title}</span></button> : <i />}
      {id < topics.length && <button onClick={() => onOpen(id + 1)}><span><small>下一篇</small>{topics[id].title}</span><Icon name="forward" /></button>}
    </nav>
  </article>;
}
