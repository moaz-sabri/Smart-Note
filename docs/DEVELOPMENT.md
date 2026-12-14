# التطوير — Notes

## الأوامر
```bash
npm install
npm run dev        # بناء + مراقبة + http://127.0.0.1:8005
npm test           # eslint + node --test
npm run build      # → dist/
```
Docker: `docker compose up -d` → http://127.0.0.1:8005

## أين أضيف

| الشيء | المكان |
|---|---|
| حقل في سجل | `domain/schema.js` (+ قيمة افتراضية في `ui/forms.js` و`services/demo.js`) |
| نوع سجل جديد | مخطط + رفع إصدار `repositories/idb.js` + خدمة + صفحة |
| صفحة | `ui/pages/<name>.js` + تسجيلها في `PAGES`/`TABS`/`TIPS` بـ `main.js` + أيقونة في `ui/icons.js` |
| موضوع في الدليل | `ui/help-topics.js` + مفاتيح `help.<id>.*` |
| نص واجهة | `src/i18n/*.json` (كل اللغات) ثم `t("key")` |
| أنماط | `src/sass/app.scss` بعد `@import "foundation/index"` — بالمتغيرات فقط |
| مكوّن واجهة عام | `src/js/foundation/ui/` (ليس هنا) |

## تفاصيل

### دليل المطورين — Developer guide

### Setup
Node.js 20+.
```bash
npm ci
npm run dev    # build once, serve http://127.0.0.1:8005
npm test       # eslint + logic and translation tests
npm run build  # dist/
```
There is no watch mode: rebuild and reload after a change. With the service worker installed you may need to reload twice (or tick "Update on reload" in DevTools).

### Layout
See [ARCHITECTURE.md](ARCHITECTURE.md).

### Common changes
**Add a field to a record**
1. Add it to its schema in `src/js/domain/schema.js`.
2. Give it a default where records are created (`ui/forms.js`, `services/demo.js`).
3. `clean()` rejects invalid values, so old records and backups must still pass: either accept a missing value in the validator, or migrate in `repositories/idb.js` and bump the backup `version`.

**Add a record type**: add a schema (a new IndexedDB store needs a version bump and an upgrade step in `repositories/idb.js`), a use case in `services/`, a form, a row and a page. Backup picks up the store automatically. Sync too, once the store is added to `app/Config/sync.php` on the server (the sync code itself is the Foundation `ms-sync` module).

**Add a page**: create `ui/pages/<name>.js` returning DOM nodes (return `actions(...)` first for title-line buttons), register it in `PAGES`/`TABS`/`TIPS` in `main.js`, add an icon in `ui/icons.js` and strings.


### Rules
- `ui → services → data`; `domain` has no I/O.
- Never insert user text as HTML (use `h()`).
- No runtime dependencies. The only requests go to this app's own server, and only when signed in.
- Derived values are computed, never stored.
- Linked changes go in one `commit()`.

### Before a pull request
`npm test && npm run build && composer test`, then in the browser: every button and form touched, Arabic and English, light and dark, 360px wide, no console errors.

### AGENTS.md

# AGENTS


Read, in this order, before any change:

1. `AI/PROJECT.md` — what this project is (project-specific)
3. `AI/WORKFLOW.md` — how to work (same in every project)
4. `foundation.json` — type, id, build settings

