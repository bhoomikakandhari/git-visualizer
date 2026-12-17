import { useMemo, useState } from 'react';
import { COMMIT_PAGE_SIZE, contributionWindow, dateForCommitDay, summarizeContributions } from '../contributions.js';
import './Contributions.css';

const dateLabel = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' });
const timeLabel = new Intl.DateTimeFormat('en', { timeStyle: 'short', timeZone: 'UTC' });
const date = day => dateLabel.format(dateForCommitDay(day));
const dayCount = count => `${count} commit${count === 1 ? '' : 's'}`;

export default function Contributions({ commits, authors, onSelectFrame }) {
  const summary = useMemo(() => summarizeContributions(commits, authors), [commits, authors]);
  return <Calendar key={`${summary.firstDay}/${summary.lastDay}/${summary.totalCount}`} summary={summary} onSelectFrame={onSelectFrame} />;
}

function Calendar({ summary, onSelectFrame }) {
  const [chosen, select] = useState(null);
  const [shown, show] = useState(COMMIT_PAGE_SIZE);
  const choices = useMemo(() => Array.from(summary.days.keys()).sort((a, b) => b - a), [summary]);
  const day = chosen ?? choices[0];
  const dayCommits = summary.days.get(day) || [];
  const latestWindow = contributionWindow(summary);
  const page = latestWindow ? Math.floor((latestWindow.end - day) / 371) : 0;
  const currentPage = page === 0 ? latestWindow : contributionWindow(summary, page);
  const cells = currentPage?.cells ?? [];
  const months = cells.filter((_, i) => i % 7 === 0).slice(0, 53);
  function update(value) { select(value); show(COMMIT_PAGE_SIZE); }
  return <section className="contribution-report">
    {!cells.length ? <p>No dated commits available.</p> : <>
      <div className="contribution-card" aria-label="Repository commit calendar · UTC">
        <div className="contribution-months" aria-hidden="true">
          {months.map(({ day }, i) => {
            const value = dateForCommitDay(day);
            return (i === 0 || value.getUTCDate() <= 7) &&
              <span key={day} style={{gridColumn: i + 1}}>{value.toLocaleDateString('en', {month:'short', timeZone:'UTC'})}</span>;
          })}
        </div>
        <div className="contribution-cells">
          {cells.map(cell => cell.count > 0 ? <button key={cell.day} type="button"
            className="contribution-cell" data-level={cell.level} tabIndex={cell.day === day ? 0 : -1}
            aria-pressed={cell.day === day} aria-label={`${date(cell.day)} · ${dayCount(cell.count)}`}
            title={`${date(cell.day)} · ${dayCount(cell.count)}`} onClick={() => update(cell.day)} /> :
            <span key={cell.day} aria-hidden="true" className="contribution-cell" data-level={cell.covered ? 0 : 'outside'} />)}
        </div>
      </div>
      <label className="contribution-date">Commits on
        <select className="replay-button" value={day} onChange={event => update(Number(event.target.value))}>
          {choices.map(value => <option key={value} value={value}>{date(value)} · {dayCount(summary.days.get(value).length)}</option>)}
        </select>
      </label>
      <ul className="contribution-list" aria-label="Commits on selected day">
        {dayCommits.slice(0, shown).map(commit => <li key={commit.index}>
          <span>{commit.name}<small>{timeLabel.format(new Date(commit.t * 1000))} UTC</small></span>
          <button className="replay-button" type="button" onClick={() => onSelectFrame(commit.index)}
            aria-label={`Go to replay commit ${commit.shortId ?? commit.index + 1}`}><code>{commit.shortId ?? `#${commit.index + 1}`}</code></button>
        </li>)}
      </ul>
      {dayCommits.length > shown && <button className="replay-button" type="button" onClick={() => show(shown + COMMIT_PAGE_SIZE)}>Show more</button>}
    </>}
  </section>;
}
