# 14. Deployment to GitHub Pages

> Part of the product spec — the table of contents is [SPEC.md](../SPEC.md).
> A Russian version lives in [14-deployment_ru.md](14-deployment_ru.md) and must be kept in sync.

`vite.config.ts`:

```ts
export default defineConfig({
  base: '/swedish/',        // repository name is `swedish` — locked, see section 0
  plugins: [react(), VitePWA({ registerType: 'prompt', manifest: false /* … */ })],
});
```

- Site URL: `https://<user>.github.io/swedish/`. `index.html` sets `<title>Swedish</title>` and
  `manifest.webmanifest` uses `"name": "Swedish"`, `"short_name": "Swedish"`,
  `"id": "/swedish/"` (absolute — a relative id would collide with the other apps on the origin),
  `"start_url": "/swedish/"`, `"scope": "/swedish/"`. The manifest is written by hand; `vite-plugin-pwa`
  only generates the service worker (Workbox precache of the app shell and the content chunks), registered
  in `prompt` mode so that a new version waits until the learner is off a quiz (`src/lib/appUpdate.ts`).
- Use a hash router (`createHashRouter`) — no 404.html rewrite hack needed.
- `public/.nojekyll` must exist so asset folders starting with `_` are served.
- Workflow `.github/workflows/deploy.yml`: on push to `main` → `actions/checkout`,
  `actions/setup-node@v4` (node 20, npm cache), `npm ci`, `npm run validate`, `npm run test`,
  `npm run build` (with `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` from repository secrets for the
  optional cloud sync, §7.1 — without them the same app is built with sync compiled out),
  `actions/upload-pages-artifact@v3` with `path: dist`, `actions/deploy-pages@v4`; it can also be started
  by hand (`workflow_dispatch`). Permissions: `contents: read`, `pages: write`, `id-token: write`.
- Workflow `validate.yml` runs on pull requests and on pushes to `main`: `npm run typecheck`,
  `npm run validate`, `npm run test`, `npm run build` (there is no lint step).
- `npm run deploy` (`gh-pages -d dist`) is a manual alternative that publishes a local build to a
  `gh-pages` branch; the workflow above is the normal path.
