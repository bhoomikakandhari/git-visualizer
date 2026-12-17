# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

## Reviewing a replay

- Use the review sidebar to search tracked file paths or browse hotspots. **Hide generated files** re-ranks the list without common dependency lockfiles and build output directories. It does not change the graph or replay data.
- Select a file and use **First**, **Previous**, **Next**, or **Latest** to pause playback and jump to its changes. The file history shows authors and added/deleted line counts through the current frame.
- The owner card uses public profile data from GitHub. If GitHub is unavailable or rate-limited, the handle and profile link still work without an API key. The avatar, display name, bio, and location depend on what the owner has made public.
- Run the local review and owner data tests from this directory with `node --test test/*.test.js`.
