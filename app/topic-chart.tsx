import { hexagrams } from "./content";
import { Gua, codeOf } from "./gua";
import type { TopicTable } from "./yi-topics";

const numbers = new Map(hexagrams.map(({ name, number }) => [name as string, number]));

/** 易學知識的表格，網站和書本共用。 */
export function TopicChart({ table: { title, head, rows, gua, note } }: { table: TopicTable }) {
  return <figure className={`topic-chart ${head.length ? "" : "is-square"}`} style={{ "--columns": rows[0].length } as React.CSSProperties}>
    {title && <figcaption>{title}</figcaption>}
    <table>
      {head.length > 0 && <thead><tr>{head.map((name) => <th scope="col" key={name}>{name}</th>)}</tr></thead>}
      <tbody>{rows.map((row) => <tr key={row[0]}>{row.map((cell, index) => index || !head.length
        ? <td key={index}>{cell}</td>
        : <th scope="row" key={index}>{gua && <Gua code={codeOf(numbers.get(cell)!)} />}{cell}</th>)}</tr>)}</tbody>
    </table>
    {note && <p>{note}</p>}
  </figure>;
}
