import type { Metadata } from "next";
import { PasswordRecoveryForm } from "@/componentes/student-password-recovery-form";
import { recoveryMailConfig } from "@/lib/student-recovery-mail";

export const metadata: Metadata = { referrer: "no-referrer", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default function PortalPasswordRecoveryPage() {
  return <PasswordRecoveryForm enabled={Boolean(recoveryMailConfig())} />;
}
