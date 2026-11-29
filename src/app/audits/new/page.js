import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import TopBar from "@/components/TopBar";
import NewAuditForm from "./NewAuditForm";

export const metadata = { title: "New audit — StockLens" };

export default async function NewAudit() {
  const user = await getUser();
  if (!user) redirect("/login");
  return (
    <>
      <TopBar user={user} />
      <main className="container" style={{ maxWidth: 900 }}>
        <header className="page-head rise">
          <div>
            <div className="crumbs"><a href="/dashboard">Audits</a><span>/</span><span>New</span></div>
            <h1 className="display">A new <em>stock audit</em></h1>
            <div className="muted">Fill in what you have now. Everything can be edited later.</div>
          </div>
        </header>
        <div className="card rise" style={{ "--i": 1, padding: 30 }}>
          <NewAuditForm auditorName={user.firm ? `${user.name}, ${user.firm}` : user.name} />
        </div>
      </main>
    </>
  );
}
