# Alloggiati Archive frontend

Vue and TypeScript local GUI for structure profiles, apartment selection, date validation, job status, archive search, export requests and backup status.

The frontend consumes the backend contract and never receives portal credentials or session tokens. BrowserOS Neo is used only for separately authorized manual validation.

Stack: Vue 3, TypeScript and Vite.

## Local development

```sh
pnpm install
pnpm dev
```

The Vite development server proxies `/api` to `http://localhost:8000`. Set `VITE_API_BASE_URL` when the backend is elsewhere. Focused checks are `pnpm test`, `pnpm typecheck`, and `pnpm build`.

Export and backup controls are intentionally disabled placeholders because the pinned API contract does not expose those endpoints.
