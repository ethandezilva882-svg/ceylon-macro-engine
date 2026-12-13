import { BrowserRouter, Routes, Route, NavLink, Link } from "react-router-dom";
import Dashboard from "./pages/Dashboard";
import Placeholder from "./pages/Placeholder";
import Macro from "./pages/Macro";
import Events from "./pages/Events";
import Privacy from "./pages/Privacy";
import Correlation from "./pages/Correlation";
import DataFreshness from "./components/DataFreshness";

export default function App() {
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
            <NavLink to="/login">Login</NavLink>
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
          <Route path="/login" element={<Placeholder title="Login" />} />
          <Route path="/register" element={<Placeholder title="Register" />} />
        </Routes>
      </main>

      <DataFreshness />

      <footer className="site-footer">
        <div className="container">
          <span>Data source: Central Bank of Sri Lanka (CBSL)</span>
          <a href="https://github.com/ethandezilva882-svg/ceylon-macro-engine">GitHub</a>
          <Link to="/privacy">Privacy</Link>
          <span>Unofficial student project, not affiliated with CBSL. For educational purposes only, not financial advice.</span>
        </div>
      </footer>
    </BrowserRouter>
  );
}
