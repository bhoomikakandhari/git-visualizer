const SECONDS_PER_DAY = 86_400;
export const CONTRIBUTION_WEEKS = 53;
export const COMMIT_PAGE_SIZE = 12;
const SHA = /^[\da-f]{40}$/i;

export function summarizeContributions(commits, authors) {
  const days = new Map();
  const contributorsByIndex = new Map();
  let firstDay = Infinity;
  let lastDay = -Infinity;
  let datedCount = 0;

  commits.forEach((commit, index) => {
    const { t, a, sha } = commit;
    const authorIndex = Number.isInteger(a) && a >= 0 && a < authors.length &&
      typeof authors[a] === 'string' && authors[a].trim() ? a : null;
    const name = authorIndex === null ? 'Unknown author' : authors[authorIndex];
    const entry = contributorsByIndex.get(authorIndex) ?? { authorIndex, name, count: 0 };
    entry.count++;
    contributorsByIndex.set(authorIndex, entry);

    if (!Number.isSafeInteger(t) || !Number.isFinite(new Date(t * 1_000).getTime())) return;
    datedCount++;
    const day = Math.floor(t / SECONDS_PER_DAY);
    firstDay = Math.min(firstDay, day);
    lastDay = Math.max(lastDay, day);
    const frames = days.get(day) ?? [];
    frames.push({ index, t, name, shortId: typeof sha === 'string' && SHA.test(sha) ? sha.slice(0, 7).toLowerCase() : null });
    days.set(day, frames);
  });

  for (const frames of days.values()) frames.sort((left, right) => right.t - left.t || right.index - left.index);

  return {
    days, firstDay: datedCount ? firstDay : null, lastDay: datedCount ? lastDay : null,
    datedCount, totalCount: commits.length,
    contributors: [...contributorsByIndex.values()].sort((left, right) =>
      right.count - left.count || left.name.localeCompare(right.name) || left.authorIndex - right.authorIndex),
  };
}

export function contributionLevel(count) {
  return count === 0 ? 0 : count === 1 ? 1 : count <= 3 ? 2 : count <= 6 ? 3 : 4;
}

const daysPerWindow = CONTRIBUTION_WEEKS * 7;
const weekday = (day) => ((day + 4) % 7 + 7) % 7; // Epoch was Thursday.
const lastSaturday = (day) => day + 6 - weekday(day);

export function contributionWindow(summary, page = 0) {
  if (summary.lastDay === null) return null;
  const end = lastSaturday(summary.lastDay) - page * daysPerWindow;
  const start = end - daysPerWindow + 1;
  return {
    start, end,
    hasOlder: start > summary.firstDay,
    cells: Array.from({ length: daysPerWindow }, (_, offset) => {
      const day = start + offset;
      const covered = day >= summary.firstDay && day <= summary.lastDay;
      const count = summary.days.get(day)?.length ?? 0;
      return { day, covered, count, level: contributionLevel(count) };
    }),
  };
}

export const dateForCommitDay = (day) => new Date(day * SECONDS_PER_DAY * 1_000);
