# 168: weekly time planner

A week has 168 hours. This app takes out sleep and work, helps you plan what is left, and shows where the time really went. It runs entirely in the browser: no account, no server, and your data stays on your device.

## What it does

- **Plan** the free hours of a week across your interests. Start from last week's plan, from what you really logged, or from weekly goals. Goals that do not fit are cut by the same share.
- **Track** hours with a timer or by hand. A timer keeps running when you close the page, and its time is added to the week it started in, to the nearest quarter hour.
- **Use your calendar.** Choose an `.ics` file from Google, Apple or Outlook Calendar to plan or log a week. You say which interest each event counts toward, and the app remembers. Repeating events and time zones work, importing again corrects the week instead of doubling it, and the file never leaves the browser.
- **Review** how closely the week followed its plan, and which interests keep getting less time than you planned. Weeks with nothing logged are left out of averages.
- **Back up** everything to a file, and restore it on another device.

Weeks start on Monday.

## Run it

Needs Node 22.12 or newer.

```bash
npm install
npm run dev      # development server
npm test         # unit tests
npm run lint
npm run build    # type check and production build, in dist/
```

`dist/` is a static site that any web host can serve.

## How the code is arranged

| Path | Holds |
| --- | --- |
| `src/state.ts` | Every change to the data, as plain functions |
| `src/calendar.ts` | Reading `.ics` files, with [ical.js](https://github.com/kewisch/ical.js) |
| `src/calendarGroups.ts` | Matching events to interests |
| `src/storage.ts` | Saving, loading, and checking backups |
| `src/utils/summary.ts` | Plan match, averages, and the notes on Overview |
| `src/utils/week.ts` | Week and date helpers, in local time |
| `src/hooks/useAppStore.ts` | Connects the above to React |
| `src/components/` | One file per screen; shared parts in `ui/` |

Data is stored under the `timing-optimization` key in `localStorage`. Clearing the browser's site data deletes it, so keep a backup.
