import { beginnerLessons } from "./beginner-lessons";
import { quizGroups } from "./content";
import { Gua, codeOf } from "./gua";
import { Icon, stageIcons, topicIcons } from "./icons";
import { scenarios } from "./scenarios";

type Props = {
  synced: boolean;
  completed: number[];
  deeperRead: number[];
  quizBest: Record<number, number>;
  practiceBest: Record<number, number>;
  studyDays: number[];
  today: number;
  streakDays: number;
  onLesson: (id: number) => void;
  onQuiz: (group: number) => void;
  onScenario: (id: number) => void;
  review: { due: number; learning: number; learned: number };
  journal: { count: number; due: number };
  onReview: () => void;
  onJournal: () => void;
};

export function Pips({ value, total }: { value: number; total: number }) {
  return <span className="pips" role="img" aria-label={`${value}／${total}`}>{Array.from({ length: total }, (_, index) => <i className={index < value ? "on" : ""} key={index} />)}</span>;
}

/** 日序 0 是 1970-01-01（星期四）。 */
const weekday = (day: number) => "日一二三四五六"[(day + 4) % 7];

export function StudyRecord({ synced, completed, deeperRead, quizBest, practiceBest, studyDays, today, streakDays, onLesson, onQuiz, onScenario, review, journal, onReview, onJournal }: Props) {
  const week = Array.from({ length: 7 }, (_, index) => today - 6 + index);
  return <>
    <div className="section-title"><div><p className="section-kicker">你的進度</p><h2>學習紀錄</h2></div><p>{synced ? "紀錄會自動同步到你的帳號。" : "目前紀錄只存在這台裝置的瀏覽器裡。"}</p></div>
    <section className="record-week">
      <div><b>{streakDays}</b><span>{streakDays ? "天連續學習" : "天，今天開始第一天"}</span></div>
      <ol>{week.map((day) => { const on = studyDays.includes(day); return <li className={`${on ? "on" : ""} ${day === today ? "today" : ""}`} key={day}><i role="img" aria-label={on ? "有學習" : "沒有紀錄"} /><small>{day === today ? "今天" : weekday(day)}</small></li>; })}</ol>
    </section>
    <div className="list record-links">
      <button className="row" onClick={onReview}><Icon name="repeat" /><span className="row-text"><b>錯題複習</b><small>{review.due ? `今天有 ${review.due} 題要複習` : review.learning ? `${review.learning} 題還在學，今天不用複習` : review.learned ? `${review.learned} 題都記牢了` : "答錯的題目會自動放到這裡"}</small></span>{review.due > 0 && <em>{review.due}</em>}<Icon name="forward" /></button>
      <button className="row" onClick={onJournal}><Icon name="journal" /><span className="row-text"><b>占問日記</b><small>{journal.due ? `有 ${journal.due} 則該回頭看看了` : journal.count ? `寫下了 ${journal.count} 件事` : "把抽牌的問題和解讀存下來，之後再回來對照"}</small></span>{journal.due > 0 && <em>{journal.due}</em>}<Icon name="forward" /></button>
    </div>
    <h3 className="record-title"><Icon name="book" />十八課，畫好 {completed.length} 個卦，讀透 {deeperRead.length} 課</h3>
    <div className="record-lessons">{beginnerLessons.map((lesson, index) => { const done = completed.includes(index + 1); return <button className={done ? "done" : ""} onClick={() => onLesson(index + 1)} aria-label={`第 ${index + 1} 課：${lesson.title}${done ? "，已完成" : ""}`} key={lesson.title}><Gua code={codeOf(lesson.hexagram)} drawn={done ? 6 : 0} /><small>{index + 1}</small></button>; })}</div>
    <div className="record-columns">
      <section><h3 className="record-title"><Icon name="check" />測驗最佳成績</h3><ul>{quizGroups.map((group, index) => <li key={group.title}><button onClick={() => onQuiz(index)}><Icon name={stageIcons[index]} /><span>{group.title}</span><Pips value={quizBest[index] ?? 0} total={6} /></button></li>)}</ul></section>
      <section><h3 className="record-title"><Icon name="talk" />實占情境</h3><ul className="record-scenarios">{scenarios.map((item) => <li key={item.id}><button onClick={() => onScenario(item.id)}><Icon name={topicIcons[item.topic]} /><span>{item.topic}</span><Pips value={practiceBest[item.id] ?? 0} total={3} /></button></li>)}</ul></section>
    </div>
  </>;
}
