import Link from "next/link";
import { HOSTED } from "@/lib/config";
import { LegalHeader, LegalSection } from "../../_landing/legal";
import { publicMetadata } from "../../_landing/public-pages";

export const metadata = publicMetadata("/cookies");

export default function Cookies() {
  return (
    <>
      <LegalHeader
        title="Cookie policy"
        lead="TeraFuse remembers a few choices in your browser. It uses no advertising or analytics cookies."
      />
      <LegalSection title="Cookies">
        <ul>
          {HOSTED && (
            <li>
              <strong>Connected accounts.</strong> Cookies beginning with <code>tf_a</code> hold encrypted TeraBox
              sessions and account labels. Your browser sends them to this site’s API. They are inaccessible to page
              scripts and are set for up to 400 days each time the account list is saved. TeraBox can end a session sooner.
            </li>
          )}
          <li>
            <strong>Sidebar.</strong> When you expand or collapse the desktop sidebar, <code>sidebar_state</code> records
            that choice for seven days. It contains no account details.
          </li>
        </ul>
        {!HOSTED && (
          <p>
            This local installation keeps connected accounts in its data folder. If you paste a TeraBox session cookie
            to connect, TeraFuse saves that session on disk. Clearing browser cookies leaves the file in place.
          </p>
        )}
      </LegalSection>
      <LegalSection title="Local storage">
        <p>
          The <code>theme</code> key stores your light or dark theme. The <code>terafuse:sidebar-export-expanded</code> key
          remembers whether the export panel is open. Both stay in this browser until you change them or clear site data.
        </p>
      </LegalSection>
      <LegalSection title="Clear your settings">
        <p>
          Use your browser’s site data settings to remove cookies and local storage for this address.
          {HOSTED
            ? " This also disconnects every account in this browser. Blocking cookies prevents TeraFuse from keeping you signed in."
            : " To remove an account, disconnect it from the dashboard."}
        </p>
        <p>
          The <Link href="/privacy">privacy policy</Link> explains what passes through TeraFuse.
          See <Link href="/security">account security</Link> for steps to take on a shared device.
        </p>
      </LegalSection>
    </>
  );
}
