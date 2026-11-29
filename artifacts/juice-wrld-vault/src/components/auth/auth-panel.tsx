import { Link, useRouter } from "@tanstack/react-router";
import { SignIn, SignUp } from "@clerk/react";
import { ArrowLeft, Headphones, LockKeyhole } from "lucide-react";
import { VaultMark } from "@/components/layout/logo";

const base = import.meta.env.BASE_URL.endsWith("/")
  ? import.meta.env.BASE_URL
  : `${import.meta.env.BASE_URL}/`;
const signInPath = `${base}sign-in`;
const signUpPath = `${base}sign-up`;

const appearance = {
  layout: {
    logoImageUrl: `${base}wrldify-logo.jpg`,
    logoPlacement: "inside",
    socialButtonsPlacement: "top",
    socialButtonsVariant: "blockButton",
    showOptionalFields: true,
  },
  variables: {
    colorPrimary: "#b995ff",
    colorBackground: "#201e24",
    colorInputBackground: "#17161a",
    colorInputText: "#f7f2ff",
    colorText: "#f7f2ff",
    colorTextSecondary: "#aaa3b2",
    colorNeutral: "#f7f2ff",
    colorDanger: "#ff8e9a",
    borderRadius: "0.8rem",
    fontFamily: "Figtree, sans-serif",
    fontSize: "14px",
  },
  elements: {
    rootBox: "w-full",
    cardBox: "w-full shadow-none",
    card: "w-full border-0 bg-transparent p-0 shadow-none",
    headerTitle: "font-display text-2xl font-extrabold tracking-tight",
    headerSubtitle: "text-sm text-white/50",
    socialButtonsBlockButton: "border border-white/10 bg-white/[0.045] hover:bg-white/[0.08]",
    formButtonPrimary: "font-bold shadow-none hover:brightness-110",
    footerActionLink: "font-semibold text-[#c4a6ff] hover:text-white",
    dividerLine: "bg-white/10",
    dividerText: "text-white/35",
    formFieldLabel: "text-white/75",
    formFieldInput: "border-white/10 bg-black/20",
    identityPreview: "border-white/10 bg-white/[0.04]",
    alert: "border-[#f77c88]/30 bg-[#f77c88]/10 text-[#ffb0b8]",
  },
};

const localization = {
  signIn: {
    start: {
      title: "Back to the music",
      subtitle: "Sign in to pick up where you left off.",
      actionText: "New to Wrldify?",
      actionLink: "Create account",
    },
    password: { title: "Welcome back", subtitle: "Enter your password to continue." },
  },
  signUp: {
    start: {
      title: "Make it yours",
      subtitle: "Save your library and listening history.",
      actionText: "Already have an account?",
      actionLink: "Sign in",
    },
  },
};

export function AuthPanel({ mode }: { mode: "sign-in" | "sign-up" }) {
  const router = useRouter();
  const isSignIn = mode === "sign-in";
  const navigateClerk = (to: string) => {
    router.history.push(to);
    void router.load();
  };
  return (
    <div className="relative isolate flex min-h-[100dvh] items-center justify-center overflow-hidden px-4 py-8 sm:px-8">
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_70%_20%,rgba(132,88,191,.18),transparent_42%),linear-gradient(135deg,#111014_0%,#17151a_50%,#100f12_100%)]" />
      <div className="absolute inset-y-0 left-0 hidden w-[43%] overflow-hidden lg:block">
        <img src="/wrldify-logo.jpg" alt="" className="h-full w-full object-cover object-[52%_28%] opacity-[.26] grayscale-[.2]" />
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#151318]/75 to-[#151318]" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#151318] via-transparent to-[#151318]/30" />
      </div>
      <div className="mx-auto grid w-full max-w-5xl items-center gap-12 lg:grid-cols-[1fr_420px]">
        <div className="hidden max-w-lg px-6 lg:block">
          <Link to="/" className="inline-flex items-center gap-3 rounded-full border border-white/10 bg-black/20 px-3 py-2 text-sm font-semibold text-white/70 transition hover:text-white">
            <ArrowLeft className="size-4" aria-hidden /> Back to the vault
          </Link>
          <div className="mt-24 flex items-center gap-3">
            <VaultMark className="size-11 ring-2 ring-white/25" />
            <span className="font-display text-2xl font-black tracking-tight">Wrld<span className="text-primary">ify</span></span>
          </div>
          <p className="mt-8 max-w-md font-display text-5xl font-extrabold leading-[1.04] tracking-[-.045em]">
            Every era.<br />Still right here.
          </p>
          <p className="mt-5 max-w-sm text-sm leading-6 text-white/55">
            Keep the tracks you love close. Your private library and listening trail, ready on any device.
          </p>
          <div className="mt-10 flex items-center gap-3 text-xs font-medium text-white/45">
            <span className="grid size-8 place-items-center rounded-full border border-white/10 bg-white/[.04]"><Headphones className="size-4" aria-hidden /></span>
            Made for listeners who never left
          </div>
        </div>

        <section className="mx-auto w-full max-w-[440px] rounded-[28px] border border-white/[.09] bg-[#201e24]/90 px-5 py-6 shadow-[0_32px_110px_rgba(0,0,0,.45)] backdrop-blur-xl sm:px-9 sm:py-9">
          <div className="mb-6 flex items-center justify-between lg:hidden">
            <Link to="/" aria-label="Back to Wrldify home" className="grid size-10 place-items-center rounded-full border border-white/10 text-white/65 hover:bg-white/5 hover:text-white">
              <ArrowLeft className="size-4" aria-hidden />
            </Link>
            <span className="flex items-center gap-2 font-display text-lg font-extrabold"><VaultMark className="size-8" />Wrld<span className="-ml-2 text-primary">ify</span></span>
            <span className="grid size-10 place-items-center rounded-full bg-white/[.04] text-white/40"><LockKeyhole className="size-4" aria-hidden /></span>
          </div>
          {isSignIn ? (
            <SignIn
              path={signInPath}
              routing="path"
              signUpUrl={signUpPath}
              fallbackRedirectUrl={base}
              forceRedirectUrl={base}
                            appearance={appearance}
              localization={localization}
            />
          ) : (
            <SignUp
              path={signUpPath}
              routing="path"
              signInUrl={signInPath}
              fallbackRedirectUrl={base}
              forceRedirectUrl={base}
                            appearance={appearance}
              localization={localization}
            />
          )}
          <p className="mt-6 text-center text-[11px] leading-5 text-white/35">
            Your guest browsing and playback stay open to everyone.
          </p>
        </section>
      </div>
    </div>
  );
}
