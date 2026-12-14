# البنية — Notes

## الطبقات

`ui → services → repositories`، و`domain` نقي بلا I/O.

| الطبقة | الملفات | الدور |
|---|---|---|
| domain | `src/js/domain/{schema,sessions,habits,reports,dates}.js` | المخطط والتحقق (`clean()`) والحسابات النقية |
| services | `src/js/services/{app,backup,autobackup,export,demo}.js` | حالات الاستخدام: جلسة نشطة واحدة، النسخ والتصدير |
| repositories | `src/js/repositories/{idb,memory}.js` | IndexedDB: `all(store)` و`commit(ops)` ذرّي (memory للاختبارات) |
| services (مزامنة) | `src/js/services/{sync,account}.js` | `tracked()` يسجّل التغييرات في `outbox`؛ `createSync()` يرفع ويسحب؛ `account` = API الخادم والدخول |
| الخادم | `app/` | Controller → Service → Repository: `AuthController`/`AuthService` (MS)، `SyncController`/`SyncService`، `UserRepository`/`RecordRepository` |
| ui | `src/js/ui/*.js`، `ui/pages/*.js` | الصفحات والنماذج والصفوف؛ الدليل `ui/help-topics.js` |

## البيانات

IndexedDB باسم `p005`: مخازن السجلات من `STORES` في `domain/schema.js` + `settings` (اللغة والمظهر) + `outbox` (تغييرات بانتظار الرفع) و`sync` (الحساب المالك والمؤشر). الوقت المنقضي والسلاسل والمجاميع محسوبة ولا تُخزَّن. النسخ الاحتياطي JSON بإصدار، والتصدير CSV.

## المزامنة (اختيارية)

- الدخول: `/auth/login` → MS → `/auth/callback` → جلسة محلية (`p005_auth`، يوم) + CSRF (`p005_csrf`). التجديد مع MS كل 900 ثانية بقفل `claimRenewal`.
- `GET /api/auth/me` (عام): `{enabled, user, limits}`. بلا خادم أو بلا إعدادات MS يختفي قسم الحساب ويبقى التطبيق محلياً.
- `POST /api/sync` `{since, changes:[{store,id,data|null,at}]}` ← `{changes, conflicts, rejected, cursor, more}`. جدول `records` (سجل لكل `user_id/store/rid`، و`seq` مؤشر لكل حساب).

## الإضافات

Backend: PHP + Twig + Eloquent + MySQL للدخول والمزامنة فقط.

## تفاصيل

### Architecture

Local-first app: Vanilla JS (ES modules), IndexedDB, Sass + Bootstrap 5.3 (CSS only). Optional PHP server for MS sign-in and sync; the app never waits for it.

```
src/
  i18n/            ar.json, en.json — every text (UI, guide help.*, faq.*)
  js/
    domain/        pure logic and the single validation schema
    repositories/  IndexedDB adapter (all, commit); memory adapter for tests
    services/      use cases and backup
    ui/            DOM helpers, forms, rows, pages; help-topics.js = guide structure
    foundation/    managed by Foundation: i18n, theme, pwa, sw
    i18n.js        translation wiring
    main.js        composition root
  sass/            styles (Bootstrap 5.3)
public/icons/      app icons
```

- `ui → services → repositories`; `domain` has no I/O.
- `commit(ops)` is one transaction: linked changes are atomic.
- Elapsed time, streaks and report totals are derived, never stored.
- One active session; a check across tabs is not transactional.
- Build: `scripts/build.mjs` → `public/`, configured in `foundation.json`. The page shell is `templates/pages/index.twig`.
