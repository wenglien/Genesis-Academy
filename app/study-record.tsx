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
};

export function Pips({ value, total }: { value: number; total: number }) {
  return <span className="pips" role="img" aria-label={`${value}／${total}`}>{Array.from({ length: total }, (_, index) => <i className={index < value ? "on" : ""} key={index} />)}</span>;
}

/** 日序 0 是 1970-01-01（星期四）。 */
const weekday = (day: number) => "日一二三四五六"[(day + 4) % 7];

export function StudyRecord({ synced, completed, deeperRead, quizBest, practiceBest, studyDays, today, streakDays, onLesson, onQuiz, onScenario }: Props) {
  const week = Array.from({ length: 7 }, (_, index) => today - 6 + index);
  return <>
    <div className="section-title"><div><p className="section-kicker">你的進度</p><h2>學習紀錄</h2></div><p>{synced ? "紀錄會自動同步到你的帳號。" : "目前紀錄只存在這台裝置的瀏覽器裡。"}</p></div>
    <section className="record-week">
      <div><b>{streakDays}</b><span>{streakDays ? "天連續學習" : "天，今天開始第一天"}</span></div>
      <ol>{week.map((day) => { const on = studyDays.includes(day); return <li className={`${on ? "on" : ""} ${day === today ? "today" : ""}`} key={day}><i role="img" aria-label={on ? "有學習" : "沒有紀錄"} /><small>{day === today ? "今天" : weekday(day)}</small></li>; })}</ol>
    </section>
    <h3 className="record-title"><Icon name="book" />十八課，畫好 {completed.length} 個卦，讀透 {deeperRead.length} 課</h3>
    <div className="record-lessons">{beginnerLessons.map((lesson, index) => { const done = completed.includes(index + 1); return <button className={done ? "done" : ""} onClick={() => onLesson(index + 1)} aria-label={`第 ${index + 1} 課：${lesson.title}${done ? "，已完成" : ""}`} key={lesson.title}><Gua code={codeOf(lesson.hexagram)} drawn={done ? 6 : 0} /><small>{index + 1}</small></button>; })}</div>
    <div className="record-columns">
      <section><h3 className="record-title"><Icon name="check" />測驗最佳成績</h3><ul>{quizGroups.map((group, index) => <li key={group.title}><button onClick={() => onQuiz(index)}><Icon name={stageIcons[index]} /><span>{group.title}</span><Pips value={quizBest[index] ?? 0} total={6} /></button></li>)}</ul></section>
      <section><h3 className="record-title"><Icon name="talk" />實占情境</h3><ul className="record-scenarios">{scenarios.map((item) => <li key={item.id}><button onClick={() => onScenario(item.id)}><Icon name={topicIcons[item.topic]} /><span>{item.topic}</span><Pips value={practiceBest[item.id] ?? 0} total={3} /></button></li>)}</ul></section>
    </div>
  </>;
}
