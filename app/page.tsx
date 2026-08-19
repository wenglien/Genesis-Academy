"use client";

import { useEffect, useState } from "react";
import { glossary, hexagrams, lessons, quizBank, trigrams } from "./content";
import { classicalCases, integrationPaths, lessonDepth, pairStudies } from "./deep-content";
import { hexagramDetails } from "./hexagram-details";
import { drawCards, freshDeck, shuffleDeck } from "./card-deck.mjs";

const stages = [...new Set(lessons.map((lesson) => lesson.stage))];
type View = "home" | "courses" | "lesson" | "paths" | "bagua" | "hexagrams" | "casting" | "cases" | "glossary" | "quiz";
const viewLabels: Record<View, string> = { home: "學習首頁", courses: "完整課程", lesson: "課程研讀", paths: "學習路徑", bagua: "八卦練習", hexagrams: "六十四卦", casting: "三張牌占習", cases: "古筮案例", glossary: "術語庫", quiz: "綜合測驗" };
const homeSections: { view: View; symbol: string; title: string; description: string }[] = [
  { view: "courses", symbol: "冊", title: "完整課程", description: "依序學習十八堂核心教材" },
  { view: "hexagrams", symbol: "䷀", title: "六十四卦", description: "用白話查找每一卦的重點" },
  { view: "casting", symbol: "◎", title: "三張牌占習", description: "抽出過去、現在與下一步" },
  { view: "bagua", symbol: "☰", title: "八卦練習", description: "互動認識卦象、方位與類象" },
  { view: "paths", symbol: "路", title: "學習路徑", description: "把分散概念串成知識主線" },
  { view: "cases", symbol: "例", title: "古筮案例", description: "逐步閱讀原典中的推理" },
  { view: "glossary", symbol: "字", title: "術語庫", description: "需要時快速查清基本名詞" },
  { view: "quiz", symbol: "✓", title: "綜合測驗", description: "用五題一組檢查理解" },
];
const spreadPositions = [
  ["過去", "事情怎麼走到這裡"],
  ["現在", "此刻最需要看清的重點"],
  ["下一步", "接下來可以採取的方向"],
];

export default function Home() {
  const [view, setView] = useState<View>("home");
  const [query, setQuery] = useState("");
  const [stage, setStage] = useState("全部");
  const [lessonId, setLessonId] = useState(1);
  const [completed, setCompleted] = useState<number[]>([]);
  const [trigramName, setTrigramName] = useState("坎");
  const [hexagramNumber, setHexagramNumber] = useState(1);
  const [mobileHexOpen, setMobileHexOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [deck, setDeck] = useState<number[]>(() => freshDeck());
  const [deckReady, setDeckReady] = useState(false);
  const [drawnNumbers, setDrawnNumbers] = useState<number[]>([]);
  const [revealedNumbers, setRevealedNumbers] = useState<number[]>([]);
  const [aiInterpretation, setAiInterpretation] = useState("");
  const [aiError, setAiError] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [quizGroup, setQuizGroup] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("taiyi-completed");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate progress stored outside React.
    if (saved) setCompleted(JSON.parse(saved));
  }, []);

  useEffect(() => {
    if (!mobileHexOpen) return;
    document.getElementById("hexagram-detail")?.focus();
    const closeOnEscape = (event: KeyboardEvent) => event.key === "Escape" && setMobileHexOpen(false);
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [mobileHexOpen]);

  const currentLesson = lessons.find((lesson) => lesson.id === lessonId) ?? lessons[0];
  const currentDepth = lessonDepth[currentLesson.id];
  const currentTrigram = trigrams.find((item) => item.name === trigramName) ?? trigrams[1];
  const currentHexagram = hexagrams.find((item) => item.number === hexagramNumber) ?? hexagrams[0];
  const currentHexagramDetail = hexagramDetails[currentHexagram.number - 1];
  const keyword = query.trim();
  const visibleLessons = lessons.filter((lesson) => (stage === "全部" || lesson.stage === stage) && (!keyword || `${lesson.title}${lesson.summary}${lesson.stage}`.includes(keyword)));
  const visibleHexagrams = hexagrams.filter((item) => !keyword || `${item.number}${item.name}${item.upper}${item.lower}${item.theme}${item.summary}${hexagramDetails[item.number - 1].judgment}${hexagramDetails[item.number - 1].image}`.includes(keyword));
  const visibleGlossary = glossary.filter(([term, meaning]) => !keyword || `${term}${meaning}`.includes(keyword));
  const quizQuestions = quizBank.slice(quizGroup * 5, quizGroup * 5 + 5);
  const quizScore = quizQuestions.reduce((total, item, index) => total + (answers[index] === item.answer ? 1 : 0), 0);
  const drawnHexagrams = drawnNumbers.map((number) => hexagrams[number - 1]);
  const allCardsRevealed = drawnNumbers.length === 3 && revealedNumbers.length === 3;

  function go(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  }

  function show(next: View) {
    setView(next);
    setMobileHexOpen(false);
    requestAnimationFrame(() => go("home"));
  }

  function openLesson(id: number) {
    setLessonId(id);
    setView("lesson");
    requestAnimationFrame(() => go("reader"));
  }

  function openHexagram(number: number) {
    setHexagramNumber(number);
    setView("hexagrams");
    if (window.matchMedia("(max-width: 720px)").matches) setMobileHexOpen(true);
    else requestAnimationFrame(() => go("hexagram-detail"));
  }

  function finishLesson(id: number) {
    const next = completed.includes(id) ? completed.filter((item) => item !== id) : [...completed, id];
    setCompleted(next);
    localStorage.setItem("taiyi-completed", JSON.stringify(next));
  }

  function prepareDeck() {
    setDeck(shuffleDeck(freshDeck()));
    setDrawnNumbers([]);
    setRevealedNumbers([]);
    setAiInterpretation("");
    setAiError("");
    setDeckReady(true);
  }

  function drawHexagramCard() {
    const [[card], remaining] = drawCards(deck, 1);
    if (!card || drawnNumbers.length >= 3) return;
    const next = [...drawnNumbers, card];
    setDeck(remaining);
    setDrawnNumbers(next);
    setDeckReady(next.length < 3);
    if (next.length === 3) requestAnimationFrame(() => go("selected-cards"));
  }

  function revealCard(number: number) {
    if (drawnNumbers.length < 3 || revealedNumbers.includes(number)) return;
    const next = [...revealedNumbers, number];
    setRevealedNumbers(next);
    if (next.length === 3) setTimeout(() => go("card-result"), 450);
  }

  async function askGroq() {
    if (!question.trim() || !allCardsRevealed) return;
    setAiLoading(true);
    setAiError("");
    try {
      const response = await fetch("/api/interpret", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: question.trim(), cards: drawnNumbers }) });
      const result = await response.json() as { interpretation?: string; error?: string };
      if (!response.ok || !result.interpretation) throw new Error(result.error || "AI 暫時無法完成解讀。");
      setAiInterpretation(result.interpretation);
    } catch (error) {
      setAiError(error instanceof Error ? error.message : "AI 暫時無法完成解讀。");
    } finally {
      setAiLoading(false);
    }
  }

  function nextQuizGroup() {
    setQuizGroup((quizGroup + 1) % 4);
    setAnswers({});
    setSubmitted(false);
  }

  return (
    <main className="app-shell">
      <aside className="sidebar" aria-label="主要導覽">
        <button className="brand" onClick={() => show("home")} aria-label="回到首頁"><span className="brand-mark" aria-hidden="true"><i /></span><span><b>太易</b><small>學堂</small></span></button>
        <nav>
          <button className={`nav-item ${view === "home" ? "active" : ""}`} onClick={() => show("home")} aria-current={view === "home" ? "page" : undefined}><span>⌂</span>學習首頁</button>
          <button className={`nav-item ${view === "courses" || view === "lesson" ? "active" : ""}`} onClick={() => show("courses")} aria-current={view === "courses" || view === "lesson" ? "page" : undefined}><span>冊</span>完整課程</button>
          <button className={`nav-item ${view === "hexagrams" ? "active" : ""}`} onClick={() => show("hexagrams")} aria-current={view === "hexagrams" ? "page" : undefined}><span>䷀</span>六十四卦</button>
          <button className={`nav-item ${view === "casting" ? "active" : ""}`} onClick={() => show("casting")} aria-current={view === "casting" ? "page" : undefined}><span>◎</span>三張卦牌</button>
          <button className={`nav-item ${view === "glossary" ? "active" : ""}`} onClick={() => show("glossary")} aria-current={view === "glossary" ? "page" : undefined}><span>字</span>術語庫</button>
          <button className={`nav-item ${view === "quiz" ? "active" : ""}`} onClick={() => show("quiz")} aria-current={view === "quiz" ? "page" : undefined}><span>✓</span>綜合測驗</button>
        </nav>
        <div className="side-note"><span>總進度</span><strong>{completed.length} <small>／ {lessons.length} 課</small></strong><div className="course-meter"><i style={{ width: `${completed.length / lessons.length * 100}%` }} /></div><p>內容會保存在這台裝置。</p></div>
      </aside>

      <section className="content" id="home">
        <header className="topbar">
          <button className="mobile-brand" onClick={() => show("home")} aria-label="回到首頁">太易學堂</button>
          {["courses", "hexagrams", "glossary"].includes(view) ? <div className="search-wrap"><span aria-hidden="true">⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} aria-label="搜尋目前內容" placeholder="搜尋目前內容…" /></div> : <div className="current-view"><small>目前位置</small><b>{viewLabels[view]}</b></div>}
          <div className="content-count"><b>18</b> 堂教材 · <b>64</b> 卦 · <b>20</b> 題</div>
          <button className="avatar" aria-label="學習紀錄">悟</button>
        </header>

        <div className="page-body">
          <section className="welcome" hidden={view !== "home"}>
            <div><p className="eyebrow">從經典到實修 · 完整自學版</p><h1>從一陰一陽，<em>讀懂變化之理</em></h1><p className="lead">先建立文本與符號基礎，再學八卦、讀六十四卦，最後以一副 64 張卦牌練習提問、抽牌與生活反思。</p></div>
            <div className="daily-mark" aria-label="今日一字：易"><span>今日一字</span><b>易</b></div>
          </section>

          <section className="curriculum-hero" hidden={view !== "home"}>
            <div><p className="section-kicker light">你的完整路徑</p><h2>不只知道名詞，還要會推導</h2><p>每課都從原典出發，經過結構推導、概念對讀、完整案例、常見誤區與精熟檢核，讓知識真正連成一套判斷方法。</p><button className="primary-button" onClick={() => openLesson(completed.length + 1 > lessons.length ? 1 : completed.length + 1)}>開始深度研讀 <span>→</span></button></div>
            <div className="curriculum-stats"><div><b>{lessons.length}</b><span>深度課程</span></div><div><b>36</b><span>原典錨點</span></div><div><b>18</b><span>完整案例</span></div><div><b>64</b><span>卦理解讀</span></div></div>
          </section>

          <section className="home-menu" hidden={view !== "home"} aria-labelledby="home-menu-title"><div><p className="section-kicker">清楚開始</p><h2 id="home-menu-title">選擇你現在要做的事</h2><p>一次只開啟一個學習區，完成後再回到首頁。</p></div><div>{homeSections.map((item) => <button key={item.view} onClick={() => show(item.view)}><span>{item.symbol}</span><div><b>{item.title}</b><small>{item.description}</small></div><i>→</i></button>)}</div></section>

          <section className="integration-section" hidden={view !== "paths"} aria-labelledby="integration-title">
            <div className="section-title"><div><p className="section-kicker">融會地圖</p><h2 id="integration-title">四條知識主線</h2></div><p>課程不是十八座孤島。沿著主線複習，能看到概念如何層層推導。</p></div>
            <div className="integration-grid">{integrationPaths.map((path, index) => <article key={path.title}><span>路徑 {index + 1}</span><h3>{path.title}</h3><p>{path.summary}</p><div>{path.lessons.map((id, lessonIndex) => <span key={id}><button onClick={() => openLesson(id)}>{String(id).padStart(2, "0")}</button>{lessonIndex < path.lessons.length - 1 && <i>→</i>}</span>)}</div></article>)}</div>
          </section>

          <section className="section-block" id="courses" hidden={view !== "courses"}>
            <div className="section-title"><div><p className="section-kicker">系統學習</p><h2>完整課程</h2></div><p>建議依序學習，也可直接搜尋需要的概念。</p></div>
            <div className="stage-tabs" role="tablist" aria-label="課程階段"><button className={stage === "全部" ? "selected" : ""} onClick={() => setStage("全部")}>全部</button>{stages.map((item) => <button className={stage === item ? "selected" : ""} onClick={() => setStage(item)} key={item}>{item.replace(/第.+階 · /, "")}</button>)}</div>
            <div className="course-grid">
              {visibleLessons.map((lesson) => <button className={`course-card ${completed.includes(lesson.id) ? "done" : ""}`} onClick={() => openLesson(lesson.id)} key={lesson.id}><span className="course-no">{String(lesson.id).padStart(2, "0")}</span><small>{lesson.stage}</small><h3>{lesson.title}</h3><p>{lesson.summary}</p><footer><span>{lesson.minutes} 分鐘</span><b>{completed.includes(lesson.id) ? "已完成 ✓" : "閱讀 →"}</b></footer></button>)}
              {!visibleLessons.length && <p className="empty-state">找不到符合「{query}」的課程。</p>}
            </div>
          </section>

          <section className="lesson-reader" id="reader" hidden={view !== "lesson"}>
            <aside><button className="back-button" onClick={() => show("courses")}>← 返回課程列表</button><span>第 {String(currentLesson.id).padStart(2, "0")} 課 · 深度研讀</span><h2>{currentLesson.title}</h2><p>{currentLesson.summary}</p><div className="objectives"><b>學完你可以</b>{currentLesson.objectives.map((item) => <span key={item}>✓ {item}</span>)}</div><div className="reader-index"><a href="#lesson-foundation">基礎正文</a><a href="#lesson-canon">原典錨點</a><a href="#lesson-derivation">推導路徑</a><a href="#lesson-case">完整案例</a><a href="#lesson-mastery">精熟檢核</a></div></aside>
            <article>
              <div className="reader-part-heading" id="lesson-foundation"><span>第一部</span><h3>觀念基礎</h3><p>先建立這一課的基本語言，再進入原典與推導。</p></div>
              {currentLesson.sections.map((section, index) => <section key={section.title}><span>{String(index + 1).padStart(2, "0")}</span><div><h3>{section.title}</h3><p>{section.body}</p></div></section>)}
              <div className="reader-part-heading" id="lesson-canon"><span>第二部</span><h3>原典錨點</h3><p>不是用名句裝飾教材，而是看原文如何限制我們的解讀。</p></div>
              <div className="canon-grid">{currentDepth.canon.map((item) => <blockquote key={item.text}><p>「{item.text}」</p><a href={item.url} target="_blank" rel="noreferrer">{item.source} ↗</a><footer>{item.reading}</footer></blockquote>)}</div>
              <div className="reader-part-heading" id="lesson-derivation"><span>第三部</span><h3>一步一步推導</h3><p>把結論拆回可重複的方法，你才能在新卦與新情境中自己推得出來。</p></div>
              <ol className="derivation-list">{currentDepth.derivation.map((item, index) => <li key={item}><span>{index + 1}</span><p>{item}</p></li>)}</ol>
              <div className="comparison-box"><p className="section-kicker">概念對讀</p><h3>{currentDepth.compare.title}</h3><div><p>{currentDepth.compare.left}</p><span>⇄</span><p>{currentDepth.compare.right}</p></div><footer><b>會通：</b>{currentDepth.compare.synthesis}</footer></div>
              <div className="reader-part-heading" id="lesson-case"><span>第四部</span><h3>完整案例</h3><p>把卦體、原文、時位與現實證據放進同一條推理鏈。</p></div>
              <div className="deep-case"><p className="section-kicker">案例演練</p><h3>{currentDepth.caseStudy.title}</h3><div className="case-context"><b>情境</b><p>{currentDepth.caseStudy.context}</p></div><ol>{currentDepth.caseStudy.analysis.map((item, index) => <li key={item}><span>{String(index + 1).padStart(2, "0")}</span><p>{item}</p></li>)}</ol><footer><b>結論</b><p>{currentDepth.caseStudy.conclusion}</p></footer></div>
              <div className="pitfall-box"><div><p className="section-kicker">常見誤區</p><h3>學會辨錯，比多背一個口訣重要</h3></div><ul>{currentDepth.pitfalls.map((item) => <li key={item}>{item}</li>)}</ul></div>
              <div className="lesson-practice"><b>本課練習</b><p>{currentLesson.practice}</p></div>
              <div className="mastery-box" id="lesson-mastery"><p className="section-kicker">精熟檢核</p><h3>做到以下三件事，才算真正學會</h3>{currentDepth.mastery.map((item) => <label key={item}><input type="checkbox" /><span>{item}</span></label>)}<div className="cross-links"><b>接著串連</b>{currentDepth.connections.map((id) => <button key={id} onClick={() => openLesson(id)}>第 {id} 課 · {lessons[id - 1].title}</button>)}</div></div>
              <div className="reader-actions"><button onClick={() => openLesson(Math.max(1, currentLesson.id - 1))} disabled={currentLesson.id === 1}>← 上一課</button><button className="complete-button" onClick={() => finishLesson(currentLesson.id)}>{completed.includes(currentLesson.id) ? "取消完成" : "標記完成 ✓"}</button><button onClick={() => openLesson(Math.min(lessons.length, currentLesson.id + 1))} disabled={currentLesson.id === lessons.length}>下一課 →</button></div>
            </article>
          </section>

          <section className="section-block bagua-section" id="bagua" hidden={view !== "bagua"}>
            <div className="section-title"><div><p className="section-kicker">八卦萬象</p><h2>點卦識象</h2></div><p>方位採後天八卦；五行與身體配屬屬後世常用系統。</p></div>
            <div className="bagua-study"><div className="bagua-board" aria-label="可互動的後天八卦方位圖">{trigrams.map((item) => <button key={item.name} className={`trigram ${item.grid} ${trigramName === item.name ? "selected" : ""}`} onClick={() => setTrigramName(item.name)} aria-pressed={trigramName === item.name}><b>{item.symbol}</b><span>{item.name}</span><small>{item.nature}</small></button>)}<div className="board-center" aria-hidden="true"><span>陰</span><i /><span>陽</span></div></div><div className="trigram-sheet"><div className="giant-symbol">{currentTrigram.symbol}</div><p className="section-kicker">{currentTrigram.nature} · {currentTrigram.virtue}</p><h3>{currentTrigram.name}卦</h3><p>{currentTrigram.note}</p><dl><div><dt>自然</dt><dd>{currentTrigram.nature}</dd></div><div><dt>五行</dt><dd>{currentTrigram.element}</dd></div><div><dt>方位</dt><dd>{currentTrigram.direction}</dd></div><div><dt>家人</dt><dd>{currentTrigram.family}</dd></div><div><dt>身體</dt><dd>{currentTrigram.body}</dd></div><div><dt>卦德</dt><dd>{currentTrigram.virtue}</dd></div></dl></div></div>
          </section>

          <section className="section-block" id="hexagrams" hidden={view !== "hexagrams"}>
            <div className="section-title"><div><p className="section-kicker">先白話 · 再讀原文</p><h2>六十四卦全庫</h2></div><p>先用生活語言掌握處境與下一步；想深入時，再展開卦辭、結構與六爻。</p></div>
            <div className="hexagram-layout">
              <div className="hexagram-grid">{visibleHexagrams.map((item) => <button className={hexagramNumber === item.number ? "selected" : ""} onClick={() => openHexagram(item.number)} aria-pressed={hexagramNumber === item.number} key={item.number}><small>{String(item.number).padStart(2, "0")}</small><b>{item.symbol}</b><span>{item.name}</span></button>)}</div>
              <aside className="hexagram-sheet"><div className="hex-top"><span>{currentHexagram.symbol}</span><div><small>第 {currentHexagram.number} 卦</small><h3>{currentHexagram.name}</h3><p>{currentHexagram.theme}</p></div></div><dl><div><dt>上卦</dt><dd>{trigrams.find((item) => item.name === currentHexagram.upper)?.symbol} {currentHexagram.upper}</dd></div><div><dt>下卦</dt><dd>{trigrams.find((item) => item.name === currentHexagram.lower)?.symbol} {currentHexagram.lower}</dd></div><div><dt>卦對</dt><dd>{currentHexagramDetail.pair}</dd></div><div><dt>主題</dt><dd>{currentHexagram.theme}</dd></div></dl><div className="plain-reading"><b>一句掌握</b><p>{currentHexagram.summary}</p></div><div className="hex-jump"><button onClick={() => setHexagramNumber(Math.max(1, currentHexagram.number - 1))} disabled={currentHexagram.number === 1}>← 前一卦</button><button onClick={() => setHexagramNumber(Math.min(64, currentHexagram.number + 1))} disabled={currentHexagram.number === 64}>後一卦 →</button></div></aside>
            </div>
            <article className={`hexagram-detail ${mobileHexOpen ? "mobile-open" : ""}`} id="hexagram-detail" role={mobileHexOpen ? "dialog" : undefined} aria-modal={mobileHexOpen || undefined} aria-label={`${currentHexagram.name}卦解讀`} aria-live="polite" tabIndex={mobileHexOpen ? -1 : undefined}>
              <nav className="mobile-modal-actions" aria-label="卦象閱讀控制"><button onClick={() => setHexagramNumber(Math.max(1, currentHexagram.number - 1))} disabled={currentHexagram.number === 1}>← 上一卦</button><button onClick={() => setMobileHexOpen(false)} aria-label="關閉卦象解讀">關閉</button><button onClick={() => setHexagramNumber(Math.min(64, currentHexagram.number + 1))} disabled={currentHexagram.number === 64}>下一卦 →</button></nav>
              <header><div><p className="section-kicker">第 {currentHexagram.number} 卦 · {currentHexagram.upper}上{currentHexagram.lower}下</p><h3><span>{currentHexagram.symbol}</span>{currentHexagram.name}卦</h3><p>{currentHexagramDetail.structure}</p></div><a href={currentHexagramDetail.url} target="_blank" rel="noreferrer">查看原典全文 ↗</a></header>
              <section className="plain-guide">
                <div><p className="section-kicker">先建立讀卦方法</p><h4>5 分鐘學會這一卦</h4><p>{currentHexagram.summary}</p><small>卦不是固定答案。先看處境與條件，再把原則調整到你面對的角色、時機與分寸。</small></div>
                <div className="learning-flow">
                  <article><span>01</span><div><b>先認出處境</b><p>當你正在面對和「{currentHexagram.theme}」有關的選擇、關係或變化時，可以用這一卦檢查處境；先找事實，不急著貼上吉凶標籤。</p></div></article>
                  <article><span>02</span><div><b>拆解內外力量</b><p>{currentHexagramDetail.structureReading}</p></div></article>
                  <article><span>03</span><div><b>抓住判斷條件</b><p>{currentHexagramDetail.judgmentReading}</p></div></article>
                  <article><span>04</span><div><b>轉成可以做的事</b><p>{currentHexagramDetail.application}</p></div></article>
                </div>
                <div className="transfer-guide"><p className="section-kicker">換到不同情境，怎麼變通</p><h4>守住原則，不照抄結論</h4><div className="transfer-grid"><article><b>人際關係</b><p>先分清彼此的角色、力量與界線。把「{currentHexagram.theme}」改問成：誰在推動、誰在回應，什麼分寸能讓關係繼續？</p></article><article><b>工作／學習</b><p>把下卦「{currentHexagram.lower}」看成自己的動力，上卦「{currentHexagram.upper}」看成制度或環境；判斷兩者是相助、牽制，還是步調不同。</p></article><article><b>自我修養</b><p>不要先套在別人身上。回看自己此刻的動機、時機與程度，哪一項需要調整，再用一個小行動驗證。</p></article></div></div>
                <div className="transfer-questions"><p className="section-kicker">真正學會的三個問題</p><h4>讀完後，請用自己的情境回答</h4><ol>{currentHexagramDetail.questions.map((item) => <li key={item}>{item}</li>)}</ol></div>
                <div className="plain-caution"><div><b>避免這樣誤讀</b><p>{currentHexagramDetail.misreading.replace(/^誤讀：/, "")}</p></div><div><b>用卦對換個角度 · {currentHexagramDetail.pair}</b><p>{currentHexagramDetail.pairReading}</p></div></div>
              </section>
              <details className="hex-more"><summary><span>想深入再看：卦辭、結構與六爻</span><b>＋</b></summary><div className="hex-classics"><blockquote><span>本經 · 卦辭</span><p>「{currentHexagramDetail.judgment}」</p><footer>{currentHexagramDetail.judgmentReading}</footer></blockquote><blockquote><span>易傳 · 大象</span><p>「{currentHexagramDetail.image}」</p><footer>{currentHexagramDetail.imageReading}</footer></blockquote></div><section className="hex-core"><div><p className="section-kicker">內外線索</p><h4>上下卦怎麼形成這個處境</h4><p>{currentHexagramDetail.structureReading}</p></div><div><p className="section-kicker">真正的提醒</p><h4>不要只問吉凶</h4><p>{currentHexagramDetail.core}</p></div></section><section className="line-development"><p className="section-kicker">六個階段 · 由下往上</p><h4>事情會怎麼一步步發展</h4><div>{currentHexagramDetail.lines.map((line, index) => <article key={line}><span>{["初", "二", "三", "四", "五", "上"][index]}</span><i /><p>{line}</p></article>)}</div></section><section className="hex-application"><div className="use-card"><p className="section-kicker">可採取的行動</p><h4>把卦意變成今天能做的事</h4><ul>{currentHexagramDetail.actions.map((item) => <li key={item}>{item}</li>)}</ul></div><div className="warning-card"><p className="section-kicker">換個角度</p><h4>卦對 · {currentHexagramDetail.pair}</h4><p>{currentHexagramDetail.pairReading}</p></div></section><footer className="hex-review"><div><b>讀完問自己</b><p>我正在哪個階段？哪些條件已具備？今天能先試哪一小步？</p></div><button onClick={() => openLesson(10)}>學習讀卦方法 →</button></footer></details>
            </article>
            <div className="pair-study"><div className="section-title"><div><p className="section-kicker">結構對讀</p><h3>三十二組卦對</h3></div><p>「綜」看上下翻轉，「錯」看陰陽全反；成對研讀比背六十四句摘要更能理解轉化。</p></div><div>{pairStudies.map(([names, relation, insight], index) => <article key={names}><span>{String(index + 1).padStart(2, "0")}</span><div><small>{relation}</small><h4>{names}</h4></div><p>{insight}</p></article>)}</div></div>
          </section>

          <section className="section-block casting-section" id="casting" hidden={view !== "casting"}>
            <div className="section-title"><div><p className="section-kicker light">64 張 · 一卦一牌</p><h2>六十四卦牌占習</h2></div><p>這是現代學習式抽牌介面，用來開啟反思；並非《周易》本經所載筮法，也不替你做重大決定。</p></div>
            <div className="card-reading-layout">
              <div className="draw-ritual">
                <p className="section-kicker light">第一步 · 定問</p><h3>把注意力放回一個問題</h3><label htmlFor="reading-question">我想理解的是</label><textarea id="reading-question" value={question} onChange={(event) => { setQuestion(event.target.value); setAiInterpretation(""); setAiError(""); }} maxLength={500} placeholder="例如：面對這份新工作，我最需要留意什麼？" rows={4} /><ol><li>一次只問一件事</li><li>聚焦自己的選擇與條件</li><li>避免反覆抽到滿意答案</li></ol><button className="primary-button" onClick={prepareDeck}>{drawnNumbers.length ? "收牌並重新洗牌" : deckReady ? "重新洗牌" : "開始洗牌"}<span>↻</span></button>
              </div>
              <div className="deck-stage" aria-live="polite">
                <p className="section-kicker light">第二步 · 點牌堆抽三次</p>
                <div className="casting-table">
                  <div className="pile-area"><button className="card-pile" onClick={drawHexagramCard} disabled={!deckReady || drawnNumbers.length >= 3} aria-label={deckReady ? `抽第 ${drawnNumbers.length + 1} 張牌` : drawnNumbers.length === 3 ? "三張牌已抽完" : "請先洗牌"}><span className="oracle-card-back"><small>九鳳山 · 瑤台炁道院</small><i>炁</i><b>桃園宇宙炁道場</b><em>道法自然</em></span></button><p>{drawnNumbers.length === 3 ? "三張牌已就位" : deckReady ? `點擊牌堆 · 還要抽 ${3 - drawnNumbers.length} 張` : "請先定問並洗牌"}</p><small>牌庫 {deck.length} 張 · 每輪不重複</small></div>
                  <div className="three-cards" id="selected-cards">{[0, 1, 2].map((index) => { const item = drawnHexagrams[index]; const revealed = item ? revealedNumbers.includes(item.number) : false; return item ? <button className={`oracle-card ${revealed ? "flipped" : ""}`} onClick={() => revealCard(item.number)} disabled={drawnNumbers.length < 3} aria-label={revealed ? `${spreadPositions[index][0]}：${item.name}卦` : `翻開第 ${index + 1} 張牌，${spreadPositions[index][0]}`} aria-pressed={revealed} key={item.number}><span className="oracle-card-inner"><span className="oracle-card-back"><small>九鳳山 · 瑤台炁道院</small><i>炁</i><b>桃園宇宙炁道場</b><em>道法自然</em></span><span className="oracle-card-front"><small>{spreadPositions[index][0]} · 第 {item.number} 卦</small><strong>{item.name}卦</strong><span>{item.theme}</span><b aria-label={`${item.name}卦卦圖`}>{item.symbol}</b><em>{item.upper}上 · {item.lower}下</em></span></span></button> : <div className="card-slot" key={index}><b>{index + 1}</b><span>{spreadPositions[index][0]}</span></div>; })}</div>
                </div>
                {drawnNumbers.length === 3 && !allCardsRevealed && <p className="flip-instruction">三張牌已抽完，請依序點擊牌背翻開</p>}
              </div>
              <article className="draw-reading" id="card-result">
                {allCardsRevealed ? <><p className="section-kicker">第三步 · 三張合看</p><h3>過去、現在與下一步</h3>{question && <blockquote>「{question}」</blockquote>}<div className="three-readings">{drawnHexagrams.map((item, index) => { const detail = hexagramDetails[item.number - 1]; return <section key={item.number}><header><span>{item.symbol}</span><div><small>{spreadPositions[index][0]} · {spreadPositions[index][1]}</small><h4>{item.name} · {item.theme}</h4></div></header><div className="reading-block"><b>先用白話說</b><p>{item.summary}</p></div><div className="reading-block"><b>這張牌的提醒</b><p>{detail.application}</p></div><button onClick={() => openHexagram(item.number)}>閱讀完整卦頁 →</button></section>; })}</div><div className="reading-prompts"><span>過去留下了什麼影響？</span><span>現在最需要看清什麼？</span><span>今天可以先做哪一小步？</span></div><section className="ai-reading"><div><p className="section-kicker">Groq AI · 問題融合解卦</p><h4>讓三張卦回到你的問題裡</h4><p>AI 會綜合問題、牌位與卦義，整理成可理解的脈絡與行動提示。</p></div><button onClick={askGroq} disabled={aiLoading || !question.trim()}>{aiLoading ? "正在解讀…" : aiInterpretation ? "重新產生解讀" : "產生 AI 解卦"}</button>{!question.trim() && <small>請先在上方輸入你想理解的問題。</small>}{aiError && <p className="ai-error" role="alert">{aiError}</p>}{aiInterpretation && <article aria-live="polite">{aiInterpretation}</article>}<footer>AI 解讀只作學習與反思，不是命運預言，也不替代專業判斷。</footer></section></> : <><p className="section-kicker">三張牌陣</p><h3>{drawnNumbers.length === 3 ? "牌已就位，等待你親手翻開" : "過去、現在與下一步"}</h3><ol><li><b>第一張 · 過去</b><span>看看事情怎麼走到這裡。</span></li><li><b>第二張 · 現在</b><span>看清此刻真正的核心。</span></li><li><b>第三張 · 下一步</b><span>找到接下來可採取的方向。</span></li></ol></>}
              </article>
            </div>
          </section>

          <section className="section-block classical-section" id="classical-cases" hidden={view !== "cases"}>
            <div className="section-title"><div><p className="section-kicker">古筮例細讀</p><h2>原典中的完整推理</h2></div><p>不是追求故事「神準」，而是學會區分卦畫、經文、取象、情境推論與倫理判斷。</p></div>
            <div className="classical-grid">{classicalCases.map((item) => <article key={item.title}><a href={item.url} target="_blank" rel="noreferrer">{item.source} ↗</a><h3>{item.title}</h3><ol>{item.steps.map((step, index) => <li key={step}><span>{index + 1}</span><p>{step}</p></li>)}</ol><footer><b>融會要點</b><p>{item.lesson}</p></footer></article>)}</div>
          </section>

          <section className="section-block" id="glossary" hidden={view !== "glossary"}>
            <div className="section-title"><div><p className="section-kicker">基本語言</p><h2>二十四術語</h2></div><p>遇到生詞就回來查，不必一次全部背完。</p></div>
            <div className="glossary-grid">{visibleGlossary.map(([term, meaning], index) => <details key={term} open={!keyword && index < 2}><summary><span>{term}</span><b>＋</b></summary><p>{meaning}</p></details>)}</div>
          </section>

          <section className="section-block quiz-section" id="quiz" hidden={view !== "quiz"}>
            <div className="section-title"><div><p className="section-kicker">20 題 · 四組</p><h2>綜合測驗</h2></div><button className="text-button" onClick={nextQuizGroup}>換下一組 →</button></div>
            <div className="quiz-progress"><span>第 {quizGroup + 1} 組／4</span><i><b style={{ width: `${(quizGroup + 1) * 25}%` }} /></i></div>
            <div className="quiz-list">{quizQuestions.map((item, index) => <fieldset key={item.q}><legend><span>{String(index + 1).padStart(2, "0")}</span>{item.q}</legend><div>{item.options.map((option, optionIndex) => <label className={submitted ? optionIndex === item.answer ? "correct" : answers[index] === optionIndex ? "wrong" : "" : ""} key={option}><input type="radio" name={`q-${quizGroup}-${index}`} checked={answers[index] === optionIndex} onChange={() => { setAnswers((previous) => ({ ...previous, [index]: optionIndex })); setSubmitted(false); }} /><span>{option}</span>{submitted && optionIndex === item.answer && <b>✓</b>}</label>)}</div>{submitted && <p className="answer-why">{item.why}</p>}</fieldset>)}</div>
            <div className="quiz-footer">{submitted ? <p className="score-message"><b>{quizScore} / 5</b>{quizScore === 5 ? "本組全對，可以進入下一組。" : "看完解說，再換一組練習。"}</p> : <p>五題皆作答後即可核對答案。</p>}<button className="primary-button" disabled={Object.keys(answers).length < 5} onClick={() => setSubmitted(true)}>核對答案</button></div>
          </section>

          <section className="sources" hidden={view !== "home"}><p className="section-kicker">教材依據</p><h2>來源與使用說明</h2><p>深度教材以通行本《周易》經傳為核心，每課直接連到原典；白話、推導與案例均明確作為教學詮釋，不冒充唯一古義。六十四卦牌屬本 App 的現代學習介面，不宣稱為本經筮法；抽牌結果只作反思提示。</p><div><a href="https://ctext.org/book-of-changes/zh" target="_blank" rel="noreferrer">中國哲學書電子化計劃《周易》↗</a><a href="https://zh.wikisource.org/zh-hant/%E6%98%93" target="_blank" rel="noreferrer">維基文庫《周易》↗</a></div></section>

          <footer className="site-footer"><span>太易學堂</span><p>以經典為本，以生活為用。</p><small>文化與哲理學習內容；醫療、法律、財務及安全事項請諮詢合格專業人士。</small></footer>
        </div>

        <nav className="mobile-nav" aria-label="手機導覽"><button className={view === "home" ? "active" : ""} onClick={() => show("home")}><span>⌂</span>首頁</button><button className={view === "courses" || view === "lesson" ? "active" : ""} onClick={() => show("courses")}><span>冊</span>課程</button><button className={view === "hexagrams" ? "active" : ""} onClick={() => show("hexagrams")}><span>䷀</span>卦庫</button><button className={view === "casting" ? "active" : ""} onClick={() => show("casting")}><span>◎</span>抽牌</button><button className={view === "quiz" ? "active" : ""} onClick={() => show("quiz")}><span>✓</span>測驗</button></nav>
      </section>
    </main>
  );
}
