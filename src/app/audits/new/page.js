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
        <h1>New stock audit</h1>
        <p className="muted">Fill in what you have now — everything can be edited later.</p>
        <div className="card mt">
          <NewAuditForm auditorName={user.firm ? `${user.name}, ${user.firm}` : user.name} />
        </div>
      </main>
    </>
  );
}
