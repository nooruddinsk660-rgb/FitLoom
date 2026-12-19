import { z } from "zod";
export const LoginSchema = z.object({ email: z.string().trim().email("Enter a valid email address."), password: z.string().min(1, "Enter your password.") });
export const SignupSchema = LoginSchema.extend({
  name: z.string().trim().min(2, "Enter your name.").max(80),
  password: z.string().min(10, "Use at least 10 characters.").max(128),
  personalisationConsent: z.boolean().default(false),
});
