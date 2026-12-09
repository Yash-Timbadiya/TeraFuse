import type { Metadata } from "next";
import Link from "next/link";
import { LegalHeader, LegalSection } from "../../_landing/legal";
import { REPO } from "../../_landing/site";

export const metadata: Metadata = {
  title: "Terms of use",
  description: "The terms for using TeraFuse: free, open source software you run yourself, provided as is, and not affiliated with TeraBox.",
  alternates: { canonical: "/terms" },
};

export default function Terms() {
  return (
    <>
      <LegalHeader
        title="Terms of use"
        lead="TeraFuse is free software that you download and run on your own computer. These terms say what that means for you. By using TeraFuse you agree to them."
      />

      <LegalSection title="What TeraFuse is">
        <p>
          TeraFuse is an open source dashboard that shows several TeraBox accounts as one drive and downloads their files. The code is
          published under the <a href={`${REPO}/blob/main/LICENSE`}>MIT licence</a>, which is the licence for the software itself. If these
          terms and the licence ever disagree about the code, the licence decides.
        </p>
        <p>There is no TeraFuse service and no TeraFuse account. Nobody runs it for you: it runs where you start it.</p>
      </LegalSection>

      <LegalSection title="Not affiliated with TeraBox">
        <p>
          TeraFuse is an independent project. It is <strong>not made, endorsed or supported by TeraBox</strong> or its owners. “TeraBox” is
          their name and is used here only to say what the software works with.
        </p>
        <p>
          TeraFuse talks to the same private endpoints that terabox.com and its apps use. TeraBox can change, limit or block them at any
          time, so any part of TeraFuse may stop working without notice.
        </p>
      </LegalSection>

      <LegalSection title="Your TeraBox accounts">
        <ul>
          <li>Connect only accounts that are yours, or that you have clear permission to use.</li>
          <li>
            Your use of TeraBox stays under TeraBox&apos;s own terms. Whether a tool like this is allowed under them is for you to check, and
            the risk is yours: TeraBox may limit or close an account.
          </li>
          <li>
            A session cookie is as powerful as a password. TeraFuse keeps it in <code>data/accounts.json</code> on your disk. Keeping that
            file safe is your job.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="Acceptable use">
        <ul>
          <li>Use TeraFuse only with files you have the right to keep, download and organise.</li>
          <li>Do not use it to break the law, to get into other people&apos;s accounts, or to overload TeraBox&apos;s servers.</li>
          <li>
            Run it on the computer you use. It has no login screen and is not built to be put on a public server; if you do that anyway, what
            follows is your responsibility.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="No warranty">
        <p>
          TeraFuse is provided <strong>as is</strong>, without a warranty of any kind, as the MIT licence says. It may contain mistakes.
          Deleting, moving and renaming act on your real files, and a deleted file may not come back. Keep your own copies of anything you
          cannot lose.
        </p>
      </LegalSection>

      <LegalSection title="Liability">
        <p>
          As far as the law allows, the authors and contributors are not liable for any loss or damage that comes from using TeraFuse or
          from not being able to use it. That includes lost files, a limited or closed TeraBox account, and a session that leaked from your
          computer.
        </p>
      </LegalSection>

      <LegalSection title="Speed figures">
        <p>
          The speeds on this site were measured by the author in December 2026, on free accounts and one home line. They describe that test.
          They are not a promise of what you will get.
        </p>
      </LegalSection>

      <LegalSection title="Changes and contact">
        <p>
          These terms may change as the project does. The date at the top shows the latest change, and the history is public in the
          repository. Questions and problems go to the <a href={`${REPO}/issues`}>issue tracker</a>. What happens to your data is in the{" "}
          <Link href="/privacy">privacy note</Link>.
        </p>
      </LegalSection>
    </>
  );
}
