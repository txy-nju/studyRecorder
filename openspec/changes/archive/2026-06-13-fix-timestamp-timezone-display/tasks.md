## 1. Database Migration

- [x] 1.1 Add migration v2 to `src/main/database/migrations.ts` : JS-level function that reads all rows where `start_time NOT LIKE '%T%'`, converts each via `new Date(start_time).toISOString()`, and updates in a transaction. Wrap in try-catch so migration failure does not crash the app.

## 2. Storage Layer

- [x] 2.1 In `src/main/database/repositories/sessionRepository.ts`, change `create()` to generate `start_time` in JS (`new Date().toISOString()`) instead of relying on SQLite `datetime('now','localtime')`.

## 3. Display Layer

- [x] 3.1 In `src/renderer/pages/StatsPage.tsx` line 273, replace `.slice(0, 16).replace('T', ' ')` string-slicing on start_time / end_time with a `formatDisplayTime(isoStr)` helper that uses `new Date(isoStr)` to produce a local-time `YYYY-MM-DD HH:MM` string.
- [x] 3.2 In `src/renderer/pages/StatsPage.tsx` line 92, extract the date from `start_time` using `new Date(s.start_time).toLocaleDateString('zh-CN')` or `s.start_time.slice(0, 10)` (ISO UTC format first 10 chars = date). Ensure the date key matches the range filter date strings.
- [x] 3.3 In `src/renderer/pages/CalendarPage.tsx` line 34, extract the date from `start_time` using the same approach as 3.2 to ensure sessions group correctly by calendar day.

## 4. Verification

- [ ] 4.1 Run the app and verify existing records display with consistent local times (start_time and end_time both shown in the same timezone).
- [ ] 4.2 Create a new study session, stop it, and verify the new record displays correctly in both StatsPage and CalendarPage.
- [x] 4.3 Check DayTimeline still works correctly (it was already using `new Date()` and should be unaffected). Check DayTimeline still works correctly (it was already using `new Date()` and should be unaffected).
