/**
 * Settings routes — /api/settings/*
 *
 * Wraps two related sets of user configuration:
 *   1. The `settings` row (timezone, etc.)
 *   2. Profile-level thresholds (cold / stale deal windows)
 *   3. Email exclusions (domain/email blocklist)
 *
 * Both are merged into a single response on GET /api/settings so the
 * web client can render them on one screen.
 */
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import type { Env } from "../env";
import { authMiddleware, type AuthVariables } from "../middleware/auth";
import { storage } from "../storage";

const app = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

// ---------------------------------------------------------------------
// GET / PATCH /api/settings
// ---------------------------------------------------------------------

app.get("/", authMiddleware, async (c) => {
  const userId = c.get("userId");
  const [userSettings, profile] = await Promise.all([
    storage.getSettings(userId),
    storage.getUserProfile(userId),
  ]);

  return c.json({
    ...userSettings,
    coldThresholdDays: profile?.coldThresholdDays ?? 14,
    staleDealThresholdDays: profile?.staleDealThresholdDays ?? 14,
  });
});

const settingsPatchSchema = z.object({
  timezone: z.string().optional(),
  coldThresholdDays: z.number().int().min(1).max(365).optional(),
  staleDealThresholdDays: z.number().int().min(1).max(365).optional(),
});

app.patch(
  "/",
  authMiddleware,
  zValidator("json", settingsPatchSchema),
  async (c) => {
    const userId = c.get("userId");
    const body = c.req.valid("json");

    // Whitelist allowed settings fields
    const settingsUpdate: Record<string, unknown> = {};
    if (typeof body.timezone === "string") {
      settingsUpdate.timezone = body.timezone;
    }
    const userSettings = await storage.updateSettings(userId, settingsUpdate);

    // Validate and update profile thresholds
    const profileUpdate: Record<string, number> = {};
    if (typeof body.coldThresholdDays === "number") {
      profileUpdate.coldThresholdDays = body.coldThresholdDays;
    }
    if (typeof body.staleDealThresholdDays === "number") {
      profileUpdate.staleDealThresholdDays = body.staleDealThresholdDays;
    }

    let profileThresholds = {
      coldThresholdDays: 14,
      staleDealThresholdDays: 14,
    };
    if (Object.keys(profileUpdate).length > 0) {
      let profile = await storage.getUserProfile(userId);
      if (!profile) {
        profile = await storage.createUserProfile({ userId });
      }
      const updated = await storage.updateUserProfile(userId, profileUpdate);
      profileThresholds = {
        coldThresholdDays: updated.coldThresholdDays ?? 14,
        staleDealThresholdDays: updated.staleDealThresholdDays ?? 14,
      };
    } else {
      const existing = await storage.getUserProfile(userId);
      profileThresholds = {
        coldThresholdDays: existing?.coldThresholdDays ?? 14,
        staleDealThresholdDays: existing?.staleDealThresholdDays ?? 14,
      };
    }

    return c.json({ ...userSettings, ...profileThresholds });
  },
);

// ---------------------------------------------------------------------
// Email exclusions
// ---------------------------------------------------------------------

app.get("/exclusions", authMiddleware, async (c) => {
  const userId = c.get("userId");
  const exclusions = await storage.getEmailExclusions(userId);
  return c.json(exclusions);
});

const exclusionCreateSchema = z
  .object({
    domain: z.string().min(1).optional(),
    email: z.string().email().optional(),
    reason: z.string().optional(),
  })
  .refine((data) => data.domain || data.email, {
    message: "Either domain or email is required",
  });

app.post(
  "/exclusions",
  authMiddleware,
  zValidator("json", exclusionCreateSchema),
  async (c) => {
    const userId = c.get("userId");
    const { domain, email, reason } = c.req.valid("json");

    const exclusion = await storage.createEmailExclusion({
      userId,
      domain: domain ?? null,
      email: email ?? null,
      reason: reason ?? null,
    });

    return c.json(exclusion, 201);
  },
);

app.delete("/exclusions/:id", authMiddleware, async (c) => {
  const userId = c.get("userId");
  const id = c.req.param("id");
  if (!id) {
    throw new HTTPException(400, { message: "id is required" });
  }
  await storage.deleteEmailExclusion(id, userId);
  return c.json({ success: true });
});

export default app;
