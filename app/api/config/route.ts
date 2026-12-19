import { DIRECT_LINKS, DOWNLOAD_HOSTS, HOSTED, HOSTED_ACCOUNT_LIMIT, PASSWORD_LOGIN } from "@/lib/config";
import { sameSite } from "@/lib/guard";
import { fail } from "@/lib/respond";
import { checkSecret, SetupError } from "@/lib/seal";
import type { AppConfig } from "@/lib/types";

/** What this server is set up to do. Also answers when the setup is incomplete, so the page can say what is missing. */
export async function GET(request: Request) {
  const blocked = sameSite(request);
  if (blocked) return blocked;
  let problem: string | undefined;
  if (HOSTED) {
    try {
      checkSecret();
    } catch (error) {
      if (!(error instanceof SetupError)) return fail(error);
      problem = error.message;
    }
  }
  const config: AppConfig = {
    hosted: HOSTED,
    downloadHosts: HOSTED ? DOWNLOAD_HOSTS : undefined,
    accountLimit: HOSTED ? HOSTED_ACCOUNT_LIMIT : 0,
    passwordLogin: PASSWORD_LOGIN,
    directLinks: DIRECT_LINKS,
    problem,
  };
  return Response.json(config, { headers: { "Cache-Control": "no-store" } });
}
