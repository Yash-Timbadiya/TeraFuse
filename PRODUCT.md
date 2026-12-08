# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Self-hosters who keep large personal files (mostly video, often split .rar parts) across several free TeraBox accounts. Each install has one owner, who runs TeraFuse on their own computer and opens it in a browser at localhost. They come to find a file without remembering which account holds it, see how much free space is left overall, tidy folders, and pull big files down quickly.

## Product Purpose
TeraFuse shows several TeraBox accounts as one drive: folders with the same path are merged, free space is added up, and files can be renamed, moved, copied and deleted from one place. Its download manager splits each file into parts and fetches them over several connections at once, so big files download much faster than through the TeraBox website. Success is the owner never logging into TeraBox accounts one by one again.

## Positioning
A local, open-source (MIT) dashboard that merges many accounts into one tree and downloads over parallel connections. It runs entirely on the owner's machine: sessions stay in data/accounts.json and the API only answers requests from localhost. There is no hosted service and no sign-up.

## Operating Context
- Started with `pnpm dev` or `pnpm build && pnpm start`, opened at http://127.0.0.1:3000.
- An account is connected by pasting the `ndus` cookie from a logged-in TeraBox browser session.
- Downloads go to a folder on the same computer (default ~/Downloads/TeraFuse); speed, connections per file and parallel files are tunable.
- The whole tree can be exported as JSON.

## Capabilities and Constraints
- Uses TeraBox's unofficial web API; it can break when TeraBox changes, and it is not affiliated with TeraBox.
- No uploads. No user accounts or cloud sync.
- Localhost only by design; it must not be presented as something to expose to the internet.

## Brand Commitments
- Name: TeraFuse. Logo: the orange mark the owner supplied (app/ui/logo.tsx), brand orange #fa6900; wordmark "terafuse" in Plus Jakarta Sans 700.
- Plain, direct voice; claims stay to what has been verified.

## Evidence on Hand
- Screenshots made with demo data: public/screenshots/*.png.
- README.md (features, setup, configuration, security notes) and LICENSE (MIT).
- No users, testimonials, benchmarks, download counts or star counts exist. Do not invent any, including speed multipliers.

## Product Principles
1. One drive, not many logins: every view works across all accounts first.
2. The owner's data stays on the owner's computer.
3. Show real numbers (sizes, free space, speeds) and say plainly when something could not be read.
4. Honest about being unofficial: never imply TeraBox endorsement.
