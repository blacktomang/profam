import { z } from "zod";

export const householdIdInput = z.uuid();
export const personName = z
  .string()
  .trim()
  .min(1, "Enter a name.")
  .max(80, "Use at most 80 characters.");
export const newHousehold = z.object({
  name: personName,
  ownerName: personName,
});
