<template>
  <div class="si">
    <div class="si__title">Sign-in</div>

    <div v-if="loading" class="pw-muted text-body-2">
      <v-progress-circular indeterminate size="14" width="2" class="mr-2" />Checking sign-in…
    </div>

    <div v-else-if="error" class="text-body-2">
      <span class="text-error">Couldn't check sign-in: {{ error }}</span>
      <v-btn size="x-small" variant="text" class="ml-1" @click="load">Retry</v-btn>
    </div>

    <template v-else-if="info">
      <div class="si__row text-body-2">
        <v-icon size="18" :color="statusView.color" class="mr-2">{{ statusView.icon }}</v-icon>
        <span>{{ statusView.text }}</span>
      </div>
      <div v-if="pending && info.last_modified_on" class="pw-muted text-caption si__indent">
        Last invite e-mail {{ when(info.last_modified_on) }}<template v-if="info.email_masked">
          to {{ info.email_masked }}</template
        >.
        <template v-if="expiresText"> {{ expiresText }}</template>
      </div>

      <v-alert v-if="sentText" type="success" variant="tonal" density="compact" class="mt-2">{{ sentText }}</v-alert>

      <div v-if="info.can_resend" class="mt-2 si__indent">
        <v-btn
          v-if="isAdmin"
          size="small"
          variant="tonal"
          color="primary"
          prepend-icon="mdi-email-sync-outline"
          :loading="sending"
          @click="confirmOpen = true"
          >Resend invite</v-btn
        >
        <span v-else class="pw-muted text-caption">Only BMS admins can resend an invite.</span>
      </div>
    </template>

    <v-dialog v-model="confirmOpen" max-width="440" :persistent="sending">
      <v-card>
        <v-card-title class="text-subtitle-1 font-weight-bold">Resend invite?</v-card-title>
        <v-card-text class="text-body-2">
          <p class="mb-2">
            {{ userName || "This user" }} gets a new e-mail with a new temporary password<template
              v-if="info && info.email_masked"
            >
              at <strong>{{ info.email_masked }}</strong></template
            >.
          </p>
          <p class="mb-2">
            <strong>The temporary password sent earlier stops working.</strong> Tell the user to use only the
            newest e-mail, and to sign in soon: temporary passwords expire after a few days.
          </p>
          <p class="pw-muted mb-0">This is recorded in the audit log and the BMS admins are e-mailed.</p>
          <v-alert v-if="sendError" type="error" variant="tonal" density="compact" class="mt-3">{{ sendError }}</v-alert>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" :disabled="sending" @click="confirmOpen = false">Cancel</v-btn>
          <v-btn color="primary" variant="flat" :loading="sending" @click="send">Resend invite</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<script>
import { getSignInStatus, resendInvite } from "@/mixins/OrgUsers/ResendInviteApi.js";

const STATUS = {
  FORCE_CHANGE_PASSWORD: { icon: "mdi-account-clock-outline", color: "warning", text: "Has not finished the first sign-in yet (still on the temporary password)." },
  CONFIRMED: { icon: "mdi-account-check-outline", color: "success", text: "Has set a password and can sign in. If they forgot it, they can use Forgot password." },
  RESET_REQUIRED: { icon: "mdi-lock-reset", color: "warning", text: "Must reset the password at the next sign-in (Forgot password)." },
  UNCONFIRMED: { icon: "mdi-account-question-outline", color: "warning", text: "Account not confirmed yet." },
};

export default {
  name: "UserSignInSection",
  props: {
    organizationId: { type: String, default: "" },
    userId: { type: String, default: "" },
    userName: { type: String, default: "" },
  },
  data: () => ({
    loading: false,
    error: "",
    info: null,
    confirmOpen: false,
    sending: false,
    sendError: "",
    sentText: "",
    seq: 0,
  }),
  computed: {
    isAdmin() {
      const me = (this.$store && this.$store.getters.get_current_user_details) || {};
      return !me.user_role || me.user_role === "BMS_ADMIN";
    },
    pending() {
      return !!this.info && this.info.cognito_status === "FORCE_CHANGE_PASSWORD";
    },
    statusView() {
      const s = this.info && this.info.cognito_status;
      if (this.info && this.info.enabled === false) {
        return { icon: "mdi-account-cancel-outline", color: "error", text: "Sign-in is disabled for this user." };
      }
      return STATUS[s] || { icon: "mdi-account-outline", color: "grey", text: s ? `Sign-in status: ${s}` : "Sign-in status unknown." };
    },
    expiresText() {
      const ms = this.info && Number(this.info.invite_expires_on);
      if (!ms) return "";
      return ms < Date.now() ? "That temporary password has expired." : `It expires ${this.when(ms)}.`;
    },
  },
  watch: {
    userId: { immediate: true, handler: "load" },
    organizationId: "load",
  },
  methods: {
    when(ms) {
      const d = new Date(Number(ms));
      if (Number.isNaN(d.getTime())) return "";
      return `on ${d.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}`;
    },
    async load() {
      const seq = ++this.seq;
      this.info = null;
      this.error = "";
      this.sentText = "";
      if (!this.organizationId || !this.userId) return;
      this.loading = true;
      try {
        const info = await getSignInStatus(this.organizationId, this.userId);
        if (seq === this.seq) this.info = info;
      } catch (e) {
        if (seq === this.seq) this.error = e.message;
      } finally {
        if (seq === this.seq) this.loading = false;
      }
    },
    async send() {
      if (this.sending) return;
      this.sending = true;
      this.sendError = "";
      try {
        const r = await resendInvite(this.organizationId, this.userId);
        const to = r.sent_to_masked || (this.info && this.info.email_masked);
        this.sentText = `New invite sent${to ? ` to ${to}` : ""} ${this.when(r.sent_on || Date.now())}. Only the password in this newest e-mail works.`;
        this.info = {
          ...this.info,
          ...r,
          can_resend: r.can_resend !== undefined ? r.can_resend : true,
          last_modified_on: r.sent_on || Date.now(),
          invite_expires_on: r.valid_until || r.invite_expires_on || this.info.invite_expires_on,
        };
        this.confirmOpen = false;
      } catch (e) {
        this.sendError = e.message;
      } finally {
        this.sending = false;
      }
    },
  },
};
</script>

<style scoped>
.si {
  border-top: 1px solid var(--pw-border, rgba(0, 0, 0, 0.12));
  padding: 12px 16px 16px;
}
.si__title {
  font-weight: 600;
  font-size: 14px;
  margin-bottom: 6px;
}
.si__row {
  display: flex;
  align-items: flex-start;
}
.si__indent {
  margin-left: 26px;
}
</style>
