import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import TopBar from "@/components/TopBar";
import Workspace from "@/components/Workspace";

export const metadata = { title: "Audit — StockLens" };

export default async function AuditPage({ params }) {
  const user = await getUser();
  if (!user) redirect("/login");
  const { id } = await params;
  return (
    <>
      <TopBar user={user} />
      <main className="container">
        <Workspace id={id} />
      </main>
    </>
  );
}
