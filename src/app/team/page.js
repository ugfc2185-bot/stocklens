import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import TopBar from "@/components/TopBar";
import TeamManager from "@/components/TeamManager";

export const metadata = { title: "Team — StockLens" };

export default async function TeamPage() {
  const user = await getUser();
  if (!user) redirect("/login");
  return (
    <>
      <TopBar user={user} />
      <main className="container" style={{ maxWidth: 960 }}>
        <TeamManager />
      </main>
    </>
  );
}
