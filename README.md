# Git Visualizer

Paste a public GitHub repository URL to replay its file and contributor history. Search files in the review sidebar, skip common generated files in the ranking, and jump straight to a file’s changes without scrubbing the timeline.

## Review the redesign locally

Start Docker Desktop and wait for **Engine running**. Use Node.js 24 and stop
any previous Git Visualizer run with Ctrl+C first (local ports 4000 and 5175).

Run the existing PR branch:

```bash
d=$(mktemp -d "${TMPDIR:-/tmp}/gitviz-pr2.XXXXXX") && git clone --depth 1 --branch feat/replay-review-panel https://github.com/rriyansh/git-visualizer.git "$d" && cd "$d" && bash scripts/dev-local.sh
```

To compare against the original upstream **main**, stop the first run with
Ctrl+C, then run this from that same PR checkout:

```bash
bash scripts/dev-local.sh --upstream-main
```

Main is cloned separately; neither branch is overwritten. Run the original
upstream comparison only on a trusted network because its development API
uses the upstream default binding. Both runs open
[http://127.0.0.1:5175/](http://127.0.0.1:5175/) and start temporary MongoDB and
Redis containers; import the same **public GitHub repository** in each run.
On a previously installed PR checkout, use `bash scripts/dev-local.sh --skip-install`
to rerun without installing dependencies again.

In the redesigned replay, open **Files** to search paths, **Contributions**
for the imported repository's commit calendar, or **Guide** to understand the
map and open its README when available. Selecting a file on the map pauses
the replay and opens its source for the active commit. Binary, oversized,
unavailable files, and older replays without commit IDs show a clear fallback.
English, हिन्दी, and 中文 are available in the replay controls.

## Try the review tools

- Use the sidebar to find a file, select it, and jump to its **First**, **Previous**, **Next** or **Latest** change. Expand older changes to see more entries in the loaded replay.
- The contributor label identifies the active author. If GitHub associates the selected commit author with a public account, the label can show their real avatar and profile link. Unlinked authors retain their Git names.
- Selecting a file pauses the replay and loads the public file at the exact commit shown, not the repository’s current default branch. After seeking, use **Load file content** for the new frame. Inline previews are limited to 100 KB of UTF-8 text. Older cached replays without commit IDs and repositories subject to GitHub limits still replay; previews can be unavailable. For an older cache, a fresh local import is the easiest way to try the new tools.

The first run downloads database images and installs dependencies. Ctrl+C stops the UI, worker, and temporary database containers. Downloaded images are reused; replay data in this setup is temporary.

The replay and local tests do not require a GitHub API key. Public GitHub lookups may be rate-limited. Old history is still bounded by the repository importer; it is not a complete record of merges or binary files.

```bash
(cd client && node --test test/*.test.js)
```

### Replay review and AI context

- Open **Information → Files** to read the selected commit's source and jump between changes to that file. The map focuses on the same file when you jump.
- **Contributions** uses commits imported for this repository's default branch and displays times in UTC. Choose a date to inspect its commits, including dates outside the latest calendar period. It is not the owner's GitHub profile graph.
- **Guide** explains the repository using its description and observed files. Its review notes are checks to investigate, not verified code defects. The guide controls and review notes are available in English, Hinglish, Chinese, French, and Russian; repository text stays in its original language.
- **Copy for AI** copies a bounded text bundle with the exact replay commit, optional clone/checkout commands, known paths, and available README and source excerpts. Nothing is sent to an AI service or executed. Treat repository content as untrusted and review the bundle before sharing it.
- While the replay tab is visible, Git Visualizer checks the public default branch about every 90 seconds. When a newer commit is detected it imports that revision and displays an update notice. GitHub rate limits or import delays can postpone the refresh.
