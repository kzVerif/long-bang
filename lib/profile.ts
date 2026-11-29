import { POCKET_COLORS, HISTORY_LIMIT, uid, type AppState, type Pocket, type PocketColor, type Txn } from "./model";

export const PROFILE_FORMAT = "longbaeng-profile";
export const PROFILE_VERSION = 1;

export type ProfileFile = {
  format: typeof PROFILE_FORMAT;
  version: number;
  exportedAt: string;
  profile: AppState;
};

export function serializeProfile(state: AppState): string {
  const file: ProfileFile = {
    format: PROFILE_FORMAT,
    version: PROFILE_VERSION,
    exportedAt: new Date().toISOString(),
    profile: state,
  };
  return JSON.stringify(file, null, 2);
}

export function profileFileName(state: AppState): string {
  const date = new Date().toISOString().slice(0, 10);
  const safe = state.name.replace(/[\\/:*?"<>|\s]+/g, "-").replace(/^-+|-+$/g, "") || "profile";
  return `longbaeng-${safe}-${date}.json`;
}

export function downloadProfile(state: AppState) {
  const blob = new Blob([serializeProfile(state)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = profileFileName(state);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export type ParseResult =
  | { ok: true; state: AppState; exportedAt: string | null }
  | { ok: false; error: string };

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isMoney = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
const str = (v: unknown, fallback: string, max = 60) =>
  typeof v === "string" && v.trim() ? v.trim().slice(0, max) : fallback;

/** Validates any untrusted object (imported file or localStorage) into a clean AppState. */
export function normalizeState(raw: unknown): AppState | null {
  if (!isObj(raw) || !Array.isArray(raw.pockets)) return null;

  const seen = new Set<string>();
  const pockets: Pocket[] = [];
  for (const p of raw.pockets) {
    if (!isObj(p) || !isMoney(p.balance)) return null;
    let id = str(p.id, uid(), 100);
    if (seen.has(id)) id = uid();
    seen.add(id);
    pockets.push({
      id,
      name: str(p.name, "กระเป๋า", 40),
      emoji: str(p.emoji, "💰", 8),
      color: POCKET_COLORS.includes(p.color as PocketColor) ? (p.color as PocketColor) : "sand",
      balance: p.balance,
      goal: isMoney(p.goal) && p.goal > 0 ? p.goal : null,
      isMain: p.isMain === true,
      createdAt: str(p.createdAt, new Date().toISOString(), 40),
    });
  }
  if (pockets.length === 0) return null;

  // Exactly one main pocket, always first.
  const mainIdx = Math.max(0, pockets.findIndex((p) => p.isMain));
  pockets.forEach((p, i) => (p.isMain = i === mainIdx));
  const [main] = pockets.splice(mainIdx, 1);
  pockets.unshift(main);

  const history: Txn[] = [];
  if (Array.isArray(raw.history)) {
    for (const t of raw.history.slice(0, HISTORY_LIMIT)) {
      if (!isObj(t) || !isMoney(t.amount) || typeof t.to !== "string") continue;
      const base = {
        id: str(t.id, uid(), 100),
        to: t.to,
        amount: t.amount,
        note: str(t.note, "", 120),
        at: str(t.at, new Date().toISOString(), 40),
      };
      if (t.type === "income") history.push({ ...base, type: "income" });
      else if ((t.type === "transfer" || t.type === "close") && typeof t.from === "string")
        history.push({ ...base, type: t.type, from: t.from });
    }
  }

  return { name: str(raw.name, "แผนของฉัน", 40), pockets, history };
}

export function parseProfileFile(text: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: "ไฟล์นี้ไม่ใช่ไฟล์ JSON ที่อ่านได้" };
  }
  if (!isObj(data) || data.format !== PROFILE_FORMAT) {
    return { ok: false, error: "ไฟล์นี้ไม่ใช่ไฟล์โปรไฟล์ของแอปนี้" };
  }
  if (typeof data.version !== "number" || data.version > PROFILE_VERSION) {
    return { ok: false, error: "ไฟล์นี้มาจากเวอร์ชันที่ใหม่กว่า ยังเปิดไม่ได้" };
  }
  const state = normalizeState(data.profile);
  if (!state) return { ok: false, error: "ข้อมูลในไฟล์ไม่ครบหรือเสียหาย" };
  return { ok: true, state, exportedAt: typeof data.exportedAt === "string" ? data.exportedAt : null };
}
