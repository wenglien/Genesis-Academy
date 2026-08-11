"use client";

import { useEffect, useMemo, useState } from "react";
import { glossary, hexagrams, lessons, quizBank, trigrams } from "./content";

const stages = [...new Set(lessons.map((lesson) => lesson.stage))];

export default function Home() {
  const [query, setQuery] = useState("");
  const [stage, setStage] = useState("全部");
  const [lessonId, setLessonId] = useState(1);
  const [completed, setCompleted] = useState<number[]>([]);
  const [trigramName, setTrigramName] = useState("坎");
  const [hexagramNumber, setHexagramNumber] = useState(1);
  const [lines, setLines] = useState<number[]>([]);
  const [quizGroup, setQuizGroup] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("taiyi-completed");
    if (saved) setCompleted(JSON.parse(saved));
  }, []);

  const currentLesson = lessons.find((lesson) => lesson.id === lessonId) ?? lessons[0];
  const currentTrigram = trigrams.find((item) => item.name === trigramName) ?? trigrams[1];
  const currentHexagram = hexagrams.find((item) => item.number === hexagramNumber) ?? hexagrams[0];
  const keyword = query.trim();
  const visibleLessons = lessons.filter((lesson) => (stage === "全部" || lesson.stage === stage) && (!keyword || `${lesson.title}${lesson.summary}${lesson.stage}`.includes(keyword)));
  const visibleHexagrams = hexagrams.filter((item) => !keyword || `${item.number}${item.name}${item.upper}${item.lower}${item.theme}${item.summary}`.includes(keyword));
  const visibleGlossary = glossary.filter(([term, meaning]) => !keyword || `${term}${meaning}`.includes(keyword));
  const quizQuestions = quizBank.slice(quizGroup * 5, quizGroup * 5 + 5);
  const quizScore = quizQuestions.reduce((total, item, index) => total + (answers[index] === item.answer ? 1 : 0), 0);

  const castResult = useMemo(() => {
    if (lines.length !== 6) return null;
    const bit = (value: number) => value === 7 || value === 9 ? "1" : "0";
    const changedBit = (value: number) => value === 6 ? "1" : value === 9 ? "0" : bit(value);
    const lower = trigrams.find((item) => item.code === lines.slice(0, 3).map(bit).join(""));
    const upper = trigrams.find((item) => item.code === lines.slice(3, 6).map(bit).join(""));
    const changedLower = trigrams.find((item) => item.code === lines.slice(0, 3).map(changedBit).join(""));
    const changedUpper = trigrams.find((item) => item.code === lines.slice(3, 6).map(changedBit).join(""));
    return {
      base: hexagrams.find((item) => item.lower === lower?.name && item.upper === upper?.name),
      changed: hexagrams.find((item) => item.lower === changedLower?.name && item.upper === changedUpper?.name),
      moving: lines.map((value, index) => value === 6 || value === 9 ? index + 1 : 0).filter(Boolean),
    };
  }, [lines]);

  function go(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  }

  function openLesson(id: number) {
    setLessonId(id);
    requestAnimationFrame(() => go("reader"));
  }

  function finishLesson(id: number) {
    const next = completed.includes(id) ? completed.filter((item) => item !== id) : [...completed, id];
    setCompleted(next);
    localStorage.setItem("taiyi-completed", JSON.stringify(next));
  }

  function castLine() {
    if (lines.length >= 6) return;
    const coins = crypto.getRandomValues(new Uint8Array(3));
    setLines((previous) => [...previous, [...coins].reduce((sum, coin) => sum + (coin % 2 ? 3 : 2), 0)]);
  }

  function nextQuizGroup() {
    setQuizGroup((quizGroup + 1) % 4);
    setAnswers({});
    setSubmitted(false);
  }

  return (
    <main className="app-shell">
      <aside className="sidebar" aria-label="主要導覽">
        <button className="brand" onClick={() => go("home")} aria-label="回到首頁"><span className="brand-mark" aria-hidden="true"><i /></span><span><b>太易</b><small>學堂</small></span></button>
        <nav>
          <button className="nav-item active" onClick={() => go("home")}><span>⌂</span>學習首頁</button>
          <button className="nav-item" onClick={() => go("courses")}><span>冊</span>完整課程</button>
          <button className="nav-item" onClick={() => go("hexagrams")}><span>䷀</span>六十四卦</button>
          <button className="nav-item" onClick={() => go("casting")}><span>◎</span>起卦實作</button>
          <button className="nav-item" onClick={() => go("glossary")}><span>字</span>術語庫</button>
          <button className="nav-item" onClick={() => go("quiz")}><span>✓</span>綜合測驗</button>
        </nav>
        <div className="side-note"><span>總進度</span><strong>{completed.length} <small>／ {lessons.length} 課</small></strong><div className="course-meter"><i style={{ width: `${completed.length / lessons.length * 100}%` }} /></div><p>內容會保存在這台裝置。</p></div>
      </aside>

      <section className="content" id="home">
        <header className="topbar">
          <div className="search-wrap"><span aria-hidden="true">⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} aria-label="搜尋全部教材" placeholder="搜尋課程、卦名、術語或概念…" /></div>
          <div className="content-count"><b>18</b> 堂教材 · <b>64</b> 卦 · <b>20</b> 題</div>
          <button className="avatar" aria-label="學習紀錄">悟</button>
        </header>

        <div className="page-body">
          <section className="welcome">
            <div><p className="eyebrow">從經典到實修 · 完整自學版</p><h1>從一陰一陽，<em>讀懂變化之理</em></h1><p className="lead">先建立文本與符號基礎，再學八卦、讀六十四卦，最後完成起卦、解卦與生活決策札記。</p></div>
            <div className="daily-mark" aria-label="今日一字：易"><span>今日一字</span><b>易</b></div>
          </section>

          <section className="curriculum-hero">
            <div><p className="section-kicker light">你的完整路徑</p><h2>六階十八課，從零開始</h2><p>每課包含學習目標、三段正文與一項練習；完成狀態會留在你的裝置。</p><button className="primary-button" onClick={() => openLesson(completed.length + 1 > lessons.length ? 1 : completed.length + 1)}>開始下一課 <span>→</span></button></div>
            <div className="curriculum-stats"><div><b>{lessons.length}</b><span>核心課程</span></div><div><b>54</b><span>教材章節</span></div><div><b>64</b><span>卦理解讀</span></div><div><b>24</b><span>術語釋義</span></div></div>
          </section>

          <section className="section-block" id="courses">
            <div className="section-title"><div><p className="section-kicker">系統學習</p><h2>完整課程</h2></div><p>建議依序學習，也可直接搜尋需要的概念。</p></div>
            <div className="stage-tabs" role="tablist" aria-label="課程階段"><button className={stage === "全部" ? "selected" : ""} onClick={() => setStage("全部")}>全部</button>{stages.map((item) => <button className={stage === item ? "selected" : ""} onClick={() => setStage(item)} key={item}>{item.replace(/第.+階 · /, "")}</button>)}</div>
            <div className="course-grid">
              {visibleLessons.map((lesson) => <button className={`course-card ${completed.includes(lesson.id) ? "done" : ""}`} onClick={() => openLesson(lesson.id)} key={lesson.id}><span className="course-no">{String(lesson.id).padStart(2, "0")}</span><small>{lesson.stage}</small><h3>{lesson.title}</h3><p>{lesson.summary}</p><footer><span>{lesson.minutes} 分鐘</span><b>{completed.includes(lesson.id) ? "已完成 ✓" : "閱讀 →"}</b></footer></button>)}
              {!visibleLessons.length && <p className="empty-state">找不到符合「{query}」的課程。</p>}
            </div>
          </section>

          <section className="lesson-reader" id="reader">
            <aside><span>第 {String(currentLesson.id).padStart(2, "0")} 課</span><h2>{currentLesson.title}</h2><p>{currentLesson.summary}</p><div className="objectives"><b>學完你可以</b>{currentLesson.objectives.map((item) => <span key={item}>✓ {item}</span>)}</div></aside>
            <article>
              {currentLesson.sections.map((section, index) => <section key={section.title}><span>{String(index + 1).padStart(2, "0")}</span><div><h3>{section.title}</h3><p>{section.body}</p></div></section>)}
              <div className="lesson-practice"><b>本課練習</b><p>{currentLesson.practice}</p></div>
              <div className="reader-actions"><button onClick={() => openLesson(Math.max(1, currentLesson.id - 1))} disabled={currentLesson.id === 1}>← 上一課</button><button className="complete-button" onClick={() => finishLesson(currentLesson.id)}>{completed.includes(currentLesson.id) ? "取消完成" : "標記完成 ✓"}</button><button onClick={() => openLesson(Math.min(lessons.length, currentLesson.id + 1))} disabled={currentLesson.id === lessons.length}>下一課 →</button></div>
            </article>
          </section>

          <section className="section-block bagua-section" id="bagua">
            <div className="section-title"><div><p className="section-kicker">八卦萬象</p><h2>點卦識象</h2></div><p>方位採後天八卦；五行與身體配屬屬後世常用系統。</p></div>
            <div className="bagua-study"><div className="bagua-board" aria-label="可互動的後天八卦方位圖">{trigrams.map((item) => <button key={item.name} className={`trigram ${item.grid} ${trigramName === item.name ? "selected" : ""}`} onClick={() => setTrigramName(item.name)} aria-pressed={trigramName === item.name}><b>{item.symbol}</b><span>{item.name}</span><small>{item.nature}</small></button>)}<div className="board-center" aria-hidden="true"><span>陰</span><i /><span>陽</span></div></div><div className="trigram-sheet"><div className="giant-symbol">{currentTrigram.symbol}</div><p className="section-kicker">{currentTrigram.nature} · {currentTrigram.virtue}</p><h3>{currentTrigram.name}卦</h3><p>{currentTrigram.note}</p><dl><div><dt>自然</dt><dd>{currentTrigram.nature}</dd></div><div><dt>五行</dt><dd>{currentTrigram.element}</dd></div><div><dt>方位</dt><dd>{currentTrigram.direction}</dd></div><div><dt>家人</dt><dd>{currentTrigram.family}</dd></div><div><dt>身體</dt><dd>{currentTrigram.body}</dd></div><div><dt>卦德</dt><dd>{currentTrigram.virtue}</dd></div></dl></div></div>
          </section>

          <section className="section-block" id="hexagrams">
            <div className="section-title"><div><p className="section-kicker">通行卦序</p><h2>六十四卦全庫</h2></div><p>每一卦皆有上下卦、核心主題與白話理解；點選即可查閱。</p></div>
            <div className="hexagram-layout">
              <div className="hexagram-grid">{visibleHexagrams.map((item) => <button className={hexagramNumber === item.number ? "selected" : ""} onClick={() => setHexagramNumber(item.number)} key={item.number}><small>{String(item.number).padStart(2, "0")}</small><b>{item.symbol}</b><span>{item.name}</span></button>)}</div>
              <aside className="hexagram-sheet"><div className="hex-top"><span>{currentHexagram.symbol}</span><div><small>第 {currentHexagram.number} 卦</small><h3>{currentHexagram.name}</h3><p>{currentHexagram.theme}</p></div></div><dl><div><dt>上卦</dt><dd>{trigrams.find((item) => item.name === currentHexagram.upper)?.symbol} {currentHexagram.upper}</dd></div><div><dt>下卦</dt><dd>{trigrams.find((item) => item.name === currentHexagram.lower)?.symbol} {currentHexagram.lower}</dd></div></dl><div className="plain-reading"><b>白話理解</b><p>{currentHexagram.summary}</p></div><div className="study-prompts"><b>研讀三問</b><p>① 這個處境的核心張力是什麼？</p><p>② 有利的條件與界線是什麼？</p><p>③ 我能採取哪個可回顧的小步驟？</p></div></aside>
            </div>
          </section>

          <section className="section-block casting-section" id="casting">
            <div className="section-title"><div><p className="section-kicker light">實務演練</p><h2>三錢起卦</h2></div><p>模擬結果只供學習記爻與解讀流程，不替你做重大決定。</p></div>
            <div className="casting-layout">
              <div className="cast-controls"><span>第 {Math.min(lines.length + 1, 6)} 爻 · 由下往上</span><h3>{lines.length < 6 ? "靜心後，擲出下一爻" : "六爻已成，開始讀卦"}</h3><p>三枚錢每面分別記 2 或 3：六老陰、七少陽、八少陰、九老陽。</p><button className="primary-button" onClick={castLine} disabled={lines.length === 6}>擲第 {lines.length + 1} 爻 <span>◎</span></button><button className="text-button" onClick={() => setLines([])}>重新起卦</button></div>
              <div className="line-stack" aria-label="起卦結果">{[...lines].reverse().map((value, reverseIndex) => { const moving = value === 6 || value === 9; const yang = value === 7 || value === 9; return <div className="cast-line" key={`${reverseIndex}-${value}`}><span>{lines.length - reverseIndex}</span><i className={yang ? "yang" : "yin"}>{yang ? <b /> : <><b /><b /></>}</i><em>{value} · {moving ? "動" : "靜"}</em></div>; })}{Array.from({ length: 6 - lines.length }).map((_, index) => <div className="cast-line placeholder" key={index}><span>·</span><i /><em>待擲</em></div>)}</div>
              <div className="cast-result">{castResult?.base ? <><p className="section-kicker">本卦</p><div className="result-name"><span>{castResult.base.symbol}</span><div><small>第 {castResult.base.number} 卦</small><h3>{castResult.base.name}</h3></div></div><p>{castResult.base.summary}</p><hr /><b>動爻</b><p>{castResult.moving.length ? `第 ${castResult.moving.join("、")} 爻` : "無動爻，聚焦本卦整體。"}</p>{castResult.changed && castResult.moving.length > 0 && <><b>之卦 · {castResult.changed.name}</b><p>{castResult.changed.summary}</p></>}<button onClick={() => { setHexagramNumber(castResult.base!.number); go("hexagrams"); }}>到卦庫研讀 →</button></> : <><p className="section-kicker">七步解卦</p><ol><li>寫清問題與時間範圍</li><li>確認上下卦與卦名</li><li>先讀本卦整體情境</li><li>辨認動爻與爻位</li><li>比較之卦的條件變化</li><li>列出證據、資源與風險</li><li>形成一個可回顧的小步驟</li></ol></>}</div>
            </div>
          </section>

          <section className="section-block" id="glossary">
            <div className="section-title"><div><p className="section-kicker">基本語言</p><h2>二十四術語</h2></div><p>遇到生詞就回來查，不必一次全部背完。</p></div>
            <div className="glossary-grid">{visibleGlossary.map(([term, meaning], index) => <details key={term} open={!keyword && index < 2}><summary><span>{term}</span><b>＋</b></summary><p>{meaning}</p></details>)}</div>
          </section>

          <section className="section-block quiz-section" id="quiz">
            <div className="section-title"><div><p className="section-kicker">20 題 · 四組</p><h2>綜合測驗</h2></div><button className="text-button" onClick={nextQuizGroup}>換下一組 →</button></div>
            <div className="quiz-progress"><span>第 {quizGroup + 1} 組／4</span><i><b style={{ width: `${(quizGroup + 1) * 25}%` }} /></i></div>
            <div className="quiz-list">{quizQuestions.map((item, index) => <fieldset key={item.q}><legend><span>{String(index + 1).padStart(2, "0")}</span>{item.q}</legend><div>{item.options.map((option, optionIndex) => <label className={submitted ? optionIndex === item.answer ? "correct" : answers[index] === optionIndex ? "wrong" : "" : ""} key={option}><input type="radio" name={`q-${quizGroup}-${index}`} checked={answers[index] === optionIndex} onChange={() => { setAnswers((previous) => ({ ...previous, [index]: optionIndex })); setSubmitted(false); }} /><span>{option}</span>{submitted && optionIndex === item.answer && <b>✓</b>}</label>)}</div>{submitted && <p className="answer-why">{item.why}</p>}</fieldset>)}</div>
            <div className="quiz-footer">{submitted ? <p className="score-message"><b>{quizScore} / 5</b>{quizScore === 5 ? "本組全對，可以進入下一組。" : "看完解說，再換一組練習。"}</p> : <p>五題皆作答後即可核對答案。</p>}<button className="primary-button" disabled={Object.keys(answers).length < 5} onClick={() => setSubmitted(true)}>核對答案</button></div>
          </section>

          <section className="sources"><p className="section-kicker">教材依據</p><h2>來源與使用說明</h2><p>教材以通行本《周易》經傳為核心，白話內容為學習導讀，不取代原典研讀。先後天圖式、五行配卦與三錢法均標示為後世常用系統；多動爻取法因傳承而異，不宣稱唯一規則。</p><div><a href="https://ctext.org/book-of-changes/zh" target="_blank" rel="noreferrer">中國哲學書電子化計劃《周易》↗</a><a href="https://zh.wikisource.org/zh-hant/%E6%98%93" target="_blank" rel="noreferrer">維基文庫《周易》↗</a></div></section>

          <footer className="site-footer"><span>太易學堂</span><p>以經典為本，以生活為用。</p><small>文化與哲理學習內容；醫療、法律、財務及安全事項請諮詢合格專業人士。</small></footer>
        </div>

        <nav className="mobile-nav" aria-label="手機導覽"><button onClick={() => go("home")}><span>⌂</span>首頁</button><button onClick={() => go("courses")}><span>冊</span>課程</button><button onClick={() => go("hexagrams")}><span>䷀</span>卦庫</button><button onClick={() => go("casting")}><span>◎</span>起卦</button><button onClick={() => go("quiz")}><span>✓</span>測驗</button></nav>
      </section>
    </main>
  );
}
