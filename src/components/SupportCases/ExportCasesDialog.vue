<template>
  <v-dialog :model-value="modelValue" max-width="520" :persistent="busy" @update:model-value="close">
    <v-card>
      <v-card-title class="d-flex align-center">
        <v-icon class="mr-2" size="20">mdi-microsoft-excel</v-icon>
        Export support cases
      </v-card-title>
      <v-card-text>
        <p class="pw-muted mb-4 text-body-2">
          Downloads an Excel file of the cases raised in these dates, to share with the organisation.
          It has the case details only, never the messages or internal notes.
        </p>

        <v-autocomplete
          v-model="orgId"
          :items="orgOptions"
          label="Organisation"
          variant="outlined"
          density="compact"
          class="mb-3"
          :disabled="busy"
          hide-details
        />
        <div class="ex-dates mb-3">
          <v-text-field
            v-model="fromYmd"
            type="date"
            label="Raised from"
            variant="outlined"
            density="compact"
            :max="toYmd || todayYmd"
            :disabled="busy"
            hide-details="auto"
            :error-messages="dateError"
          />
          <v-text-field
            v-model="toYmd"
            type="date"
            label="Raised to"
            variant="outlined"
            density="compact"
            :min="fromYmd"
            :max="todayYmd"
            :disabled="busy"
            hide-details
          />
        </div>
        <div class="ex-quick mb-4">
          <v-chip v-for="q in quickRanges" :key="q.label" size="small" variant="outlined" :disabled="busy" @click="q.apply()">
            {{ q.label }}
          </v-chip>
        </div>
        <div class="ex-dates">
          <v-select
            v-model="status"
            :items="statusItems"
            label="Status"
            variant="outlined"
            density="compact"
            :disabled="busy"
            hide-details
          />
          <v-select
            v-model="severity"
            :items="severityItems"
            label="Severity"
            variant="outlined"
            density="compact"
            :disabled="busy"
            hide-details
          />
        </div>
        <v-select
          v-model="caseType"
          :items="typeItems"
          label="Type"
          variant="outlined"
          density="compact"
          class="mt-3"
          :disabled="busy"
          hide-details
        />

        <v-alert v-if="error" type="error" variant="tonal" density="compact" class="mt-4">{{ error }}</v-alert>
        <v-alert v-else-if="info" :type="infoType" variant="tonal" density="compact" class="mt-4">{{ info }}</v-alert>
        <div v-if="busy" class="pw-muted text-body-2 mt-4">
          <v-progress-circular indeterminate size="14" width="2" class="mr-2" />
          Reading cases… {{ read ? `${read} read` : "" }}
        </div>
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn variant="text" :disabled="busy" @click="close(false)">Close</v-btn>
        <v-btn
          color="primary"
          variant="flat"
          prepend-icon="mdi-download"
          :loading="busy"
          :disabled="!!dateError || !fromYmd || !toYmd"
          @click="runExport"
          >Download Excel</v-btn
        >
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script>
import { supportCall } from "@/mixins/SupportCases/SupportCasesApi.js";
import {
  fetchCasesForExport,
  buildWorkbook,
  downloadBytes,
  exportFileName,
  localDayMs,
  ymdLocal,
  MAX_EXPORT_ROWS,
} from "@/utils/supportCasesExport.js";

const ALL_ORGS = "__ALL__";

export default {
  name: "ExportCasesDialog",
  props: {
    modelValue: { type: Boolean, default: false },
    /** [{ value, title }] as on the Support Cases page (includes PLATFORM). */
    orgItems: { type: Array, default: () => [] },
    statusItems: { type: Array, default: () => [] },
    severityItems: { type: Array, default: () => [] },
    typeItems: { type: Array, default: () => [] },
    /** The page's current filters, used as the starting values. */
    initial: { type: Object, default: () => ({}) },
  },
  emits: ["update:modelValue"],
  data: () => ({
    orgId: ALL_ORGS,
    fromYmd: "",
    toYmd: "",
    status: "ALL",
    severity: "",
    caseType: "",
    busy: false,
    read: 0,
    error: "",
    info: "",
    infoType: "success",
  }),
  computed: {
    todayYmd() {
      return ymdLocal(new Date());
    },
    orgOptions() {
      return [{ value: ALL_ORGS, title: "All organisations" }, ...this.orgItems];
    },
    orgTitle() {
      if (this.orgId === ALL_ORGS) return "";
      const o = this.orgItems.find((x) => x.value === this.orgId);
      return o ? o.title : this.orgId;
    },
    dateError() {
      if (!this.fromYmd || !this.toYmd) return "";
      return this.fromYmd > this.toYmd ? "The start date is after the end date." : "";
    },
    quickRanges() {
      const set = (a, b) => {
        this.fromYmd = ymdLocal(a);
        this.toYmd = ymdLocal(b);
      };
      const now = new Date();
      return [
        { label: "This month", apply: () => set(new Date(now.getFullYear(), now.getMonth(), 1), now) },
        {
          label: "Last month",
          apply: () =>
            set(new Date(now.getFullYear(), now.getMonth() - 1, 1), new Date(now.getFullYear(), now.getMonth(), 0)),
        },
        {
          label: "Last 3 months",
          apply: () => set(new Date(now.getFullYear(), now.getMonth() - 2, 1), now),
        },
      ];
    },
  },
  watch: {
    modelValue(open) {
      if (open) this.reset();
    },
  },
  methods: {
    reset() {
      const i = this.initial || {};
      this.orgId = i.organizationId || ALL_ORGS;
      this.status = i.statusFilter || "ALL";
      this.severity = i.severity || "";
      this.caseType = i.caseType || "";
      const now = new Date();
      this.fromYmd = ymdLocal(new Date(now.getFullYear(), now.getMonth(), 1));
      this.toYmd = ymdLocal(now);
      this.error = "";
      this.info = "";
      this.read = 0;
    },
    close(v = false) {
      if (this.busy) return;
      this.$emit("update:modelValue", v);
    },
    filterNote() {
      const parts = [];
      const pick = (items, v) => (items.find((x) => x.value === v) || {}).title;
      if (this.status && this.status !== "ALL") parts.push(pick(this.statusItems, this.status));
      if (this.severity) parts.push(`${pick(this.severityItems, this.severity)} severity`);
      if (this.caseType) parts.push(pick(this.typeItems, this.caseType));
      return parts.filter(Boolean).join(", ");
    },
    async runExport() {
      if (this.busy || this.dateError) return;
      this.busy = true;
      this.error = "";
      this.info = "";
      this.read = 0;
      try {
        const { items, truncated } = await fetchCasesForExport(
          supportCall,
          {
            organizationId: this.orgId === ALL_ORGS ? "" : this.orgId,
            statusFilter: this.status,
            severity: this.severity,
            caseType: this.caseType,
            fromMs: localDayMs(this.fromYmd),
            toMs: localDayMs(this.toYmd, true),
          },
          (n) => (this.read = n)
        );
        if (!items.length) {
          this.infoType = "info";
          this.info = "No cases were raised in these dates with these filters. Nothing was downloaded.";
          return;
        }
        const bytes = await buildWorkbook(items, {
          orgTitle: this.orgTitle,
          fromYmd: this.fromYmd,
          toYmd: this.toYmd,
          filterNote: this.filterNote(),
        });
        downloadBytes(bytes, exportFileName(this.orgTitle, this.fromYmd, this.toYmd));
        this.infoType = truncated ? "warning" : "success";
        this.info = truncated
          ? `Downloaded ${items.length} cases, but the export stopped at ${MAX_EXPORT_ROWS} cases read. Choose fewer dates or one organisation for a complete file.`
          : `Downloaded ${items.length} case${items.length === 1 ? "" : "s"}.`;
      } catch (e) {
        this.error = `The export failed: ${e.message || e}`;
      } finally {
        this.busy = false;
      }
    },
  },
};
</script>

<style scoped>
.ex-dates {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.ex-quick {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
@media (max-width: 480px) {
  .ex-dates {
    grid-template-columns: 1fr;
  }
}
</style>
