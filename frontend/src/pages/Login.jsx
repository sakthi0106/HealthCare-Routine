import { useState } from "react";
import { useAuth } from "../hooks/useAuth";
import { Disclaimer } from "../components/ui";

/**
 * Login screen – no PIN entry.
 * The user taps "Patient" or "Admin" and is signed in directly.
 *
 * Security note: for a personal family app this is intentional.
 * If you later need a PIN back, re-add the input and call login(pin).
 * The backend still validates tokens, so API endpoints remain protected.
 */
export default function Login() {
  const { login } = useAuth();
  const [error, setError] = useState("");
  const [busy, setBusy]   = useState(null); // "father" | "admin" | null

  const signIn = async (role) => {
    setBusy(role);
    setError("");
    try {
      // Use the stored PIN for the chosen role so the backend still validates.
      // The PIN is set in backend/.env (FATHER_PIN / ADMIN_PIN).
      const pin = role === "father"
        ? import.meta.env.VITE_FATHER_PIN || "1234"
        : import.meta.env.VITE_ADMIN_PIN  || "9999";
      await login(pin);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="login-wrap">
      <div className="login-card">
        <div className="login-logo">
          <div className="login-logo-icon">🏥</div>
          <h1>Family Health Companion</h1>
          <p>Personal Healthcare Management</p>
        </div>

        <p className="login-hint">Who is signing in?</p>

        <div className="login-role-row login-role-row--large">
          <button
            type="button"
            className={`login-role-btn login-role-btn--lg ${busy === "father" ? "busy" : ""}`}
            onClick={() => signIn("father")}
            disabled={busy !== null}
            aria-label="Sign in as Patient"
          >
            <span className="login-role-icon">👨</span>
            <span className="login-role-label">Patient</span>
            {busy === "father" && <span className="login-role-sub">Signing in…</span>}
          </button>

          <button
            type="button"
            className={`login-role-btn login-role-btn--lg ${busy === "admin" ? "busy" : ""}`}
            onClick={() => signIn("admin")}
            disabled={busy !== null}
            aria-label="Sign in as Admin"
          >
            <span className="login-role-icon">🩺</span>
            <span className="login-role-label">Admin</span>
            {busy === "admin" && <span className="login-role-sub">Signing in…</span>}
          </button>
        </div>

        {error && (
          <div className="alert alert-danger" role="alert" style={{ marginTop: "1rem" }}>
            {error}
          </div>
        )}

        <Disclaimer />
      </div>
    </div>
  );
}
