import { BrowserRouter, Routes, Route, Link } from "react-router-dom";
import HomePage from "./pages/HomePage";
import CreateRoomPage from "./pages/CreateRoomPage";
import RoomPage from "./pages/RoomPage";

export default function App() {
  return (
    <BrowserRouter>
      <div className="app-shell">
        <header className="topbar">
          <div className="brand-group">
            <Link to="/" className="brand">
              <span className="brand-mark">FP</span>
              Fair<span>Pick</span>
            </Link>
            <span className="brand-tag">Zero-Resentment Consensus</span>
          </div>
          <Link to="/create" className="btn btn-secondary btn-sm">
            + New Room
          </Link>
        </header>

        <main>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/create" element={<CreateRoomPage />} />
            <Route path="/room/:code" element={<RoomPage />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
