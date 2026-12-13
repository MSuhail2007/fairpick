import { Router } from "express";
import {
  createRoom,
  getRoom,
  submitBallot,
  lockRoom,
  getResults
} from "../controllers/roomController.js";
import { validateBody } from "../middleware/validate.js";
import { createRoomSchema, submitBallotSchema } from "../validators/schemas.js";

const router = Router();

router.post("/", validateBody(createRoomSchema), createRoom);
router.get("/:code", getRoom);
router.post("/:code/ballots", validateBody(submitBallotSchema), submitBallot);
router.post("/:code/lock", lockRoom);
router.get("/:code/results", getResults);

export default router;
