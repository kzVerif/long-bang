export const POCKET_COLORS = [
  "peach",
  "mint",
  "sky",
  "lilac",
  "butter",
  "rose",
  "sand",
  "aqua",
] as const;
export type PocketColor = (typeof POCKET_COLORS)[number];

export const POCKET_EMOJIS = [
  "💰", "🍜", "🚌", "🏠", "💡", "📱", "🛒", "🎮",
  "✈️", "🎁", "🐷", "🛟", "📚", "💊", "👕", "☕",
  "🐶", "🎓", "💍", "🚗", "🏖️", "📈", "❤️", "⭐",
];

export type Pocket = {
  id: string;
  name: string;
  emoji: string;
  color: PocketColor;
  /** satang */
  balance: number;
  /** satang, null = no goal */
  goal: number | null;
  isMain: boolean;
  createdAt: string;
};

type TxnBase = { id: string; to: string; amount: number; note: string; at: string };
export type Txn =
  | (TxnBase & { type: "income" })
  | (TxnBase & { type: "transfer"; from: string })
  | (TxnBase & { type: "close"; from: string });

export type AppState = {
  name: string;
  pockets: Pocket[];
  history: Txn[];
};

export const HISTORY_LIMIT = 300;

export function uid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

const now = () => new Date().toISOString();

export function createDefaultState(): AppState {
  return {
    name: "แผนของฉัน",
    pockets: [
      {
        id: uid(),
        name: "กระเป๋าหลัก",
        emoji: "💰",
        color: "sand",
        balance: 0,
        goal: null,
        isMain: true,
        createdAt: now(),
      },
    ],
    history: [],
  };
}

export function mainPocket(state: AppState): Pocket {
  return state.pockets.find((p) => p.isMain) ?? state.pockets[0];
}

export function totalBalance(state: AppState): number {
  return state.pockets.reduce((sum, p) => sum + p.balance, 0);
}

function pushTxn(state: AppState, txn: Txn): Txn[] {
  return [txn, ...state.history].slice(0, HISTORY_LIMIT);
}

export function addMoney(state: AppState, pocketId: string, amount: number, note = ""): AppState {
  if (amount <= 0) return state;
  return {
    ...state,
    pockets: state.pockets.map((p) => (p.id === pocketId ? { ...p, balance: p.balance + amount } : p)),
    history: pushTxn(state, { id: uid(), type: "income", to: pocketId, amount, note, at: now() }),
  };
}

export function transfer(state: AppState, fromId: string, toId: string, amount: number, note = ""): AppState {
  const from = state.pockets.find((p) => p.id === fromId);
  if (!from || fromId === toId || amount <= 0 || amount > from.balance) return state;
  return {
    ...state,
    pockets: state.pockets.map((p) => {
      if (p.id === fromId) return { ...p, balance: p.balance - amount };
      if (p.id === toId) return { ...p, balance: p.balance + amount };
      return p;
    }),
    history: pushTxn(state, { id: uid(), type: "transfer", from: fromId, to: toId, amount, note, at: now() }),
  };
}

export type PocketDraft = Pick<Pocket, "name" | "emoji" | "color" | "goal">;

export function createPocket(state: AppState, draft: PocketDraft): { state: AppState; id: string } {
  const id = uid();
  const pocket: Pocket = { ...draft, id, balance: 0, isMain: false, createdAt: now() };
  return { state: { ...state, pockets: [...state.pockets, pocket] }, id };
}

export function updatePocket(state: AppState, id: string, draft: PocketDraft): AppState {
  return { ...state, pockets: state.pockets.map((p) => (p.id === id ? { ...p, ...draft } : p)) };
}

/** Deleting a pocket sends its money back to the main pocket. */
export function deletePocket(state: AppState, id: string): AppState {
  const target = state.pockets.find((p) => p.id === id);
  if (!target || target.isMain) return state;
  const main = mainPocket(state);
  let history = state.history;
  if (target.balance > 0) {
    history = pushTxn(state, {
      id: uid(),
      type: "close",
      from: id,
      to: main.id,
      amount: target.balance,
      note: `ปิดกระเป๋า ${target.emoji} ${target.name}`,
      at: now(),
    });
  }
  return {
    ...state,
    pockets: state.pockets
      .filter((p) => p.id !== id)
      .map((p) => (p.id === main.id ? { ...p, balance: p.balance + target.balance } : p)),
    history,
  };
}

/** A worked example for people who have never split money into pockets before. */
export function createSampleState(): AppState {
  let s = createDefaultState();
  s.name = "ตัวอย่าง เงินเดือน 25,000";
  const main = s.pockets[0].id;
  s = addMoney(s, main, 2_500_000, "เงินเดือนเข้า");
  const plan: [PocketDraft, number][] = [
    [{ name: "ค่ากิน", emoji: "🍜", color: "peach", goal: null }, 600_000],
    [{ name: "ค่าเดินทาง", emoji: "🚌", color: "sky", goal: null }, 200_000],
    [{ name: "ค่าที่พักและบิล", emoji: "🏠", color: "lilac", goal: null }, 700_000],
    [{ name: "เงินฉุกเฉิน", emoji: "🛟", color: "mint", goal: 7_500_000 }, 250_000],
    [{ name: "เที่ยวญี่ปุ่น", emoji: "✈️", color: "butter", goal: 4_000_000 }, 250_000],
  ];
  for (const [draft, amount] of plan) {
    const r = createPocket(s, draft);
    s = transfer(r.state, main, r.id, amount);
  }
  return s;
}
