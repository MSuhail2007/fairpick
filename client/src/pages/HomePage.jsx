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
      <div className="card">
        <h1>Group decisions without resentment.</h1>
        <p className="muted">
          Replace broken group-chat polls. Everyone gets a fixed budget of
          passion points plus one hard veto for dealbreakers. Votes stay hidden
          until the host reveals the fairest compromise.
        </p>
        <div className="row" style={{ marginTop: 20 }}>
          <button
            className="btn btn-primary"
            onClick={() => navigate("/create")}
          >
            Create Decision Room
          </button>
        </div>
      </div>

      <div className="card">
        <h2>Join an existing room</h2>
        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={handleJoin} className="row">
          <input
            type="text"
            placeholder="Enter 6-character code (e.g. K7M9P2)"
            value={roomCode}
            onChange={(e) => {
              setRoomCode(e.target.value.toUpperCase());
              setError("");
            }}
            maxLength={8}
          />
          <button type="submit" className="btn btn-secondary">
            Join
          </button>
        </form>
      </div>
    </div>
  );
}
