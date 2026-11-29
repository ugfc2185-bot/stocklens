import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import Landing from "@/components/landing/Landing";

export const metadata = {
  title: "StockLens — Bank stock audits, rebuilt",
  description: "Stock verification, drawing power and bank-format reports in one place, built for CA firms that do bank stock audits.",
};
export const dynamic = "force-dynamic";

export default async function Home() {
  const user = await getUser();
  if (user) redirect("/dashboard");
  return <Landing />;
}
