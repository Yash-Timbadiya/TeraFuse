<div align="center">

<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/logo-dark.svg">
    <img src="docs/logo.svg" alt="TeraFuse" width="340">
  </picture>
</h1>

**Every TeraBox account you own, as one drive. Downloads at the full speed of your line.**

TeraFuse is a self-hosted dashboard that merges the files of several TeraBox accounts into one list,
shows how much space is left across all of them, uploads and shares, and downloads files over many
connections at once. Run it on your own computer for yourself, or host it for other people: then
every visitor's accounts stay in their own browser, and the server stores nothing.

[![License: MIT](https://img.shields.io/badge/license-MIT-072ac8.svg)](LICENSE)
![Next.js 16](https://img.shields.io/badge/Next.js-16-000000.svg)
![React 19](https://img.shields.io/badge/React-19-072ac8.svg)
![Runs locally or hosted](https://img.shields.io/badge/runs-locally%20or%20hosted-38b000.svg)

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
- [Uploads, sharing and the recycle bin](#uploads-sharing-and-the-recycle-bin)
- [Downloads](#downloads)
- [Host it for other people](#host-it-for-other-people)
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
  action for it. Pictures are shown there, and video and sound your browser can play start in the
  panel without downloading the file first.

**Upload, share, restore**

- **Upload** files or a whole folder with the button, or drop them anywhere on the page. They go
  into the folder you have open, with progress, cancel and retry for each file.
- **Share** a file or folder with a TeraBox link, with an optional password and an end date. The
  **Shared links** page lists the links that still work and cancels them.
- **Recycle bin** shows what each account has deleted, and restores it or removes it for good.
- **Connect** an account by scanning a QR code with the TeraBox app, by email and password, or by
  pasting a session cookie.

**Fast, resumable downloads**

- Download a file or a whole folder over 1 to 100 connections per file.
- Paste a direct link (a CDN video address, for one) on the Downloads page and it gets the same
  multi-connection pull whenever its server accepts byte ranges.
- Pause, resume and cancel. Downloads run in the app's server, so they continue while the page is
  closed and carry on from where they stopped after a restart.
- Live speed, progress, time left and connection count.

**Yours to script**

- **Export JSON** saves any folder, and everything below it, as one JSON tree with sizes. The same
  data is available from a local HTTP endpoint.

**Private by design**

- On your own computer the server listens on `127.0.0.1` only, and its API refuses any request that
  does not come from its own page.
- No account with anyone but TeraBox, and no database. Sessions stay in one file on your disk and
  are sent to TeraBox only.
- Hosted for other people, each browser keeps its own accounts in encrypted cookies, and the server
  writes nothing to its disk. See [Host it for other people](#host-it-for-other-people).
- Light and dark themes. Without a choice it follows your system setting.

## Screenshots

All screenshots use demo data. Most were taken before uploads, sharing and the recycle bin were
added, so the sidebar and the menus now hold a few more entries than they show.

|                                                                                          |                                                                                |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| **All accounts, dark theme**                                                             | **Downloads**                                                                  |
| ![All accounts in the dark theme](public/screenshots/overview-dark.png)                  | ![Downloads page with live speed](public/screenshots/downloads-dark.png)       |
| **A folder merged from two accounts, with a row's menu open**                            | **Downloads, light theme**                                                     |
| ![Folder view with the row menu open](public/screenshots/folder-actions.png)             | ![Downloads page in the light theme](public/screenshots/downloads-light.png)   |
| **A file's details**                                                                     | **The command menu (Ctrl K)**                                                  |
| ![Side panel with one file's details and actions](public/screenshots/file-details.png)   | ![Command menu searching for a file name](public/screenshots/command-menu.png) |
| **The home page**                                                                        | **Connecting an account**                                                      |
| ![TeraFuse home page with the parallel download demo](public/screenshots/home-light.png) | ![The page for connecting an account](public/screenshots/connect.png)          |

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

TeraBox has no sign-in for outside apps, so TeraFuse signs in the way TeraBox's own website does and
keeps the session it is given. **Connect** offers three ways.

**QR code.** The page shows a code. Open the TeraBox app on your phone, signed in to the account
you want to add, scan the code with the app's scanner and approve the sign-in. To add another
account, switch to it in the app and scan a new code. A phone cannot scan its own screen, so on a
phone the page opens on the next way instead.

**Email and password.** For accounts that have a TeraBox password. TeraFuse sends them to TeraBox
once, encrypted with TeraBox's own key, and stores neither. It cannot answer a puzzle or an emailed
code, so when TeraBox asks for one, or the account signs in with Google, Facebook or Apple, use the
QR code. `TERAFUSE_PASSWORD_LOGIN=off` removes this way.

**Session cookie.** Works for every account, and needs a desktop browser:

1. Open an Incognito window, go to terabox.com and log in.
2. Press <kbd>F12</kbd>, open **Application**, then **Cookies**, and click the TeraBox address.
3. Copy the **Value** of the row named `ndus`. An export from a cookie extension works too.
4. In TeraFuse, choose **Connect**, then **Session cookie**, and paste it.
5. Close the Incognito window **without** pressing Log out. Logging out ends the session, and the
   account stops working in TeraFuse.

After an account is connected the page stays open, so you can name it and add the next one. When a
session expires, the account is marked in the sidebar. Connect it again and TeraFuse updates the
existing entry.

> [!NOTE]
> The QR code and the password sign-in follow TeraBox's web sign-in as it worked in December 2026.
> What has been tested: showing a code and waiting for the phone, and TeraBox refusing an address
> it does not know. A sign-in carried through to the end has not been confirmed for either yet. If
> one fails for you, the session cookie works, and an issue report is welcome.

## Uploads, sharing and the recycle bin

**Uploads.** Use **Upload** above the list, or drop files or folders anywhere on the page. They go
into the folder on screen; while **All accounts** is open, a bar asks which account takes them and
shows how much room each has. Two files upload at a time, each in 4 MB parts, three parts at once,
and a failed part is tried three times. A folder keeps its subfolders. A name that is taken gets a
date added by TeraBox instead of replacing the file. Uploads run in the page, so they stop if you
close it; the upload button in the header lists them. Tested with files up to 9 MB in three parts.
Files over 4 GB use larger parts, as TeraBox's apps do, and have not been tested.

**Sharing.** **Share…** in a row's menu, or in a file's details, makes a TeraBox share link for
1, 7 or 30 days or until cancelled, with an optional four-character password. The link opens on
TeraBox's site. **Shared links** in the sidebar lists the links that still work and cancels them. A
hosted TeraFuse can also make [direct links](#direct-links).

**Recycle bin.** Deleting sends a file to its account's TeraBox recycle bin. **Recycle bin** in
the sidebar lists every account's bin, restores an item to where it was, or deletes it for good.
TeraBox empties a bin by itself after a time it sets; the page shows the days left.

## Downloads

This section is about TeraFuse on your own computer. A hosted TeraFuse has no Downloads page: see
[How downloads work when hosted](#how-downloads-work-when-hosted).

Choose **Download** in a row's menu, or **Download folder** above the list. The **Downloads** page
(in the sidebar, or the speed button in the header) shows speed, progress and time left, and lets you
pause, resume and cancel.

- Downloads run in the app's server, so they continue while the page is closed.
- A paused or interrupted download carries on from where it stopped, including after the app is
  restarted.
- Files go to `Downloads/TeraFuse` in your user folder unless you change it on the Downloads page.
  A downloaded folder keeps its subfolders.
- While a file is downloading it is `<name>.part`, with a small `<name>.part.json` beside it.

### Download from a link

Open `/downloads` from the connect screen, or use Downloads in the dashboard.
Both pages show the same progress and history. The standalone page also puts
the link, connection count, parallel file limit and save folder in one form.

On a public server, set `TERAFUSE_MODE=hosted` and set `TERAFUSE_DOWNLOAD_HOSTS=*`
to accept public HTTPS file links. For a restricted deployment, use a
comma-separated list of exact hostnames, including allowed redirect targets.
The hosted downloader uses public IPv4 addresses. When using `*`, include your
public proxy or NAT IPv4 addresses in `TERAFUSE_DOWNLOAD_BLOCK_IPS` if they
are not on the application server's network interfaces. Hosted CDN
downloads start with four connections per file and a one-file parallel limit.
The browser places files in its own download folder and controls any save
prompt. Hosted progress and prepared links are held in the server process,
so use a single instance or sticky routing for the download endpoints.

### Local direct links

**Download from a link** on the Downloads page takes a direct file address: a CDN video link with its
token (such as `remote_control.php?file=…mp4&acctoken=…`), a download button's address, or any URL
that answers with the file itself. The link is checked before it is queued, so an expired, forbidden
or web-page link is refused on the spot with a reason to act on.

- If the server accepts byte ranges, the file is cut into blocks and fetched over the connections set
  below, the same engine TeraBox files use; pause and resume continue where it stopped.
- If the server ignores ranges and always sends the whole file, it is fetched in one stream instead;
  pause and resume then start that file again from the beginning.
- Requests carry a desktop Chrome user agent and keep cookies set along the redirects a link makes.
- The filename comes from `Content-Disposition`, then the address, then the content type.
- Nothing about the link is kept beyond its list entry, so a link with a short-lived token works while
  the token lasts. Once the server refuses it, open it again in the browser and paste a fresh link.

How much faster it is depends on what the server limits. Many CDNs cap each connection but allow
several at once, which this multiplies; a cap tied to the link's token applies to every connection
together and nothing can multiply that.

### Why it is fast

TeraBox decides a download's speed limit from the client that asks for the link. Measured on two
free accounts in December 2026:

| Link asked for as  | Limit TeraBox set                  |
| ------------------ | ---------------------------------- |
| A browser          | 30 KB/s                            |
| The Windows client | 50 KB/s, shared by all connections |
| The phone app      | about 1 MB/s per connection        |

So TeraFuse asks the way the phone app does, and uses the call the apps use for multi-server
downloads (`locatedownload`), which names every file server holding the file. Connections are spread
over those servers and drift to whichever is giving the most.

On a line that carries about 10 MB/s, a 647 MB file went from 55 KB/s (over three hours) to 9 MB/s
(71 seconds), and the result matched TeraBox's checksum.

### Tuning

| Setting                | Range    | Default | Advice                                                                           |
| ---------------------- | -------- | ------- | -------------------------------------------------------------------------------- |
| Connections per file   | 1 to 100 | 16      | Each connection gets about 1 MB/s, so use roughly as many as your line has MB/s. |
| Files at the same time | 1 to 5   | 2       | Each file gets its own connections.                                              |

On the 10 MB/s line above, 16, 32 and 64 connections were equally fast, because 16 already filled
it. More connections than your line can carry add nothing.

These figures are measurements, not promises. TeraBox can change its limits without notice.

## Host it for other people

By default TeraFuse serves one owner on one computer. **Hosted mode** opens it to visitors, with no
sign-up and no database:

|                         | On your computer (default)                                        | Hosted                                                                             |
| ----------------------- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Who can open it         | Only this computer                                                | Anyone with the address                                                            |
| Where accounts are kept | `data/accounts.json` on your disk                                 | Encrypted cookies in each visitor's browser                                        |
| What the server stores  | Sessions, the download list                                       | Nothing on disk; recent downloads' names and progress in memory, for up to 6 hours |
| Downloads               | Saved to your disk by the server, with pause, resume and settings | Saved by the visitor's browser; the Downloads page shows progress and speed        |
| A folder                | Saved as a folder                                                 | Sent as one `.zip`                                                                 |
| Sharing                 | TeraBox links                                                     | TeraBox links and direct links                                                     |

### Set it up

You need a machine that runs Node.js 20.15 or newer and stays on (a VPS, for example), and an
HTTPS address in front of it.

```bash
export TERAFUSE_MODE=hosted
export TERAFUSE_SECRET="$(openssl rand -base64 48)"   # keep this value; see below
export NEXT_PUBLIC_SITE_URL=https://drive.example.com
pnpm install
pnpm build
pnpm start:hosted        # listens on 0.0.0.0:3000; add -p 8080 for another port
```

- **Set the variables before `pnpm build` too.** The home page, policies and text guides
  are generated for the selected mode at build time. Set `NEXT_PUBLIC_SITE_URL` to the public
  origin of the deployment, including HTTPS. Rebuild after a domain change so canonical URLs,
  social previews, `/robots.txt`, `/sitemap.xml`, `/llms.txt` and its alias `/llm.txt` stay in sync.
  The sitemap lists the home page, privacy policy, terms, cookie policy and account security guide.
  Dashboard, direct share and API routes send a noindex header.
- **Keep `TERAFUSE_SECRET` the same and secret.** It encrypts the visitors' cookies and the direct
  links. Changing it disconnects every visitor and ends every direct link. Anyone who has it and a
  visitor's cookie or link can read that visitor's TeraBox session.
- **Put HTTPS in front**, with a reverse proxy such as Caddy or nginx. Have it pass the `Host`
  header (or `X-Forwarded-Host`), `X-Forwarded-Proto` and `X-Real-IP`. TeraFuse marks its cookies
  `Secure` when the request came over HTTPS, refuses API requests from other sites by these
  headers, and counts sign-in attempts by the address in `X-Real-IP`.
- **Turn off response buffering for `/api/`** in the proxy if downloads stall or use a lot of
  memory there. TeraFuse sends `X-Accel-Buffering: no`, which nginx obeys.

Run this way on one machine, it was tested with two separate browser sessions that could not see
each other's accounts, with uploads, downloads with ranges, folders as `.zip`, and direct links.
It has not been tested behind a real proxy or on serverless hosts. Uploads are sent in 4 MB
requests, which fits the 4.5 MB limit some of those hosts have, but a download lasts as long as
the file takes, and a host that cuts requests off after a few minutes will cut large downloads
off too.

### Deploy on every push

`.github/workflows/deploy.yml` builds in hosted mode on GitHub's runners and puts each push to
`main` live on a Linux server over SSH. The server only installs production dependencies, so a
small machine is enough. Each build goes to `/opt/terafuse/releases/<commit>` and
`/opt/terafuse/current` points at the live one. `scripts/deploy-remote.sh` switches that link,
restarts the `terafuse` systemd service, and goes back to the previous release if the new one does
not answer within a minute. The newest three releases are kept.

It needs repository secrets `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_SSH_KEY` (a key used for nothing
else) and `DEPLOY_KNOWN_HOSTS` (the server's host key line), and a repository variable `SITE_URL`.
The server keeps `TERAFUSE_SECRET` and the other settings in its own environment file, which the
workflow never reads. The deploy user should be allowed `sudo systemctl restart terafuse` and
nothing else.

### How downloads work when hosted

A browser cannot fetch from TeraBox's file servers itself: the fast links only answer the phone
app, and they do not allow other websites. So the server fetches each file over several connections
(up to `TERAFUSE_RELAY_CONNECTIONS`, 32 by default), puts the parts in order and streams them to the
browser, holding only a few 2 MB blocks of each file in memory. Every download therefore uses your
server's bandwidth twice, once in and once out, and can be no faster than its line.

- Ranges are supported, so video and sound can be played and skipped through in the page.
- The browser's own download list shows no total size or time left, because Next.js sends streamed
  answers without a `Content-Length`. The site's Downloads page does: the server counts what it
  passes through (`lib/downloads/tracker.ts`) and reports progress, speed and time left to browsers
  that hold the same account. It can stop a download; pausing and resuming stay with the browser.
- A folder is sent as a `.zip` without compression, up to 5,000 files.
- All visitors share `TERAFUSE_RELAY_TOTAL` connections (64 by default). One visitor alone can use
  them all, two get half each, and so on; a visitor's part is split over that visitor's files. A
  file starts with 2 connections and only gets more while they make it faster. Visitors are told
  apart by address, so people behind one router count as one.
- At most `TERAFUSE_RELAY_LIMIT` files (40 by default, half of them for one visitor) are passed through at once over all
  visitors. The next request is told to try again shortly.

### Direct links

In hosted mode **Share…** also offers a **Direct link**: a page on your site where anyone can see,
play and download that one file or folder, with no TeraBox account. It lasts 1, 7 or 30 days.

The link is everything there is. It holds, encrypted with `TERAFUSE_SECRET`, a session of the
account and the one path it may read, after the `#` of the address, and the server keeps no list
of links. That has consequences:

- A direct link **cannot be cancelled one at a time**. It ends when its time is up, when the
  account's session is ended at TeraBox (log that session out, or change the password), or when
  `TERAFUSE_SECRET` changes, which ends all of them.
- Your server serves those files to anyone who has the link. `TERAFUSE_DIRECT_LINKS=off` removes
  direct links and leaves TeraBox's own.
- The part after `#` is not sent when the page is opened, so link previews and the `Referer`
  header never see it. It is sent to your server with each listing and download, in the address.

### What you take on as the operator

- **Your visitors trust you.** Their sessions, file names and files pass through your server. The
  privacy note and the terms the site shows say so. TeraFuse writes none of it to disk, but your
  proxy's access log records request addresses, which hold folder and file names and direct links.
  Leave query strings out of that log, or treat it as sensitive.
- **Abuse.** The built-in limits are small and kept in memory: 30 connection attempts and 8
  password attempts per address in ten minutes. Add your proxy's own rate limits.
- **TeraBox sees one address.** Every visitor's requests reach TeraBox from your server. TeraBox
  may limit or block it.
- **TeraBox's terms** apply to every visitor's account, and to you for offering this.

## Export as JSON

**Export JSON** in the toolbar saves the open folder, and everything below it, as a `.json` file.
**Open JSON** shows the same thing in a new tab. While the app runs, the data is also available
directly:

```bash
curl "http://127.0.0.1:3000/api/export?account=all&dir=/" -o terabox.json
```

| Parameter    | Value                                         |
| ------------ | --------------------------------------------- |
| `account`    | `all`, or one account id from `/api/accounts` |
| `dir`        | The folder to start from, such as `/Movies`   |
| `download=1` | Send the result as a file attachment          |

Every folder has `name`, `path`, `size` (bytes, everything below it), `fileCount`, `folderCount`,
`folders` and `files`. Every file has `name`, `size` (bytes) and `account` (the account's name).
Across accounts, folders with the same path are one node.

```json
{
  "generatedAt": "2026-12-03T10:00:00.000Z",
  "scope": "All accounts",
  "root": {
    "name": "/",
    "path": "/",
    "size": 8589934592,
    "fileCount": 2,
    "folderCount": 1,
    "folders": [
      {
        "name": "Movies",
        "path": "/Movies",
        "size": 8589934592,
        "fileCount": 2,
        "folderCount": 0,
        "folders": [],
        "files": [
          {
            "name": "film.part1.rar",
            "size": 4089446400,
            "account": "Videos main"
          },
          {
            "name": "film.part2.rar",
            "size": 4500488192,
            "account": "Videos 2"
          }
        ]
      }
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

On your own computer TeraFuse needs no configuration. Copy [`.env.example`](.env.example) to
`.env.local`, uncomment what you want to change, and restart the app.

| Variable                     | Default                                  | What it does                                                                                                                                                                                                  |
| ---------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TERAFUSE_DATA_DIR`          | `./data`                                 | Folder for `accounts.json` (sessions), `downloads.json` (the download list and its settings) and `secret.key`. A relative path starts at the project folder. Not used in hosted mode.                         |
| `TERAFUSE_DOWNLOAD_DIR`      | `Downloads/TeraFuse` in your user folder | Where downloads are saved on a fresh install. Once a folder is saved on the Downloads page, or the first download has been queued, that choice is kept in `downloads.json` and wins. Not used in hosted mode. |
| `TERAFUSE_PASSWORD_LOGIN`    | on                                       | `off` removes signing in with an email and password, leaving the QR code and the session cookie.                                                                                                              |
| `TERAFUSE_MODE`              | local                                    | `hosted` opens the app to visitors. See [Host it for other people](#host-it-for-other-people). Set it for the build too.                                                                                      |
| `TERAFUSE_SECRET`            | none                                     | Required in hosted mode: at least 32 random characters that encrypt cookies and direct links.                                                                                                                 |
| `TERAFUSE_DIRECT_LINKS`      | on                                       | Hosted mode only. `off` removes direct links.                                                                                                                                                                 |
| `TERAFUSE_RELAY_TOTAL`       | 64                                       | Hosted mode only. Connections to TeraBox over all visitors, 1 to 300, shared evenly between those downloading. Each can hold 2 MB in memory.                                                                  |
| `TERAFUSE_RELAY_CONNECTIONS` | 32                                       | Hosted mode only. The most connections behind one file, 1 to 300.                                                                                                                                             |
| `TERAFUSE_RELAY_LIMIT`       | 40                                       | Hosted mode only. Files passed through at the same time over all visitors.                                                                                                                                    |
| `NEXT_PUBLIC_SITE_URL`       | `http://127.0.0.1:3000`                  | The site's public address, for canonical links, the sitemap and the share image. Read at build time.                                                                                                          |

Connections per file, files at the same time and the download folder are set on the Downloads page,
not in the environment.

## Security and limits

- **A session is as powerful as a password.** On your own computer it is stored in plain text in
  `data/accounts.json`, which is git-ignored. Do not share, sync or commit that file.
- **Without hosted mode, keep it on localhost.** The API routes then refuse requests that do not
  come from the app's own page on `localhost`, and there is no login screen. Do not put a local-mode
  TeraFuse behind a public address or a reverse proxy.
- **Hosted mode moves the trust, it does not remove it.** Sessions live in each visitor's browser,
  encrypted, but every request and every file passes through the server. Read
  [What you take on as the operator](#what-you-take-on-as-the-operator) before opening one to
  others, and [Direct links](#direct-links) before leaving those on.
- **This is not an official API.** TeraFuse calls the same endpoints as terabox.com and its apps:
  listing, search, quota, file details, file changes, uploads (`precreate`, `superfile2`, `create`),
  share links, the recycle bin, the passport sign-in, and `locatedownload` on the download host.
  TeraBox can change or block them at any time.
- **Two sign-ins are not confirmed end to end.** See the note under
  [Connect an account](#connect-an-account).
- **Check TeraBox's terms.** Using several free accounts this way may be against them. That risk is
  yours to weigh.
- **Changes happen inside one account.** Renaming, moving, sharing and deleting work within a single
  account. A folder that **All accounts** merged from several accounts offers a link to open it in
  each account instead.
- **Only use it with accounts and files that are yours.**

## How it is built

|            |                                                                                                                                                                      |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Framework  | [Next.js 16](https://nextjs.org/) (App Router, React Compiler) and [React 19](https://react.dev/)                                                                    |
| Language   | TypeScript                                                                                                                                                           |
| Interface  | [Tailwind CSS 4](https://tailwindcss.com/), [shadcn/ui](https://ui.shadcn.com/), [lucide](https://lucide.dev/) icons, [Sonner](https://sonner.emilkowal.ski/) toasts |
| Charts     | [EvilCharts](https://evilcharts.com/) on [Recharts](https://recharts.org/)                                                                                           |
| File table | [tablecn](https://www.tablecn.com/) data table on [TanStack Table](https://tanstack.com/table), with URL state by [nuqs](https://nuqs.dev/)                          |
| Storage    | Two JSON files on disk, or encrypted cookies when hosted. No database.                                                                                               |

The page is a client-side app that reads everything from the server's own API routes. The server
holds or receives the sessions, talks to TeraBox, and runs or passes through the downloads.

| Path                                                | What it holds                                                                                                                                                                                    |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `lib/terabox.ts`                                    | TeraBox web API client: files, uploads, share links, recycle bin                                                                                                                                 |
| `lib/terabox-login.ts`                              | Signing in with a QR code or with an email and password                                                                                                                                          |
| `lib/config.ts`                                     | Everything the environment decides: the mode, the folders, the limits                                                                                                                            |
| `lib/accounts.ts`                                   | Where a request's accounts come from: the file, or the browser's cookies                                                                                                                         |
| `lib/store.ts`                                      | Reads and writes `accounts.json`                                                                                                                                                                 |
| `lib/seal.ts`                                       | Encrypts what a browser keeps for the server: cookies, sign-in tickets, direct links                                                                                                             |
| `lib/guard.ts`                                      | Refuses requests from other sites, keeps local mode on localhost, limits sign-in attempts                                                                                                        |
| `lib/direct.ts`                                     | Direct links: what one holds and what it may read                                                                                                                                                |
| `lib/walk.ts`                                       | Walks a folder tree and adds up sizes, for the export and for folders as `.zip`                                                                                                                  |
| `lib/downloads/transfer.ts`                         | Downloads one file in blocks over many connections, with resume                                                                                                                                  |
| `lib/downloads/link.ts`                             | Checks a pasted link and plans its download: name, size, whether the server takes byte ranges                                                                                                    |
| `lib/downloads/manager.ts`                          | The download list: queue, pause and resume, settings, `downloads.json`                                                                                                                           |
| `lib/downloads/relay.ts`                            | Passes one file through to a browser over several connections, in order                                                                                                                          |
| `lib/downloads/pool.ts`                             | Hosted mode: shares the connections between visitors                                                                                                                                             |
| `lib/downloads/tracker.ts`                          | Hosted mode: counts what is passed through, for the Downloads page                                                                                                                               |
| `lib/downloads/serve.ts`, `zip.ts`                  | Ranges, file types and headers for passed-through files; the `.zip` writer                                                                                                                       |
| `app/api/`                                          | Routes the page calls: accounts, connect, quota, files, manage, upload, share, recycle, stream, zip, export, downloads, and `shared` for direct links                                            |
| `app/page.tsx`, `app/_landing/`                     | The home page at `/`, with the parallel download demo                                                                                                                                            |
| `app/dashboard/`, `app/hub.tsx`                     | The dashboard at `/dashboard`: sidebar, header and the page for each place                                                                                                                       |
| `app/s/`                                            | The page a direct link opens                                                                                                                                                                     |
| `app/client/`                                       | The dashboard's data: places and their addresses, uploads, downloads, formatting                                                                                                                 |
| `app/ui/`                                           | The dashboard's parts: file table and details panel, summary cards and charts, Connect, Downloads, Shared links and Recycle bin pages, command menu, confirmations, and the bar for file changes |
| `app/ui/logo.tsx`, `app/icon.svg`, `docs/logo*.svg` | The logo: in the sidebar, as the tab icon, and as a lockup with the name                                                                                                                         |
| `components/`, `hooks/`, `lib/data-table-*`         | tablecn data table, shadcn/ui parts, EvilCharts charts, and the theme hook                                                                                                                       |
| `.impeccable.md`                                    | Design notes                                                                                                                                                                                     |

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
