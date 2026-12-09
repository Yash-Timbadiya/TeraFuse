import type { Metadata } from "next";
import Link from "next/link";
import { LegalHeader, LegalSection } from "../../_landing/legal";
import { REPO } from "../../_landing/site";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What TeraFuse does with your data: sessions stay in one file on your computer and are sent only to TeraBox. No analytics, no tracking.",
  alternates: { canonical: "/privacy" },
};

export default function Privacy() {
  return (
    <>
      <LegalHeader
        title="Privacy"
        lead="TeraFuse runs on your computer. The people who write it never receive your sessions, your file names or your files, because there is nowhere for TeraFuse to send them."
      />

      <LegalSection title="What stays on your computer">
        <ul>
          <li>
            <strong>Sessions.</strong> The <code>ndus</code> cookie you paste for each account, with the name you give it, in{" "}
            <code>data/accounts.json</code>. The file is plain text and git ignores it. Treat it like a password: do not share, sync or
            commit it.
          </li>
          <li>
            <strong>Downloads.</strong> The files you download, and what TeraFuse needs to resume one after a restart.
          </li>
          <li>
            <strong>Your theme.</strong> Light or dark, in your browser&apos;s local storage under the key <code>theme</code>.
          </li>
        </ul>
        <p>TeraFuse sets no cookies of its own.</p>
      </LegalSection>

      <LegalSection title="What leaves your computer">
        <p>
          Only requests to <strong>TeraBox</strong>: to list your files, read your quota, rename, move, copy or delete, and to download. Each
          one carries the session cookie of the account it is for, as TeraBox&apos;s own site and apps do. TeraBox sees these requests and
          handles them under its own privacy policy.
        </p>
        <p>
          TeraFuse has no analytics, no tracking, no advertising and no error reporting, and it does not call home. The fonts are served
          with the app, not fetched from a third party.
        </p>
      </LegalSection>

      <LegalSection title="This website">
        <p>
          The pages you are reading are static. They ask for no personal data and use no tracking. Whoever hosts a copy of them may keep
          ordinary server logs, such as IP address and time of request. The dashboard demo on the home page runs on sample data inside your
          browser.
        </p>
      </LegalSection>

      <LegalSection title="Removing your data">
        <ul>
          <li>Remove an account in the dashboard to delete its session from <code>data/accounts.json</code>.</li>
          <li>Delete the <code>data</code> folder to remove every session at once.</li>
          <li>
            To end a session on TeraBox&apos;s side too, log out of that session, or change the account&apos;s password, at TeraBox.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="Changes and contact">
        <p>
          If TeraFuse ever starts to store or send something else, this page will say so first. Questions go to the{" "}
          <a href={`${REPO}/issues`}>issue tracker</a>. The rules for using the software are in the <Link href="/terms">terms of use</Link>.
        </p>
      </LegalSection>
    </>
  );
}
