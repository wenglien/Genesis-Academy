"use client";

import { useEffect, useMemo, useState } from "react";

const trigrams = [
  { name: "乾", symbol: "☰", nature: "天", element: "金", direction: "西北", family: "父", virtue: "健", note: "剛健不息，主動而有創造力。", grid: "qian" },
  { name: "坎", symbol: "☵", nature: "水", element: "水", direction: "北", family: "中男", virtue: "陷", note: "一陽陷於二陰，於險中守正。", grid: "kan" },
  { name: "艮", symbol: "☶", nature: "山", element: "土", direction: "東北", family: "少男", virtue: "止", note: "知止而後定，適時安住與轉身。", grid: "gen" },
  { name: "兌", symbol: "☱", nature: "澤", element: "金", direction: "西", family: "少女", virtue: "悅", note: "以真誠交流，使彼此欣悅相通。", grid: "dui" },
  { name: "震", symbol: "☳", nature: "雷", element: "木", direction: "東", family: "長男", virtue: "動", note: "雷動而萬物起，象徵啟動與振作。", grid: "zhen" },
  { name: "坤", symbol: "☷", nature: "地", element: "土", direction: "西南", family: "母", virtue: "順", note: "厚德載物，以包容承接萬物。", grid: "kun" },
  { name: "離", symbol: "☲", nature: "火", element: "火", direction: "南", family: "中女", virtue: "麗", note: "依附正道而明，照見事物的脈絡。", grid: "li" },
  { name: "巽", symbol: "☴", nature: "風", element: "木", direction: "東南", family: "長女", virtue: "入", note: "如風漸入，以柔順達成影響。", grid: "xun" },
];

const lessons = [
  { no: "壹", title: "陰陽與太極", text: "從一陰一陽理解變化的基本語言", time: "12 分鐘", done: true },
  { no: "貳", title: "八卦如何成象", text: "掌握三爻、卦象與自然萬物的對應", time: "18 分鐘", done: true },
  { no: "參", title: "先天與後天八卦", text: "讀懂兩種卦序背後的觀察角度", time: "20 分鐘", done: false },
  { no: "肆", title: "六十四卦入門", text: "上下卦相重，從卦名走向卦義", time: "24 分鐘", done: false },
];

const questions = [
  { question: "八卦之中，象徵『水』的是哪一卦？", options: ["離卦", "坎卦", "艮卦"], answer: 1 },
  { question: "一條中間斷開的爻，稱作什麼？", options: ["陰爻", "陽爻", "動爻"], answer: 0 },
  { question: "後天八卦中，離卦位於哪個方位？", options: ["東方", "北方", "南方"], answer: 2 },
];

export default function Home() {
  const [selected, setSelected] = useState("坎");
  const [query, setQuery] = useState("");
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("taiyi-trigram");
    if (saved && trigrams.some((item) => item.name === saved)) setSelected(saved);
  }, []);

  const current = trigrams.find((item) => item.name === selected) ?? trigrams[1];
  const filteredLessons = useMemo(() => {
    const keyword = query.trim();
    if (!keyword) return lessons;
    return lessons.filter((lesson) => `${lesson.title}${lesson.text}`.includes(keyword));
  }, [query]);
  const score = questions.reduce((total, item, index) => total + (answers[index] === item.answer ? 1 : 0), 0);

  function chooseTrigram(name: string) {
    setSelected(name);
    localStorage.setItem("taiyi-trigram", name);
  }

  function scrollTo(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <main className="app-shell">
      <aside className="sidebar" aria-label="主要導覽">
        <button className="brand" onClick={() => scrollTo("home")} aria-label="回到首頁">
          <span className="brand-mark" aria-hidden="true"><i /></span>
          <span><b>太易</b><small>學堂</small></span>
        </button>
        <nav>
          <button className="nav-item active" onClick={() => scrollTo("home")}><span>⌂</span>今日修習</button>
          <button className="nav-item" onClick={() => scrollTo("path")}><span>冊</span>學習路徑</button>
          <button className="nav-item" onClick={() => scrollTo("bagua")}><span>☰</span>八卦萬象</button>
          <button className="nav-item" onClick={() => scrollTo("practice")}><span>◇</span>情境實修</button>
          <button className="nav-item" onClick={() => scrollTo("quiz")}><span>✓</span>問答複習</button>
        </nav>
        <div className="side-note">
          <span>本週修習</span>
          <strong>3 <small>／ 5 日</small></strong>
          <div className="week-dots" aria-label="本週已修習三天"><i className="done" /><i className="done" /><i className="done" /><i /><i /></div>
          <p>日習一卦，久久自明。</p>
        </div>
      </aside>

      <section className="content" id="home">
        <header className="topbar">
          <div className="search-wrap">
            <span aria-hidden="true">⌕</span>
            <input value={query} onChange={(event) => setQuery(event.target.value)} aria-label="搜尋課程" placeholder="搜尋卦象、概念或課程…" />
          </div>
          <div className="streak" title="連續修習 7 日"><span>火</span><b>7 日連修</b></div>
          <button className="avatar" aria-label="個人學習紀錄">悟</button>
        </header>

        <div className="page-body">
          <section className="welcome">
            <div>
              <p className="eyebrow">丙午年 · 六月廿九</p>
              <h1>觀天之道，<em>執天之行</em></h1>
              <p className="lead">從一陰一陽開始，循序讀懂八卦、六十四卦與生活中的變化之理。</p>
            </div>
            <div className="daily-mark" aria-label="今日一字：觀"><span>今日一字</span><b>觀</b></div>
          </section>

          <section className="hero-card" aria-labelledby="today-title">
            <div className="hero-copy">
              <p className="section-kicker">今日修習 · 第三課</p>
              <h2 id="today-title">先天與後天八卦</h2>
              <p>同樣八個卦，為何有兩種排列？從「本體」與「運行」讀懂它們觀看世界的方式。</p>
              <button className="primary-button" onClick={() => scrollTo("path")}>繼續修習 <span>→</span></button>
            </div>
            <div className="hero-orbit" aria-hidden="true">
              <span className="orbit-label north">坎</span><span className="orbit-label east">震</span><span className="orbit-label south">離</span><span className="orbit-label west">兌</span>
              <div className="taiji"><i /></div>
            </div>
            <div className="hero-progress"><span>課程進度</span><b>38%</b><div><i /></div></div>
          </section>

          <section className="split-grid">
            <div className="panel lessons-panel" id="path">
              <div className="panel-heading"><div><p className="section-kicker">循序而學</p><h2>你的學習路徑</h2></div><span className="muted">4 / 12 課</span></div>
              <div className="lesson-list">
                {filteredLessons.map((lesson, index) => (
                  <article className={`lesson ${index === 2 && !query ? "current" : ""}`} key={lesson.no}>
                    <span className="lesson-number">{lesson.done ? "✓" : lesson.no}</span>
                    <div><h3>{lesson.title}</h3><p>{lesson.text}</p><small>{lesson.time}</small></div>
                    <button onClick={() => scrollTo(index < 3 ? "bagua" : "practice")} aria-label={`開始${lesson.title}`}>{lesson.done ? "重溫" : "開始"}</button>
                  </article>
                ))}
                {filteredLessons.length === 0 && <p className="empty-state">尚無符合「{query}」的課程。</p>}
              </div>
            </div>

            <div className="panel bagua-panel" id="bagua">
              <div className="panel-heading"><div><p className="section-kicker">點卦識象</p><h2>後天八卦方位</h2></div><span className="muted">八象</span></div>
              <div className="bagua-board" aria-label="可互動的後天八卦方位圖">
                {trigrams.map((item) => (
                  <button key={item.name} className={`trigram ${item.grid} ${selected === item.name ? "selected" : ""}`} onClick={() => chooseTrigram(item.name)} aria-pressed={selected === item.name}>
                    <b>{item.symbol}</b><span>{item.name}</span><small>{item.nature}</small>
                  </button>
                ))}
                <div className="board-center" aria-hidden="true"><span>陰</span><i /><span>陽</span></div>
              </div>
              <div className="trigram-detail" aria-live="polite">
                <div className="detail-symbol">{current.symbol}</div>
                <div><p><b>{current.name}卦</b> · 象{current.nature}</p><span>{current.note}</span></div>
                <dl><div><dt>五行</dt><dd>{current.element}</dd></div><div><dt>方位</dt><dd>{current.direction}</dd></div><div><dt>家人</dt><dd>{current.family}</dd></div><div><dt>卦德</dt><dd>{current.virtue}</dd></div></dl>
              </div>
            </div>
          </section>

          <section className="practice-grid" id="practice">
            <article className="reflection-card">
              <div><p className="section-kicker light">今日實修</p><h2>遇事遲疑時，先問「止」還是「行」</h2><p>以艮卦的「知止」觀察：此刻缺的是更多資訊，還是採取一步小行動的勇氣？</p></div>
              <button onClick={() => chooseTrigram("艮")}>查看艮卦 <span>↗</span></button>
              <span className="ghost-symbol" aria-hidden="true">☶</span>
            </article>
            <blockquote>
              <span>經典一句</span>
              <p>「天行健，君子以自強不息。」</p>
              <cite>《周易 · 乾卦 · 象傳》</cite>
            </blockquote>
          </section>

          <section className="panel quiz-panel" id="quiz">
            <div className="panel-heading"><div><p className="section-kicker">三問自省</p><h2>今日問答</h2></div><span className="muted">約 2 分鐘</span></div>
            <div className="questions">
              {questions.map((item, index) => (
                <fieldset key={item.question}>
                  <legend><span>{String(index + 1).padStart(2, "0")}</span>{item.question}</legend>
                  <div>
                    {item.options.map((option, optionIndex) => (
                      <label className={submitted ? optionIndex === item.answer ? "correct" : answers[index] === optionIndex ? "wrong" : "" : ""} key={option}>
                        <input type="radio" name={`question-${index}`} checked={answers[index] === optionIndex} onChange={() => { setAnswers((previous) => ({ ...previous, [index]: optionIndex })); setSubmitted(false); }} />
                        <span>{option}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              ))}
            </div>
            <div className="quiz-footer">
              {submitted ? <p className="score-message"><b>{score} / {questions.length}</b>{score === questions.length ? "陰陽分明，今日所學已穩固。" : "再回看標記處，明日會更熟。"}</p> : <p>完成三題，檢視今天的理解。</p>}
              <button className="primary-button" disabled={Object.keys(answers).length < questions.length} onClick={() => setSubmitted(true)}>核對答案</button>
            </div>
          </section>

          <footer><span>太易學堂</span><p>以經典為本，以生活為用。</p><small>易學為文化與哲理學習內容，不替代專業決策。</small></footer>
        </div>

        <nav className="mobile-nav" aria-label="手機導覽">
          <button onClick={() => scrollTo("home")}><span>⌂</span>今日</button><button onClick={() => scrollTo("path")}><span>冊</span>課程</button><button onClick={() => scrollTo("bagua")}><span>☰</span>八卦</button><button onClick={() => scrollTo("quiz")}><span>✓</span>問答</button>
        </nav>
      </section>
    </main>
  );
}
