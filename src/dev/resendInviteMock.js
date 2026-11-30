/** DEV-ONLY mock for ResendOrgUserInvite in ?uiPreview=1 mode. Fictitious data. */
const KEY = "pharmawrk.bms.uiPreview";
const DAY = 86400000;
const on = () => {
  try {
    return sessionStorage.getItem(KEY) === "1";
  } catch (e) {
    return false;
  }
};
// Users whose id ends in "-new" are still waiting to finish their first sign-in;
// ids ending in "-gone" are not found; everyone else has signed in.
const sent = {};
export function resendInviteMock(p) {
  if (!on()) return undefined;
  const id = String(p.target_user_id || "");
  const wait = (v) => new Promise((r) => setTimeout(() => r(v), 400));
  if (id.endsWith("-gone")) return wait({ status: "ERROR", message: "This user has no sign-in account." });
  const pending = id.endsWith("-new");
  const base = {
    status: "SUCCESS",
    cognito_status: pending ? "FORCE_CHANGE_PASSWORD" : "CONFIRMED",
    can_resend: pending,
    email_masked: "as***@example.com",
    user_created_on: Date.now() - 3 * DAY,
    last_modified_on: sent[id] || Date.now() - 3 * DAY,
    invite_expires_on: pending ? (sent[id] || Date.now() - 3 * DAY) + 7 * DAY - (sent[id] ? 0 : 5 * DAY) : undefined,
  };
  if (p.action === "RESEND") {
    if (!pending) return wait({ status: "ERROR", message: "This user has already set a password; ask them to use Forgot password." });
    sent[id] = Date.now();
    return wait({ ...base, last_modified_on: sent[id], valid_until: sent[id] + 7 * DAY, sent_to_masked: base.email_masked, sent_on: sent[id] });
  }
  return wait(base);
}
