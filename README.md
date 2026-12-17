# Git Visualizer

Paste a public GitHub repository URL to replay its file and contributor history. Search files in the review sidebar, skip common generated files in the ranking, and jump straight to a file’s changes without scrubbing the timeline.

## Run locally

Install Node.js 24 and open Docker Desktop. In your checkout, run:

```bash
bash scripts/dev-local.sh
```

Open [localhost:5175](http://127.0.0.1:5175/) and paste a public repo URL. The first run downloads MongoDB and Redis images and installs the Node dependencies. Press Ctrl+C to stop the UI, worker and temporary database containers. Downloaded images are reused; replay data in this preview setup is temporary. On later runs, pass `--skip-install` if dependencies are unchanged. Ports 4000 and 5175 must be free.

## Try the review tools

- Use the sidebar to find a file, select it, and jump to its **First**, **Previous**, **Next** or **Latest** change. Expand older changes to see more entries in the loaded replay.
- The contributor label identifies the active author. If GitHub associates the selected commit author with a public account, the label can show their real avatar and profile link. Unlinked authors retain their Git names.
- Pause the replay, select a file, and choose **Load file content**. This reads the public file at the exact commit shown, not the repository’s current default branch. Inline previews are limited to 100 KB of UTF-8 text. Older cached replays without commit IDs and repositories subject to GitHub limits still replay; previews can be unavailable. For an older cache, a fresh local import is the easiest way to try the new tools.

The replay and local tests do not require a GitHub API key. Public GitHub lookups may be rate-limited. Old history is still bounded by the repository importer; it is not a complete record of merges or binary files.

```bash
(cd client && node --test test/*.test.js)
```
