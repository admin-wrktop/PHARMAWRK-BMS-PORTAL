/**
 * Organisation users: sign-in status and "Resend invite".
 *
 * One mutation, ResendOrgUserInvite { organization_id, user_id, action }:
 * - STATUS: is the user still waiting to finish the first sign-in (Cognito
 *   FORCE_CHANGE_PASSWORD)? Returns cognito_status, can_resend, email_masked.
 * - RESEND: e-mails a new temporary password. The earlier one stops working.
 *   BMS_ADMIN only; the backend finds the real Cognito user itself, refuses
 *   users who already set a password, and audit-logs every resend.
 */
import { generateClient } from "aws-amplify/api";
import { ResendOrgUserInvite } from "@/graphql/mutations.js";

const client = generateClient();

function messageOf(error) {
  return (
    (error && error.errors && error.errors[0] && error.errors[0].message) ||
    (error && error.message) ||
    "Something went wrong. Please try again."
  );
}

async function call(input) {
  let res;
  let mocked;
  if (process.env.NODE_ENV === "development") {
    const { resendInviteMock } = require("@/dev/resendInviteMock");
    mocked = resendInviteMock(input);
  }
  if (mocked !== undefined) {
    res = await mocked;
  } else {
    try {
      const result = await client.graphql({ query: ResendOrgUserInvite, variables: { input } });
      const raw = result.data.ResendOrgUserInvite;
      res = typeof raw === "string" ? JSON.parse(raw) : raw;
    } catch (error) {
      throw new Error(messageOf(error));
    }
  }
  if (!res || String(res.status || "").toUpperCase() !== "SUCCESS") {
    throw new Error((res && (res.message || res.Status_Message)) || "Something went wrong. Please try again.");
  }
  return res.data && typeof res.data === "object" ? { ...res, ...res.data } : res;
}

/** { cognito_status, can_resend, email_masked, user_created_on, last_modified_on } */
export const getSignInStatus = (organization_id, user_id) =>
  call({ organization_id, target_user_id: user_id, action: "STATUS" });

/** { sent_to_masked, sent_on, cognito_status } */
export const resendInvite = (organization_id, user_id) =>
  call({ organization_id, target_user_id: user_id, action: "RESEND" });
