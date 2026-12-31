import { memo } from "react";
import { beginnerLessons } from "./beginner-lessons";
import { bookPages, CONTRAST_PER_PAGE, hexagramPage, lessonPage, ORDER_PER_PAGE, topicPage, TERMS_PER_PAGE, type BookPage, type LessonPage } from "./book-outline";
import { glossary, hexagrams } from "./content";
import { deeperLessons } from "./deeper-lessons";
import { Figure, Gua, codeOf } from "./gua";
import { hexagramDetails } from "./hexagram-details";
import { hexagramOrder } from "./hexagram-order";
import { hexagramWings, phrasesIn } from "./hexagram-wings";
import { hexagramYao } from "./hexagram-yao";
import { Emblem } from "./brand";
import { Mascot } from "./mascot";
import { TopicChart } from "./topic-chart";
import { frontOf, topicGroups, topics } from "./yi-topics";

const choices = "甲乙丙";
const correct = (feedback: string) => feedback.replace(/^對。/, "");

/** 答案像紙本習題一樣倒著印在頁尾，想好了再看。 */
function Answers({ items }: { items: string[] }) {
  return <div className="book-answers"><b>答案（倒著印，想好再看）</b>{items.map((item) => <p key={item}>{item}</p>)}</div>;
}

function Question({ title, options }: { title: string; options: string[] }) {
  return <section className="book-question"><h4>{title}</h4><ol>{options.map((option, index) => <li key={option}><i>{choices[index]}</i>{option}</li>)}</ol></section>;
}

function NoteLines({ title, hint }: { title: string; hint: string }) {
  return <><h3>{title}</h3><p className="book-hint">{hint}</p><div className="book-lines" /></>;
}

function LessonContent({ id, part }: { id: number; part: LessonPage }) {
  const lesson = beginnerLessons[id - 1];
  const { why, text, walk, myths, tests } = deeperLessons[id - 1];
  const half = Math.floor(walk.steps.length / 2);
  const steps = (from: number, to: number) => <ol className="book-steps">{walk.steps.slice(from, to).map((item, index) => <li key={item.title}><i>{from + index + 1}</i><div><b>{item.title}</b><p>{item.body}</p></div></li>)}</ol>;
  const point = ({ title, body, figure }: (typeof lesson.points)[number]) => <section className="book-point" key={title}><h4>{title}</h4><p>{body}</p>{figure && <Figure figure={figure} />}</section>;
  switch (part) {
    case "open": return <>
      <header className="book-opening"><div><p>第 {id} 課</p><h2>{lesson.title}</h2></div><Gua code={codeOf(lesson.hexagram)} /></header>
      <p className="book-answer">{lesson.answer}</p>
      {lesson.figure && <Figure figure={lesson.figure} />}
      <h4>先認識這幾個詞</h4>
      <dl>{lesson.words.map(([term, meaning]) => <div key={term}><dt>{term}</dt><dd>{meaning}</dd></div>)}</dl>
    </>;
    case "points": return <><h3>三個重點</h3>{lesson.points.slice(0, 2).map(point)}</>;
    case "example": return <>{point(lesson.points[2])}<h3>放進生活裡看</h3><p>{lesson.example.body}</p>{lesson.example.figure && <Figure figure={lesson.example.figure} />}</>;
    case "check": return <><h3>小測一題</h3><Question title={lesson.check.q} options={lesson.check.options} /><h4>今天可以試試</h4><p>{lesson.task}</p><Answers items={[`${choices[lesson.check.answer]}。${lesson.check.why}`]} /></>;
    case "why": return <><p className="book-part">深入 · 背後的道理</p><h3>{why.title}</h3>{why.figure && <Figure figure={why.figure} />}{why.body.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}</>;
    case "text": return <><p className="book-part">深入 · 讀一句原文</p><blockquote><p>{text.quote}</p><cite>{text.source}</cite></blockquote><dl>{text.words.map(([term, meaning]) => <div key={term}><dt>{term}</dt><dd>{meaning}</dd></div>)}</dl><h4>白話</h4><p>{text.plain}</p><h4>這句話多告訴我們什麼</h4><p>{text.insight}</p></>;
    case "walk": return <><p className="book-part">深入 · 跟著解一次</p><h3>{walk.title}</h3><p>{walk.setting}</p>{walk.figure && <Figure figure={walk.figure} />}{steps(0, half)}</>;
    case "result": return <>{steps(half, walk.steps.length)}<h4>最後怎麼說</h4><p>{walk.result}</p></>;
    case "myths": return <><p className="book-part">深入 · 常見誤會</p><h3>很多人會這樣想</h3>{myths.map((item) => <div className="book-myth" key={item.wrong}><p><b>誤會</b>{item.wrong}</p><p><b>其實</b>{item.right}</p></div>)}</>;
    case "tests": return <><p className="book-part">深入 · 進階兩題</p><h3>換你想一想</h3>{tests.map((item, index) => <Question title={`${index + 1}. ${item.q}`} options={item.options.map((option) => option.text)} key={item.q} />)}<Answers items={tests.map((item, index) => `${index + 1}. ${choices[item.answer]}。${correct(item.options[item.answer].feedback)}`)} /></>;
    case "note": return <NoteLines title="我的筆記" hint={lesson.title} />;
    case "note-2": return <NoteLines title="還想弄懂的事" hint={lesson.title} />;
  }
}

function HexagramContent({ number, part }: { number: number; part: "read" | "lines" | "yao1" | "yao2" | "tuan" | "image" }) {
  const item = hexagrams[number - 1];
  const detail = hexagramDetails[number - 1];
  const code = codeOf(number);
  if (part === "read") return <>
    <header className="book-opening"><div><p>第 {number} 卦 · {item.upper}上{item.lower}下</p><h2>{item.name}<small>{detail.zhuyin}</small></h2></div><Gua code={code} /></header>
    <blockquote><p>{detail.judgment}</p><cite>{detail.judgmentPlain}</cite></blockquote>
    <p className="book-answer">{item.summary}</p>
    <h4>這一卦真正難在哪裡</h4><p>{detail.tension}</p>
    <h4>放進生活裡</h4><p>{detail.everydayScene}</p>
  </>;
  const { judgment, lines: reasons } = hexagramWings[number - 1];
  if (part === "tuan") {
    // 彖傳特別長的那幾卦，少列幾個用語，才放得進一頁。
    const length = judgment.text.length + judgment.plain.length;
    const phrases = phrasesIn(judgment.text).slice(0, length > 250 ? 0 : length > 215 ? 1 : length > 185 ? 2 : 3);
    return <div className="book-tuan">
      <p className="book-part">易傳 · 彖傳</p>
      <h3>{item.name}卦為什麼這樣說</h3>
      <blockquote><p>{judgment.text}</p></blockquote>
      <h4>白話</h4><p>{judgment.plain}</p>
      {phrases.length > 0 && <><h4>彖傳常用的說法</h4><dl>{phrases.map(([term, meaning]) => <div key={term}><dt>{term}</dt><dd>{meaning}</dd></div>)}</dl></>}
      <div className="book-lines" />
    </div>;
  }
  if (part === "image") return <>
    <p className="book-part">易傳 · 小象傳</p>
    <h3>{item.name}卦每一條爻的理由</h3>
    <ol className="book-yao">{reasons.map(({ text, plain }, index) => <li key={index}>{index < 6 ? <Gua code={code[index]} /> : <i />}<b>{(detail.lines[index] ?? detail.extra!).name}</b><div><p>{text}</p><small>{plain}</small></div></li>).reverse()}</ol>
    <div className="book-lines" />
  </>;
  if (part === "yao1" || part === "yao2") {
    const from = part === "yao1" ? 0 : 3;
    const all = [...detail.lines, ...detail.extra ? [detail.extra] : []];
    return <div className={`book-reading ${from && detail.extra ? "is-full" : ""}`}>
      <p className="book-part">六爻細讀 · 由下往上{part === "yao1" ? "，先讀下卦" : "，再讀上卦"}</p>
      {all.slice(from, from ? undefined : 3).map((line, at) => {
        const index = from + at, { meaning, life } = hexagramYao[number - 1][index];
        return <section key={line.name}>
          <Gua code={code} hot={index < 6 ? [index + 1] : [1, 2, 3, 4, 5, 6]} />
          <div><h4>{line.name}<span>{line.text}</span></h4><p>{meaning}</p><p className="book-life"><b>放進生活</b>{life}</p></div>
        </section>;
      })}
      <div className="book-lines" />
    </div>;
  }
  const lines = [...detail.lines.map((line, index) => ({ ...line, code: code[index] })), ...detail.extra ? [{ ...detail.extra, code: "" }] : []];
  return <>
    <h3>{item.name}卦六爻</h3>
    <ol className="book-yao">{lines.map((line) => <li key={line.name}>{line.code ? <Gua code={line.code} /> : <i />}<b>{line.name}</b><div><p>{line.text}</p><small>{line.plain}</small></div></li>).reverse()}</ol>
    <div className="book-lines" />
  </>;
}

function TopicContent({ id, part }: { id: number; part: "read" | "more" }) {
  const { title, answer, quote, sections, table, remember } = topics[id - 1];
  const front = frontOf(topics[id - 1]);
  const section = ({ title: name, body, figure }: (typeof sections)[number]) => <section className="book-point" key={name}><h4>{name}</h4><p>{body}</p>{figure && <Figure figure={figure} />}</section>;
  if (part === "read") return <div className="book-topic">
    <p className="book-part">易學知識 · 之{"一二三四五六七八九十"[id - 1] ?? `十${"一二"[id - 11]}`}</p>
    <h3>{title}</h3>
    <p className="book-answer">{answer}</p>
    {quote && <blockquote><p>{quote.text}</p><cite>{quote.source}</cite><cite>{quote.plain}</cite></blockquote>}
    {sections.slice(0, front).map(section)}
  </div>;
  return <div className="book-topic">
    {sections.slice(front).map(section)}
    {table && <TopicChart table={table} />}
    <div className="book-remember"><b>記得這一句</b><p>{remember}</p></div>
    <div className="book-lines" />
  </div>;
}

/** 序卦傳：一條一條接下去。 */
function OrderContent({ from }: { from: number }) {
  return <div className="book-sequence">
    <p className="book-part">易傳 · 序卦傳</p>
    {from === 0 && <h3>六十四卦為什麼這樣排</h3>}
    {hexagrams.slice(from, from + ORDER_PER_PAGE).map(({ number, name }) => { const { text, plain } = hexagramOrder[number - 1].order; return <section key={number}><Gua code={codeOf(number)} /><b>{number} {name}</b><div><p>{text}</p><small>{plain}</small></div></section>; })}
  </div>;
}

/** 雜卦傳：相鄰兩卦放在一起對比。 */
function ContrastContent({ from }: { from: number }) {
  const pairs = Array.from({ length: CONTRAST_PER_PAGE / 2 }, (_, index) => hexagrams.slice(from + index * 2, from + index * 2 + 2));
  return <div className="book-contrast">
    <p className="book-part">易傳 · 雜卦傳</p>
    {from === 0 && <h3>兩卦一組，一句話對比</h3>}
    {pairs.map((pair) => <section key={pair[0].number}>{pair.map(({ number, name }) => { const { text, plain } = hexagramOrder[number - 1].contrast; return <div key={number}><Gua code={codeOf(number)} /><p><b>{name}</b>{text}<small>{plain}</small></p></div>; })}</section>)}
  </div>;
}

type Props = { page: BookPage; onOpen: (index: number) => void };

export const PageContent = memo(function PageContent({ page, onOpen }: Props) {
  switch (page.kind) {
    case "cover": return <div className="book-cover"><Mascot mood="wink" size={308} /><h1>有點易思</h1><p>從一陰一陽，讀懂變化之理</p><small>十八課 · 六十四卦 · 手寫筆記</small></div>;
    case "back": return <div className="book-cover"><Emblem kind="mark" size={150} /><p>以經典為本，以生活為用。</p></div>;
    case "preface": return <>
      <h3>這本書怎麼用</h3>
      <dl>
        <div><dt>寫</dt><dd>拿觸控筆直接寫在書頁上。筆出力重一點，線就粗一點。</dd></div>
        <div><dt>翻</dt><dd>手指按住書頁左右拖，或按下方的箭頭。手掌靠在螢幕上不會留下筆跡。</dd></div>
        <div><dt>擦</dt><dd>橡皮擦碰到哪一筆，就擦掉那一筆。擦錯了可以復原。</dd></div>
        <div><dt>找</dt><dd>打開「目錄」，寫過的頁都列在「我的筆記」。</dd></div>
        <div><dt>存</dt><dd>每寫完一筆就自動保存，下次打開會回到上次那一頁。</dd></div>
      </dl>
      <p>在「目錄」的「帳號與備份」登入，筆記就會跟著帳號走，換平板也看得到；也可以在那裡另存一份備份檔。</p>
      <p className="book-owner">這本書屬於</p>
    </>;
    case "lessons": return <><h3>目錄：十八課</h3><ol className="book-contents">{beginnerLessons.map(({ title }, index) => <li key={title}><button onClick={() => onOpen(lessonPage(index + 1))}><i>{index + 1}</i><span>{title}</span><b>{lessonPage(index + 1)}</b></button></li>)}</ol></>;
    case "hexagrams": return <><h3>目錄：六十四卦</h3><ol className="book-hexagrams">{hexagrams.map(({ number, name }) => <li key={number}><button onClick={() => onOpen(hexagramPage(number))} aria-label={`第 ${number} 卦 ${name}`}><Gua code={codeOf(number)} /><span>{name}</span></button></li>)}</ol></>;
    case "wish": return <NoteLines title="開卷筆記" hint="寫下今天的日期，還有你為什麼想讀易經。" />;
    case "glossary": return <><h3>術語</h3><dl className="book-terms">{glossary.slice(page.from, page.from + TERMS_PER_PAGE).map(([term, meaning]) => <div key={term}><dt>{term}</dt><dd>{meaning}</dd></div>)}</dl></>;
    case "lesson": return <LessonContent id={page.lesson} part={page.part} />;
    case "hexagram": return <HexagramContent number={page.hexagram} part={page.part} />;
    case "topics": return <><h3>附錄：易學知識</h3>{topicGroups.map(({ title, note, from, to }) => <section className="book-topics" key={title}><h4>{title}<small>{note}</small></h4><ol className="book-contents">{topics.slice(from - 1, to).map((topic, index) => <li key={topic.title}><button onClick={() => onOpen(topicPage(from + index))}><i>{from + index}</i><span>{topic.title}</span><b>{topicPage(from + index)}</b></button></li>)}</ol></section>)}</>;
    case "topics-note": return <NoteLines title="想查清楚的事" hint="讀到不確定的說法，先記下來，查到出處再補上。" />;
    case "order": return <OrderContent from={page.from} />;
    case "contrast": return <ContrastContent from={page.from} />;
    case "topic": return <TopicContent id={page.topic} part={page.part} />;
  }
});

export const isCover = (index: number) => index === 0 || index === bookPages.length - 1;
