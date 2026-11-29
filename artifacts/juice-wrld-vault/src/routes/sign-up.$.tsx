import { createFileRoute } from "@tanstack/react-router";
import { AuthPanel } from "@/components/auth/auth-panel";

export const Route = createFileRoute("/sign-up/$")({
  component: SignUpCallbackPage,
});

function SignUpCallbackPage() {
  return <AuthPanel mode="sign-up" />;
}
