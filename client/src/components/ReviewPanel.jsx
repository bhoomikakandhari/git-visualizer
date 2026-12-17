import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { countFileChangesThroughFrame, findChangeNeighbors, getFileActivity, isGeneratedPath } from '../replay-review.js';
import RepositoryOwner from './RepositoryOwner.jsx';
import FileSnapshot from './FileSnapshot.jsx';
import ReplayIcon from './ReplayIcon.jsx';
import Contributions from './Contributions.jsx';
import { GUIDE_LANGUAGES, buildRepositoryGuide } from '../repo-guide.js';
import { availableFiles, fileDate, replayCopy } from './replay-ui.js';

function ChangeNavigator({ data, fileIdx, indices, idx, onJump, locale }) {
  const t = replayCopy(locale);
  const { first, previous, next, last } = findChangeNeighbors(indices, idx);
  const [requestedPage, setPage] = useState(0);
  const pageSize = 10;
  const count = countFileChangesThroughFrame(indices, idx);
  const lastPage = Math.max(0, Math.ceil(count / pageSize) - 1);
  const page = Math.min(lastPage, requestedPage);
  const activity = getFileActivity(data, fileIdx, indices, idx, pageSize, page * pageSize);
  const moves = [[t.first, first], [t.previous, previous], [t.next, next], [t.latest, last]];

  return (
    <section className="space-y-3" aria-label={t.changes}>
      <h3 className="text-sm font-semibold">{t.changes}</h3>
      <div role="group" aria-label={t.changes} className="review-jump-controls">
        {moves.map(([label, target]) => (
          <button key={label} type="button" disabled={target === null || target === idx}
            onClick={() => onJump(target)} className="replay-button review-jump">{label}</button>
        ))}
      </div>
      {activity.length ? (
        <ol className="space-y-1">
          {activity.map(({ index, t: time, author, added, deleted }) => (
            <li key={index}>
              <button type="button" onClick={() => onJump(index)}
                aria-current={index === idx ? 'step' : undefined} className="replay-file-row">
                <span><strong>Commit #{index + 1}</strong> · {fileDate(time, locale)}<small>{author} · {data.commits[index]?.sha?.slice(0, 8) || "SHA unavailable"}</small></span>
                <span className="shrink-0 tabular-nums"><b className="replay-lines-added">+{added}</b> / <b className="replay-lines-deleted">−{deleted}</b></span>
              </button>
            </li>
          ))}
        </ol>
      ) : <p className="text-xs text-mute">{t.noChanges}</p>}
      {lastPage > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="replay-button" disabled={page === 0} onClick={() => setPage(page - 1)}>{t.previousPage}</button>
          <button type="button" className="replay-button" disabled={page === lastPage} onClick={() => setPage(page + 1)}>{t.nextPage}</button>
          <span className="text-xs text-mute">{page + 1} / {lastPage + 1}</span>
        </div>
      )}
    </section>
  );
}

const filePageSize = 75;
export default function ReviewPanel({ owner, repo, playing, data, idx, selected, changeIndex, view, autoFrame, onSelect, onJump, onView, onBack, locale }) {
  const [guideLocale, setGuideLocale] = useState('en');
  const [query, setQuery] = useState('');
  const [excludeGenerated, setExcludeGenerated] = useState(false);
  const [limit, setLimit] = useState(filePageSize);
  const headingId = useId();
  const searchId = useId();
  const currentHeading = useRef(null);
  useEffect(() => { currentHeading.current?.focus({ preventScroll: true }); }, [view]);
  const t = replayCopy(locale);
  const inventory = useMemo(() => data.files.map((file, i) => ({
    ...file, i, changed: changeIndex[i]?.[0] ?? Infinity,
  })).sort((a, b) => a.path.localeCompare(b.path, 'en', { numeric: true })), [data.files, changeIndex]);
  const matches = useMemo(() => view === 'files' ? availableFiles(inventory, idx, query, excludeGenerated, isGeneratedPath) : [],
    [inventory, idx, query, excludeGenerated, view]);
  const readme = inventory.find(({ path, changed }) => changed <= idx && /^readme(?:\.[\w.-]+)?$/i.test(path));
  const guide = useMemo(() => view === 'guide' ? buildRepositoryGuide({
    language: guideLocale, description: data.meta?.description,
    paths: inventory.filter(file => file.changed <= idx).map(file => file.path),
  }) : null, [view, guideLocale, inventory, data.meta?.description, idx]);
  const file = data.files[selected];
  const section = view === 'source' ? t.fileContent : t[view];
  const menu = ['files', 'contributions', 'guide'];
  return (
    <aside className="replay-sidebar" aria-labelledby={headingId}>
      <div className="replay-sidebar-title">
        <ReplayIcon type="github" className="size-5 shrink-0" />
        <h2 id={headingId}>Information</h2>
      </div>
      <RepositoryOwner owner={owner} locale={locale} />
      {view === 'menu' ? (
        <nav aria-label={t.preview} className="replay-menu">
          {menu.map((tab) => (
            <button className="replay-button replay-menu-button" key={tab} type="button" onClick={() => onView(tab)}>
              <ReplayIcon type={tab} /><span>{t[tab]}</span><span aria-hidden="true" className="replay-menu-arrow">›</span>
            </button>
          ))}
        </nav>
      ) : (
        <div className="replay-sidebar-view" key={view}>
          <div className="replay-view-header">
            <button className="replay-button replay-back" type="button" onClick={onBack}><ReplayIcon type="back" />{t.back}</button>
            <h3 ref={currentHeading} tabIndex={-1}>{section}</h3>
            <button className="replay-button replay-icon-button" type="button" aria-label={t.close} title={t.close}
              onClick={() => onView('menu')}><ReplayIcon type="close" /></button>
          </div>
          {view === 'files' && <>
            <label htmlFor={searchId} className="text-sm font-medium">{t.find}</label>
            <input id={searchId} type="search" value={query} placeholder={t.find} className="replay-file-search"
              onChange={(e) => { setQuery(e.target.value); setLimit(filePageSize); }} />
            <label className="my-3 flex items-center gap-2 text-xs">
              <input type="checkbox" checked={excludeGenerated}
                onChange={(e) => { setExcludeGenerated(e.target.checked); setLimit(filePageSize); }} />
              {t.filter}
            </label>
            {!matches.length ? <p className="text-sm text-mute">{t.noFiles}</p> : (
              <ol className="replay-file-list">{matches.slice(0, limit).map(({ i, path }) => (
                <li key={i}><button className="replay-file-row" type="button" title={path} onClick={() => onSelect(i)}>
                  <ReplayIcon type="files" /><span>{path}</span>
                </button></li>
              ))}</ol>
            )}
            {matches.length > limit && <button className="replay-button mt-2" type="button"
              onClick={() => setLimit(limit + filePageSize)}>{t.moreFiles}</button>}
          </>}
          {view === 'contributions' && <Contributions commits={data.commits} authors={data.authors} onSelectFrame={onJump} locale={locale} />}
          {guide && <section className="space-y-4 text-sm leading-relaxed" lang={guideLocale === 'hinglish' ? 'en-IN' : guideLocale}>
            <label className="flex flex-wrap items-center gap-2">
              {guide.language}
              <select className="replay-button" value={guideLocale} onChange={event => setGuideLocale(event.target.value)}>
                {GUIDE_LANGUAGES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <p>{guide.purpose}</p>
            <p>{guide.instructions}</p>
            <h4 className="font-semibold">{guide.evidence}</h4>
            <ul className="list-disc space-y-1 pl-4">{guide.notes.map(note => <li key={note}>{note}</li>)}</ul>
            <p className="text-xs text-mute">{guide.source}</p>
            {readme && <button className="replay-button" type="button" onClick={() => onSelect(readme.i)}>README</button>}
          </section>}
          {view === 'source' && file && (
            <div className="space-y-5">
              <p className="replay-path">{file.path}</p>
              {playing ? <p className="text-xs text-mute">{t.sourcePaused}</p> : (
                <FileSnapshot key={selected + ':' + idx} owner={owner} repo={repo} sha={data.commits[idx].sha}
                  path={file.path} auto={autoFrame === idx} locale={locale} />
              )}
              <ChangeNavigator key={selected} data={data} fileIdx={selected} indices={changeIndex[selected]}
                idx={idx} onJump={onJump} locale={locale} />
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
