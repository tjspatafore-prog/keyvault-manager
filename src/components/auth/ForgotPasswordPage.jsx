import { ArrowLeft, Mail } from "lucide-react";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { AuthLink } from "@/components/auth/parts";
import { safeReturnTo } from "@/lib/authReturnTo";

export function ForgotPasswordPage() {
  const returnTo = safeReturnTo();

  return (
    <AuthLayout icon={Mail} title="Password resets" subtitle="Self-hosted KeyVault accounts">
      <p className="text-center text-sm leading-relaxed text-muted-foreground">
        Email-based password recovery is not configured on this instance. Use Google sign-in if enabled, ask your
        workspace admin, or create a new account.
      </p>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        <AuthLink to="/login" returnTo={returnTo}>
          <ArrowLeft className="mr-1 inline h-3 w-3" aria-hidden="true" />
          Back to log in
        </AuthLink>
      </p>
    </AuthLayout>
  );
}
