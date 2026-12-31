import { beginnerLessons } from "./beginner-lessons";
import { useEffect, useState, type CSSProperties } from "react";
import { Emblem, Wordmark, WritingMark } from "./brand";
import { hexagrams } from "./content";
import { Gua, codeOf } from "./gua";
import { hexagramDetails } from "./hexagram-details";
import { Icon } from "./icons";
import { growth, learningGua } from "./learning-gua";
import { Mascot } from "./mascot";
import { scenarios } from "./scenarios";
import { dailyPick } from "./study-log.mjs";

/** 線中間空著的那一段，佔整條線的幾分之幾；和 home.css 的 .hero-line 相同。 */
const GAP = 0.15;
/** 下一課在線上的哪裡：前半在左邊那段，後半在右邊那段，剛好一半就落在中間的空隙。 */
const spotOf = (done: number, all: number) => { const at = (done + 0.5) / all; return at * (1 - GAP) + (at > 0.5 ? GAP : at === 0.5 ? GAP / 2 : 0); };

const places = ["初", "二", "三", "四", "五", "上"];

type HeroProps = { completed: number[]; streakDays: number; onLesson: (id: number) => void; onHexagram: (number: number) => void };

/** 進站後寫過一次標誌了嗎？從別頁切回首頁就不重寫；重新整理或下次再來會再寫一次。 */
let written = false;

/** 首頁最上面的夜空：一邊學，一邊把自己的卦畫完。 */
export function HomeHero({ completed, streakDays, onLesson, onHexagram }: HeroProps) {
  const { lines, now, current, nextLesson, becomes } = learningGua(completed);
  const name = (number: number) => hexagrams[number - 1].name;
  const [writing] = useState(() => !written);
  // 直接打開課程或卦象的人還沒看到首頁，留到第一次切過來時再寫。
  useEffect(() => { if (location.hash.length < 3) written = true; }, []);
  return <section className="home-hero" aria-labelledby="home-title" data-night="#17332b">
    <div className="hero-words">
      <div className="hero-mark">{writing ? <WritingMark /> : <Wordmark />}</div>
      <p className="hero-note">{streakDays > 0 ? `已經連續學習 ${streakDays} 天` : "每天三分鐘，看懂易經"}</p>
      <h1 id="home-title"><span>學完十八課，</span><span>畫成一個卦</span></h1>
      <p>{current === null
        ? "六條線都接起來了，這就是「乾」。可以挑一課重讀，或用自己的事來練習。"
        : completed.length
          ? <>你現在畫到「{name(now)}」。學完「{lines[current].name}」，就會變成「{name(becomes!)}」。</>
          : "六個階段，就是卦的六條線。學完一個階段，斷開的陰線就會接成陽線。"}</p>
    </div>
    <ol className="hero-gua" aria-label="學習進度">{lines.map(({ name: stage, lessons, done, whole }, index) => <li className={`${whole ? "is-whole" : ""} ${index === current ? "is-current" : ""}`} style={{ "--line": index, "--done": done / lessons.length, "--next": spotOf(done, lessons.length) } as CSSProperties} key={stage}>
      <button onClick={() => onLesson(lessons.find((id) => !completed.includes(id)) ?? lessons[0])} aria-label={`第${index + 1}階段 ${stage}，完成 ${done}／${lessons.length} 課`}>
        <small>{places[index]}</small>
        <span className="hero-line"><i /><i /><em /></span>
        <b>{stage}<small>{done}／{lessons.length}</small></b>
      </button>
    </li>)}</ol>
    <div className="hero-next">
      <span className={`hero-buddy ${writing ? "is-late" : ""}`}><Mascot mood="hi" size={84} /></span>
      <button className="hero-start" onClick={() => onLesson(nextLesson ?? 1)}>
        <span><small>{nextLesson ? `第 ${nextLesson} 課 · 約三分鐘` : "從頭再讀一遍"}</small><b>{beginnerLessons[(nextLesson ?? 1) - 1].title}</b></span>
        <strong>{!nextLesson ? "重讀" : completed.length ? "繼續" : "開始"}<Icon name="forward" /></strong>
      </button>
      <ol className="hero-growth" aria-label="陽線從最下面開始，一條一條長上來">{growth.map((number) => <li key={number}><button className={number === now ? "is-now" : ""} onClick={() => onHexagram(number)} aria-label={`${name(number)}卦${number === now ? "，你現在的位置" : ""}`}><Gua code={codeOf(number)} /><span>{name(number)}</span></button></li>)}</ol>
    </div>
  </section>;
}

/** 六十四卦縮成一張圖。畫成一條路徑，不必放三百多個小方塊。 */
const cell = 34;
const rowOf = (number: number) => Math.floor((number - 1) / 8);
/** first 是排在最上面的那一列，讓今天這一卦永遠出現在第二列。 */
const barsOf = (number: number, first: number) => [...codeOf(number)].map((value, line) => {
  const x = (number - 1) % 8 * cell, y = (rowOf(number) - first + 8) % 8 * cell + 20 - line * 4;
  return value === "1" ? `M${x} ${y}h22` : `M${x} ${y}h9m4 0h9`;
}).join("");
/** 對方提到不想活的那一題要好好接住，不能隨機放在首頁當成一句引言。 */
const invitations = scenarios.filter(({ topic }) => topic !== "情緒危機");

type BodyProps = {
  /** 今天是第幾天；還不知道使用者的日期之前是 null，先留空位，不要閃過別天的內容。 */
  today: number | null;
  signIn: "none" | "new" | "expired";
  /** 今天有幾題要複習、哪一則日記到了約好的日子。都沒有就不顯示。 */
  review: number;
  lookBack: { id: number; day: string } | null;
  onReview: () => void;
  onJournal: (id: number) => void;
  onHexagram: (number: number) => void;
  onScenario: (id: number) => void;
  onCasting: () => void;
  onHexagrams: () => void;
  onBook: () => void;
  onSignIn: () => void;
};

export function HomeBody({ today, signIn, review, lookBack, onReview, onJournal, onHexagram, onScenario, onCasting, onHexagrams, onBook, onSignIn }: BodyProps) {
  const day = today ?? 0;
  const date = new Date(day * 86_400_000);
  const scenario = invitations[dailyPick(day, invitations.length)];
  const hexagram = hexagrams[dailyPick(day * 11, 64)];
  const detail = hexagramDetails[hexagram.number - 1];
  const first = (rowOf(hexagram.number) + 7) % 8;
  return <div className={`home-body ${today === null ? "is-waiting" : ""}`}>
    {/* 別人可能看得到螢幕，所以首頁不直接寫出問了什麼。 */}
    {lookBack && <button className="tile tile-sign-in" onClick={() => onJournal(lookBack.id)}><Icon name="journal" /><span><b>後來怎麼了？</b><small>{lookBack.day}問的那件事，約好的日子到了。</small></span><Icon name="forward" /></button>}
    {review > 0 && <button className="tile tile-sign-in" onClick={onReview}><Icon name="repeat" /><span><b>今天有 {review} 題要複習</b><small>之前答錯的題目，一次三題，大約一分鐘。</small></span><Icon name="forward" /></button>}
    <section className="calendar" aria-labelledby="calendar-title">
      <header><b>{date.getUTCMonth() + 1} 月 {date.getUTCDate()} 日</b><span>星期{"日一二三四五六"[date.getUTCDay()]}</span></header>
      <div className="calendar-leaf">
        <h2 id="calendar-title"><Gua code={codeOf(hexagram.number)} /><b>{hexagram.name}</b><small>{detail.zhuyin}</small></h2>
        <blockquote className={detail.image.length > 19 ? "is-long" : ""}>{detail.image}</blockquote>
      </div>
      <p>{detail.imagePlain}</p>
      <footer><button onClick={() => onHexagram(hexagram.number)}>讀{hexagram.name}卦<Icon name="forward" /></button><small>每天一句，不是占卜結果</small></footer>
    </section>

    <section className="tile tile-ask" aria-labelledby="ask-title">
      <h2 id="ask-title">換你來解</h2>
      <blockquote>{scenario.quote}</blockquote>
      <button className="tile-link" onClick={() => onScenario(scenario.id)}><span>{scenario.asker}</span><b>怎麼回答？<Icon name="forward" /></b></button>
    </section>

    <button className="tile tile-cards" onClick={onCasting}>
      <span className="tile-art" aria-hidden="true">{[0, 1, 2].map((card) => <i key={card}><Emblem kind="mark" size={46} /></i>)}</span>
      <b>抽三張牌</b><small>過去、現在、下一步</small>
    </button>

    <button className="tile tile-map" onClick={onHexagrams}>
      <svg className="tile-art" viewBox="0 -2 262 262" aria-hidden="true"><path d={hexagrams.map(({ number }) => barsOf(number, first)).join("")} /><path className="is-today" d={barsOf(hexagram.number, first)} /></svg>
      <b>六十四卦</b><small>原文、白話與六爻</small>
    </button>

    <button className="tile tile-book" onClick={onBook}>
      <span className="tile-words"><b>一本可以寫字的易經</b><small>用觸控筆直接寫在書頁上，像真的書一樣翻頁。寫過的都會留著。</small><em>打開書本<Icon name="forward" /></em></span>
      <OpenBook />
    </button>

    {signIn !== "none" && <button className="tile tile-sign-in" onClick={onSignIn}><Icon name="user" /><span><b>{signIn === "expired" ? "登入已經過期，請重新登入" : "登入，換裝置也能接著學"}</b><small>進度、占問日記和手寫筆記會跟著帳號走。</small></span><Icon name="forward" /></button>}
  </div>;
}

/** 攤開的書，上面有手寫的筆記。 */
function OpenBook() {
  const rows = (x: number, y: number, widths: number[]) => widths.map((width, index) => <path d={`M${x} ${y + index * 13}h${width}`} key={index} />);
  return <svg className="tile-art" viewBox="0 0 420 240" aria-hidden="true">
    <path className="book-under" d="M18 40q96-22 192 0 96-22 192 0v178q-96-22-192 0-96-22-192 0z" />
    <path className="book-paper" d="M24 32q93-22 186 0 93-22 186 0v176q-93-22-186 0-93-22-186 0z" />
    <path className="book-spine" d="M196 30q10 2 14 4 4-2 14-4v174q-10 2-14 4-4-2-14-4z" />
    <g className="book-text">{rows(48, 98, [128, 118, 126, 92])}{rows(48, 164, [120, 84])}{rows(240, 142, [130, 122, 128, 70])}</g>
    <g className="book-gua"><path d="M48 58h44M48 67h18m8 0h18M48 76h44" /><path d="M280 62h54M280 73h22m10 0h22M280 84h54M280 95h22m10 0h22M280 106h54M280 117h54" /></g>
    <path className="book-marker" d="M46 111q62-5 122 0" />
    <path className="book-pen is-red" d="M266 90c-6-30 26-44 52-40s40 26 26 52-46 32-64 18c-12-9-14-20-12-34" />
    <path className="book-pen" d="M346 58c10-6 18-10 28-12m-9-5 10 5-7 9" />
    <path className="book-pen" d="M50 194c6-10 10-10 12-2s6 6 10-2 8-6 10 2 8 4 12-4 6-4 8 4 10 2 14-4" />
  </svg>;
}
