import { createDecipheriv, createHash, constants, publicEncrypt } from "node:crypto";
import { ERRNO_BAD_RESPONSE, ERRNO_SIGN_IN, fetchOrThrow, isTeraboxHost, TeraboxError, USER_AGENT } from "./terabox";

/**
 * Signing in to TeraBox the way its own login page does, so that nobody has to
 * dig a cookie out of the browser's developer tools. Two ways:
 *
 * - QR code: the page shows TeraBox's code, the person scans it with the
 *   TeraBox phone app and confirms there. No password passes through this app.
 * - Email and password: sent to TeraBox once, encrypted with TeraBox's own
 *   public key, and never kept.
 *
 * Both end with the same `ndus` session value that the cookie route uses.
 * These are the website's private endpoints, read from its scripts; TeraBox can
 * change them at any time.
 */

const LOGIN_PAGE = "https://www.terabox.com/wap/outlogin/login";
/** The long poll is held by TeraBox for about 25 seconds. */
const POLL_TIMEOUT_MS = 40_000;
/** A code that has not been scanned is useless after this long. */
export const QR_LIFETIME_SECONDS = 300;

type Json = Record<string, unknown>;
type Jar = Record<string, string>;

function keep(jar: Jar, response: Response): void {
  for (const line of response.headers.getSetCookie()) {
    const pair = line.split(";")[0];
    const cut = pair.indexOf("=");
    if (cut > 0) jar[pair.slice(0, cut).trim()] = pair.slice(cut + 1).trim();
  }
}

function cookieHeader(jar: Jar): string {
  return Object.entries(jar)
    .map(([name, value]) => `${name}=${value}`)
    .join("; ");
}

/** What a sign-in attempt carries from one request to the next. */
export type LoginPage = {
  /** The mirror the login page was served from, e.g. https://www.1024terabox.com. */
  origin: string;
  cookies: Jar;
  pcftoken: string;
};

/**
 * Loads TeraBox's login page for its cookies and the form token every passport
 * call needs. Redirects between mirror domains are followed by hand so the
 * cookies survive them.
 */
async function openLoginPage(): Promise<LoginPage> {
  const cookies: Jar = { lang: "en" };
  let url = new URL(LOGIN_PAGE);
  for (let hop = 0; hop < 6; hop++) {
    const response = await fetchOrThrow(url, {
      headers: { Cookie: cookieHeader(cookies), "User-Agent": USER_AGENT, Accept: "text/html" },
      redirect: "manual",
    });
    keep(cookies, response);
    const location = response.headers.get("location");
    if (response.status >= 300 && response.status < 400 && location) {
      url = new URL(location, url);
      if (url.protocol !== "https:" || !isTeraboxHost(url.host)) break;
      continue;
    }
    const html = await response.text();
    const pcftoken = /"pcftoken"\s*:\s*"([^"]+)"/.exec(html)?.[1] ?? "";
    if (pcftoken && cookies.browserid) return { origin: url.origin, cookies, pcftoken };
    break;
  }
  throw new TeraboxError(
    "TeraBox's sign-in page could not be read. It may not be available from this server's region.",
    ERRNO_BAD_RESPONSE,
  );
}

async function passport(page: LoginPage, pathname: string, fields: Record<string, string>, timeoutMs?: number) {
  const body = new URLSearchParams({
    client: "web",
    pass_version: "2.8",
    lang: "en",
    clientfrom: "h5",
    pcftoken: page.pcftoken,
    ...fields,
  });
  const response = await fetchOrThrow(
    `${page.origin}${pathname}`,
    {
      method: "POST",
      headers: {
        Cookie: cookieHeader(page.cookies),
        "User-Agent": USER_AGENT,
        "Content-Type": "application/x-www-form-urlencoded",
        "X-Requested-With": "XMLHttpRequest",
        Origin: page.origin,
        Referer: `${page.origin}/wap/outlogin/login`,
      },
      body: body.toString(),
    },
    timeoutMs,
  );
  const json = (await response.json().catch(() => null)) as Json | null;
  if (!json) throw new TeraboxError("TeraBox's sign-in service sent something unexpected.", ERRNO_BAD_RESPONSE);
  const fresh: Jar = {};
  keep(fresh, response);
  const said = typeof json.msg === "string" ? json.msg.trim().slice(0, 120) : "";
  return { code: Number(json.code ?? json.errno ?? -1), said, data: (json.data ?? {}) as Json, cookies: fresh };
}

/** `ndus` values are 40 or so letters and digits; anything else is not a session. */
function sessionIn(...candidates: unknown[]): string | undefined {
  return candidates.find((value): value is string => typeof value === "string" && /^[\w.~%+-]{16,512}$/.test(value));
}

/* ───────────────────────────── QR code ───────────────────────────── */

export type QrState = LoginPage & {
  uuid: string;
  seq: number;
  /** 0 until the code has been scanned, 1 while waiting for the confirmation in the app. */
  step: 0 | 1;
  /** Unix seconds. */
  startedAt: number;
  /** The TeraBox name of whoever scanned, once known. */
  name?: string;
};

export type QrProgress =
  | { status: "waiting"; state: QrState }
  | { status: "scanned"; state: QrState }
  | { status: "expired" }
  | { status: "done"; ndus: string };

/** Asks TeraBox for a sign-in code. `image` is a PNG data URL to show as it is. */
export async function startQrLogin(): Promise<{ image: string; state: QrState }> {
  const page = await openLoginPage();
  const reply = await passport(page, "/passport/qrcode/get", { browserid: page.cookies.browserid });
  const image = typeof reply.data.qrcode === "string" ? reply.data.qrcode : "";
  const uuid = typeof reply.data.uuid === "string" ? reply.data.uuid : "";
  const seq = Number(reply.data.seq);
  if (reply.code !== 0 || !uuid || !Number.isFinite(seq) || !image.startsWith("data:image/png;base64,") || image.length > 200_000) {
    throw new TeraboxError("TeraBox did not give a sign-in code. Try again, or use another way to connect.", ERRNO_BAD_RESPONSE);
  }
  return { image, state: { ...page, uuid, seq, step: 0, startedAt: Math.floor(Date.now() / 1000) } };
}

const QR_WAITING = 39;
const QR_EXPIRED = 37;

/**
 * Waits once for the next thing to happen to a code: TeraBox holds the request
 * until the code is scanned or confirmed, or about 25 seconds pass. Call again
 * with the returned state while the status is "waiting" or "scanned".
 */
export async function pollQrLogin(state: QrState): Promise<QrProgress> {
  if (Date.now() / 1000 - state.startedAt > QR_LIFETIME_SECONDS) return { status: "expired" };
  const next: QrState = { ...state, seq: state.seq + 1 };
  let reply: Awaited<ReturnType<typeof passport>>;
  try {
    reply = await passport(
      next,
      "/passport/qrcode/login",
      {
        uuid: next.uuid,
        seq: String(next.seq),
        step: String(next.step),
        browserid: next.cookies.browserid,
        // A browser is handed the session as a cookie; asking for it in the reply as well covers both.
        need_extra: JSON.stringify(["ndus", "uid"]),
      },
      POLL_TIMEOUT_MS,
    );
  } catch (error) {
    // The wait itself timing out or dropping is not a refusal: the code is still good.
    if (error instanceof TeraboxError && error.unreachable) return { status: next.step ? "scanned" : "waiting", state: next };
    throw error;
  }

  if (reply.code === QR_WAITING) return { status: next.step ? "scanned" : "waiting", state: next };
  if (reply.code === QR_EXPIRED) return { status: "expired" };
  if (reply.code !== 0) {
    throw new TeraboxError(`TeraBox refused the QR sign-in (error ${reply.code}). Start again with a new code.`, ERRNO_SIGN_IN);
  }

  const ndus = sessionIn(reply.data.ndus, reply.cookies.ndus);
  if (ndus) return { status: "done", ndus };
  if (next.step === 0) {
    // Scanned. The next wait is for the person to confirm in the app.
    const name = typeof reply.data.uname === "string" ? reply.data.uname.slice(0, 60) : undefined;
    return { status: "scanned", state: { ...next, step: 1, name, cookies: { ...next.cookies, ...reply.cookies } } };
  }
  throw new TeraboxError("TeraBox confirmed the sign-in but did not hand over a session. Start again with a new code.", ERRNO_SIGN_IN);
}

/* ───────────────────────────── Email and password ───────────────────────────── */

function standardBase64(text: string): string {
  return text.replace(/-/g, "+").replace(/_/g, "/");
}

/** TeraBox sends its RSA key AES-encrypted: the first 16 characters of `pp1` are the IV, `pp2` is the key. */
function publicKeyFrom(pp1: string, pp2: string): string {
  const text = standardBase64(pp1);
  const decipher = createDecipheriv("aes-128-cbc", Buffer.from(standardBase64(pp2), "utf8"), Buffer.from(text.slice(0, 16), "utf8"));
  return decipher.update(text.slice(16), "base64", "utf8") + decipher.final("utf8");
}

/** The codes of /passport/login. `said` is TeraBox's own short message, used when the code is not one of these. */
function describeLogin(code: number, said = ""): string {
  switch (code) {
    case 18:
      return "TeraBox says the email or password is wrong.";
    case 27:
    case 44:
      return "TeraBox has no account with that email.";
    case 86:
    case 87:
      return "This account was made with Google sign-in and has no password. Use the QR code instead.";
    case 85:
      return "TeraBox wants this email address verified first. Sign in on terabox.com once, then try again.";
    case 90:
    case 91:
      return "TeraBox has frozen or banned this account.";
    case 102:
      return "Too many attempts. Wait a while, or use the QR code instead.";
    case 101:
    case 104:
    case 106:
    case 201:
    case 202:
    case 203:
    case 460020:
      return "TeraBox asked for a captcha, which only its own page can show. Use the QR code instead.";
    default:
      return `TeraBox refused the sign-in${said ? `: ${said}` : ""} (error ${code}). Use the QR code instead.`;
  }
}

/**
 * Signs in with an email and password and returns the session. The password is
 * hashed and RSA-encrypted with TeraBox's key before it leaves this process,
 * exactly as TeraBox's login page does, and is not kept anywhere.
 */
export async function passwordLogin(email: string, password: string): Promise<string> {
  const page = await openLoginPage();

  const keyResponse = await fetchOrThrow(`${page.origin}/passport/getpubkey`, {
    headers: { Cookie: cookieHeader(page.cookies), "User-Agent": USER_AGENT },
  });
  const keyBody = (await keyResponse.json().catch(() => null)) as Json | null;
  const keyData = (keyBody?.data ?? {}) as Json;
  if (Number(keyBody?.code) !== 0 || typeof keyData.pp1 !== "string" || typeof keyData.pp2 !== "string") {
    throw new TeraboxError("TeraBox's sign-in service did not answer as expected. Use the QR code instead.", ERRNO_BAD_RESPONSE);
  }
  let publicKey: string;
  try {
    publicKey = publicKeyFrom(keyData.pp1, keyData.pp2);
  } catch {
    throw new TeraboxError("TeraBox's sign-in service did not answer as expected. Use the QR code instead.", ERRNO_BAD_RESPONSE);
  }

  const before = await passport(page, "/passport/prelogin", { email });
  if (before.code !== 0) {
    throw new TeraboxError(before.code === 10 ? "That does not look like an email address." : describeLogin(before.code, before.said), ERRNO_SIGN_IN);
  }
  const seval = String(before.data.seval ?? "");
  const random = String(before.data.random ?? "");
  const timestamp = String(before.data.timestamp ?? "");

  const digest = createHash("md5").update(password).digest("hex");
  const encrypted = publicEncrypt({ key: publicKey, padding: constants.RSA_PKCS1_PADDING }, Buffer.from(`${digest}${digest.length}`, "utf8"))
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
  const prand = createHash("sha1")
    .update(`web-${seval}-${encrypted}-${email}-${page.cookies.browserid}-${random}`)
    .digest("hex");

  const reply = await passport({ ...page, cookies: { ...page.cookies, ...before.cookies } }, "/passport/login", {
    prand,
    email,
    pwd: encrypted,
    seval,
    random,
    timestamp,
  });
  if (reply.code !== 0) throw new TeraboxError(describeLogin(reply.code, reply.said), ERRNO_SIGN_IN);
  const ndus = sessionIn(reply.data.ndus, reply.cookies.ndus);
  if (!ndus) {
    throw new TeraboxError("TeraBox accepted the password but asked for another check. Use the QR code instead.", ERRNO_SIGN_IN);
  }
  return ndus;
}
