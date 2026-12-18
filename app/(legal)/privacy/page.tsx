import { publicMetadata } from "../../_landing/public-pages";
import Link from "next/link";
import { DIRECT_LINKS, HOSTED, PASSWORD_LOGIN } from "@/lib/config";
import { LegalHeader, LegalSection } from "../../_landing/legal";
import { REPO } from "../../_landing/site";

export const metadata = publicMetadata("/privacy");

export default function Privacy() {
  return HOSTED ? <Hosted /> : <Local />;
}

function Contact() {
  return (
    <LegalSection title="Changes and contact">
      <p>
        Questions about the software go to the{" "}
        <a href={`${REPO}/issues`}>issue tracker</a>. Leave out private links, file names and account details. The rules for using it are in the <Link href="/terms">terms of use</Link>.
      </p>
    </LegalSection>
  );
}

/** The note for one owner's install on their own computer. */
function Local() {
  return (
    <>
      <LegalHeader
        title="Privacy policy"
        lead="TeraFuse runs on your computer and sends account requests directly to TeraBox. The project authors do not receive your files or sessions."
      />

      <LegalSection title="What stays on your computer">
        <ul>
          <li>
            <strong>Sessions.</strong> One for each account you connect, with the name you give it, in <code>data/accounts.json</code>. The
            file is plain text and git ignores it. Treat it like a password: do not share, sync or commit it.
          </li>
          <li>
            <strong>A key.</strong> <code>data/secret.key</code>, which TeraFuse makes for itself and uses while you sign in with a QR code.
          </li>
          <li>
            <strong>Downloads.</strong> The files you download, and what TeraFuse needs to resume one after a restart.
          </li>
          <li>
            <strong>Your theme.</strong> Light or dark, in your browser&apos;s local storage under the key <code>theme</code>.
          </li>
        </ul>
        <p>The dashboard also records sidebar preferences. See the <Link href="/cookies">cookie policy</Link> for details.</p>
      </LegalSection>

      <LegalSection title="What leaves your computer">
        <p>
          Only requests to <strong>TeraBox</strong>: to sign in, list your files, read your quota, upload, download, share, rename, move,
          copy or delete. Each one carries the session of the account it is for, as TeraBox&apos;s own site and apps do. TeraBox sees these
          requests and handles them under its own privacy policy.
        </p>
        {PASSWORD_LOGIN && (
          <p>
            If you connect an account with its email and password, TeraFuse sends them to TeraBox once, to sign in, and keeps neither. Only
            the session TeraBox answers with is stored.
          </p>
        )}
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
          <li>
            Disconnect an account in the dashboard to delete its session from <code>data/accounts.json</code>.
          </li>
          <li>
            Delete the <code>data</code> folder to remove every session at once.
          </li>
          <li>
            To end a session on TeraBox&apos;s side too, log out of that session, or change the account&apos;s password, at TeraBox.
          </li>
        </ul>
      </LegalSection>

      <Contact />
    </>
  );
}

/** The note for a copy that is open to visitors, where each browser carries its own accounts. */
function Hosted() {
  return (
    <>
      <LegalHeader
        title="Privacy policy"
        lead="This site is a hosted copy of TeraFuse, an open source dashboard for TeraBox. It has no sign-up and no database. Your TeraBox sessions are kept in your own browser, encrypted, and this site's server uses them only to reach TeraBox for you."
      />

      <LegalSection title="What is kept in your browser">
        <ul>
          <li>
            <strong>Sessions.</strong> Your connected accounts and labels are packed together in cookies whose names start with{" "}
            <code>tf_a</code>. They are encrypted with a key that only this site&apos;s server has, scripts on the page cannot read them,
            and your browser sends them only to this site.
          </li>
          <li>
            <strong>Your theme.</strong> Light or dark, in your browser&apos;s local storage under the key <code>theme</code>.
          </li>
        </ul>
        <p>The <Link href="/cookies">cookie policy</Link> covers session lifetimes and sidebar preferences. TeraFuse uses no tracking or advertising cookies.</p>
      </LegalSection>

      <LegalSection title="What passes through this site's server">
        <p>
          Everything the dashboard does goes through the server: it reads your session from the cookie, adds it to the request, and passes
          the request on to <strong>TeraBox</strong>. That covers signing in, listing files, reading your quota, sharing, renaming, moving,
          copying and deleting. The files you upload, download or play also pass through the server on their way.
        </p>
        <p>
          TeraFuse writes none of this to the server&apos;s disk. It stores no sessions and no files, and it has no database.
        </p>
        <p>
          To show the progress of a download, the server keeps its file name, size and speed in memory, next to a one-way fingerprint of
          the account it came from, so that only browsers connected to that account see it. An entry goes when you clear it, at the latest
          about six hours after the download ends, or when the server restarts.
        </p>
        {PASSWORD_LOGIN && (
          <p>
            If you connect an account with its email and password, they pass through the server once, on their way to TeraBox, and are not
            stored. If you would rather not type a password here, use the QR code.
          </p>
        )}
        <p>
          Like any web server, the machine this site runs on may keep ordinary logs: IP address, time, and the address of each request,
          which can include the name of a folder or file. Those logs belong to whoever operates this site, not to the software.
        </p>
        <p>
          So you are trusting the operator of this site while you use it, as with any web app that signs in for you. If you would rather
          not, TeraFuse is <a href={REPO}>open source</a>: you can run your own copy.
        </p>
      </LegalSection>

      {DIRECT_LINKS && (
        <LegalSection title="Direct links">
          <p>
            A direct link you make carries, encrypted, a session for that account and the one file or folder it may show. Anyone who has
            the link can read that file or folder through this site until the link&apos;s time is up. The server keeps no list of links, so
            one cannot be cancelled early. Ending the session at TeraBox, by logging it out or changing the account&apos;s password, ends
            every link made with it.
          </p>
        </LegalSection>
      )}

      <LegalSection title="What goes to TeraBox">
        <p>
          The requests described above, each with the session of the account it is for, as TeraBox&apos;s own site and apps send them.
          TeraBox sees them coming from this site&apos;s server and handles them under its own privacy policy.
        </p>
        <p>
          The TeraFuse software has no analytics, no tracking, no advertising and no error reporting. The fonts are served with the site,
          not fetched from a third party.
        </p>
      </LegalSection>

      <LegalSection title="Removing your data">
        <ul>
          <li>Disconnect an account in the dashboard to remove its session from your browser.</li>
          <li>Clear this site&apos;s cookies to remove every session at once.</li>
          <li>
            To end a session on TeraBox&apos;s side too, log out of that session, or change the account&apos;s password, at TeraBox.
          </li>
        </ul>
      </LegalSection>

      <Contact />
    </>
  );
}
