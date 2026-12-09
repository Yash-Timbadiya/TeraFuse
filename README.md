<div align="center">

<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/logo-dark.svg">
    <img src="docs/logo.svg" alt="TeraFuse" width="340">
  </picture>
</h1>

**Every TeraBox account you own, as one drive. Downloads at the full speed of your line.**

TeraFuse is a self-hosted dashboard that merges the files of several TeraBox accounts into one list,
shows how much space is left across all of them, and downloads files over many connections at once.
It runs on your own computer, and your sessions never leave it except to reach TeraBox.

[![License: MIT](https://img.shields.io/badge/license-MIT-072ac8.svg)](LICENSE)
![Next.js 16](https://img.shields.io/badge/Next.js-16-000000.svg)
![React 19](https://img.shields.io/badge/React-19-072ac8.svg)
![Runs locally](https://img.shields.io/badge/runs-on%20localhost%20only-38b000.svg)

![All accounts shown as one drive](public/screenshots/overview-light.png)

</div>

> [!IMPORTANT]
> TeraFuse is an independent project. It is not made, endorsed or supported by TeraBox, and it uses
> the same private endpoints as terabox.com and its apps, which can change or be blocked at any time.
> Read [Security and limits](#security-and-limits) before connecting an account.

## Contents

- [Why TeraFuse](#why-terafuse)
- [Features](#features)
- [Screenshots](#screenshots)
- [Quick start](#quick-start)
- [Connect an account](#connect-an-account)
- [Downloads](#downloads)
- [Export as JSON](#export-as-json)
- [Configuration](#configuration)
- [Security and limits](#security-and-limits)
- [How it is built](#how-it-is-built)
- [License](#license)

## Why TeraFuse

Free TeraBox accounts are roomy but slow, and each one is its own island. If your files are spread
over several accounts, two things get tiring quickly:

- **Finding things.** You log in and out of accounts to see what is where and which one still has room.
- **Getting things back.** A browser download from a free account is limited to about 30 KB/s.

TeraFuse fixes both. It lists every account side by side as a single drive, and it downloads the way
TeraBox's own phone app does, over many connections spread across TeraBox's file servers. In the
author's test a 647 MB file went from **55 KB/s (over three hours) to 9 MB/s (71 seconds)**.

## Features

**One drive from many accounts**

- **All accounts** merges every account into one view. Folders with the same path become one row;
  each file shows which account holds it.
- Free space per account in the sidebar, plus combined free space, how full each account is, and
  what the open folder holds by file type.
- Search file and folder names in one account or in all of them at once.
- **Ctrl K** (**⌘ K** on a Mac) opens a command menu: search file names, jump to an account or
  page, start a new folder, refresh, switch theme or export.

**A file list that keeps up**

- Sort any column, filter by name, type, account and date modified, hide columns, and page through
  large folders.
  Sort and filters live in the URL, so back, forward and reload all work.
- **Measure** adds up everything inside a folder (TeraBox lists folders without a size).
- **New folder**, **Rename**, **Move to…**, **Copy to…** and **Delete** from the menu at the end of
  a row. Delete asks first, then sends the item to the account's TeraBox recycle bin.
- Open a file's name to see its details in a side panel: size, account, date, full path, and every
  action for it.

**Fast, resumable downloads**

- Download a file or a whole folder over 1 to 100 connections per file.
- Pause, resume and cancel. Downloads run in the app's server, so they continue while the page is
  closed and carry on from where they stopped after a restart.
- Live speed, progress, time left and connection count.

**Yours to script**

- **Export JSON** saves any folder, and everything below it, as one JSON tree with sizes. The same
  data is available from a local HTTP endpoint.

**Private by design**

- The server listens on `127.0.0.1` only, and its API refuses any request that does not come from
  its own page.
- No account with anyone but TeraBox, and no database. Session cookies stay in one file on your
  disk and are sent to TeraBox only.
- Light and dark themes. Without a choice it follows your system setting.

There is no upload. TeraFuse is for seeing, organising and downloading what is already there.

## Screenshots

All screenshots use demo data.

| | |
| --- | --- |
| **All accounts, dark theme** | **Downloads** |
| ![All accounts in the dark theme](public/screenshots/overview-dark.png) | ![Downloads page with live speed](public/screenshots/downloads-dark.png) |
| **A folder merged from two accounts, with a row's menu open** | **Downloads, light theme** |
| ![Folder view with the row menu open](public/screenshots/folder-actions.png) | ![Downloads page in the light theme](public/screenshots/downloads-light.png) |
| **A file's details** | **The command menu (Ctrl K)** |
| ![Side panel with one file's details and actions](public/screenshots/file-details.png) | ![Command menu searching for a file name](public/screenshots/command-menu.png) |
| **The home page** | **Connecting an account** |
| ![TeraFuse home page with the parallel download demo](public/screenshots/home-light.png) | ![The page for connecting an account](public/screenshots/connect.png) |

## Quick start

You need [Node.js](https://nodejs.org/) 20.9 or newer and [pnpm](https://pnpm.io/).

```bash
git clone https://github.com/Yash-Timbadiya/TeraFuse.git
cd TeraFuse
pnpm install
pnpm dev
```

Open <http://localhost:3000/dashboard> and connect your first account. The address without
`/dashboard` is the home page, which explains what TeraFuse does.

To run the optimised build instead:

```bash
pnpm build
pnpm start
```

Both commands bind to `127.0.0.1`, so the app is reachable from this computer only. To use another
port, pass it on the command line: `pnpm dev -p 4000`.

TeraFuse is developed on Windows. If something misbehaves on macOS or Linux, please open an issue.

## Connect an account

TeraBox has no sign-in for outside apps, so TeraFuse uses the session cookie of a browser where you
are already logged in. You never type a password into TeraFuse.

1. Open an Incognito window, go to terabox.com and log in.
2. Press <kbd>F12</kbd>, open **Application**, then **Cookies**, and click the TeraBox address.
3. Copy the **Value** of the row named `ndus`.
4. In TeraFuse, choose **Connect** and paste it. Give the account a name if you like.
5. Close the Incognito window **without** pressing Log out. Logging out ends the session, and the
   account stops working in TeraFuse.

Repeat for each account. When a session expires, the account is marked in the sidebar. Connect it
again with a fresh `ndus` value and TeraFuse updates the existing entry.

## Downloads

Choose **Download** in a row's menu, or **Download folder** above the list. The **Downloads** page
(in the sidebar, or the speed button in the header) shows speed, progress and time left, and lets you
pause, resume and cancel.

- Downloads run in the app's server, so they continue while the page is closed.
- A paused or interrupted download carries on from where it stopped, including after the app is
  restarted.
- Files go to `Downloads/TeraFuse` in your user folder unless you change it on the Downloads page.
  A downloaded folder keeps its subfolders.
- While a file is downloading it is `<name>.part`, with a small `<name>.part.json` beside it.

### Why it is fast

TeraBox decides a download's speed limit from the client that asks for the link. Measured on two
free accounts in December 2026:

| Link asked for as | Limit TeraBox set |
| --- | --- |
| A browser | 30 KB/s |
| The Windows client | 50 KB/s, shared by all connections |
| The phone app | about 1 MB/s per connection |

So TeraFuse asks the way the phone app does, and uses the call the apps use for multi-server
downloads (`locatedownload`), which names every file server holding the file. Connections are spread
over those servers and drift to whichever is giving the most.

On a line that carries about 10 MB/s, a 647 MB file went from 55 KB/s (over three hours) to 9 MB/s
(71 seconds), and the result matched TeraBox's checksum.

### Tuning

| Setting | Range | Default | Advice |
| --- | --- | --- | --- |
| Connections per file | 1 to 100 | 16 | Each connection gets about 1 MB/s, so use roughly as many as your line has MB/s. |
| Files at the same time | 1 to 5 | 2 | Each file gets its own connections. |

On the 10 MB/s line above, 16, 32 and 64 connections were equally fast, because 16 already filled
it. More connections than your line can carry add nothing.

These figures are measurements, not promises. TeraBox can change its limits without notice.

## Export as JSON

**Export JSON** in the toolbar saves the open folder, and everything below it, as a `.json` file.
**Open JSON** shows the same thing in a new tab. While the app runs, the data is also available
directly:

```bash
curl "http://127.0.0.1:3000/api/export?account=all&dir=/" -o terabox.json
```

| Parameter | Value |
| --- | --- |
| `account` | `all`, or one account id from `/api/accounts` |
| `dir` | The folder to start from, such as `/Movies` |
| `download=1` | Send the result as a file attachment |

Every folder has `name`, `path`, `size` (bytes, everything below it), `fileCount`, `folderCount`,
`folders` and `files`. Every file has `name`, `size` (bytes) and `account` (the account's name).
Across accounts, folders with the same path are one node.

```json
{
  "generatedAt": "2026-12-03T10:00:00.000Z",
  "scope": "All accounts",
  "root": {
    "name": "/", "path": "/", "size": 8589934592, "fileCount": 2, "folderCount": 1,
    "folders": [
      { "name": "Movies", "path": "/Movies", "size": 8589934592, "fileCount": 2, "folderCount": 0,
        "folders": [],
        "files": [
          { "name": "film.part1.rar", "size": 4089446400, "account": "Videos main" },
          { "name": "film.part2.rar", "size": 4500488192, "account": "Videos 2" }
        ] }
    ],
    "files": []
  },
  "issues": [],
  "truncated": false
}
```

The export reads one folder per request, four at a time, and stops after 5,000 folders (`truncated`
is then `true`). A drive with about 200 folders takes around half a minute.

## Configuration

TeraFuse needs no configuration. Two optional environment variables move where it keeps things. Copy
[`.env.example`](.env.example) to `.env.local`, uncomment what you want to change, and restart the
app.

| Variable | Default | What it does |
| --- | --- | --- |
| `TERAFUSE_DATA_DIR` | `./data` | Folder for `accounts.json` (session cookies) and `downloads.json` (the download list and its settings). A relative path starts at the project folder. |
| `TERAFUSE_DOWNLOAD_DIR` | `Downloads/TeraFuse` in your user folder | Where downloads are saved on a fresh install. Once a folder is saved on the Downloads page, or the first download has been queued, that choice is kept in `downloads.json` and wins. |

Connections per file, files at the same time and the download folder are set on the Downloads page,
not in the environment.

## Security and limits

- **The cookie is as powerful as a password.** It is stored in plain text in `data/accounts.json`,
  which is git-ignored. Do not share, sync or commit that file.
- **Keep it on localhost.** The API routes refuse requests that do not come from the app's own page
  on `localhost`. There is no login screen, so do not put TeraFuse behind a public address or a
  reverse proxy.
- **This is not an official API.** TeraFuse calls the same endpoints as terabox.com and its apps
  (`/api/list`, `/api/search`, `/api/quota`, `/api/filemetas`, `/api/filemanager`, `/api/create`,
  and `locatedownload` on the download host). TeraBox can change or block them at any time.
- **Check TeraBox's terms.** Using several free accounts this way may be against them. That risk is
  yours to weigh.
- **Changes happen inside one account.** Renaming, moving and deleting work within a single account.
  A folder that **All accounts** merged from several accounts offers a link to open it in each
  account instead.
- **Only use it with accounts and files that are yours.**

## How it is built

| | |
| --- | --- |
| Framework | [Next.js 16](https://nextjs.org/) (App Router, React Compiler) and [React 19](https://react.dev/) |
| Language | TypeScript |
| Interface | [Tailwind CSS 4](https://tailwindcss.com/), [shadcn/ui](https://ui.shadcn.com/), [lucide](https://lucide.dev/) icons, [Sonner](https://sonner.emilkowal.ski/) toasts |
| Charts | [EvilCharts](https://evilcharts.com/) on [Recharts](https://recharts.org/) |
| File table | [tablecn](https://www.tablecn.com/) data table on [TanStack Table](https://tanstack.com/table), with URL state by [nuqs](https://nuqs.dev/) |
| Storage | Two JSON files on disk. No database. |

The page is a client-side app that reads everything from the server's own API routes. The server
holds the session cookies, talks to TeraBox, and runs the downloads.

| Path | What it holds |
| --- | --- |
| `lib/terabox.ts` | TeraBox web API client |
| `lib/config.ts` | The data and download folders, and the environment variables that move them |
| `lib/store.ts` | Reads and writes `accounts.json` |
| `lib/guard.ts` | Localhost-only check used by every API route |
| `lib/walk.ts` | Walks a folder tree and adds up sizes, for the export |
| `lib/downloads/transfer.ts` | Downloads one file in blocks over many connections, with resume |
| `lib/downloads/manager.ts` | The download list: queue, pause and resume, settings, `downloads.json` |
| `app/api/` | Routes the page calls: accounts, quota, files, export, downloads, manage |
| `app/page.tsx`, `app/_landing/` | The home page at `/`, with the parallel download demo |
| `app/dashboard/`, `app/hub.tsx` | The dashboard at `/dashboard`: sidebar, header and the page for each place |
| `app/ui/` | The dashboard's parts: file table and details panel, summary cards and charts, Downloads page, command menu, confirmations, and the bar for file changes |
| `app/ui/logo.tsx`, `app/icon.svg`, `docs/logo*.svg` | The logo: in the sidebar, as the tab icon, and as a lockup with the name |
| `components/`, `hooks/`, `lib/data-table-*` | tablecn data table, shadcn/ui parts, EvilCharts charts, and the theme hook |
| `.impeccable.md` | Design notes |

### Development

```bash
pnpm dev     # start the app with hot reload
pnpm lint    # run ESLint
pnpm build   # production build
```

Issues and pull requests are welcome. If you change how TeraFuse talks to TeraBox, say what you
measured and on what kind of account, since the limits differ between clients and change over time.

## License

[MIT](LICENSE) © 2026 Yash Timbadiya

The home page is built on [Launch UI](https://github.com/launch-ui/launch-ui) by Mikołaj Dobrucki (MIT).

TeraBox is a trademark of its owner. TeraFuse is not affiliated with it.
