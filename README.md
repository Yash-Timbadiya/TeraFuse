# TeraBox Hub

See the files of several TeraBox accounts in one list, on your own computer.

- **All accounts** merges every account into one drive. Folders with the same path become one row; each file shows which account holds it.
- The sidebar shows free space per account and combined.
- Search looks through file and folder names in one account or all of them.
- It is view-only: no upload, download, move or delete.

## Run it

```bash
npm install
npm run dev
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
| `app/api/` | Routes the page calls: accounts, quota, files |
| `app/hub.tsx`, `app/ui/` | The interface |
| `.impeccable.md` | Design notes |
