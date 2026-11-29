import Link from "next/link";
import LegalPage from "@/components/legal/LegalPage";
import { SITE } from "@/lib/site";

export const metadata = { title: "Terms of Use — StockLens" };

export default function Terms() {
  const { product: P, operator: O, contactEmail: E } = SITE;
  return (
    <LegalPage
      title="Terms of Use"
      intro={`These terms govern your use of ${P}, a web application operated by ${O} ("we", "us"). By creating an account or using ${P}, you agree to them. If you use ${P} for a firm, you confirm you are allowed to accept these terms for that firm.`}>
      <h2>1. What StockLens is</h2>
      <p>{P} helps auditors carry out bank stock audits: recording stock, book debts and creditors, capturing photographs, computing drawing power, flagging exceptions and preparing reports and spreadsheets.</p>
      <p><strong>{P} is a tool, not an auditor.</strong> All calculations, exceptions and report wording are aids to your work. You remain fully responsible for your professional judgement, for checking every figure, for following the bank&apos;s sanction terms and latest report format, and for everything you sign or submit. Bank report formats in {P} follow common practice and may differ from a particular bank&apos;s current format.</p>

      <h2>2. Early access</h2>
      <p>{P} is currently offered free of charge as an early-access service for testing. It may contain errors, change without notice, or be unavailable at times. We recommend using sample data while testing. We will give at least 30 days&apos; notice by email or in the app before introducing any charges, and you can stop using {P} at any time.</p>

      <h2>3. Accounts and your team</h2>
      <ul>
        <li>Give accurate details and keep your password secret. You are responsible for activity under your account.</li>
        <li>The person who creates a firm becomes its partner. Partners control who joins the firm, their roles and their access, and are responsible for removing access when someone leaves.</li>
        <li>Tell us promptly at <a href={`mailto:${E}`}>{E}</a> if you believe your account has been misused.</li>
      </ul>

      <h2>4. Your data</h2>
      <ul>
        <li>You and your firm own the data you enter. We use it only to provide {P} to you, as described in our <Link href="/privacy">Privacy Policy</Link>.</li>
        <li>You confirm you have the right to enter the borrower and other information you upload, and that you will handle it in line with your professional confidentiality duties, your engagement with the bank, and applicable law, including the Digital Personal Data Protection Act, 2023.</li>
        <li>Partners can download a full copy of their firm&apos;s data at any time from the Team page.</li>
      </ul>

      <h2>5. Acceptable use</h2>
      <p>Do not use {P} to break the law, to upload data you have no right to use, to try to access other firms&apos; data, to probe or disrupt the service, or to resell it without our written agreement.</p>

      <h2>6. Availability and backups</h2>
      <p>We take daily backups and use reputable hosting providers, but we do not guarantee uninterrupted service or that data can never be lost. Keep your own copies of anything important, such as finalised reports and exported data.</p>

      <h2>7. Limitation of liability</h2>
      <p>{P} is provided &quot;as is&quot; and &quot;as available&quot; without warranties of any kind. To the extent permitted by law, we are not liable for indirect or consequential losses, or for losses arising from reliance on figures or reports without your own verification. Where liability cannot be excluded, our total liability is limited to the amount you paid us for {P} in the 12 months before the claim (which is nil during free early access).</p>

      <h2>8. Ending your use</h2>
      <p>You may stop using {P} at any time and ask us to delete your account and your firm&apos;s data by writing to <a href={`mailto:${E}`}>{E}</a>. We may suspend accounts that break these terms or put other users at risk.</p>

      <h2>9. Changes and law</h2>
      <p>We may update these terms; if a change is significant we will tell you in the app or by email before it takes effect. These terms are governed by the laws of India, and the courts of India have jurisdiction.</p>
    </LegalPage>
  );
}
