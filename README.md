# TeraBox Hub

See the files of several TeraBox accounts in one list, on your own computer.

- **All accounts** merges every account into one drive. Folders with the same path become one row; each file shows which account holds it.
- The sidebar shows free space per account and combined.
- Search looks through file and folder names in one account or all of them.
- The file list is a [tablecn](https://www.tablecn.com/) data table: sort any column, filter by name, type and account, hide columns, page through. Sort and filters live in the URL.
- **Measure** on a folder row adds up everything inside it (TeraBox lists folders without a size).
- **Export JSON** saves the open folder and everything below it as a JSON file (see below).
- Light and dark mode: the sun/moon button in the top bar switches, and the choice is remembered. Without a choice it follows your system setting.
- It is view-only: no upload, download, move or delete.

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
- **This is not an official API.** The hub calls the same web endpoints as terabox.com (`/api/list`, `/api/search`, `/api/quota`). TeraBox can change or block them at any time, and using several free accounts this way may be against its terms.
- The API routes refuse requests that don't come from the hub's own page on localhost.

## Layout

| Path | What it holds |
| --- | --- |
| `lib/terabox.ts` | TeraBox web API client |
| `lib/store.ts` | Reads and writes `data/accounts.json` |
| `lib/guard.ts` | Localhost-only check used by every API route |
| `lib/walk.ts` | Walks a folder tree and adds up sizes, for the export |
| `app/api/` | Routes the page calls: accounts, quota, files, export |
| `app/hub.tsx`, `app/ui/` | The interface; the file table is `app/ui/file-table.tsx` |
| `components/`, `hooks/`, `lib/data-table-*` | tablecn data table and shadcn/ui parts, added with `shadcn add @diceui/data-table` |
| `.impeccable.md` | Design notes |
