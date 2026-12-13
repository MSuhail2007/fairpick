import { z } from "zod";

export const createRoomSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(100),
  pointBudget: z.number().int().min(10).max(1000).optional().default(100),
  maxVetoes: z.number().int().min(0).max(1).optional().default(1),
  options: z
    .array(z.string().trim().min(1, "Option cannot be empty").max(80))
    .min(2, "Provide at least 2 options")
    .max(10, "Maximum 10 options allowed")
    .refine(
      (opts) => {
        const normalized = opts.map((o) => o.toLowerCase());
        return new Set(normalized).size === normalized.length;
      },
      { message: "All option labels must be unique" }
    )
});

export const submitBallotSchema = z.object({
  participantName: z
    .string()
    .trim()
    .min(1, "Display name is required")
    .max(40, "Display name is too long"),
  voterToken: z
    .string()
    .trim()
    .min(8, "Invalid voter session token")
    .max(128),
  allocations: z
    .array(
      z.object({
        optionId: z.string().min(1),
        points: z.number().int("Points must be whole numbers").min(0)
      })
    )
    .min(1, "Allocations are required"),
  vetoedOptionId: z.string().min(1).nullable().optional().default(null)
});
