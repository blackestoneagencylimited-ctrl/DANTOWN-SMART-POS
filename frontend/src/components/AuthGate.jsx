import { useEffect, useState } from "react";
import { LockKeyhole } from "lucide-react";
import { AuthContext } from "../context/AuthContext";
import { supabase } from "../lib/supabase";
import "./AuthGate.css";

const REMEMBERED_EMAIL_KEY = "dantown-login-email";

function SignIn() {
  const [email, setEmail] = useState(
    () => window.localStorage.getItem(REMEMBERED_EMAIL_KEY) || ""
  );
  const [editingEmail, setEditingEmail] = useState(false);
  const [rememberEmail, setRememberEmail] = useState(true);
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");

    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInError) {
        throw signInError;
      }
      if (rememberEmail) {
        window.localStorage.setItem(REMEMBERED_EMAIL_KEY, email.trim());
      } else {
        window.localStorage.removeItem(REMEMBERED_EMAIL_KEY);
      }
    } catch (signInError) {
      setError(signInError.message || "Unable to sign in. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-title">
        <div className="auth-brand-mark" aria-hidden="true">D</div>
        <p className="auth-eyebrow">DANTOWN ELECTRICAL KITALE</p>
        <h1 id="auth-title">Sign in to your workspace</h1>
        <p className="auth-description">
          Use your staff account to access business operations.
        </p>

        <form className="auth-form" onSubmit={submit}>
          {email && !editingEmail ? (
            <div className="auth-remembered-account">
              <span>Signing in with the email saved on this device</span>
              <button
                className="auth-change-account"
                onClick={() => {
                  setEmail("");
                  setEditingEmail(true);
                  setError("");
                }}
                type="button"
              >
                Use a different email
              </button>
            </div>
          ) : (
            <>
              <label htmlFor="auth-email">Email address</label>
              <input
                autoComplete="username"
                id="auth-email"
                name="email"
                onChange={(event) => setEmail(event.target.value)}
                required
                type="email"
                value={email}
              />
              <label className="auth-remember-email">
                <input
                  checked={rememberEmail}
                  onChange={(event) => setRememberEmail(event.target.checked)}
                  type="checkbox"
                />
                Remember this email on this device
              </label>
            </>
          )}

          <label htmlFor="auth-password">Password</label>
          <input
            autoComplete="current-password"
            id="auth-password"
            name="password"
            onChange={(event) => setPassword(event.target.value)}
            required
            type="password"
            value={password}
          />

          {error && <p className="auth-error" role="alert">{error}</p>}

          <button className="auth-submit" disabled={submitting} type="submit">
            {submitting ? "Signing in…" : "Sign in"}
          </button>
        </form>

        <p className="auth-provisioning-note">
          <LockKeyhole size={15} />
          <span>Accounts are provisioned by your system administrator.</span>
        </p>
      </section>
    </main>
  );
}

export default function AuthGate({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setLoading(false);
      setAuthError("");
    });

    return () => subscription.unsubscribe();
  }, []);

  const signOut = async () => {
    setAuthError("");
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        setAuthError(error.message);
      }
    } catch (error) {
      setAuthError(error.message || "Unable to sign out. Please try again.");
    }
  };

  if (loading) {
    return <main className="auth-loading" role="status">Checking your secure session…</main>;
  }

  if (!session) {
    return <SignIn />;
  }

  return (
    <AuthContext.Provider value={{ session, signOut, authError }}>
      {children}
    </AuthContext.Provider>
  );
}
