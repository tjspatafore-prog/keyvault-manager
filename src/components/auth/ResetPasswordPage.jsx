import { ArrowLeft, Lock } from "lucide-react";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { AuthLink } from "@/components/auth/parts";
import { safeReturnTo } from "@/lib/authReturnTo";

export function ResetPasswordPage() {
  const returnTo = safeReturnTo();

  return (
    <AuthLayout icon={Lock} title="Password reset unavailable" subtitle="Self-hosted KeyVault accounts">
      <p className="text-center text-sm leading-relaxed text-muted-foreground">
        Email password reset links are disabled on this self-hosted instance. Sign in with your password or Google
        account instead.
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
