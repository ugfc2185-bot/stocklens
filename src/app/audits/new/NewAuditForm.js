"use client";
import { useRouter } from "next/navigation";
import AuditForm, { AUDIT_DEFAULTS } from "@/components/AuditForm";
import { api } from "@/lib/client";

export default function NewAuditForm({ auditorName }) {
  const router = useRouter();
  return (
    <AuditForm
      initial={{ ...AUDIT_DEFAULTS, auditor_name: auditorName }}
      groups={["Borrower & bank", "Limit & margins", "Dates & borrower's stock statement", "Insurance"]}
      submitLabel="Create audit →"
      onSubmit={async (values) => {
        const { audit } = await api("/api/audits", { method: "POST", body: values });
        router.push(`/audits/${audit.id}`);
      }}
    />
  );
}
