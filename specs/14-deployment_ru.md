# 14. Деплой на GitHub Pages

> Часть технического задания — оглавление в [SPEC_ru.md](../SPEC_ru.md).
> Английская версия — [14-deployment.md](14-deployment.md), обе должны оставаться синхронными.

`vite.config.ts`:

```ts
export default defineConfig({
  base: '/swedish/',        // имя репозитория — `swedish`, зафиксировано, см. раздел 0
  plugins: [react(), VitePWA({ registerType: 'prompt', manifest: false /* … */ })],
});
```

- Адрес сайта: `https://<user>.github.io/swedish/`. В `index.html` стоит `<title>Swedish</title>`,
  в `manifest.webmanifest` — `"name": "Swedish"`, `"short_name": "Swedish"`,
  `"id": "/swedish/"` (абсолютный — относительный id совпал бы с другими приложениями на этом origin),
  `"start_url": "/swedish/"`, `"scope": "/swedish/"`. Манифест написан вручную; `vite-plugin-pwa`
  только генерирует service worker (precache оболочки приложения и чанков контента через Workbox),
  зарегистрированный в режиме `prompt`, чтобы новая версия ждала, пока ученик не уйдёт с теста
  (`src/lib/appUpdate.ts`).
- Используем хеш-роутер (`createHashRouter`) — костыль с 404.html не нужен.
- Файл `public/.nojekyll` обязателен, иначе Pages не отдаст папки, начинающиеся с `_`.
- Workflow `.github/workflows/deploy.yml`: на push в `main` → `actions/checkout`,
  `actions/setup-node@v4` (node 20, кеш npm), `npm ci`, `npm run validate`, `npm run test`,
  `npm run build` (с `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` из секретов репозитория для
  необязательной облачной синхронизации, §7.1 — без них собирается то же приложение с вырезанной
  синхронизацией), `actions/upload-pages-artifact@v3` с `path: dist`, `actions/deploy-pages@v4`;
  можно запустить и вручную (`workflow_dispatch`). Права: `contents: read`, `pages: write`,
  `id-token: write`.
- Workflow `validate.yml` на пул-реквестах и при push в `main`: `npm run typecheck`,
  `npm run validate`, `npm run test`, `npm run build` (шага lint нет).
- `npm run deploy` (`gh-pages -d dist`) — ручная альтернатива: публикует локальную сборку в ветку
  `gh-pages`; обычный путь — workflow выше.
