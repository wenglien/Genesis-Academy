import { memo } from "react";
import { beginnerLessons } from "./beginner-lessons";
import { bookPages, hexagramPage, lessonPage, TERMS_PER_PAGE, type BookPage, type LessonPage } from "./book-outline";
import { glossary, hexagrams } from "./content";
import { deeperLessons } from "./deeper-lessons";
import { Figure, Gua, codeOf } from "./gua";
import { hexagramDetails } from "./hexagram-details";
import { Emblem } from "./brand";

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

function HexagramContent({ number, part }: { number: number; part: "read" | "lines" }) {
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
  const lines = [...detail.lines.map((line, index) => ({ ...line, code: code[index] })), ...detail.extra ? [{ ...detail.extra, code: "" }] : []];
  return <>
    <h3>{item.name}卦六爻</h3>
    <ol className="book-yao">{lines.map((line) => <li key={line.name}>{line.code ? <Gua code={line.code} /> : <i />}<b>{line.name}</b><div><p>{line.text}</p><small>{line.plain}</small></div></li>).reverse()}</ol>
    <div className="book-lines" />
  </>;
}

type Props = { page: BookPage; onOpen: (index: number) => void };

export const PageContent = memo(function PageContent({ page, onOpen }: Props) {
  switch (page.kind) {
    case "cover": return <div className="book-cover"><Emblem kind="logo-still" size={330} /><h1>有點易思</h1><p>從一陰一陽，讀懂變化之理</p><small>十八課 · 六十四卦 · 手寫筆記</small></div>;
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
  }
});

export const isCover = (index: number) => index === 0 || index === bookPages.length - 1;
