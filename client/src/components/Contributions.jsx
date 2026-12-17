import { useId, useMemo, useState } from 'react';
import { COMMIT_PAGE_SIZE, contributionWindow, dateForCommitDay, summarizeContributions } from '../contributions.js';
import './Contributions.css';

const labels = ['0', '1', '2–3', '4–6', '7+'];
const contributorPageSize = 10;
const copy = {
  en: ['Contributions', 'Older period', 'Newer period', 'Commits per day, low to high:', 'Show commits on', 'Contributors in this replay', 'Previous', 'Next'],
  zh: ['贡献记录', '较早时段', '较新时段', '每日提交数，由少到多：', '查看日期', '此回放中的贡献者', '上一页', '下一页'],
  hi: ['योगदान', 'पुरानी अवधि', 'नई अवधि', 'हर दिन के कमिट, कम से अधिक:', 'इस तारीख़ के कमिट', 'इस रीप्ले के योगदानकर्ता', 'पिछला', 'अगला'],
};

export default function Contributions({ commits, authors, onSelectFrame, locale }) {
  const summary = useMemo(() => summarizeContributions(commits, authors), [commits, authors]);
  return <ContributionReport key={`${summary.firstDay}/${summary.lastDay}/${summary.totalCount}`}
    summary={summary} onSelectFrame={onSelectFrame} locale={locale} />;
}

function ContributionReport({ summary, onSelectFrame, locale }) {
  const language = ['zh', 'hi'].includes(locale?.split('-')[0]) ? locale.split('-')[0] : 'en';
  const [title, older, newer, legend, show, contributors, previous, next] = copy[language];
  const dateLabel = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' });
  const monthLabel = new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' });
  const timestampLabel = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'medium', timeZone: 'UTC' });
  const number = new Intl.NumberFormat(locale).format;
  const commitsLabel = (count) => {
    if (language === 'zh') return `${number(count)} 次提交`;
    if (language === 'hi') return `${number(count)} कमिट`;
    return count === 1 ? '1 commit' : `${number(count)} commits`;
  };
  const dayLabel = (day) => dateLabel.format(dateForCommitDay(day));
  const heading = useId();
  const [historyPage, setHistoryPage] = useState(0);
  const [selectedDay, setSelectedDay] = useState(null);
  const [commitPage, setCommitPage] = useState(0);
  const [contributorPage, setContributorPage] = useState(0);
  const window = contributionWindow(summary, historyPage);
  const datedDays = window?.cells.filter(({ count }) => count > 0).reverse() ?? [];
  const day = selectedDay ?? datedDays[0]?.day;
  const dayCommits = summary.days.get(day) ?? [];
  const commitOffset = commitPage * COMMIT_PAGE_SIZE;
  const contributorOffset = contributorPage * contributorPageSize;

  function moveHistory(delta) {
    setHistoryPage((page) => page + delta);
    setSelectedDay(null);
    setCommitPage(0);
  }

  return (
    <section className="contribution-report" aria-labelledby={heading}>
      <header>
        <h2 id={heading}>{title}</h2>
        <p>Repository activity from imported replay commits, not a GitHub profile calendar. All dates and times use UTC.</p>
      </header>
      {summary.totalCount === 0 ? <p>No commits were imported for this replay.</p> : <>
        <p>
          {commitsLabel(summary.totalCount)} across {number(summary.contributors.filter(({ authorIndex }) => authorIndex !== null).length)} identified authors.
          {summary.datedCount > 0 && ` Imported dates: ${dayLabel(summary.firstDay)} to ${dayLabel(summary.lastDay)}.`}
          {summary.datedCount !== summary.totalCount && ` ${summary.totalCount - summary.datedCount} without valid timestamps are excluded from the calendar.`}
        </p>
        {window && <>
          <nav className="contribution-controls" aria-label="Contribution calendar periods">
            <button type="button" onClick={() => moveHistory(1)} disabled={!window.hasOlder}>{older}</button>
            <span aria-live="polite">{dayLabel(window.start)} to {dayLabel(window.end)} UTC</span>
            <button type="button" onClick={() => moveHistory(-1)} disabled={historyPage === 0}>{newer}</button>
          </nav>
          <div className="contribution-scroll" tabIndex={0} role="region" aria-label="Contribution calendar, scroll horizontally">
            <div className="contribution-calendar" aria-hidden="true">
              <div className="contribution-months">
                {window.cells.filter((_, index) => index % 7 === 0).map(({ day }, index) => {
                  const date = dateForCommitDay(day);
                  return <span key={day}>{index === 0 || date.getUTCDate() <= 7 ? monthLabel.format(date) : ''}</span>;
                })}
              </div>
              <div className="contribution-weekdays"><span>Mon</span><span>Wed</span><span>Fri</span></div>
              <div className="contribution-cells">
                {window.cells.map((cell) => <span key={cell.day} data-level={cell.covered ? cell.level : 'outside'}
                  title={`${dayLabel(cell.day)} UTC · ${cell.covered ? commitsLabel(cell.count) : 'Outside imported date range'}`} />)}
              </div>
            </div>
          </div>
          <p className="contribution-legend">{legend}
            {labels.map((label, level) => <span key={label}><i data-level={level} aria-hidden="true" />{label}</span>)}
          </p>
          <p>Hatched days are outside the imported date range. A zero means no imported commits on that date.</p>
          {datedDays.length > 0 ? <>
            <label className="contribution-date">
              <span>{show}</span>
              <select value={day} onChange={(event) => {
                setSelectedDay(Number(event.target.value));
                setCommitPage(0);
              }}>
                {datedDays.map(({ day, count }) => <option key={day} value={day}>
                  {dayLabel(day)} UTC · {commitsLabel(count)}
                </option>)}
              </select>
            </label>
            <ul className="contribution-list" aria-label="Commits on selected day">
              {dayCommits.slice(commitOffset, commitOffset + COMMIT_PAGE_SIZE).map((commit) => {
                const time = new Date(commit.t * 1_000);
                return <li key={commit.index}>
                  <span>{commit.name}</span>
                  <time dateTime={time.toISOString()}>{timestampLabel.format(time)} UTC</time>
                  {onSelectFrame ? <button type="button" onClick={() => onSelectFrame(commit.index)}
                    aria-label={`Go to replay frame ${commit.index + 1}${commit.shortId ? ` for commit ${commit.shortId}` : ''}`}>
                    {commit.shortId ? <code>{commit.shortId}</code> : `Frame ${commit.index + 1}`}
                  </button> : <code>{commit.shortId ?? 'Commit ID unavailable'}</code>}
                </li>;
              })}
            </ul>
            <Paging number={number} previous={previous} next={next} label="Commit" page={commitPage} size={COMMIT_PAGE_SIZE} count={dayCommits.length} setPage={setCommitPage} />
          </> : <p>No imported commits in this calendar period.</p>}
        </>}
        <h3>{contributors}</h3>
        <ul className="contribution-list contribution-authors">
          {summary.contributors.slice(contributorOffset, contributorOffset + contributorPageSize).map(({ authorIndex, name, count }) =>
            <li key={authorIndex ?? 'unknown'}><span>{name}</span><span>{commitsLabel(count)}</span></li>)}
        </ul>
        <Paging number={number} previous={previous} next={next} label="Contributor" page={contributorPage} size={contributorPageSize} count={summary.contributors.length} setPage={setContributorPage} />
      </>}
    </section>
  );
}

function Paging({ label, page, size, count, setPage, number, previous, next }) {
  if (count <= size) return null;
  return <nav className="contribution-controls" aria-label={`${label} pages`}>
    <button type="button" onClick={() => setPage(page - 1)} disabled={page === 0}>{previous}</button>
    <span aria-live="polite">{number(page * size + 1)}–{number(Math.min((page + 1) * size, count))} / {number(count)}</span>
    <button type="button" onClick={() => setPage(page + 1)} disabled={(page + 1) * size >= count}>{next}</button>
  </nav>;
}
