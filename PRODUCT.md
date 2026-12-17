# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
People who keep large personal files (mostly video, often split .rar parts) across several free TeraBox accounts. There are two kinds. Owners run TeraFuse on their own computer and open it at localhost. Visitors use a hosted copy on a public address, often from a phone, without installing anything and without being technical. Both come to find a file without remembering which account holds it, see how much free space is left overall, tidy folders, upload, share, and pull big files down quickly.

## Product Purpose
TeraFuse shows several TeraBox accounts as one drive: folders with the same path are merged, free space is added up, and files can be uploaded, shared, played, renamed, moved, copied, deleted and restored from one place. Downloads are split into parts and fetched over several connections at once, so big files download much faster than through the TeraBox website. Success is never logging into TeraBox accounts one by one again.

## Positioning
An open-source (MIT) dashboard that merges many accounts into one tree and downloads over parallel connections. It has two modes. Local (the default) runs entirely on the owner's machine: sessions stay in data/accounts.json and the API only answers requests from localhost. Hosted (TERAFUSE_MODE=hosted) is open to visitors with no sign-up: each browser carries its own accounts in encrypted cookies and the server stores nothing.

## Operating Context
- Started with `pnpm dev` or `pnpm build && pnpm start`, opened at http://127.0.0.1:3000.
- An account is connected by scanning a QR code with the TeraBox app, by email and password, or by pasting the `ndus` cookie from a logged-in TeraBox browser session.
- Local: downloads go to a folder on the same computer (default ~/Downloads/TeraFuse); connections per file and parallel files are tunable.
- Hosted: started with `pnpm build && pnpm start:hosted` behind an HTTPS proxy; downloads pass through the server to the visitor's browser, and a file or folder can be shared with a direct link that needs no TeraBox account.
- The whole tree can be exported as JSON.

## Capabilities and Constraints
- Uses TeraBox's unofficial web API; it can break when TeraBox changes, and it is not affiliated with TeraBox.
- No user accounts, no database, no cloud sync.
- Local mode is localhost only by design. Only hosted mode may be presented as something to put on the internet, and its copy must say plainly that everything passes through the site's server.
- A direct link cannot be cancelled before its time is up.

## Brand Commitments
- Name: TeraFuse. Logo: the orange mark the owner supplied (app/ui/logo.tsx), brand orange #fa6900; wordmark "terafuse" in Plus Jakarta Sans 700.
- Plain, direct voice; claims stay to what has been verified.

## Evidence on Hand
- Screenshots made with demo data: public/screenshots/*.png.
- README.md (features, setup, configuration, security notes) and LICENSE (MIT).
- No users, testimonials, benchmarks, download counts or star counts exist. Do not invent any, including speed multipliers.

## Product Principles
1. One drive, not many logins: every view works across all accounts first.
2. Sessions stay with their owner: on the owner's computer locally, in the visitor's own browser when hosted. The server never keeps them.
3. Show real numbers (sizes, free space, speeds) and say plainly when something could not be read.
4. Honest about being unofficial: never imply TeraBox endorsement.
