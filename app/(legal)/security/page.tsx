import Link from "next/link";
import { DIRECT_LINKS, HOSTED } from "@/lib/config";
import { LegalHeader, LegalSection } from "../../_landing/legal";
import { publicMetadata } from "../../_landing/public-pages";
import { REPO } from "../../_landing/site";

export const metadata = publicMetadata("/security");

export default function Security() {
  return (
    <>
      <LegalHeader
        title="Account security"
        lead="A TeraBox session lets TeraFuse act on your files. Protect it as carefully as your password."
      />
      <LegalSection title="Before you connect">
        <p>
          {HOSTED
            ? "This site stores encrypted sessions in your browser. The server decrypts them to make requests to TeraBox and handles the files you transfer. Only connect if you trust the operator."
            : "This installation stores sessions in plain text in accounts.json inside the data folder. Keep that folder out of cloud sync, source control and shared directories. Run the local server on your own computer only."}
        </p>
        <p>
          Only approve a QR sign-in you started yourself. Never post a QR code, account export, session cookie or
          private link in a public issue. The <Link href="/privacy">privacy policy</Link> explains where your data goes.
        </p>
      </LegalSection>
      <LegalSection title="Check who can open a link">
        <p>
          Review the selected files and expiration before sharing. You can cancel a TeraBox share from Shared links
          in the dashboard. Anyone who has already downloaded a copy keeps it.
        </p>
        {DIRECT_LINKS && (
          <p>
            Direct links work for anyone who has the address until they expire. They cannot be individually revoked.
            Disconnecting the account here does not invalidate a direct link. To stop it early, end the underlying
            session at TeraBox.
          </p>
        )}
      </LegalSection>
      <LegalSection title="When you finish on a shared device">
        <p>
          Open the menu beside each account in the sidebar and disconnect it. Remove any downloaded copies or exported
          file lists from the device. If someone else may have your session, end it at TeraBox too.
        </p>
        <p>
          For instructions on running your own copy, see <a href={REPO + "#security-and-limits"}>security and limits on GitHub</a>.
        </p>
      </LegalSection>
    </>
  );
}
