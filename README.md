# FairPick — Zero-Resentment Group Decision Engine

**FairPick** replaces biased group-chat polls with a structured, blind consensus engine. Every participant receives a fixed budget of **Passion Points** to signal preference intensity across options, plus **1 Hard Veto** to block non-negotiable dealbreakers. Individual ballots stay hidden until the host locks the room and reveals the fairest compromise.

---

## 1. Project Overview

Traditional majority polls fail small groups in two common ways:
1. **Tyranny of the slight majority:** An option wins 3–2 even though the 2 minority voters have a severe dealbreaker (dietary restriction, budget limit, or hard constraint).
2. **Polarizing picks:** Two options share the same average score, yet one is loved by half the group and hated by the other half while the second option is acceptable to everyone.

FairPick addresses both problems by pairing **blind point-budget allocation** with **veto filtering** and a **variance-penalized consensus formula**, then comparing its winner side-by-side against what a standard majority poll would have picked.

---

## 2. Features & Functionality

* **Decision Room Creation:** Hosts configure a question, 2–10 unique options, and a custom passion point budget (with quick `50` / `100` / `200` pt presets) and receive a shareable 6-character room code (`ABCDEFGHJKLMNPQRSTUVWXYZ23456789`) plus a private `hostToken`.
* **Blind Ballot Submission:** Participants enter their display name and distribute points across options using custom budget-clamped sliders, **Distribute Evenly**, and **Reset Points** helpers.
* **Hard Veto Protection:** Each voter can place up to 1 Hard Veto on a dealbreaker option (automatically locking that option's allocation to `0` points).
* **Anti-Manipulation & Duplicate Protection:** Ballots stay hidden until room lock, and a compound unique database index (`{ roomId, voterTokenHash }`) blocks duplicate submissions from the same session token.
* **Fairness Consensus Engine & Deadlock Recovery:**
  * Filters out any option with `vetoCount > 0`.
  * Ranks surviving options using:
    $$\text{FairScore}(o) = \text{Avg}(o) + 0.5 \times \text{Min}(o) - 0.25 \times \text{StdDev}(o)$$
  * Automatically activates **Total Deadlock Recovery** if every option is vetoed, ranking options by fewest vetoes first to surface the least-resented fallback.
* **Majority Poll Comparison:** Displays whether a standard plurality vote would have chosen a vetoed or polarizing option instead.

---

## 3. Technologies Used

* **Frontend:** React 19, React Router, Vite, Vanilla CSS (custom dark decision-studio theme with tabular numerals and dynamic range sliders)
* **Backend:** Node.js, Express.js, Zod (request validation), Helmet, CORS, `express-rate-limit`
* **Database:** MongoDB Atlas, Mongoose ODM
* **Testing:** Vitest, Supertest
* **AI Development Tool:** Code0 VS Code Extension (`frigga.code0`)

---

## 4. Application Architecture

FairPick follows a layered REST architecture separating HTTP transport, validation, business logic, and persistence:

```text
fairpick/
├── client/                     # React + Vite SPA (Port 5173)
│   └── src/
│       ├── api/client.js       # Centralized fetch wrapper & error parser
│       ├── components/         # ResultsView (winner metrics, rankings, veto & poll comparison)
│       └── pages/              # HomePage, CreateRoomPage, RoomPage
├── server/                     # Express REST API (Port 5001)
│   ├── src/
│   │   ├── config/db.js        # Mongoose Atlas connection helper
│   │   ├── models/             # Room & Ballot schemas + compound unique index
│   │   ├── validators/         # Zod request schemas (createRoom, submitBallot)
│   │   ├── middleware/         # validateBody, centralized errorHandler, 404 handler
│   │   ├── services/           # Pure consensusEngine.js (zero framework dependencies)
│   │   ├── controllers/        # roomController.js (atomic lock & ballot rules)
│   │   ├── routes/             # /api/rooms REST endpoints
│   │   ├── app.js              # Express app setup & rate limiting
│   │   └── server.js           # HTTP server startup & graceful shutdown
│   └── tests/
│       ├── consensusEngine.test.js  # Unit tests (veto override, spread penalty, deadlock)
│       └── roomApi.test.js          # Supertest HTTP & validation integration tests
└── docs/screenshots/           # Application UI screenshots
```

### API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service health check |
| `POST` | `/api/rooms` | Create a decision room and return `roomCode` + `hostToken` |
| `GET` | `/api/rooms/:code` | Fetch room metadata, options, and participant list (ballots remain hidden) |
| `POST` | `/api/rooms/:code/ballots` | Submit a validated blind ballot (`voterTokenHash` deduplicated) |
| `POST` | `/api/rooms/:code/lock` | Verify `x-host-token`, atomically lock room, and compute consensus snapshot |
| `GET` | `/api/rooms/:code/results` | Fetch final consensus breakdown once room status is `resolved` |

---

## 5. Setup & Installation Instructions

### Prerequisites
* Node.js v18+ and npm
* A MongoDB Atlas cluster (or local MongoDB instance)

### 1. Clone the Repository
```bash
git clone [https://github.com/MSuhail2007/fairpick.git](https://github.com/MSuhail2007/fairpick.git)
cd fairpick
```

### 2. Configure & Install the Backend (`server/`)
```bash
cd server
npm install
cp .env.example .env
```
Edit `server/.env` with your MongoDB connection string:
```env
PORT=5001
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-host>.mongodb.net/fairpick?retryWrites=true&w=majority
CLIENT_ORIGIN=http://localhost:5173
```

### 3. Install the Frontend (`client/`)
```bash
cd ../client
npm install
```

---

## 6. Running the Application & Tests

### Start Backend & Frontend (Two Terminals)
**Terminal 1 — Express API (`http://localhost:5001`):**
```bash
cd server
npm run dev
```

**Terminal 2 — React Client (`http://localhost:5173`):**
```bash
cd client
npm run dev
```
Open **`http://localhost:5173`** in your browser. Use the **Simulate Another Participant (Demo Mode)** button after submitting a ballot to test multi-voter rooms from a single browser window.

### Run Automated Tests
```bash
cd server
npm test
```
Runs all **7 tests** across `tests/consensusEngine.test.js` (consensus math, veto elimination, deadlock recovery) and `tests/roomApi.test.js` (HTTP status codes, Zod payload validation, host token enforcement).

---

## 7. Screenshots

### Home Dashboard & Room Entry
![Home Dashboard](docs/screenshots/dashboard.png)

### Create Decision Room
![Create Decision Room](docs/screenshots/create-room.png)

### Blind Voting with Passion Point Budget & Hard Veto
![Blind Voting](docs/screenshots/blind-voting.png)

### Zero-Resentment Winner & Majority Poll Comparison
![Results Breakdown](docs/screenshots/results.png)

---

## 8. AI Development Experience (Code0)

Using the **Code0 VS Code Extension (`frigga.code0`)** inside the workspace accelerated security auditing, test scaffolding, and UI edge-case refinement. Because Code0 indexed the repository structure across `client/` and `server/`, it could trace cross-file contracts (such as Zod schemas, Mongoose indexes, and React state hooks) without manual context pasting.

Treating Code0's outputs as drafts requiring independent verification proved essential: in two separate tasks, manual `curl` and browser testing caught subtle logic bugs in generated changes (an out-of-order zero-ballot check during atomic locking, and an even-split helper that divided current slider points `0` instead of `room.config.pointBudget`). Catching and resolving those issues through direct verification kept the final codebase reliable.

---

## 9. Specific Tasks Assisted by Code0

### Activity 1: Security & Concurrency Audit of `lockRoom` (`server/src/controllers/roomController.js`)
* **How Code0 helped:** Audited `submitBallot` and `lockRoom` for lowercase room-code normalization, partial ballot arrays, and host-token checks, then refactored `lockRoom` to use an atomic `Room.findOneAndUpdate({ roomCode: code, status: "open" }, ...)` transition so two concurrent lock requests cannot double-compute results.
* **What I independently verified:** Reviewed the diff and noticed the initial edit placed the zero-ballot check *after* `findOneAndUpdate`, which could strand an empty room in `resolved` status with `resultSnapshot: null`. Prompted Code0 to move the `Ballot.find` zero-ballot guard before `findOneAndUpdate`, then verified with `curl` that locking a newly created 0-ballot room returns `HTTP 400` (`"Cannot lock a room with zero submitted ballots."`).
* **Final outcome:** `lockRoom` prevents concurrent double-locks via atomic MongoDB updates while safely rejecting 0-ballot lock attempts before mutating room state.

### Activity 2: HTTP & Validation Integration Test Suite (`server/tests/roomApi.test.js`)
* **How Code0 helped:** Scaffolded a Vitest + Supertest integration suite importing `app` from `../src/app.js` to test `/api/health`, `POST /api/rooms` Zod validation failures (`< 2` options and case-insensitive duplicate option labels), and `POST /api/rooms/ABC123/lock` rejecting missing `x-host-token` headers with HTTP `403`.
* **What I independently verified:** Ran `npm test` inside `server/` and confirmed all 7 tests (`3` unit tests in `consensusEngine.test.js` + `4` HTTP tests in `roomApi.test.js`) execute and pass in under 700ms without needing a live database connection.
* **Final outcome:** Automated regression coverage now verifies middleware, Zod validation, and auth guards on every test run.

### Activity 3: Even-Split Budget Helper & Slider Clamping Review (`client/src/pages/RoomPage.jsx`)
* **How Code0 helped:** Verified slider clamping bounds in `handlePointChange` and added `handleDistributeEvenly` and `handleResetPoints` controls beside the passion point budget counter.
* **What I independently verified:** Tested **Distribute Evenly** at `http://localhost:5173` on a 3-option room (`100` budget) and discovered nothing moved because Code0's first draft summed `pointsMap` (which starts at `0`) instead of dividing `budget`. Guided Code0 to divide `room.config.pointBudget` across non-vetoed options and re-verified in the browser: `34 / 33 / 33` pts with 0 vetoes, `50 / 50 / 0` pts with 1 Hard Veto active, and `0 / 0 / 0` pts after clicking **Reset Points**.
* **Final outcome:** Voters can split their full point budget evenly across eligible options in one click while keeping vetoed options locked at `0`.

### Activity 4: Graceful Shutdown & Malformed JSON Error Handling (`server/src/server.js`, `server/src/middleware/errorHandler.js`)
* **How Code0 helped:** Added `SIGINT` and `SIGTERM` signal handlers in `server.js` to close the HTTP server and call `mongoose.disconnect()` cleanly, and updated `errorHandler.js` to catch `entity.parse.failed` body-parser errors as HTTP `400` instead of `500`.
* **What I independently verified:** Sent malformed JSON (`curl -i -s -X POST http://localhost:5001/api/rooms -H "Content-Type: application/json" -d '{"broken":'`) and confirmed `HTTP/1.1 400 Bad Request` (`{"error":"Invalid JSON in request body"}`), then pressed `Ctrl + C` in the server terminal to confirm clean process termination.
* **Final outcome:** Invalid JSON payloads return accurate `400` client errors and the API shuts down without dangling database sockets.

---

## Known Limitations & Future Improvements

* **Browser-Scoped Voter Tokens:** Without user accounts, `voterToken` is stored in `localStorage`. Clearing browser storage or switching browsers allows a participant to submit another ballot; adding optional magic-link or OAuth room invites would enforce strict one-person-one-vote identity.
* **Polling vs. Real-Time WebSockets:** `RoomPage` currently polls `GET /api/rooms/:code` every 5 seconds while open; replacing polling with Socket.IO or Server-Sent Events (SSE) would push participant joins and room lock reveals instantaneously.