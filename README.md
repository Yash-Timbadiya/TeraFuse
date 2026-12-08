# TeraBox Hub

See the files of several TeraBox accounts in one list, on your own computer.

- **All accounts** merges every account into one drive. Folders with the same path become one row; each file shows which account holds it.
- The sidebar shows free space per account and combined.
- Search looks through file and folder names in one account or all of them.
- The file list is a [tablecn](https://www.tablecn.com/) data table: sort any column, filter by name, type and account, hide columns, page through. Sort and filters live in the URL.
- **Measure** on a folder row adds up everything inside it (TeraBox lists folders without a size).
- **Export JSON** saves the open folder and everything below it as a JSON file (see below).
- Light and dark mode: the sun/moon button in the top bar switches, and the choice is remembered. Without a choice it follows your system setting.
- **Download** a file or a whole folder to this computer, over many connections at once (see below).
- **New folder**, **Rename**, **Move to…**, **Copy to…** and **Delete** from the menu at the end of a row. Delete sends the item to the account's TeraBox recycle bin.
- There is no upload.

## Downloads

Choose **Download** in a row's menu, or **Download folder** above the list. The **Downloads** page (sidebar, or the arrow in the top bar) shows speed, progress and time left, and lets you pause, resume and cancel. Downloads run in the app's server, so they continue while the page is closed, and a paused or interrupted download carries on from where it stopped, including after the app is restarted. Files go to `DownloadsTeraBox Hub` in your user folder unless you change it; a downloaded folder keeps its subfolders.

### Why it is fast

TeraBox decides a download's speed limit from the client that asks for the link. Measured on two free accounts in December 2026:

| Link asked for as | Limit TeraBox set |
| --- | --- |
| A browser | 30 KB/s |
| The Windows client (what OpenList sends) | 50 KB/s, shared by all connections |
| The phone app | about 1 MB/s per connection |

So the hub asks the way the phone app does, and uses the call the apps use for multi-server downloads (`locatedownload`), which names every file server holding the file. Connections are spread over those servers and drift to whichever is giving the most. On a line that carries about 10 MB/s, a 647 MB file went from 55 KB/s (over three hours) to 9 MB/s (71 seconds), and the result matched TeraBox's checksum.

**Connections per file** is set on the Downloads page (1 to 100, default 16). Since each connection gets about 1 MB/s, use roughly as many as your line has MB/s. On the 10 MB/s line above, 16, 32 and 64 connections were equally fast, because 16 already filled it.

TeraBox can change any of this without notice.

## Export JSON (the fetcher)

The toolbar's **Export JSON** button saves a `.json` file; **Open JSON** shows it in a new tab. The same data is available directly while the app runs:

```bash
curl "http://127.0.0.1:3000/api/export?account=all&dir=/" -o terabox.json
```

- `account`: `all`, or one account id from `/api/accounts`.
- `dir`: the folder to start from, such as `/Movies`.
- `download=1`: send it as a file attachment.

Every folder has `name`, `path`, `size` (bytes, everything below it), `fileCount`, `folderCount`, `folders` and `files`. Every file has `name`, `size` (bytes) and `account` (the account's name). Across accounts, folders with the same path are one node.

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

The export reads one folder per request, four at a time, and stops after 5,000 folders (`truncated` is then `true`). A drive with about 200 folders takes around half a minute.

## Run it

```bash
pnpm install
pnpm dev
```

Open http://localhost:3000. The server listens on this computer only.

## Connect an account

TeraBox has no sign-in for outside apps, so the hub uses the session cookie of a browser where you are already logged in.

1. Open an Incognito window, go to terabox.com and log in.
2. Press F12, open **Application**, then **Cookies**, and click the TeraBox address.
3. Copy the **Value** of the row named `ndus`.
4. In the hub, choose **Connect an account** and paste it.
5. Close the Incognito window without pressing Log out. Logging out ends the session, and the account stops working here.

Repeat for each account. When a session expires, the account is marked in the sidebar; connect it again with a fresh `ndus` value and the hub updates the existing entry.

## Things to know

- **The cookie is as powerful as a password.** It is stored in plain text in `data/accounts.json`, which is git-ignored. Don't share or sync that file.
- **This is not an official API.** The hub calls the same endpoints as terabox.com and its apps (`/api/list`, `/api/search`, `/api/quota`, `/api/filemetas`, `/api/filemanager`, `/api/create`, and `locatedownload` on the download host). TeraBox can change or block them at any time, and using several free accounts this way may be against its terms.
- The API routes refuse requests that don't come from the hub's own page on localhost.
- The download list and settings are kept in `data/downloads.json`. A file being downloaded is `<name>.part` with a small `<name>.part.json` beside it until it is complete.
- Renaming, moving and deleting work inside one account. A folder that the **All accounts** view merged from several accounts offers a link to open it in each account instead.

## Layout

| Path | What it holds |
| --- | --- |
| `lib/terabox.ts` | TeraBox web API client |
| `lib/store.ts` | Reads and writes `data/accounts.json` |
| `lib/guard.ts` | Localhost-only check used by every API route |
| `lib/walk.ts` | Walks a folder tree and adds up sizes, for the export |
| `lib/downloads/transfer.ts` | Downloads one file in blocks over many connections, with resume |
| `lib/downloads/manager.ts` | The download list: queue, pause and resume, settings, `data/downloads.json` |
| `app/api/` | Routes the page calls: accounts, quota, files, export, downloads, manage |
| `app/hub.tsx`, `app/ui/` | The interface; the file table is `app/ui/file-table.tsx`, the Downloads page `app/ui/downloads.tsx`, the bar for file changes `app/ui/action-bar.tsx` |
| `components/`, `hooks/`, `lib/data-table-*` | tablecn data table and shadcn/ui parts, added with `shadcn add @diceui/data-table` |
| `.impeccable.md` | Design notes |
