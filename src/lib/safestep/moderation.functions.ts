import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { checkPasscode, decideReport, fetchReportsForModeration, type ModerationReport } from "./moderation.server";

const passcodeSchema = z.string().max(200);

export type ModerationListResult =
  | { access: "ok"; reports: ModerationReport[] }
  | { access: "wrong_passcode" | "not_configured"; reports: [] };

export const listModerationReports = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ passcode: passcodeSchema }).parse(d))
  .handler(async ({ data }): Promise<ModerationListResult> => {
    const access = checkPasscode(process.env["MODERATOR_PASSCODE"], data.passcode);
    if (access !== "ok") return { access, reports: [] };
    return { access, reports: await fetchReportsForModeration() };
  });

export type ModerationDecisionResult = {
  access: "ok" | "wrong_passcode" | "not_configured";
  updated: boolean;
};

export const decideModerationReport = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({ passcode: passcodeSchema, id: z.string().uuid(), decision: z.enum(["approved", "rejected"]) })
      .parse(d),
  )
  .handler(async ({ data }): Promise<ModerationDecisionResult> => {
    const access = checkPasscode(process.env["MODERATOR_PASSCODE"], data.passcode);
    if (access !== "ok") return { access, updated: false };
    return { access, updated: await decideReport(data.id, data.decision) };
  });
