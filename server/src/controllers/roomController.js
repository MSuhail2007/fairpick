import crypto from "crypto";
import { Room } from "../models/Room.js";
import { Ballot } from "../models/Ballot.js";
import { computeConsensus } from "../services/consensusEngine.js";
import { AppError, asyncHandler } from "../middleware/errorHandler.js";

const hashToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

function generateRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // Excludes ambiguous 0/O/1/I
  const bytes = crypto.randomBytes(6);
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

async function generateUniqueRoomCode() {
  for (let i = 0; i < 5; i++) {
    const code = generateRoomCode();
    const exists = await Room.exists({ roomCode: code });
    if (!exists) return code;
  }
  throw new AppError("Could not generate a unique room code. Please retry.", 500);
}

// POST /api/rooms
export const createRoom = asyncHandler(async (req, res) => {
  const { title, options, pointBudget, maxVetoes } = req.body;

  const roomCode = await generateUniqueRoomCode();
  const hostToken = crypto.randomBytes(24).toString("hex");
  const formattedOptions = options.map((label, idx) => ({
    optionId: `opt_${idx + 1}`,
    label
  }));

  const room = await Room.create({
    roomCode,
    title,
    hostTokenHash: hashToken(hostToken),
    config: { pointBudget, maxVetoes },
    options: formattedOptions,
    status: "open"
  });

  res.status(201).json({
    room: {
      roomCode: room.roomCode,
      title: room.title,
      config: room.config,
      options: room.options,
      status: room.status,
      ballotCount: 0,
      createdAt: room.createdAt
    },
    hostToken
  });
});

// GET /api/rooms/:code
export const getRoom = asyncHandler(async (req, res) => {
  const code = req.params.code.trim().toUpperCase();
  const room = await Room.findOne({ roomCode: code }).lean();

  if (!room) {
    throw new AppError("Decision room not found.", 404);
  }

  const ballots = await Ballot.find({ roomId: room._id })
    .select("participantName createdAt")
    .sort({ createdAt: 1 })
    .lean();

  res.json({
    room: {
      roomCode: room.roomCode,
      title: room.title,
      config: room.config,
      options: room.options,
      status: room.status,
      ballotCount: ballots.length,
      participants: ballots.map((b) => b.participantName),
      createdAt: room.createdAt
    }
  });
});

// POST /api/rooms/:code/ballots
export const submitBallot = asyncHandler(async (req, res) => {
  const code = req.params.code.trim().toUpperCase();
  const { participantName, voterToken, allocations, vetoedOptionId } = req.body;

  const room = await Room.findOne({ roomCode: code });
  if (!room) {
    throw new AppError("Decision room not found.", 404);
  }
  if (room.status !== "open") {
    throw new AppError("This decision room is already locked.", 409);
  }

  const validOptionIds = new Set(room.options.map((o) => o.optionId));
  const seenOptionIds = new Set();
  let totalPoints = 0;

  for (const item of allocations) {
    if (!validOptionIds.has(item.optionId)) {
      throw new AppError(`Invalid optionId: ${item.optionId}`, 400);
    }
    if (seenOptionIds.has(item.optionId)) {
      throw new AppError(`Duplicate allocation for option: ${item.optionId}`, 400);
    }
    seenOptionIds.add(item.optionId);
    totalPoints += item.points;
  }

  if (totalPoints === 0) {
    throw new AppError("Allocate at least 1 passion point before submitting.", 400);
  }
  if (totalPoints > room.config.pointBudget) {
    throw new AppError(
      `Total points (${totalPoints}) exceed room budget (${room.config.pointBudget}).`,
      400
    );
  }

  if (vetoedOptionId) {
    if (room.config.maxVetoes === 0) {
      throw new AppError("Vetoes are disabled for this room.", 400);
    }
    if (!validOptionIds.has(vetoedOptionId)) {
      throw new AppError(`Invalid vetoedOptionId: ${vetoedOptionId}`, 400);
    }
    const vetoedAlloc = allocations.find((a) => a.optionId === vetoedOptionId);
    if (vetoedAlloc && vetoedAlloc.points > 0) {
      throw new AppError("A vetoed option must have 0 passion points.", 400);
    }
  }

  await Ballot.create({
    roomId: room._id,
    participantName,
    voterTokenHash: hashToken(voterToken),
    allocations,
    vetoedOptionId: vetoedOptionId ?? null
  });

  const ballotCount = await Ballot.countDocuments({ roomId: room._id });

  res.status(201).json({
    message: "Ballot submitted successfully.",
    ballotCount
  });
});

// POST /api/rooms/:code/lock
export const lockRoom = asyncHandler(async (req, res) => {
  const code = req.params.code.trim().toUpperCase();
  const hostToken = req.header("x-host-token");

  if (!hostToken) {
    throw new AppError("Host authorization token is required.", 403);
  }

  // Look up room first (normalize code case-insensitively via trim+upper in findOne)
  const room = await Room.findOne({ roomCode: code }).select("+hostTokenHash");
  if (!room) {
    throw new AppError("Decision room not found.", 404);
  }

  // Validate host token before proceeding; this prevents an attacker from probing whether
  // a room code exists by observing 403 vs 404 responses when supplying an invalid token.
  if (hashToken(hostToken) !== room.hostTokenHash) {
    throw new AppError("Invalid host token. Only the room creator can lock this room.", 403);
  }

  // Ensure at least one ballot exists; otherwise nothing to lock.
  const ballots = await Ballot.find({ roomId: room._id }).lean();
  if (ballots.length === 0) {
    throw new AppError("Cannot lock a room with zero submitted ballots.", 400);
  }

  // Atomically lock the room: only the first concurrent request succeeds.
  // findOneAndUpdate with status:"open" as the filter means a second request finds no matching doc
  // and returns a 409 Conflict.
  const updated = await Room.findOneAndUpdate(
    { roomCode: code, status: "open" },
    { status: "resolved", resultSnapshot: null },
    { new: true, runValidators: true }
  );

  if (!updated) {
    throw new AppError("Room is already locked and resolved.", 409);
  }

  const results = computeConsensus(room.options, ballots);
  updated.resultSnapshot = results;

  res.json({
    roomCode: updated.roomCode,
    status: updated.status,
    results
  });
});

// GET /api/rooms/:code/results
export const getResults = asyncHandler(async (req, res) => {
  const code = req.params.code.trim().toUpperCase();
  const room = await Room.findOne({ roomCode: code }).lean();

  if (!room) {
    throw new AppError("Decision room not found.", 404);
  }
  if (room.status !== "resolved" || !room.resultSnapshot) {
    throw new AppError("Results stay hidden until the host locks the room.", 403);
  }

  res.json({
    roomCode: room.roomCode,
    title: room.title,
    config: room.config,
    status: room.status,
    results: room.resultSnapshot
  });
});
