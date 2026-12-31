"use client";

import dynamic from "next/dynamic";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { glossary, glossaryGroups, hexagrams, lessons, quizBank, quizGroups, trigrams } from "./content";
import { classicalCases, integrationPaths, lessonDepth, pairStudies } from "./deep-content";
import { HexagramDetail } from "./hexagram-detail";
import { hexagramDetails } from "./hexagram-details";
import { drawCards, freshDeck, shuffleDeck } from "./card-deck.mjs";
import { beginnerLessons } from "./beginner-lessons";
import { BeginnerReader, lessonStep, stepOf } from "./beginner-reader";
import { bookPages, hexagramPage, lessonPage, topicPage } from "./book-outline";
import { needsCare } from "./ask";
import { Care } from "./care";
import { dateOf, isDue } from "./journal";
import { JournalSave, JournalView } from "./journal-view";
import { Knowledge } from "./knowledge";
import { nextMark, quizMarks, reviewSummary } from "./review";
import { ReviewView } from "./review-view";
import { useJournal } from "./use-journal";
import { topics } from "./yi-topics";
import { rememberedPage } from "./book-place";
import { AccountCard, SignInNotice } from "./account-card";
import type { Passage } from "./book-search";
import { Emblem, Wordmark } from "./brand";
import { glide } from "./apple";
import type { Progress } from "./progress";
import { useAccount } from "./use-account";
import { useProgress } from "./use-progress";
import { Gua, codeOf } from "./gua";
import { Icon, stageIcons, type IconName } from "./icons";
import { HomeBody, HomeHero } from "./home-view";
import { Mascot } from "./mascot";
import { HexagramScene, NatureScene, Taiji } from "./scenery";
import { Pips, StudyRecord } from "./study-record";
import { ScenarioPractice } from "./scenario-practice";
import { scenarios } from "./scenarios";
import { Search, type SearchHandle } from "./search";
import { dayNumber, streak } from "./study-log.mjs";

const stages = [...new Set(lessons.map((lesson) => lesson.stage))];
type View = "home" | "book" | "courses" | "lesson" | "paths" | "bagua" | "hexagrams" | "casting" | "practice" | "cases" | "glossary" | "quiz" | "about" | "progress" | "knowledge" | "journal" | "review";
const viewLabels: Record<View, string> = { home: "學習首頁", book: "手寫書本", courses: "完整課程", lesson: "課程研讀", paths: "學習路徑", bagua: "八卦練習", hexagrams: "六十四卦", casting: "三張牌占習", practice: "實占情境", cases: "古筮案例", glossary: "術語庫", quiz: "綜合測驗", about: "教材來源", progress: "學習紀錄", knowledge: "易學知識", journal: "占問日記", review: "錯題複習" };
// 內容相近的分頁放在一起，首頁就不必全部列出。
const relatedViews: View[][] = [["courses", "knowledge", "paths", "quiz"], ["hexagrams", "bagua", "glossary"], ["practice", "cases"]];
/** 分頁列。每一項點進去是 views 的第一個，其餘是同一組、也要亮起這一項的頁面。 */
// 書本和「問小點」用到才下載，手機打開首頁才快。
const BookReader = dynamic(() => import("./book-reader").then((module) => module.BookReader), { ssr: false });
const AskPanel = dynamic(() => import("./ask-panel").then((module) => module.AskPanel), { ssr: false });

const tabs: { icon: IconName; label: string; views: [View, ...View[]] }[] = [
  { icon: "home", label: "首頁", views: ["home"] },
  { icon: "book", label: "課程", views: ["courses", "lesson", "knowledge", "paths", "quiz", "review"] },
  { icon: "pen", label: "書本", views: ["book"] },
  { icon: "hexagram", label: "卦庫", views: ["hexagrams", "bagua", "glossary"] },
  { icon: "cards", label: "抽牌", views: ["casting", "journal"] },
  { icon: "talk", label: "實占", views: ["practice", "cases"] },
];
// 術語庫的小圖：由下往上的卦畫，hot 是要看的那幾條線。
const termFigures: Record<string, { code: string; hot?: number[] }[]> = {
  卦: [{ code: "100010" }], 爻: [{ code: "100010", hot: [1] }], 經卦: [{ code: "100" }, { code: "010" }], 別卦: [{ code: "100010" }],
  內卦: [{ code: "100010", hot: [1, 2, 3] }], 外卦: [{ code: "100010", hot: [4, 5, 6] }], 動爻: [{ code: "001111", hot: [4] }], 之卦: [{ code: "001111", hot: [4] }, { code: "001011", hot: [4] }],
  得中: [{ code: "101010", hot: [2, 5] }], 當位: [{ code: "101010" }], 相應: [{ code: "101010", hot: [2, 5] }],
  錯卦: [{ code: "100010" }, { code: "011101" }], 綜卦: [{ code: "100010" }, { code: "010001" }], 互卦: [{ code: "100010", hot: [2, 3, 4, 5] }, { code: "000001" }],
};
const questionIdeas = ["面對這份工作，我最需要留意什麼？", "這段關係裡，我可以怎麼做得更好？", "做這個決定之前，我還缺少什麼？"];
const spreadPositions = [
  ["過去", "事情怎麼走到這裡"],
  ["現在", "此刻最需要看清的重點"],
  ["下一步", "接下來可以採取的方向"],
];
const meanings = new Map<string, string>(glossary);
const lessonSymbols = ["易", "陰", "爻", "變", "☰", "象", "方", "生", "䷀", "辭", "位", "↕", "序", "群", "筮", "變", "戒", "行"];

// 網址格式：#/view 或 #/view/編號，讓返回鍵、重新整理與分享連結都能回到原處。
const routeLimits: Partial<Record<View, number>> = { lesson: lessons.length, hexagrams: 64, practice: scenarios.length, book: bookPages.length - 1, knowledge: topics.length, journal: Number.MAX_SAFE_INTEGER };

/** 從分頁點進去的內容是第一層，換頁時用推入與滑出；分頁之間直接切換。 */
const depthOf = (view: View, id: number | null) => view === "lesson" || view === "about" || view === "progress" || view === "review" || ((view === "practice" || view === "knowledge") && id) ? 1 : view === "journal" ? (id ? 2 : 1) : 0;
const directionTo = (depth: number, from: number) => depth > from ? "push" : depth < from ? "pop" : null;

function parseRoute(hash: string): { view: View; id: number | null } | null {
  if (!hash) return { view: "home", id: null };
  const match = hash.match(/^#\/([a-z]+)(?:\/(\d+))?$/);
  if (!match || !Object.hasOwn(viewLabels, match[1])) return null;
  const view = match[1] as View;
  const id = Number(match[2]);
  return { view, id: id >= 1 && id <= (routeLimits[view] ?? 0) ? id : null };
}

export default function Home() {
  const [view, setView] = useState<View>("home");
  const [lessonId, setLessonId] = useState(1);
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
  const [scenarioId, setScenarioId] = useState<number | null>(null);
  const [topicId, setTopicId] = useState<number | null>(null);
  const [journalId, setJournalId] = useState<number | null>(null);
  /** 目前這一次抽牌存成了哪一則日記。 */
  const [savedId, setSavedId] = useState<number | null>(null);
  const [today, setToday] = useState<number | null>(null);
  const [bookPage, setBookPage] = useState(0);
  const bookOpenedHere = useRef(false);
  /** 網址指定的那一頁畫好了，才把畫面顯示出來（見 apple-script.ts）。 */
  const [arrived, setArrived] = useState(false);
  useLayoutEffect(() => { if (arrived) delete document.documentElement.dataset.arriving; }, [arrived]);
  /** 打開過的課程與情境留在背後，切到別頁再回來時接著做；其他頁面用到才畫，手機才不會一次處理幾千個元件。 */
  const [opened, setOpened] = useState<ReadonlySet<View>>(new Set());
  /** 課程要從第幾步打開。turn 每次都不同，同一課換一步也會重新打開。 */
  const [readerAt, setReaderAt] = useState<{ id: number; step: number; turn: number } | null>(null);
  /** 從「問小點」的答案過來之前，讀到哪一課、哪一步、捲到哪裡。 */
  const [origin, setOrigin] = useState<{ id: number; step: number; top: number } | null>(null);
  const latestOrigin = useRef(origin);
  useEffect(() => { latestOrigin.current = origin; }, [origin]);
  const account = useAccount();
  const { progress, record } = useProgress(account.ready, account.user?.id ?? null);
  const { completed, deeper: deeperRead, quizBest, practiceBest, studyDays, review } = progress;
  const journal = useJournal(account.ready, account.user?.id ?? null);
  const scrollMemory = useRef<Record<string, number>>({});
  const currentView = useRef<View>("home");
  const routeDepth = useRef(0);
  const search = useRef<SearchHandle>(null);

  function applyRoute({ view: next, id }: { view: View; id: number | null }) {
    currentView.current = next;
    routeDepth.current = depthOf(next, id);
    setView(next);
    if (next === "lesson" || next === "practice") setOpened((before) => before.has(next) ? before : new Set([...before, next]));
    if (next === "lesson" && id) setLessonId(id);
    if (next === "hexagrams" && id) setHexagramNumber(id);
    setMobileHexOpen(next === "hexagrams" && id !== null && window.matchMedia("(max-width: 860px)").matches);
    setScenarioId(next === "practice" ? id : null);
    setTopicId(next === "knowledge" ? id : null);
    setJournalId(next === "journal" ? id : null);
    if (next === "book") setBookPage(id ?? rememberedPage()); else bookOpenedHere.current = false;
  }

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- hydrate date and route stored outside React. */
    setToday(dayNumber(new Date()));
    const initial = parseRoute(location.hash);
    if (initial) applyRoute(initial);
    setArrived(true);
    /* eslint-enable react-hooks/set-state-in-effect */

    const onPopState = (event: PopStateEvent) => {
      const route = parseRoute(location.hash);
      if (!route) return;
      const sameView = currentView.current === route.view;
      // 用瀏覽器的返回或 iPhone 的滑動手勢回來，也接著原本那一步。
      const from = latestOrigin.current;
      if (from && route.view === "lesson" && route.id === from.id) {
        setReaderAt((last) => ({ id: from.id, step: from.step, turn: (last?.turn ?? 0) + 1 }));
        setOrigin(null);
      }
      const top = scrollMemory.current[location.hash] ?? 0;
      // 用手勢返回時，Safari 已經有自己的動畫。
      const direction = event.hasUAVisualTransition || route.view === "book" || currentView.current === "book" ? null : directionTo(depthOf(route.view, route.id), routeDepth.current);
      glide(direction, () => applyRoute(route), () => { if (!sameView || route.view === "practice" || route.view === "lesson") window.scrollTo({ top, behavior: "instant" }); });
    };
    const onVisible = () => { if (!document.hidden) setToday(dayNumber(new Date())); };
    window.addEventListener("popstate", onPopState);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("popstate", onPopState);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  // Safari 限制短時間內改網址的次數，連續翻頁時等停下來再記。
  useEffect(() => {
    if (view !== "book") return;
    const timer = setTimeout(() => { if (location.hash !== `#/book/${bookPage}`) history.replaceState(null, "", `#/book/${bookPage}`); }, 400);
    return () => clearTimeout(timer);
  }, [view, bookPage]);

  // 螢幕最上緣目前是不是深色（首頁的夜空、抽牌的深藍）。上方的導覽列、瀏覽器邊緣和拉過頭時的底色都跟著它走。
  // 只在跨過邊界的那一刻更新一次，捲動途中什麼都不做。
  useEffect(() => {
    const root = document.documentElement;
    const bars = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')].map((meta) => ({ meta, usual: meta.content }));
    const paint = (color: string | null) => {
      if (color) root.dataset.edge = "night"; else delete root.dataset.edge;
      root.style.setProperty("--edge", color ?? "");
      for (const { meta, usual } of bars) meta.content = color ?? usual;
    };
    const night = document.querySelector<HTMLElement>("[data-night]");
    if (!night) return;
    const watch = new IntersectionObserver(([entry]) => paint(entry.isIntersecting ? night.dataset.night || getComputedStyle(night).backgroundColor : null), { rootMargin: "-34px 0px -88% 0px" });
    watch.observe(night);
    return () => { watch.disconnect(); paint(null); };
  }, [view]);

  const currentLesson = lessons.find((lesson) => lesson.id === lessonId) ?? lessons[0];
  const currentDepth = lessonDepth[currentLesson.id];
  const currentTrigram = trigrams.find((item) => item.name === trigramName) ?? trigrams[1];
  const currentHexagram = hexagrams.find((item) => item.number === hexagramNumber) ?? hexagrams[0];
  const currentHexagramDetail = hexagramDetails[currentHexagram.number - 1];
  const quizQuestions = quizBank.slice(quizGroup * 6, quizGroup * 6 + 6);
  const quizScore = quizQuestions.reduce((total, item, index) => total + (answers[index] === item.answer ? 1 : 0), 0);
  const answeredCount = Object.keys(answers).length;
  const drawnHexagrams = drawnNumbers.map((number) => hexagrams[number - 1]);
  const allCardsRevealed = drawnNumbers.length === 3 && revealedNumbers.length === 3;
  const streakDays = today === null ? 0 : streak(studyDays, today);
  const related = (view === "practice" && scenarioId) || (view === "knowledge" && topicId) ? [] : relatedViews.find((group) => group.includes(view)) ?? [];
  const castingStep = allCardsRevealed ? 3 : deckReady || drawnNumbers.length ? 2 : 1;

  function go(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  }

  /** top：換好頁之後捲到哪裡；true 是最上面，沒給就不動。 */
  function navigate(next: View, id: number | null = null, { replace = false, top = false }: { replace?: boolean; top?: boolean | number } = {}) {
    const hash = next === "home" ? "" : `#/${next}${id ? `/${id}` : ""}`;
    scrollMemory.current[location.hash] = window.scrollY;
    if (hash !== location.hash) history[replace ? "replaceState" : "pushState"](null, "", hash || location.pathname + location.search);
    const direction = next === "book" ? null : directionTo(depthOf(next, id), routeDepth.current);
    glide(direction, () => applyRoute({ view: next, id }), () => { if (top !== false) window.scrollTo({ top: top === true ? 0 : top, behavior: "instant" }); });
  }

  const scrollToTop = () => requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "instant" }));

  function show(next: View) {
    setOrigin(null);
    navigate(next, null, { top: true });
  }

  function openLesson(id: number) {
    setOrigin(null);
    setReaderAt(null);
    navigate("lesson", id, { top: true });
  }

  function openLessonAt(id: number, step: number, top: true | number = true) {
    setReaderAt((last) => ({ id, step, turn: (last?.turn ?? 0) + 1 }));
    navigate("lesson", id, { top });
  }

  const openTopic = (id: number) => navigate("knowledge", id, { top: true });

  function openBook(page: number | null = null) {
    navigate("book", page);
    bookOpenedHere.current = true;
  }

  function closeBook() {
    if (bookOpenedHere.current) history.back(); else show("home");
  }

  function openScenario(id: number | null) {
    navigate("practice", id, { top: true });
  }

  function openHexagram(number: number) {
    navigate("hexagrams", number);
    // 860px 以下由 CSS 改為全螢幕閱讀，不必捲動。
    if (!window.matchMedia("(max-width: 860px)").matches) requestAnimationFrame(() => go("hexagram-detail"));
  }

  function turnHexagram(number: number) {
    navigate("hexagrams", Math.min(64, Math.max(1, number)), { replace: true });
  }

  function closeHexagram() {
    navigate("hexagrams", null, { replace: true });
  }

  useEffect(() => {
    if (!mobileHexOpen) return;
    const detail = document.getElementById("hexagram-detail");
    detail?.focus();
    detail?.scrollTo({ top: 0 });
    const closeOnEscape = (event: KeyboardEvent) => event.key === "Escape" && closeHexagram();
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- closeHexagram only touches refs, setters and history.
  }, [mobileHexOpen, hexagramNumber]);

  /** 有學習就記下今天，連同這次的進度一起存。 */
  function recordStudy(added: Partial<Progress> = {}) {
    const day = dayNumber(new Date());
    setToday(day);
    record({ ...added, studyDays: [day] });
  }

  const finishScenario = (id: number, score: number) => recordStudy({ practiceBest: { [id]: score } });
  const finishLesson = (id: number) => recordStudy({ completed: [id] });
  const finishDeeper = (id: number) => recordStudy({ deeper: [id] });

  function prepareDeck() {
    setDeck(shuffleDeck(freshDeck()));
    setDrawnNumbers([]);
    setRevealedNumbers([]);
    setAiInterpretation("");
    setAiError("");
    setSavedId(null);
    setDeckReady(true);
    requestAnimationFrame(() => go("deck"));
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
    if (!question.trim() || !allCardsRevealed || needsCare(question)) return;
    setAiLoading(true);
    setAiError("");
    try {
      const response = await fetch("/api/interpret", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: question.trim(), cards: drawnNumbers }) });
      const result = await response.json() as { interpretation?: string; error?: string };
      if (!response.ok || !result.interpretation) throw new Error(result.error || "AI 暫時無法完成解讀。");
      setAiInterpretation(result.interpretation);
      // 已經存進日記的，解讀也一起補上。
      const kept = journal.entries.find(({ id }) => id === savedId);
      if (kept) journal.save({ ...kept, reading: result.interpretation });
    } catch (error) {
      setAiError(error instanceof Error ? error.message : "AI 暫時無法完成解讀。");
    } finally {
      setAiLoading(false);
    }
  }

  /** 課程頁的「問小點」：出處在別課或卦庫，就到網站上對應的頁面。 */
  function openPassage({ key, page }: Passage) {
    // 連續看好幾個出處，還是記著最一開始讀的地方。
    setOrigin((first) => first ?? { id: lessonId, step: lessonStep(lessonId), top: window.scrollY });
    const [kind, id, part] = page.split("-");
    if (kind === "lesson") openLessonAt(Number(id), stepOf(part));
    // 序卦與雜卦在書裡集中成附錄，在網站上則放在各自的卦裡。
    else if (kind === "hexagram" || kind === "order" || kind === "contrast") openHexagram(Number(kind === "hexagram" ? id : key.slice(1).split("-")[0]));
    else if (kind === "topic") openTopic(Number(id));
    else navigate(kind === "topics" ? "knowledge" : "glossary", null, { top: true });
  }

  function returnToOrigin() {
    if (!origin) return;
    const { id, step, top } = origin;
    setOrigin(null);
    // 捲回剛才的位置要等換頁真的完成；用固定的時間去等，慢一點的手機會先捲、再被帶回最上面。
    openLessonAt(id, step, top);
  }

  function nextQuizGroup() {
    selectQuizGroup((quizGroup + 1) % quizGroups.length);
    scrollToTop();
  }

  function selectQuizGroup(group: number) {
    setQuizGroup(group);
    setAnswers({});
    setSubmitted(false);
  }

  function openLessonQuiz(id: number) {
    const group = quizGroups.findIndex((item) => item.lessons.some((lessonId) => lessonId === id));
    navigate("quiz");
    selectQuizGroup(Math.max(0, group));
    scrollToTop();
  }

  /** 課程小測與複習時的作答；要不要放進錯題複習，規則在 review.ts。 */
  function answerReview(key: string, right: boolean) {
    const mark = nextMark(review[key], right, dayNumber(new Date()), Date.now());
    if (mark) recordStudy({ review: { [key]: mark } });
  }

  function saveToJournal(plan: string, days: number | null) {
    const now = Date.now();
    if (journal.save({ id: now, updated: now, question: question.trim(), cards: drawnNumbers, reading: aiInterpretation, plan, remind: days === null ? null : dayNumber(new Date()) + days, outcome: "" })) setSavedId(now);
  }

  function submitQuiz() {
    const results = quizQuestions.map((item, index) => ({ key: `q${quizGroup * 6 + index + 1}`, right: answers[index] === item.answer }));
    recordStudy({ quizBest: { [quizGroup]: quizScore }, review: quizMarks(review, results, dayNumber(new Date()), Date.now()) });
    setSubmitted(true);
  }

  function retryWrongAnswers() {
    const correct: Record<number, number> = {};
    quizQuestions.forEach((item, index) => { if (answers[index] === item.answer) correct[index] = item.answer; });
    setAnswers(correct);
    setSubmitted(false);
  }

  /** 網站開放登入，而且還沒登入或已經過期。 */
  const signedIn = Boolean(account.user) && !account.expired;
  const lookBack = today === null ? undefined : journal.entries.filter((entry) => isDue(entry, today)).at(-1);
  const reviews = reviewSummary(review, today ?? 0);
  const needsSignIn = account.enabled && (!account.user || account.expired);

  if (view === "book") return account.ready ? <BookReader key={account.user?.id ?? "guest"} account={account} page={bookPage} onPage={setBookPage} onExit={closeBook} onStudy={() => recordStudy()} /> : null;

  return (
    <main className={`app-shell is-${view}`}>
      <div className="glass-bar">
        <nav className="glass-nav" aria-label="主要導覽">
          {tabs.map(({ icon, label, views }) => { const active = views.includes(view); const name = views[0]; return <button className={`${active ? "active" : ""} ${name === "home" ? "is-logo" : name === "book" ? "tablet-only" : ""}`} onClick={() => name === "book" ? openBook() : show(name)} aria-current={active ? "page" : undefined} aria-label={label} key={label}>{name === "home" ? <><Emblem kind="mark" size={34} /><Wordmark /></> : <><Icon name={icon} />{label}</>}</button>; })}
          <button className="is-search" onClick={() => search.current?.open()} aria-label="搜尋"><Icon name="search" /></button>
        </nav>
        <Search ref={search} onLesson={openLesson} onHexagram={openHexagram} onScenario={openScenario} onGlossary={() => show("glossary")} onTopic={(id) => { setOrigin(null); openTopic(id); }} />
        <button className={`glass-round ${needsSignIn ? "is-sign-in" : ""}`} onClick={() => show("progress")} aria-label={needsSignIn ? "登入與學習紀錄" : "學習紀錄"} aria-current={view === "progress" ? "page" : undefined}>{needsSignIn || !account.user ? <Icon name="user" /> : [...account.user.name][0]}{needsSignIn && <b>登入</b>}</button>
        {/* 課程頁的「問小點」會放進這裡，見 ask-panel.tsx。 */}
        <span id="ask-slot" />
      </div>
      <section className="content" id="home">
        {view === "home" && <HomeHero completed={completed} streakDays={streakDays} onLesson={openLesson} onHexagram={openHexagram} />}
        <div className="page-body">
          <SignInNotice account={account} className="sign-in-notice" />
          {related.length > 0 && <nav className="stage-tabs related-tabs" aria-label="相關分頁" style={{ "--at": related.indexOf(view), "--of": related.length } as CSSProperties}>{related.map((item) => <button className={view === item ? "selected" : ""} onClick={() => show(item)} aria-current={view === item ? "page" : undefined} key={item}>{viewLabels[item]}</button>)}</nav>}

          {view === "home" && <HomeBody today={today} review={today === null ? 0 : reviews.due} lookBack={lookBack ? { id: lookBack.id, day: dateOf(lookBack.id).day } : null} onReview={() => show("review")} onJournal={(id) => navigate("journal", id, { top: true })} signIn={!needsSignIn ? "none" : account.expired ? "expired" : "new"} onHexagram={openHexagram} onScenario={openScenario} onCasting={() => show("casting")} onHexagrams={() => show("hexagrams")} onBook={() => openBook()} onSignIn={() => show("progress")} />}

          {view === "knowledge" && <Knowledge id={topicId} onOpen={openTopic} onList={() => navigate("knowledge", null, { top: true })} onWrite={(id) => openBook(topicPage(id))} />}
          {view === "journal" && <JournalView journal={journal} id={journalId} today={today ?? 0} signedIn={signedIn} onOpen={(id) => navigate("journal", id, { top: true })} onList={() => navigate("journal", null, { top: true })} onCast={() => show("casting")} onHexagram={openHexagram} />}
          {view === "review" && <ReviewView review={review} today={today ?? 0} onAnswer={answerReview} onLesson={openLesson} onQuiz={() => show("quiz")} />}
          {view === "paths" && <section className="integration-section" aria-labelledby="integration-title">
            <div className="section-title"><div><p className="section-kicker">融會地圖</p><h2 id="integration-title">四條知識主線</h2></div><p>課程不是十八座孤島。沿著主線複習，能看到概念如何層層推導。</p></div>
            <div className="path-groups">{integrationPaths.map((path) => <section key={path.title}>
              <h3>{path.title}</h3><p>{path.summary}</p>
              <div className="list">{path.lessons.map((id) => <button className="row" onClick={() => openLesson(id)} key={id}><Gua code={codeOf(beginnerLessons[id - 1].hexagram)} drawn={completed.includes(id) ? 6 : 0} /><span className="row-text"><b>{id}. {beginnerLessons[id - 1].title}</b></span>{completed.includes(id) && <em>已完成</em>}<Icon name="forward" /></button>)}</div>
            </section>)}</div>
          </section>}

          {view === "courses" && <section className="section-block" id="courses">
            <div className="section-title"><div><p className="section-kicker">系統學習</p><h2>完整課程</h2></div><p>每課先用三分鐘弄懂基礎，再花五分鐘讀深一層。建議依序學習。</p></div>
            <div className="course-stages">{stages.map((item, index) => {
              const stageLessons = lessons.filter((lesson) => lesson.stage === item);
              const done = stageLessons.filter((lesson) => completed.includes(lesson.id)).length;
              return <section key={item}>
                <h3><Icon name={stageIcons[index]} />{item.replace(/第.+階 · /, "")}<small>{done === stageLessons.length ? "全部完成" : `完成 ${done}／${stageLessons.length}`}</small></h3>
                <div className="list">{stageLessons.map(({ id }) => { const finished = completed.includes(id); return <button className="row" onClick={() => openLesson(id)} key={id}>
                  <Gua code={codeOf(beginnerLessons[id - 1].hexagram)} drawn={finished ? 6 : 0} />
                  <span className="row-text"><b>{id}. {beginnerLessons[id - 1].title}</b><small>{beginnerLessons[id - 1].answer}</small></span>
                  {finished && <em>{deeperRead.includes(id) ? "已讀透" : "已完成"}</em>}<Icon name="forward" />
                </button>; })}</div>
              </section>;
            })}</div>
          </section>}

          {opened.has("lesson") && <div id="reader" hidden={view !== "lesson"}>
            <BeginnerReader key={`${currentLesson.id}-${readerAt?.id === currentLesson.id ? readerAt.turn : 0}`} id={currentLesson.id} startAt={readerAt?.id === currentLesson.id ? readerAt.step : null} done={completed.includes(currentLesson.id)} deeperDone={deeperRead.includes(currentLesson.id)} onAnswer={answerReview} onFinish={finishLesson} onDeeper={finishDeeper} onBack={() => show("courses")} onLesson={openLesson} onQuiz={openLessonQuiz} onHexagram={openHexagram} onWrite={(id) => openBook(lessonPage(id))}>
              <div className="reader-part-heading" id="lesson-foundation"><span>第一部</span><h3>觀念基礎</h3><p>先建立這一課的基本語言，再進入原典與推導。</p></div>
              <figure className="lesson-diagram">
                <div className="lesson-diagram-symbol" aria-hidden="true"><svg viewBox="0 0 160 160"><circle cx="80" cy="80" r="70" /><circle cx="80" cy="80" r="49" /><path d="M80 10v21M80 129v21M10 80h21M129 80h21M31 31l15 15M114 114l15 15M129 31l-15 15M46 114l-15 15" /></svg><b>{lessonSymbols[currentLesson.id - 1]}</b></div>
                <figcaption><p className="section-kicker">本課圖解</p><h3>{currentLesson.title}的三步理解</h3><ol>{currentLesson.sections.map((section, index) => <li key={section.title}><span>{String(index + 1).padStart(2, "0")}</span><div><b>{section.title}</b><small>{currentLesson.objectives[index]}</small></div></li>)}</ol></figcaption>
              </figure>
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
              <div className="mastery-box" id="lesson-mastery"><p className="section-kicker">精熟檢核</p><h3>做到以下三件事，才算真正學會</h3>{currentDepth.mastery.map((item) => <label key={item}><input type="checkbox" /><span>{item}</span></label>)}<div className="cross-links"><b>接著串連</b>{currentDepth.connections.map((id) => <button key={id} onClick={() => openLesson(id)}>第 {id} 課 · {beginnerLessons[id - 1].title}</button>)}</div></div>
            </BeginnerReader>
            {view === "lesson" && <AskPanel place="lesson" page={bookPages[lessonPage(currentLesson.id)].id} onOpen={openPassage} origin={origin && { label: `回到第 ${origin.id} 課 · ${beginnerLessons[origin.id - 1].title}`, onReturn: returnToOrigin }} />}
          </div>}

          {view === "bagua" && <section className="section-block bagua-section" id="bagua">
            <div className="section-title"><div><p className="section-kicker">八卦萬象</p><h2>點卦識象</h2></div><p>方位採後天八卦；五行與身體配屬屬後世常用系統。</p></div>
            <div className="bagua-study"><div className="bagua-board" aria-label="可互動的後天八卦方位圖">{trigrams.map((item) => <button key={item.name} className={`trigram ${item.grid} ${trigramName === item.name ? "selected" : ""}`} onClick={() => setTrigramName(item.name)} aria-pressed={trigramName === item.name}><NatureScene name={item.name} /><span><Gua code={item.code} />{item.name}</span><small>{item.nature} · {item.direction}</small></button>)}<div className="board-center"><Taiji /></div></div><div className="trigram-sheet"><NatureScene name={currentTrigram.name} /><p className="section-kicker">{currentTrigram.nature} · {currentTrigram.virtue}</p><h3><Gua code={currentTrigram.code} />{currentTrigram.name}卦</h3><p>{currentTrigram.note}</p><dl><div><dt>自然</dt><dd>{currentTrigram.nature}</dd></div><div><dt>五行</dt><dd>{currentTrigram.element}</dd></div><div><dt>方位</dt><dd>{currentTrigram.direction}</dd></div><div><dt>家人</dt><dd>{currentTrigram.family}</dd></div><div><dt>身體</dt><dd>{currentTrigram.body}</dd></div><div><dt>卦德</dt><dd>{currentTrigram.virtue}</dd></div></dl></div></div>
          </section>}

          {view === "hexagrams" && <section className="section-block" id="hexagrams">
            <div className="section-title"><div><p className="section-kicker">先白話 · 再讀原文</p><h2>六十四卦全庫</h2></div><p>先用生活語言掌握處境與下一步，再讀卦辭與每一條爻的原文。</p></div>
            <div className="hexagram-layout">
              <div className="hexagram-grid">{hexagrams.map((item) => <button className={hexagramNumber === item.number ? "selected" : ""} onClick={() => openHexagram(item.number)} aria-pressed={hexagramNumber === item.number} key={item.number}><small>{String(item.number).padStart(2, "0")}</small><Gua code={codeOf(item.number)} /><span>{item.name}</span></button>)}</div>
              <aside className="hexagram-sheet"><HexagramScene number={currentHexagram.number} badge={false} /><div className="hex-top"><Gua code={codeOf(currentHexagram.number)} /><div><small>第 {currentHexagram.number} 卦</small><h3>{currentHexagram.name}</h3><p>{currentHexagram.theme}</p></div></div><dl><div><dt>上卦</dt><dd>{currentHexagram.upper}，{trigrams.find((item) => item.name === currentHexagram.upper)?.nature}</dd></div><div><dt>下卦</dt><dd>{currentHexagram.lower}，{trigrams.find((item) => item.name === currentHexagram.lower)?.nature}</dd></div><div><dt>卦對</dt><dd>{currentHexagramDetail.pair}</dd></div><div><dt>主題</dt><dd>{currentHexagram.theme}</dd></div></dl><div className="plain-reading"><b>一句掌握</b><p>{currentHexagram.summary}</p></div><div className="hex-jump"><button onClick={() => turnHexagram(currentHexagram.number - 1)} disabled={currentHexagram.number === 1}>← 前一卦</button><button onClick={() => turnHexagram(currentHexagram.number + 1)} disabled={currentHexagram.number === 64}>後一卦 →</button></div></aside>
            </div>
            <HexagramDetail number={currentHexagram.number} open={mobileHexOpen} onTurn={turnHexagram} onClose={closeHexagram} onOpen={(number) => mobileHexOpen ? turnHexagram(number) : openHexagram(number)} onWrite={(number) => openBook(hexagramPage(number))} onLesson={openLesson} />
            <details className="pair-study"><summary><span><b>三十二組卦對</b><small>「綜」是上下翻轉，「錯」是陰陽全反。成對來讀，比背六十四句摘要更容易記住。</small></span><Icon name="forward" /></summary>
              <div className="list">{pairStudies.map(([names, relation, insight]) => <article className="row" key={names}><b>{names}<small>{relation}</small></b><p>{insight}</p></article>)}</div>
            </details>
          </section>}

          {view === "casting" && <section className="section-block casting-section" id="casting" data-night="">
            <div className="section-title"><div><p className="section-kicker light">64 張 · 一卦一牌</p><h2>六十四卦牌占習</h2></div><p>三張依序對應過去、現在與下一步。每次隨機洗牌，不會抽到重複的卦。</p><button className="journal-link" onClick={() => show("journal")}><Icon name="journal" />占問日記{journal.entries.length > 0 && <b>{journal.entries.length}</b>}</button></div>
            <div className="casting-steps" aria-label={`目前在第 ${castingStep} 步`}>{["定問", "抽牌", "解讀"].map((label, index) => <span className={castingStep === index + 1 ? "active" : castingStep > index + 1 ? "done" : ""} key={label}><b>{index + 1}</b>{label}</span>)}</div>
            <div className={`card-reading-layout ${deckReady || drawnNumbers.length ? "" : "is-asking"}`}>
              <div className="draw-ritual">
                <p className="section-kicker light">第一步 · 定問</p><h3>把注意力放回一個問題</h3><label htmlFor="reading-question">我想理解的是</label><textarea id="reading-question" value={question} onChange={(event) => { setQuestion(event.target.value); setAiInterpretation(""); setAiError(""); setSavedId(null); }} maxLength={500} placeholder="例如：面對這份新工作，我最需要留意什麼？" rows={4} /><small className="question-count">{question.length} / 500</small>{!question.trim() && <div className="question-ideas"><p>不知道怎麼問？選一句再改成自己的話：</p>{questionIdeas.map((idea) => <button onClick={() => setQuestion(idea)} key={idea}>{idea}</button>)}</div>}{needsCare(question) && <Care />}<p className="question-tip">一次只問一件事，問自己能做的選擇。抽到不喜歡的牌，也先別重抽。</p><button className="primary-button" onClick={prepareDeck} disabled={!question.trim() || needsCare(question)}>{drawnNumbers.length ? "收牌並重新洗牌" : deckReady ? "重新洗牌" : "開始洗牌"}<span>↻</span></button>{!question.trim() && <small className="question-hint">先寫下問題，才可開始洗牌。</small>}
              </div>
              <div className="deck-stage" id="deck" aria-live="polite">
                <p className="section-kicker light">第二步 · 點牌堆抽三次</p>
                <div className="casting-table">
                  <div className="pile-area"><button className="card-pile" onClick={drawHexagramCard} disabled={!deckReady || drawnNumbers.length >= 3} aria-label={deckReady ? `抽第 ${drawnNumbers.length + 1} 張牌` : drawnNumbers.length === 3 ? "三張牌已抽完" : "請先洗牌"}><span className="oracle-card-back"><small>九鳳山 · 瑤台炁道院</small><i>炁</i><b>桃園宇宙炁道場</b><em>道法自然</em></span></button><p>{drawnNumbers.length === 3 ? "三張牌已就位" : deckReady ? `點擊牌堆 · 還要抽 ${3 - drawnNumbers.length} 張` : "請先定問並洗牌"}</p><small>牌庫還有 {deck.length} 張</small></div>
                  <div className="three-cards" id="selected-cards">{[0, 1, 2].map((index) => { const item = drawnHexagrams[index]; const revealed = item ? revealedNumbers.includes(item.number) : false; return item ? <button className={`oracle-card ${revealed ? "flipped" : ""}`} onClick={() => revealCard(item.number)} disabled={drawnNumbers.length < 3} aria-label={revealed ? `${spreadPositions[index][0]}：${item.name}卦` : `翻開第 ${index + 1} 張牌，${spreadPositions[index][0]}`} aria-pressed={revealed} key={item.number}><span className="oracle-card-inner"><span className="oracle-card-back"><small>九鳳山 · 瑤台炁道院</small><i>炁</i><b>桃園宇宙炁道場</b><em>道法自然</em></span><span className="oracle-card-front"><small>{spreadPositions[index][0]} · {item.number}</small><strong>{item.name}卦</strong><span>{item.theme}</span><Gua code={codeOf(item.number)} /><em>{item.upper}上 · {item.lower}下</em></span></span></button> : <div className="card-slot" key={index}><b>{index + 1}</b><span>{spreadPositions[index][0]}</span></div>; })}</div>
                </div>
                {drawnNumbers.length === 3 && !allCardsRevealed && <p className="flip-instruction">三張牌已抽完，請依序點擊牌背翻開</p>}
              </div>
              <article className="draw-reading" id="card-result">
                {allCardsRevealed ? <><p className="section-kicker">第三步 · 三張合看</p><h3>過去、現在與下一步</h3>{question && <blockquote>「{question}」</blockquote>}<div className="three-readings">{drawnHexagrams.map((item, index) => { const detail = hexagramDetails[item.number - 1]; return <section key={item.number}><HexagramScene number={item.number} badge={false} /><header><Gua code={codeOf(item.number)} /><div><small>{spreadPositions[index][0]} · {spreadPositions[index][1]}</small><h4>{item.name} · {item.theme}</h4></div></header><div className="reading-block"><b>先用白話說</b><p>{item.summary}</p></div><div className="reading-block"><b>這張牌的提醒</b><p>{detail.application}</p></div><button onClick={() => openHexagram(item.number)}>閱讀完整卦頁 →</button></section>; })}</div><div className="reading-prompts"><span>過去留下了什麼影響？</span><span>現在最需要看清什麼？</span><span>今天可以先做哪一小步？</span></div><section className="ai-reading"><div><p className="section-kicker">Groq AI · 問題融合解卦</p><h4>讓三張卦回到你的問題裡</h4><p>AI 會綜合問題、牌位與卦義，整理成可理解的脈絡與行動提示。</p></div><button onClick={askGroq} disabled={aiLoading || !question.trim()}>{aiLoading ? "正在解讀…" : aiInterpretation ? "重新產生解讀" : "產生 AI 解卦"}</button>{!question.trim() && <small>請先在上方輸入你想理解的問題。</small>}{aiError && <p className="ai-error" role="alert">{aiError}</p>}{aiInterpretation && <article aria-live="polite">{aiInterpretation}</article>}<footer>AI 解讀只作學習與反思，不是命運預言，也不替代專業判斷。</footer></section>{question.trim() && <JournalSave signedIn={signedIn} saved={savedId !== null && journal.entries.some(({ id }) => id === savedId)} problem={journal.problem} onSave={saveToJournal} onView={() => navigate("journal", savedId, { top: true })} />}</> : <><p className="section-kicker">三張牌陣</p><h3>{drawnNumbers.length === 3 ? "牌已就位，等待你親手翻開" : "過去、現在與下一步"}</h3><ol><li><b>第一張 · 過去</b><span>看看事情怎麼走到這裡。</span></li><li><b>第二張 · 現在</b><span>看清此刻真正的核心。</span></li><li><b>第三張 · 下一步</b><span>找到接下來可採取的方向。</span></li></ol></>}
              </article>
            </div>
          </section>}

          {opened.has("practice") && <section className="section-block" hidden={view !== "practice"}>
            <ScenarioPractice scenarioId={scenarioId} scores={practiceBest} onOpen={openScenario} onFinish={finishScenario} onHexagram={openHexagram} onLesson={openLesson} />
          </section>}

          {view === "cases" && <section className="section-block classical-section" id="classical-cases">
            <div className="section-title"><div><p className="section-kicker">古筮例細讀</p><h2>原典中的完整推理</h2></div><p>不是追求故事「神準」，而是學會區分卦畫、經文、取象、情境推論與倫理判斷。</p></div>
            <div className="classical-grid">{classicalCases.map((item) => <article key={item.title}><Icon name="scroll" /><a href={item.url} target="_blank" rel="noreferrer">{item.source} ↗</a><h3>{item.title}</h3><ol>{item.steps.map((step, index) => <li key={step}><span>{index + 1}</span><p>{step}</p></li>)}</ol><footer><b>融會要點</b><p>{item.lesson}</p></footer></article>)}</div>
          </section>}

          {view === "glossary" && <section className="section-block" id="glossary">
            <div className="section-title"><div><p className="section-kicker">基本語言</p><h2>術語庫</h2></div><p>遇到生詞就回來查，不必一次全部背完。</p></div>
            <div className="glossary-groups">{glossaryGroups.map(({ title, note, terms }) => <section key={title}>
              <h3>{title}<small>{note}</small></h3>
              <dl className="list">{terms.map((term) => <div className="row" key={term}><dt>{term}</dt><dd>{meanings.get(term)}</dd>{termFigures[term] && <span className="term-figure">{termFigures[term].map((figure) => <Gua code={figure.code} hot={figure.hot} key={figure.code} />)}</span>}</div>)}</dl>
            </section>)}</div>
          </section>}

          {view === "quiz" && <section className="section-block quiz-section" id="quiz">
            <div className="section-title"><div><p className="section-kicker">36 題 · 六階段</p><h2>理解與應用測驗</h2></div>{reviews.learning > 0 && <button className="journal-link" onClick={() => show("review")}><Icon name="repeat" />錯題複習{reviews.due > 0 && <b>{reviews.due}</b>}</button>}</div>
            <div className="quiz-groups" role="tablist" aria-label="測驗階段">{quizGroups.map((item, index) => <button role="tab" className={quizGroup === index ? "selected" : ""} onClick={() => selectQuizGroup(index)} aria-selected={quizGroup === index} key={item.title}><span><Icon name={stageIcons[index]} /></span><b>{item.title}</b><small>{quizBest[index] === undefined ? item.subtitle : `最佳 ${quizBest[index]}／6`}</small></button>)}</div>
            <div className="quiz-intro"><div><p className="section-kicker">第 {quizGroup + 1} 階段</p><h3>{quizGroups[quizGroup].title}</h3><p>{quizGroups[quizGroup].subtitle} · 對應第 {quizGroups[quizGroup].lessons.join("、")} 課</p></div><b>{answeredCount}<small>／6 已作答</small></b></div>
            <div className="quiz-progress"><span>答題進度</span><Pips value={answeredCount} total={6} /></div>
            <div className="quiz-list">{quizQuestions.map((item, index) => <fieldset key={item.q}><legend><span>{String(index + 1).padStart(2, "0")}</span><span>{item.q}<small>{item.level} · 第 {item.lessonId} 課</small></span></legend><div className="quiz-options">{item.options.map((option, optionIndex) => <label className={submitted ? optionIndex === item.answer ? "correct" : answers[index] === optionIndex ? "wrong" : "" : ""} key={option}><input type="radio" name={`q-${quizGroup}-${index}`} checked={answers[index] === optionIndex} onChange={() => { setAnswers((previous) => ({ ...previous, [index]: optionIndex })); setSubmitted(false); }} /><span>{option}</span>{submitted && optionIndex === item.answer && <b>✓</b>}</label>)}</div>{submitted && <div className="answer-why"><b>{answers[index] === item.answer ? "答對了" : "需要複習"}</b><p>{item.why}</p><button onClick={() => openLesson(item.lessonId)}>回到第 {item.lessonId} 課複習 →</button></div>}</fieldset>)}</div>
            <div className="quiz-footer">{submitted ? <p className="score-message">{quizScore === 6 && <Mascot mood="joy" size={64} />}<b>{quizScore} / 6</b>{quizScore === 6 ? "本階段全對，可以進入下一階段。" : `還有 ${6 - quizScore} 題需要釐清，已經放進「錯題複習」，明天再考你一次。`}</p> : <p>六題皆作答後核對；題目同時檢查記憶、辨別與情境應用。</p>}<div className="quiz-actions">{submitted && quizScore < 6 && <button onClick={retryWrongAnswers}>只重練錯題</button>}{submitted ? <button className="primary-button" onClick={nextQuizGroup}>下一階段 →</button> : <button className="primary-button" disabled={answeredCount < 6} onClick={submitQuiz}>核對答案</button>}</div></div>
          </section>}

          {view === "progress" && <section className="section-block study-record"><AccountCard account={account} /><StudyRecord synced={signedIn} review={reviews} journal={{ count: journal.entries.length, due: journal.entries.filter((entry) => isDue(entry, today ?? 0)).length }} onReview={() => show("review")} onJournal={() => show("journal")} deeperRead={deeperRead} completed={completed} quizBest={quizBest} practiceBest={practiceBest} studyDays={studyDays} today={today ?? 0} streakDays={streakDays} onLesson={openLesson} onQuiz={(group) => { selectQuizGroup(group); show("quiz"); }} onScenario={openScenario} /></section>}

          {view === "about" && <section className="logo-story"><Mascot mood="hi" size={190} /><div><h2>它叫小點</h2><p>小點是一個太極。淺色是陽，深色是陰，兩個魚眼剛好是它的眼睛：陽裡有一點陰，陰裡也有一點陽。</p><p>頭上兩條短線，斷開的是陰，連著的是陽。《繫辭》說「一陰一陽之謂道」，六十四卦都是用這兩條線畫出來的。</p><p>「易」是變化，所以小點會變表情。</p><ul className="mascot-moods">{([["wink", "交給我"], ["joy", "答對了"], ["wow", "再想想"], ["calm", "靜一靜"]] as const).map(([mood, name]) => <li key={mood}><Mascot mood={mood} size={62} />{name}</li>)}</ul></div></section>}
          {view === "about" && <section className="sources"><p className="section-kicker">教材依據</p><h2>來源與使用說明</h2><p>六十四卦的彖傳與小象傳，和四份公版文本逐字互校；遇到歷代版本不同的地方，採用通行的讀法。易學知識裡的歷史與考古，說法不一時會寫明是哪一種說法。</p><p>深度教材以通行本《周易》經傳為核心，每課直接連到原典；白話、推導與案例均明確作為教學詮釋，不冒充唯一古義。六十四卦牌屬本 App 的現代學習介面，不宣稱為本經筮法；抽牌結果只作反思提示。</p><div><a href="https://ctext.org/book-of-changes/zh" target="_blank" rel="noreferrer">中國哲學書電子化計劃《周易》↗</a><a href="https://zh.wikisource.org/zh-hant/%E6%98%93" target="_blank" rel="noreferrer">維基文庫《周易》↗</a></div></section>}

          <footer className="site-footer"><span>有點易思</span><p>以經典為本，以生活為用。</p><button className="link-button" onClick={() => show("about")}>教材來源與使用說明</button><a href="/privacy">隱私權政策</a><a href="/terms">服務條款</a><small>文化與哲理學習內容；醫療、法律、財務及安全事項請諮詢合格專業人士。</small></footer>
        </div>

      {origin && ["lesson", "hexagrams", "glossary", "knowledge"].includes(view) && <div className="lesson-return"><button onClick={returnToOrigin}><Icon name="back" />回到第 {origin.id} 課</button><button onClick={() => setOrigin(null)} aria-label="不用回去了">✕</button></div>}
      </section>
    </main>
  );
}
