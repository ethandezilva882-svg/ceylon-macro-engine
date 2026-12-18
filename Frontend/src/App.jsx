import { useState } from "react";
import { BrowserRouter, Routes, Route, NavLink, Link, Navigate } from "react-router-dom";
import AuthPage from "./pages/AuthPage";
import { getSession, saveSession, clearSession } from "./session";
import Dashboard from "./pages/Dashboard";
import Placeholder from "./pages/Placeholder";
import Macro from "./pages/Macro";
import Events from "./pages/Events";
import Privacy from "./pages/Privacy";
import Correlation from "./pages/Correlation";
import DataFreshness from "./components/DataFreshness";

export default function App() {
  const [session, setSession] = useState(getSession);
  const signIn = (result) => {
    saveSession(result);
    setSession(getSession());
  };
  const signOut = () => {
    clearSession();
    setSession(null);
  };
  const authPage = (mode) =>
    session ? <Navigate to="/" replace /> : <AuthPage key={mode} mode={mode} onSignedIn={signIn} />;

  return (
    <BrowserRouter>
      <header className="site-header">
        <div className="container">
          <Link to="/" className="brand">Ceylon Cost of Living</Link>
          <nav className="nav" aria-label="Main">
            <NavLink to="/" end>Dashboard</NavLink>
            <NavLink to="/macro">Macro</NavLink>
            <NavLink to="/correlation">Correlation</NavLink>
            <NavLink to="/events">Events</NavLink>
            {session ? (
              <button type="button" onClick={signOut} title={session.email}>Log out</button>
            ) : (
              <>
                <NavLink to="/login">Log in</NavLink>
                <NavLink to="/register">Sign up</NavLink>
              </>
            )}
          </nav>
        </div>
      </header>

      <main>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/macro" element={<Macro />} />
          <Route path="/correlation" element={<Correlation />} />
          <Route path="/events" element={<Events />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/basket" element={<Placeholder title="Basket Builder" />} />
          <Route path="/login" element={authPage("login")} />
          <Route path="/register" element={authPage("register")} />
        </Routes>
      </main>

      <DataFreshness />

      <footer className="site-footer">
        <div className="container">
          <span>
            Data source:{" "}
            <a href="https://www.cbsl.gov.lk" target="_blank" rel="noopener noreferrer">
              Central Bank of Sri Lanka (CBSL)
            </a>
          </span>
          <a href="https://github.com/ethandezilva882-svg/ceylon-macro-engine">GitHub</a>
          <Link to="/privacy">Privacy</Link>
          <span>Unofficial student project, not affiliated with CBSL. For educational purposes only, not financial advice.</span>
        </div>
      </footer>
    </BrowserRouter>
  );
}
