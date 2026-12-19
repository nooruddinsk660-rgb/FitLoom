import type { ReviewDeps } from "./reviews-core";
import { PrismaReviewStore } from "./reviews-store";
import { getSettings } from "./settings";

/** Moderation mode comes from admin settings (or REVIEW_MODERATION): "manual" sends every review to the admin queue first, "auto" publishes clean reviews at once. */
export const reviewDeps = async (): Promise<ReviewDeps> => ({ store: new PrismaReviewStore(), moderation: (await getSettings()).values.reviewModeration });
