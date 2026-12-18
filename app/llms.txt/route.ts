import { HOSTED } from "@/lib/config";
import { POLICIES } from "../_landing/public-pages";
import { REPO, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "../_landing/site";

export function GET() {
  const guide = [
    `# ${SITE_NAME}`,
    "",
    `> ${SITE_DESCRIPTION}`,
    "",
    "TeraFuse is an independent MIT-licensed project. It is not affiliated with TeraBox. Files remain in the original accounts.",
    HOSTED
      ? "This deployment stores encrypted session cookies in the browser. Account requests and file transfers pass through the host."
      : "This deployment runs locally. Account sessions are stored on the user's computer.",
    "The dashboard preview uses sample data. Published download speeds describe a local test, not a guaranteed rate.",
    "",
    "## Product",
    "",
    `- [TeraFuse](${SITE_URL}/): Overview and interactive preview`,
    `- [Features](${SITE_URL}/#features): Browsing, search and sharing`,
    `- [Downloads](${SITE_URL}/#downloads): How parallel connections work`,
    `- [Setup](${SITE_URL}/#setup): Getting started`,
    `- [FAQ](${SITE_URL}/#faq): Accounts, sessions and downloads`,
    "",
    "## Policies and security",
    "",
    ...POLICIES.map(({ title, path, description }) => `- [${title}](${SITE_URL}${path}): ${description}`),
    "",
    "## Project",
    "",
    `- [Source code and documentation](${REPO})`,
    `- [MIT license](${REPO}/blob/main/LICENSE)`,
    `- [Sitemap](${SITE_URL}/sitemap.xml)`,
    "",
  ];
  return new Response(guide.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
