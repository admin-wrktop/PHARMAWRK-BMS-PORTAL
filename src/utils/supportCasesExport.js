/**
 * Support Cases: Excel export (PW-100042).
 *
 * Staff pick an organisation and the dates the cases were raised; we read every
 * matching case through bmsListSupportCases and write one .xlsx. Only the case
 * summary fields go in: no messages, so internal notes can never leak into a
 * file that is sent to a client.
 *
 * Completeness: the list command pages properly for one organisation (any status
 * filter) or for one status. With no organisation and several statuses it returns
 * only the newest page per status, so in that case we read each status on its own.
 * Results come newest-updated first; a case is updated on or after the day it was
 * raised, so once a page is older than the start date nothing further can match.
 */
import {
  SUPPORT_STATUS,
  SUPPORT_SEVERITY,
  CASE_TYPES,
  APP_AREAS,
  OPEN_STATUSES,
  STATUS_ORDER,
} from "@/utils/supportCases.js";

const PAGE_SIZE = 200; // the server's maximum
export const MAX_EXPORT_ROWS = 20000;
const MAX_PAGES = 400;

/** "2026-11-01" (local date) -> ms at local midnight; end=true -> last ms of that day. */
export function localDayMs(ymd, end = false) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd || "");
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (end) d.setDate(d.getDate() + 1);
  return d.getTime() - (end ? 1 : 0);
}

/** Date -> "YYYY-MM-DD" in local time. */
export function ymdLocal(d) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Status filter value of the page ("OPEN_ONLY" | "ALL" | one status) -> statuses. */
export function statusesFor(statusFilter) {
  if (statusFilter === "OPEN_ONLY") return OPEN_STATUSES;
  if (!statusFilter || statusFilter === "ALL") return STATUS_ORDER;
  return [statusFilter];
}

async function readAll(supportCall, payload, fromMs, onPage) {
  const out = [];
  let token;
  for (let i = 0; i < MAX_PAGES; i++) {
    const res = await supportCall("bmsListSupportCases", { ...payload, limit: PAGE_SIZE, next_token: token });
    const items = (res && res.items) || [];
    out.push(...items);
    if (onPage) onPage(items.length);
    token = res && res.next_token;
    if (!token || !items.length) break;
    if (out.length >= MAX_EXPORT_ROWS) break;
    const oldest = items[items.length - 1];
    if (fromMs != null && oldest && Number(oldest.updated_on) < fromMs) break;
  }
  return out;
}

/**
 * Every case matching the filters, raised between fromMs and toMs (inclusive),
 * newest raised first. Returns { items, truncated }.
 */
export async function fetchCasesForExport(supportCall, f, onProgress) {
  const base = {
    severity_filter: f.severity || undefined,
    case_type_filter: f.caseType || undefined,
  };
  let read = 0;
  const onPage = (n) => {
    read += n;
    if (onProgress) onProgress(read);
  };
  let raw = [];
  if (f.organizationId) {
    raw = await readAll(
      supportCall,
      { ...base, organization_id_filter: f.organizationId, status_filter: f.statusFilter || "ALL" },
      f.fromMs,
      onPage
    );
  } else {
    for (const st of statusesFor(f.statusFilter)) {
      raw.push(...(await readAll(supportCall, { ...base, status_filter: st }, f.fromMs, onPage)));
      if (raw.length >= MAX_EXPORT_ROWS) break;
    }
  }
  const seen = new Set();
  const items = raw.filter((c) => {
    if (!c || seen.has(c.ticket_id)) return false;
    seen.add(c.ticket_id);
    const at = Number(c.created_on);
    if (f.fromMs != null && !(at >= f.fromMs)) return false;
    if (f.toMs != null && !(at <= f.toMs)) return false;
    return true;
  });
  items.sort((a, b) => Number(b.created_on) - Number(a.created_on));
  return { items, truncated: raw.length >= MAX_EXPORT_ROWS };
}

const label = (map, v, fallback = "") => (map[v] && map[v].label) || v || fallback;

/** Excel stores dates without a zone and shows them as given: shift to local wall time. */
function excelDate(ms) {
  const n = Number(ms);
  if (!n) return null;
  const d = new Date(n);
  return new Date(n - d.getTimezoneOffset() * 60000);
}

export const EXPORT_COLUMNS = [
  { header: "Case number", key: "case_number", width: 14 },
  { header: "Raised on", key: "created_on", width: 18, date: true },
  { header: "Organisation", key: "organization", width: 28 },
  { header: "Subject", key: "subject", width: 50, wrap: true },
  { header: "Type", key: "type", width: 13 },
  { header: "Severity", key: "severity", width: 10 },
  { header: "Status", key: "status", width: 18 },
  { header: "Area", key: "area", width: 12 },
  { header: "Category", key: "category", width: 18 },
  { header: "Raised by", key: "raised_by", width: 22 },
  { header: "Raised by email", key: "raised_by_email", width: 28 },
  { header: "Assigned to", key: "assigned_to", width: 20 },
  { header: "Last reply by", key: "last_reply_by", width: 13 },
  { header: "Last updated", key: "updated_on", width: 18, date: true },
  { header: "Resolved on", key: "resolved_on", width: 18, date: true },
  { header: "Fix awaiting release", key: "awaiting_release", width: 12 },
];

/** One spreadsheet row (plain values) per case. */
export function caseRow(c) {
  const resolved = c.case_status === "RESOLVED";
  return {
    case_number: c.case_number || "",
    created_on: excelDate(c.created_on),
    organization:
      !c.organization_id || c.organization_id === "PLATFORM"
        ? "Platform (internal)"
        : c.organization_name || c.organization_id,
    subject: c.subject || "",
    type: label(CASE_TYPES, c.case_type || "BUG"),
    severity: label(SUPPORT_SEVERITY, c.severity || "NORMAL"),
    status: label(SUPPORT_STATUS, c.case_status) + (resolved && c.auto_closed_on ? " (auto-closed)" : ""),
    area: label(APP_AREAS, c.app_area),
    category: c.category || "",
    raised_by: c.creator_name || c.raised_by_staff_name || "",
    raised_by_email: c.creator_email || "",
    assigned_to: c.assigned_to_name || "",
    last_reply_by: c.last_reply_by === "STAFF" ? "Support" : c.last_reply_by === "CUSTOMER" ? "Customer" : "",
    updated_on: excelDate(c.updated_on),
    resolved_on: resolved ? excelDate(c.resolved_on) : null,
    awaiting_release: c.awaiting_release && !resolved ? "Yes" : "",
  };
}

const DISPLAY = (ymd) => {
  const ms = localDayMs(ymd);
  return ms == null
    ? ""
    : new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};

/** e.g. "Support cases - Asclepius Pharma - 2026-11-01 to 2026-11-30.xlsx" */
export function exportFileName(orgTitle, fromYmd, toYmd) {
  const safe = (s) => String(s || "").replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim();
  const who = safe(orgTitle) || "All organisations";
  return `Support cases - ${who} - ${fromYmd} to ${toYmd}.xlsx`.slice(0, 180);
}

/** Build the workbook and return its bytes (an ArrayBuffer). */
export async function buildWorkbook(items, meta) {
  const ExcelJS = (await import(/* webpackChunkName: "exceljs" */ "exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = "PharmaWRK BMS";
  wb.created = new Date();
  const ws = wb.addWorksheet("Support cases", { views: [{ state: "frozen", ySplit: 5 }] });

  ws.getCell("A1").value = "Support cases";
  ws.getCell("A1").font = { bold: true, size: 14 };
  ws.getCell("A2").value = `Organisation: ${meta.orgTitle || "All organisations"}`;
  ws.getCell("A3").value = `Raised between ${DISPLAY(meta.fromYmd)} and ${DISPLAY(meta.toYmd)}${
    meta.filterNote ? ` · ${meta.filterNote}` : ""
  } · ${items.length} case${items.length === 1 ? "" : "s"}`;
  ws.getCell("A4").value = `Exported on ${new Date().toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })}`;
  ["A2", "A3", "A4"].forEach((a) => (ws.getCell(a).font = { color: { argb: "FF555555" } }));

  const headerRow = ws.getRow(5);
  EXPORT_COLUMNS.forEach((col, i) => {
    ws.getColumn(i + 1).width = col.width;
    const cell = headerRow.getCell(i + 1);
    cell.value = col.header;
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1F4E79" } };
    cell.alignment = { vertical: "middle", wrapText: true };
  });
  headerRow.height = 30;

  items.forEach((c, r) => {
    const values = caseRow(c);
    const row = ws.getRow(6 + r);
    EXPORT_COLUMNS.forEach((col, i) => {
      const cell = row.getCell(i + 1);
      cell.value = values[col.key];
      if (col.date) cell.numFmt = "dd mmm yyyy hh:mm";
      cell.alignment = { vertical: "top", wrapText: !!col.wrap };
    });
  });
  if (items.length) {
    ws.autoFilter = { from: { row: 5, column: 1 }, to: { row: 5 + items.length, column: EXPORT_COLUMNS.length } };
  }
  return wb.xlsx.writeBuffer();
}

/** Save bytes as a file in the browser. */
export function downloadBytes(bytes, fileName) {
  const blob = new Blob([bytes], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
