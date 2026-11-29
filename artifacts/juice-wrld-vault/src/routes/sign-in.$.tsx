import { createFileRoute } from "@tanstack/react-router";
import { AuthPanel } from "@/components/auth/auth-panel";

export const Route = createFileRoute("/sign-in/$")({
  component: SignInCallbackPage,
});

function SignInCallbackPage() {
  return <AuthPanel mode="sign-in" />;
}
