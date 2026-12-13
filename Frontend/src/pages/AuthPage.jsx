import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";

export default function AuthPage({ mode, onSignedIn }) {
  const signUp = mode === "register";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      onSignedIn(await (signUp ? api.register : api.login)(email, password));
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <div className="container page">
      <form className="card auth-card" onSubmit={submit}>
        <h1>{signUp ? "Sign up" : "Log in"}</h1>
        {error && <p className="error-banner" role="alert">{error}</p>}
        <label className="field">
          Email
          <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="field">
          Password
          <input
            type="password"
            autoComplete={signUp ? "new-password" : "current-password"}
            required
            minLength={signUp ? 8 : undefined}
            maxLength={signUp ? 72 : 128}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {signUp && <small>At least 8 characters.</small>}
        </label>
        {signUp && <p className="muted">See how your details are handled on the <Link to="/privacy">privacy page</Link>.</p>}
        <button className="btn" disabled={busy}>{busy ? "Please wait..." : signUp ? "Create account" : "Log in"}</button>
        <p className="muted">
          {signUp ? <>Have an account? <Link to="/login">Log in</Link></> : <>No account? <Link to="/register">Sign up</Link></>}
        </p>
      </form>
    </div>
  );
}
