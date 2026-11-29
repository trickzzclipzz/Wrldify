import { useEffect, useState } from "react";
import { User, LogOut, X } from "lucide-react";

interface WrldifyUser {
  username: string;
  email: string;
  passwordHash: string;
  createdAt: string;
}

const ACCOUNTS_KEY = "wrldify:accounts:v1";
const SESSION_KEY = "wrldify:session:v1";

async function hashPassword(pw: string): Promise<string> {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(pw));
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  return btoa(pw);
}

function loadAccounts(): WrldifyUser[] {
  try {
    return JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || "[]");
  } catch {
    return [];
  }
}

function saveAccounts(list: WrldifyUser[]) {
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(list));
}

export function WrldifyAccountButton() {
  const [currentUser, setCurrentUser] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"login" | "signup">("signup");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setCurrentUser(localStorage.getItem(SESSION_KEY));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const cleanUser = username.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanUser || password.length < 4) {
      setError("Enter a username and a password (at least 4 characters).");
      return;
    }

    const accounts = loadAccounts();
    const pwHash = await hashPassword(password);

    if (mode === "signup") {
      if (accounts.some((a) => a.username.toLowerCase() === cleanUser.toLowerCase())) {
        setError("That username is already taken.");
        return;
      }
      const next: WrldifyUser = {
        username: cleanUser,
        email: cleanEmail,
        passwordHash: pwHash,
        createdAt: new Date().toISOString(),
      };
      saveAccounts([...accounts, next]);
      localStorage.setItem(SESSION_KEY, cleanUser); window.dispatchEvent(new Event("storage"));
      setCurrentUser(cleanUser);
      setOpen(false);
      setPassword("");
    } else {
      const match = accounts.find(
        (a) =>
          (a.username.toLowerCase() === cleanUser.toLowerCase() ||
            (cleanEmail && a.email === cleanEmail)) &&
          a.passwordHash === pwHash,
      );
      if (!match) {
        setError("Invalid username or password.");
        return;
      }
      localStorage.setItem(SESSION_KEY, match.username); window.dispatchEvent(new Event("storage"));
      setCurrentUser(match.username);
      setOpen(false);
      setPassword("");
    }
  };

  const handleLogout = () => {
    localStorage.removeItem(SESSION_KEY); window.dispatchEvent(new Event("storage"));
    setCurrentUser(null);
  };

  return (
    <>
      {currentUser ? (
        <div className="inline-flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-white">
            <User className="size-3.5 text-primary" />
            {currentUser}
          </span>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Sign out"
            className="grid size-8 place-items-center rounded-full bg-white/10 text-subdued hover:text-white"
          >
            <LogOut className="size-3.5" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            setError("");
            setOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-xs font-bold text-black transition hover:scale-105"
        >
          <User className="size-3.5" />
          Sign in
        </button>
      )}

      {open && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-sm rounded-2xl bg-zinc-900 p-6 ring-1 ring-white/15">
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close"
              className="absolute right-4 top-4 text-subdued hover:text-white"
            >
              <X className="size-5" />
            </button>

            <h2 className="font-display text-xl font-black text-white">
              {mode === "signup" ? "Create Wrldify account" : "Sign in to Wrldify"}
            </h2>
            <p className="mt-1 text-xs text-subdued">
              {mode === "signup"
                ? "Save your profile on this device."
                : "Welcome back to the vault."}
            </p>

            <form onSubmit={handleSubmit} className="mt-4 space-y-3">
              <input
                type="text"
                required
                placeholder="Username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="h-10 w-full rounded-lg bg-zinc-800 px-3 text-sm text-white outline-none ring-primary focus:ring-2"
              />
              {mode === "signup" && (
                <input
                  type="email"
                  placeholder="Email (optional)"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-10 w-full rounded-lg bg-zinc-800 px-3 text-sm text-white outline-none ring-primary focus:ring-2"
                />
              )}
              <input
                type="password"
                required
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-10 w-full rounded-lg bg-zinc-800 px-3 text-sm text-white outline-none ring-primary focus:ring-2"
              />
              {error && <p className="text-xs font-medium text-red-400">{error}</p>}
              <button
                type="submit"
                className="h-10 w-full rounded-full bg-primary text-sm font-bold text-white hover:opacity-90"
              >
                {mode === "signup" ? "Create account" : "Sign in"}
              </button>
            </form>

            <button
              type="button"
              onClick={() => {
                setError("");
                setMode(mode === "signup" ? "login" : "signup");
              }}
              className="mt-4 w-full text-center text-xs text-subdued hover:text-white"
            >
              {mode === "signup"
                ? "Already have an account? Sign in"
                : "Need an account? Sign up"}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
