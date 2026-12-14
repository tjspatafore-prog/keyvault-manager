import { Link } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";
import { AuthLayout } from "@/components/auth/AuthLayout";

export function MfaPage() {
  return (
    <AuthLayout icon={ShieldCheck} title="Session security" subtitle="Managed via HTTP-only cookies">
      <p className="text-center text-sm leading-relaxed text-muted-foreground">
        Your session is protected by signed HTTP-only cookies. Manage API keys, workspace backups, and redaction
        settings directly from your settings page.
      </p>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        <Link to="/settings" className="font-medium text-primary hover:underline">
          Go to settings
        </Link>
      </p>
    </AuthLayout>
  );
}
