import { AppError } from "./errorHandler.js";

export function validateBody(schema) {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const details = parsed.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message
      }));
      return next(new AppError("Validation failed", 400, details));
    }
    req.body = parsed.data;
    next();
  };
}
