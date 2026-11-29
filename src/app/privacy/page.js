import LegalPage from "@/components/legal/LegalPage";
import { SITE } from "@/lib/site";

export const metadata = { title: "Privacy Policy — StockLens" };

export default function Privacy() {
  const { product: P, operator: O, contactEmail: E } = SITE;
  return (
    <LegalPage
      title="Privacy Policy"
      intro={`This policy explains what information ${P} (operated by ${O}) collects, why, where it is kept and the choices you have. We do not sell personal data and do not show advertising.`}>
      <h2>1. Information we collect</h2>
      <ul>
        <li><strong>Account information:</strong> your name, email address, firm name and role. Passwords are stored only as a secure one-way hash.</li>
        <li><strong>Audit information you enter:</strong> borrower and bank details, stock, book debts, creditors, insurance details, checklist answers, observations and photographs. When you add a photograph, its GPS location and time are recorded if your device allows it.</li>
        <li><strong>Technical information:</strong> one essential cookie that keeps you logged in, and standard server logs (such as IP address and request times) kept by our hosting provider for security and troubleshooting. We do not use advertising or tracking cookies.</li>
      </ul>

      <h2>2. How we use it</h2>
      <p>Only to run {P} for you: to log you in, store and compute your audits, generate reports, send service emails (such as password resets and team invites), keep the service secure, and fix problems you report.</p>

      <h2>3. Who is responsible for which data</h2>
      <p>For audit information about borrowers and other third parties, your firm decides what is collected and why, and is the data fiduciary under the Digital Personal Data Protection Act, 2023. We process that information on your firm&apos;s behalf and only on its instructions. For your own account information, we are responsible.</p>

      <h2>4. Where it is stored</h2>
      <p>{P} runs on Vercel (application hosting and backup storage) and Neon (PostgreSQL database), with servers currently in the United States. By using {P} you agree that data may be stored and processed there. Data is encrypted in transit (HTTPS).</p>

      <h2>5. Who can see it</h2>
      <ul>
        <li>Only members of your firm can see your firm&apos;s audits, and access is checked on our servers for every request.</li>
        <li>Our hosting providers process data only to provide their services to us.</li>
        <li>We will not share data with anyone else unless the law requires it.</li>
      </ul>

      <h2>6. How long we keep it</h2>
      <p>We keep your data while your account is active. Daily backups are kept for 14 days. If you ask us to delete your account or your firm&apos;s data, we will do so within 30 days, and it will disappear from backups as they expire.</p>

      <h2>7. Your rights</h2>
      <p>You can access and correct your information in the app, and partners can download all of their firm&apos;s data from the Team page. You can ask us to correct or delete data, withdraw consent, or raise a grievance by writing to <a href={`mailto:${E}`}>{E}</a>. We will respond as soon as possible.</p>

      <h2>8. Security</h2>
      <p>We use hashed passwords, secure session cookies, server-side permission checks for every request, single-use expiring links for password resets and invites, and daily backups. No system is perfectly secure, so please use a strong password and keep it private.</p>

      <h2>9. Children</h2>
      <p>{P} is a professional tool and is not intended for anyone under 18.</p>

      <h2>10. Changes</h2>
      <p>If we change this policy in a significant way, we will tell you in the app or by email before the change takes effect.</p>
    </LegalPage>
  );
}
