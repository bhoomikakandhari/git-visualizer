import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { fmtDate } from '../lib.js';
import { findChangeNeighbors, getFileActivity, getReviewHotspots } from '../replay-review.js';
import FilePanel from './FilePanel.jsx';
import Heatmap from './Heatmap.jsx';
import RepositoryOwner from './RepositoryOwner.jsx';

const control = 'rounded border border-line px-2.5 py-1.5 text-sm hover:border-ember disabled:cursor-not-allowed disabled:opacity-50';

function ChangeNavigator({ data, fileIdx, indices, idx, onJump }) {
  const { first, previous, next, last, total } = findChangeNeighbors(indices, idx);
  const activity = getFileActivity(data, fileIdx, indices, idx);
  const moves = [['First', first], ['Previous', previous], ['Next', next], ['Latest', last]];

  if (!total) return <p className="text-sm text-mute">No changes to this file in the loaded history.</p>;

  return (
    <section className="space-y-3 rounded-lg border border-line bg-ink/45 p-3" aria-label="File changes">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-medium">Jump to a change</h3>
        <span className="text-xs text-mute">{total} {total === 1 ? 'commit' : 'commits'} touch this file</span>
      </div>
      <div role="group" aria-label="Jump to a file change" className="grid grid-cols-2 gap-2">
        {moves.map(([label, target]) => (
          <button
            key={label}
            type="button"
            disabled={target === null || target === idx}
            onClick={() => onJump(target)}
            className={control}
          >
            {label}
          </button>
        ))}
      </div>
      <div>
        <p className="mb-1 text-xs font-medium text-mute">Changes through this frame</p>
        {activity.length ? (
          <ol className="space-y-1">
            {activity.map(({ index, t, author, added, deleted }) => (
              <li key={index}>
                <button
                  type="button"
                  onClick={() => onJump(index)}
                  aria-current={index === idx ? 'step' : undefined}
                  className="w-full rounded px-2 py-1.5 text-left text-xs hover:bg-line"
                >
                  <span className="flex flex-wrap justify-between gap-1">
                    <span>#{index + 1} · {fmtDate(t)}</span>
                    <span className="tabular-nums">+{added} / −{deleted}</span>
                  </span>
                  <span className="block break-words text-mute">{author}</span>
                </button>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-xs text-mute">This file hasn’t changed yet at the current frame.</p>
        )}
      </div>
    </section>
  );
}

export default function ReviewPanel({ id, open, owner, data, idx, selected, changeIndex, onSelect, onJump }) {
  const [query, setQuery] = useState('');
  const [excludeGenerated, setExcludeGenerated] = useState(false);
  const searchId = useId();
  const heading = useRef(null);
  const previousSelection = useRef(selected);
  const hotspots = useMemo(
    () => getReviewHotspots(data.files, { query, excludeGenerated }),
    [data.files, query, excludeGenerated]
  );

  useEffect(() => {
    if (open && previousSelection.current !== selected) heading.current?.focus();
    previousSelection.current = selected;
  }, [open, selected]);

  return (
    <aside
      id={id}
      hidden={!open}
      aria-labelledby={id + '-heading'}
      className="max-h-[36vh] min-w-0 overflow-y-auto border-t border-line bg-panel p-4 lg:max-h-none lg:border-l lg:border-t-0"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id={id + '-heading'} ref={heading} tabIndex={-1} className="text-base font-semibold">
          {selected == null ? 'Repository review' : 'File review'}
        </h2>
        {selected != null && (
          <button type="button" onClick={() => onSelect(null)} className={control}>Back to files</button>
        )}
      </div>
      <RepositoryOwner owner={owner} />
      {selected != null ? (
        <div className="space-y-4">
          <p className="break-all text-sm text-bone">{data.files[selected].path}</p>
          <ChangeNavigator data={data} fileIdx={selected} indices={changeIndex[selected]} idx={idx} onJump={onJump} />
          <FilePanel data={data} fileIdx={selected} idx={idx} onSelect={onSelect} />
        </div>
      ) : (
        <>
          <label htmlFor={searchId} className="text-sm font-medium">Find a file</label>
          <input
            id={searchId}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="e.g. src/components"
            className="mt-1 w-full rounded border border-line bg-ink px-3 py-2 text-sm"
          />
          <label className="mt-2 flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={excludeGenerated}
              onChange={(event) => setExcludeGenerated(event.target.checked)}
              className="size-4 accent-ember"
            />
            Hide common build outputs and lockfiles
          </label>

          <p role="status" className="mb-2 mt-4 text-xs text-mute">
            {hotspots.length
              ? `Showing ${hotspots.length} ${query.trim() ? 'matching files' : excludeGenerated ? 'files ranked by churn' : 'churn hotspots'}`
              : query.trim() ? 'No matching files.' : excludeGenerated ? 'No changed files remain after filtering.' : 'No churn hotspots in this history.'}
          </p>
          <ol className="space-y-1">
            {hotspots.map((file) => (
              <li key={file.i}>
                <button
                  type="button"
                  onClick={() => onSelect(file.i)}
                  title={file.path}
                  className="flex w-full items-baseline justify-between gap-2 rounded bg-ink/45 px-2 py-2 text-left text-sm hover:text-ember"
                >
                  <span className="min-w-0 truncate">{file.path}</span>
                  <span className="shrink-0 text-xs tabular-nums text-mute">{file.commits} commits</span>
                </button>
              </li>
            ))}
          </ol>
          <div className="mt-6">
            <Heatmap commits={data.commits} idx={idx} />
          </div>
        </>
      )}
    </aside>
  );
}
