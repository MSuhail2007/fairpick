import { useState } from "react";
import { useNavigate } from "react-router-dom";

export default function HomePage() {
  const [roomCode, setRoomCode] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();

  function handleJoin(e) {
    e.preventDefault();
    const cleaned = roomCode.trim().toUpperCase();
    if (cleaned.length < 4) {
      setError("Enter a valid 6-character room code.");
      return;
    }
    navigate(`/room/${cleaned}`);
  }

  return (
    <div>
      <div className="card hero-card">
        <span className="eyebrow">Blind Group Decision Engine</span>
        <h1>Group decisions without buyer’s remorse.</h1>
        <p className="muted" style={{ maxWidth: 620 }}>
          Replace noisy group-chat polls. Every voter allocates a fixed budget
          of <strong>Passion Points</strong> to signal preference intensity,
          plus <strong>1 Hard Veto</strong> to eliminate dealbreakers before
          results are revealed.
        </p>

        <div className="row" style={{ marginTop: 22 }}>
          <button
            className="btn btn-primary"
            onClick={() => navigate("/create")}
          >
            Create Decision Room
          </button>
        </div>

        <div className="steps-grid">
          <div className="step-item">
            <div className="step-num">01 · BLIND BUDGET</div>
            <div className="step-title">Weight Your Preferences</div>
            <div className="step-desc">
              Split 100 passion points across options while ballots stay hidden.
            </div>
          </div>
          <div className="step-item">
            <div className="step-num">02 · DEALBREAKER SHIELD</div>
            <div className="step-title">1 Hard Veto</div>
            <div className="step-desc">
              Block a non-negotiable option so a slight majority cannot force it.
            </div>
          </div>
          <div className="step-item">
            <div className="step-num">03 · FAIR REVEAL</div>
            <div className="step-title">Variance-Penalized Score</div>
            <div className="step-desc">
              Rewards broad consensus and penalizes polarizing split-room picks.
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="space-between" style={{ marginBottom: 12 }}>
          <div>
            <h2 style={{ marginBottom: 4 }}>Join an existing room</h2>
            <p className="muted" style={{ margin: 0, fontSize: "0.88rem" }}>
              Have a 6-character room code from your host? Enter it below.
            </p>
          </div>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleJoin} className="row">
          <input
            type="text"
            className="code-input"
            placeholder="K7M9P2"
            value={roomCode}
            onChange={(e) => {
              setRoomCode(e.target.value.toUpperCase());
              setError("");
            }}
            maxLength={8}
          />
          <button type="submit" className="btn btn-secondary">
            Join Room
          </button>
        </form>
      </div>
    </div>
  );
}
