"use client";

import { useId, useMemo, useRef, useState } from "react";
import {
  POCKET_COLORS,
  POCKET_EMOJIS,
  totalBalance,
  type AppState,
  type Pocket,
  type PocketDraft,
  type Txn,
} from "@/lib/model";
import { formatBaht, formatBahtShort, parseBaht, satangToInput } from "@/lib/money";
import { parseProfileFile, type ParseResult } from "@/lib/profile";
import {
  AmountField,
  BG,
  Baht,
  COLOR_LABEL,
  Chip,
  EmojiBadge,
  GoalBar,
  IconArrowDown,
  IconDownload,
  IconPencil,
  IconPlus,
  IconSwap,
  IconTrash,
  IconUpload,
  PocketRow,
  PrimaryButton,
  Sheet,
} from "./ui";

/* ---------- Pocket picker ---------- */

function PocketPicker({
  pockets,
  value,
  onChange,
  exclude,
  label,
}: {
  pockets: Pocket[];
  value: string;
  onChange: (id: string) => void;
  exclude?: string;
  label: string;
}) {
  return (
    <fieldset>
      <legend className="text-sm font-medium text-muted">{label}</legend>
      <div className="-mx-5 mt-1.5 flex gap-2 overflow-x-auto px-5 pb-1">
        {pockets
          .filter((p) => p.id !== exclude)
          .map((p) => {
            const active = p.id === value;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onChange(p.id)}
                aria-pressed={active}
                className={`flex w-28 shrink-0 flex-col items-start gap-1.5 rounded-2xl p-2.5 text-left transition ${BG[p.color]} ${
                  active ? "ring-2 ring-ink" : "ring-1 ring-black/5 opacity-80 hover:opacity-100"
                }`}
              >
                <EmojiBadge emoji={p.emoji} size="sm" />
                <span className="w-full truncate text-xs font-semibold">{p.name}</span>
                <span className="text-[11px] tabular-nums text-ink/60">{formatBahtShort(p.balance)} ฿</span>
              </button>
            );
          })}
      </div>
    </fieldset>
  );
}

/* ---------- Transfer (โยกเงิน) ---------- */

export function TransferSheet({
  state,
  initialFrom,
  initialTo,
  onClose,
  onConfirm,
}: {
  state: AppState;
  initialFrom: string;
  initialTo: string | null;
  onClose: () => void;
  onConfirm: (from: string, to: string, amount: number) => void;
}) {
  const [fromId, setFromId] = useState(initialFrom);
  const [toId, setToId] = useState<string | null>(initialTo);
  const [text, setText] = useState("");

  const from = state.pockets.find((p) => p.id === fromId)!;
  const to = toId ? state.pockets.find((p) => p.id === toId) ?? null : null;
  const amount = parseBaht(text);
  const tooMuch = amount !== null && amount > from.balance;
  const error = tooMuch ? `ใน ${from.name} มีแค่ ${formatBaht(from.balance)} ฿` : null;
  const valid = !!to && amount !== null && amount > 0 && !tooMuch;

  const quick = [
    { label: "25%", v: Math.floor(from.balance * 0.25) },
    { label: "50%", v: Math.floor(from.balance * 0.5) },
    { label: "ทั้งหมด", v: from.balance },
  ];
  const fixed = [10_000, 50_000, 100_000].filter((v) => v <= from.balance);

  const swap = () => {
    if (!to) return;
    setFromId(to.id);
    setToId(from.id);
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title="โยกเงิน"
      footer={
        <PrimaryButton disabled={!valid} onClick={() => valid && onConfirm(fromId, to!.id, amount!)}>
          {valid ? `โยก ${formatBaht(amount!)} ฿` : "โยกเงิน"}
        </PrimaryButton>
      }
    >
      <div className="relative space-y-2">
        <PocketRow
          pocket={from}
          right={<span className="text-xs font-medium text-ink/60">จาก</span>}
        />
        <div className="relative z-10 -my-3 flex justify-center">
          <button
            type="button"
            onClick={swap}
            disabled={!to}
            className="grid size-9 place-items-center rounded-full bg-ink text-paper shadow-md disabled:opacity-40"
            aria-label="สลับต้นทางกับปลายทาง"
          >
            {to ? <IconSwap /> : <IconArrowDown />}
          </button>
        </div>
        {to ? (
          <PocketRow pocket={to} right={<span className="text-xs font-medium text-ink/60">ไปที่</span>} />
        ) : (
          <div className="rounded-2xl border-2 border-dashed border-line p-4 text-center text-sm text-muted">
            เลือกกระเป๋าปลายทางด้านล่าง
          </div>
        )}
      </div>

      <div className="mt-5 space-y-4">
        <PocketPicker pockets={state.pockets} value={fromId} onChange={(id) => {
          setFromId(id);
          if (id === toId) setToId(null);
        }} label="โยกออกจาก" />
        <PocketPicker pockets={state.pockets} value={toId ?? ""} onChange={setToId} exclude={fromId} label="ไปเข้ากระเป๋า" />

        <AmountField label="จำนวนเงิน" value={text} onChange={setText} error={error} autoFocus />
        <div className="-mx-5 flex gap-2 overflow-x-auto px-5">
          {quick.map((q) => (
            <Chip key={q.label} onClick={() => setText(satangToInput(q.v))} active={amount === q.v && q.v > 0}>
              {q.label}
            </Chip>
          ))}
          {fixed.map((v) => (
            <Chip key={v} onClick={() => setText(satangToInput(v))} active={amount === v}>
              {formatBahtShort(v)}
            </Chip>
          ))}
        </div>

        {valid && (
          <div className="anim-fade rounded-2xl bg-white p-4 text-sm">
            <div className="mb-2 font-semibold">หลังโยกแล้ว</div>
            <AfterRow pocket={from} after={from.balance - amount!} />
            <AfterRow pocket={to!} after={to!.balance + amount!} />
          </div>
        )}
      </div>
    </Sheet>
  );
}

function AfterRow({ pocket, after }: { pocket: Pocket; after: number }) {
  const up = after > pocket.balance;
  return (
    <div className="flex items-center justify-between py-1">
      <span className="truncate">
        {pocket.emoji} {pocket.name}
      </span>
      <span className="tabular-nums">
        <span className="text-muted line-through decoration-ink/30">{formatBahtShort(pocket.balance)}</span>
        <span className={`ml-2 font-semibold ${up ? "text-pocket-mint-ink" : "text-pocket-peach-ink"}`}>
          {formatBaht(after)} ฿
        </span>
      </span>
    </div>
  );
}

/* ---------- Add money (เพิ่มเงิน) ---------- */

export function AddMoneySheet({
  state,
  initialPocket,
  onClose,
  onConfirm,
}: {
  state: AppState;
  initialPocket: string;
  onClose: () => void;
  onConfirm: (pocketId: string, amount: number, note: string) => void;
}) {
  const [pocketId, setPocketId] = useState(initialPocket);
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  const noteId = useId();
  const amount = parseBaht(text);
  const valid = amount !== null && amount > 0;
  const notes = ["เงินเดือน", "รายได้เสริม", "เงินเก็บที่มีอยู่", "โบนัส"];

  return (
    <Sheet
      open
      onClose={onClose}
      title="เพิ่มเงินเข้ากระเป๋า"
      footer={
        <PrimaryButton disabled={!valid} onClick={() => valid && onConfirm(pocketId, amount!, note.trim())}>
          {valid ? `เพิ่ม ${formatBaht(amount!)} ฿` : "เพิ่มเงิน"}
        </PrimaryButton>
      }
    >
      <p className="mb-4 text-sm text-muted">
        ใส่เงินที่คุณมีหรือรายได้ที่เข้ามา ปกติจะเข้า <b className="text-ink">กระเป๋าหลัก</b> ก่อน แล้วค่อยลากแบ่งไปกระเป๋าอื่น
      </p>
      <div className="space-y-4">
        <AmountField label="จำนวนเงิน" value={text} onChange={setText} autoFocus />
        <div>
          <label htmlFor={noteId} className="text-sm font-medium text-muted">
            เงินนี้มาจากไหน (ไม่ใส่ก็ได้)
          </label>
          <input
            id={noteId}
            value={note}
            maxLength={60}
            onChange={(e) => setNote(e.target.value)}
            placeholder="เช่น เงินเดือน"
            className="mt-1.5 h-12 w-full rounded-2xl bg-white px-4 outline-none ring-2 ring-transparent focus:ring-ink"
          />
          <div className="-mx-5 mt-2 flex gap-2 overflow-x-auto px-5">
            {notes.map((n) => (
              <Chip key={n} onClick={() => setNote(n)} active={note === n}>
                {n}
              </Chip>
            ))}
          </div>
        </div>
        <PocketPicker pockets={state.pockets} value={pocketId} onChange={setPocketId} label="เข้ากระเป๋า" />
      </div>
    </Sheet>
  );
}

/* ---------- Create / edit pocket ---------- */

export function PocketFormSheet({
  pocket,
  onClose,
  onSave,
}: {
  pocket: Pocket | null;
  onClose: () => void;
  onSave: (draft: PocketDraft) => void;
}) {
  const [name, setName] = useState(pocket?.name ?? "");
  const [emoji, setEmoji] = useState(pocket?.emoji ?? POCKET_EMOJIS[1]);
  const [color, setColor] = useState(pocket?.color ?? "peach");
  const [goalText, setGoalText] = useState(pocket?.goal ? satangToInput(pocket.goal) : "");
  const [hasGoal, setHasGoal] = useState(!!pocket?.goal);
  const nameId = useId();
  const goal = hasGoal ? parseBaht(goalText) : null;
  const valid = name.trim().length > 0 && (!hasGoal || (goal !== null && goal > 0));
  const suggestions = ["ค่ากิน", "ค่าเดินทาง", "ค่าบ้าน", "เงินออม", "เงินฉุกเฉิน", "ช้อปปิ้ง", "ท่องเที่ยว"];

  const preview: Pocket = {
    id: "preview",
    name: name.trim() || "ชื่อกระเป๋า",
    emoji,
    color,
    balance: pocket?.balance ?? 0,
    goal: goal && goal > 0 ? goal : null,
    isMain: pocket?.isMain ?? false,
    createdAt: "",
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={pocket ? "แก้ไขกระเป๋า" : "สร้างกระเป๋าใหม่"}
      footer={
        <PrimaryButton
          disabled={!valid}
          onClick={() => valid && onSave({ name: name.trim(), emoji, color, goal: goal && goal > 0 ? goal : null })}
        >
          {pocket ? "บันทึก" : "สร้างกระเป๋า"}
        </PrimaryButton>
      }
    >
      <div className="flex justify-center py-2">
        <div className={`w-44 rounded-[26px] p-4 ${BG[color]} ring-1 ring-black/5`}>
          <EmojiBadge emoji={emoji} />
          <div className="mt-6 truncate text-sm font-medium text-ink/70">{preview.name}</div>
          <Baht satang={preview.balance} className="block text-xl font-bold" />
          <GoalBar pocket={preview} className="mt-2" />
        </div>
      </div>

      <div className="mt-4 space-y-5">
        <div>
          <label htmlFor={nameId} className="text-sm font-medium text-muted">
            ชื่อกระเป๋า
          </label>
          <input
            id={nameId}
            data-autofocus=""
            value={name}
            maxLength={40}
            onChange={(e) => setName(e.target.value)}
            placeholder="เช่น ค่ากิน"
            className="mt-1.5 h-12 w-full rounded-2xl bg-white px-4 text-base outline-none ring-2 ring-transparent focus:ring-ink"
          />
          {!pocket && (
            <div className="-mx-5 mt-2 flex gap-2 overflow-x-auto px-5">
              {suggestions.map((s) => (
                <Chip key={s} onClick={() => setName(s)} active={name === s}>
                  {s}
                </Chip>
              ))}
            </div>
          )}
        </div>

        <fieldset>
          <legend className="text-sm font-medium text-muted">ไอคอน</legend>
          <div className="mt-1.5 grid grid-cols-8 gap-1.5">
            {POCKET_EMOJIS.map((e) => (
              <button
                key={e}
                type="button"
                onClick={() => setEmoji(e)}
                aria-pressed={emoji === e}
                aria-label={`ไอคอน ${e}`}
                className={`grid aspect-square place-items-center rounded-xl text-xl transition ${
                  emoji === e ? "bg-ink/90 scale-105" : "bg-white hover:bg-white/60"
                }`}
              >
                {e}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-sm font-medium text-muted">สีกระเป๋า</legend>
          <div className="mt-1.5 flex flex-wrap gap-2.5">
            {POCKET_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                aria-pressed={color === c}
                aria-label={COLOR_LABEL[c]}
                className={`size-10 rounded-full ${BG[c]} ring-1 ring-black/10 transition ${
                  color === c ? "outline-2 outline-offset-2 outline-ink" : ""
                }`}
              />
            ))}
          </div>
        </fieldset>

        <div className="rounded-2xl bg-white p-4">
          <label className="flex cursor-pointer items-center justify-between gap-3">
            <span>
              <span className="block font-semibold">ตั้งเป้าหมาย</span>
              <span className="text-sm text-muted">อยากเก็บให้ถึงเท่าไหร่</span>
            </span>
            <input
              type="checkbox"
              checked={hasGoal}
              onChange={(e) => setHasGoal(e.target.checked)}
              className="peer sr-only"
            />
            <span
              aria-hidden
              className="relative h-7 w-12 shrink-0 rounded-full bg-ink/15 transition peer-checked:bg-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink after:absolute after:top-1 after:left-1 after:size-5 after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-5"
            />
          </label>
          {hasGoal && (
            <div className="mt-3">
              <AmountField label="เป้าหมาย" value={goalText} onChange={setGoalText} />
            </div>
          )}
        </div>
      </div>
    </Sheet>
  );
}

/* ---------- Pocket details ---------- */

function describeTxn(t: Txn, pocketId: string, names: Map<string, string>) {
  const name = (id: string) => names.get(id) ?? "กระเป๋าที่ลบแล้ว";
  if (t.type === "income") return { title: t.note || "เงินเข้า", sign: 1 as const };
  if (t.type === "close") return { title: t.note, sign: (t.to === pocketId ? 1 : -1) as 1 | -1 };
  if (t.from === pocketId) return { title: `โยกไป ${name(t.to)}`, sign: -1 as const };
  return { title: `รับจาก ${name(t.from)}`, sign: 1 as const };
}

const dateFmt = new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function HistoryList({ state, pocketId }: { state: AppState; pocketId: string | null }) {
  const names = useMemo(() => new Map(state.pockets.map((p) => [p.id, `${p.emoji} ${p.name}`])), [state.pockets]);
  const items = state.history.filter(
    (t) => !pocketId || t.to === pocketId || ("from" in t && t.from === pocketId),
  );
  if (items.length === 0) return <p className="py-6 text-center text-sm text-muted">ยังไม่มีรายการ</p>;
  return (
    <ul className="divide-y divide-line">
      {items.slice(0, 60).map((t) => {
        const ref = pocketId ?? t.to;
        const d = pocketId
          ? describeTxn(t, ref, names)
          : t.type === "income"
            ? { title: `${t.note || "เงินเข้า"} → ${names.get(t.to) ?? "?"}`, sign: 1 as const }
            : { title: `${names.get(t.from) ?? "กระเป๋าที่ลบแล้ว"} → ${names.get(t.to) ?? "?"}`, sign: 0 as const };
        return (
          <li key={t.id} className="flex items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <div className="truncate text-sm font-medium">{d.title}</div>
              <div className="text-xs text-muted">{dateFmt.format(new Date(t.at))}</div>
            </div>
            <span
              className={`shrink-0 text-sm font-semibold tabular-nums ${
                d.sign > 0 ? "text-pocket-mint-ink" : d.sign < 0 ? "text-ink" : "text-ink/70"
              }`}
            >
              {d.sign > 0 ? "+" : d.sign < 0 ? "−" : ""}
              {formatBaht(t.amount)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function PocketDetailSheet({
  state,
  pocket,
  hidden,
  onClose,
  onAdd,
  onTransfer,
  onEdit,
  onDelete,
}: {
  state: AppState;
  pocket: Pocket;
  hidden: boolean;
  onClose: () => void;
  onAdd: () => void;
  onTransfer: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const total = totalBalance(state);
  const share = total > 0 ? Math.round((pocket.balance / total) * 100) : 0;
  return (
    <Sheet open onClose={onClose} title={`${pocket.emoji} ${pocket.name}`}>
      <div className={`rounded-[26px] p-5 ${BG[pocket.color]} ring-1 ring-black/5`}>
        <div className="flex items-center gap-3">
          <EmojiBadge emoji={pocket.emoji} size="lg" />
          <div className="min-w-0">
            <div className="text-sm text-ink/60">ยอดในกระเป๋า</div>
            <Baht satang={pocket.balance} hidden={hidden} className="block text-3xl font-bold" />
            <div className="text-xs text-ink/60">คิดเป็น {share}% ของเงินทั้งหมด</div>
          </div>
        </div>
        {pocket.goal && (
          <div className="mt-4">
            <GoalBar pocket={pocket} />
            <p className="mt-1 text-xs text-ink/70">
              {pocket.balance >= pocket.goal
                ? "ถึงเป้าแล้ว เยี่ยมมาก!"
                : `ขาดอีก ${formatBaht(pocket.goal - pocket.balance)} ฿`}
            </p>
          </div>
        )}
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2">
        <ActionButton label="เพิ่มเงิน" onClick={onAdd} icon={<IconPlus />} />
        <ActionButton label="โยกเงิน" onClick={onTransfer} icon={<IconSwap />} disabled={pocket.balance === 0 || state.pockets.length < 2} />
        <ActionButton label="แก้ไข" onClick={onEdit} icon={<IconPencil />} />
      </div>

      <h3 className="mt-6 text-sm font-semibold text-muted">ความเคลื่อนไหว</h3>
      <HistoryList state={state} pocketId={pocket.id} />

      {!pocket.isMain && (
        <button
          type="button"
          onClick={onDelete}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-semibold text-danger hover:bg-danger/5"
        >
          <IconTrash /> ลบกระเป๋านี้
        </button>
      )}
    </Sheet>
  );
}

function ActionButton({
  label,
  icon,
  onClick,
  disabled,
}: {
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex flex-col items-center gap-1.5 rounded-2xl bg-white py-3 text-sm font-medium transition hover:bg-white/70 disabled:opacity-40"
    >
      <span className="grid size-10 place-items-center rounded-full bg-ink text-paper">{icon}</span>
      {label}
    </button>
  );
}

/* ---------- Confirm ---------- */

export function ConfirmSheet({
  title,
  body,
  confirmLabel,
  danger,
  onClose,
  onConfirm,
}: {
  title: string;
  body: React.ReactNode;
  confirmLabel: string;
  danger?: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <Sheet
      open
      onClose={onClose}
      title={title}
      footer={
        <div className="flex gap-2">
          <PrimaryButton variant="ghost" onClick={onClose} data-autofocus="">
            ยกเลิก
          </PrimaryButton>
          <PrimaryButton variant={danger ? "danger" : "ink"} onClick={onConfirm}>
            {confirmLabel}
          </PrimaryButton>
        </div>
      }
    >
      <div className="text-sm leading-relaxed text-ink/80">{body}</div>
    </Sheet>
  );
}

/* ---------- Rename plan ---------- */

export function RenameSheet({ name, onClose, onSave }: { name: string; onClose: () => void; onSave: (n: string) => void }) {
  const [v, setV] = useState(name);
  const id = useId();
  const ok = v.trim().length > 0;
  return (
    <Sheet
      open
      onClose={onClose}
      title="ตั้งชื่อแผน"
      footer={
        <PrimaryButton disabled={!ok} onClick={() => ok && onSave(v.trim())}>
          บันทึก
        </PrimaryButton>
      }
    >
      <label htmlFor={id} className="text-sm font-medium text-muted">
        ชื่อนี้จะใช้เป็นชื่อไฟล์ตอนส่งออก
      </label>
      <input
        id={id}
        data-autofocus=""
        value={v}
        maxLength={40}
        onChange={(e) => setV(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && ok && onSave(v.trim())}
        className="mt-1.5 h-12 w-full rounded-2xl bg-white px-4 outline-none ring-2 ring-transparent focus:ring-ink"
      />
    </Sheet>
  );
}

/* ---------- Export / Import ---------- */

export function ProfileSheet({
  state,
  onClose,
  onExport,
  onImport,
  onRename,
  onSample,
  onReset,
}: {
  state: AppState;
  onClose: () => void;
  onExport: () => void;
  onImport: (s: AppState) => void;
  onRename: () => void;
  onSample: () => void;
  onReset: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [result, setResult] = useState<(ParseResult & { fileName: string }) | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const readFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 2_000_000) {
      setResult({ ok: false, error: "ไฟล์ใหญ่เกินไป (เกิน 2MB)", fileName: file.name });
      return;
    }
    const text = await file.text();
    setResult({ ...parseProfileFile(text), fileName: file.name });
  };

  return (
    <Sheet open onClose={onClose} title="แผนการเงิน">
      <button
        type="button"
        onClick={onRename}
        className="flex w-full items-center justify-between rounded-2xl bg-white p-4 text-left hover:bg-white/70"
      >
        <span>
          <span className="block text-xs text-muted">ชื่อแผน</span>
          <span className="font-semibold">{state.name}</span>
        </span>
        <IconPencil />
      </button>

      <section className="mt-5">
        <h3 className="text-sm font-semibold">ส่งออก (Export)</h3>
        <p className="mt-1 text-sm text-muted">
          บันทึกแผนที่จัดไว้เป็นไฟล์ .json เก็บไว้ในเครื่อง หรือส่งให้คนอื่นเปิดดูได้
        </p>
        <PrimaryButton className="mt-3" onClick={onExport}>
          <IconDownload /> ดาวน์โหลดไฟล์แผน
        </PrimaryButton>
      </section>

      <section className="mt-6">
        <h3 className="text-sm font-semibold">นำเข้า (Import)</h3>
        <p className="mt-1 text-sm text-muted">เปิดไฟล์แผนที่เคยส่งออกไว้ เพื่อดูว่าเคยแบ่งเงินไว้อย่างไร</p>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          className="sr-only"
          onChange={(e) => {
            readFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            readFile(e.dataTransfer.files?.[0]);
          }}
          className={`mt-3 flex w-full flex-col items-center gap-1 rounded-2xl border-2 border-dashed p-5 text-sm transition ${
            dragOver ? "border-ink bg-white" : "border-line hover:border-ink/40"
          }`}
        >
          <IconUpload />
          <span className="font-semibold">เลือกไฟล์ .json</span>
          <span className="text-muted">หรือลากไฟล์มาวางตรงนี้</span>
        </button>

        {result && !result.ok && (
          <p role="alert" className="anim-fade mt-3 rounded-2xl bg-danger/10 p-3 text-sm text-danger">
            {result.fileName}: {result.error}
          </p>
        )}
        {result?.ok && (
          <div className="anim-fade mt-3 rounded-2xl bg-white p-4">
            <div className="text-xs text-muted">{result.fileName}</div>
            <div className="mt-1 font-semibold">{result.state.name}</div>
            <div className="text-sm text-muted">
              {result.state.pockets.length} กระเป๋า · รวม {formatBaht(totalBalance(result.state))} ฿
              {result.exportedAt && <> · ส่งออกเมื่อ {dateFmt.format(new Date(result.exportedAt))}</>}
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {result.state.pockets.map((p) => (
                <span key={p.id} className={`rounded-full px-2.5 py-1 text-xs ${BG[p.color]} ring-1 ring-black/5`}>
                  {p.emoji} {p.name} · {formatBahtShort(p.balance)}
                </span>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted">แผนที่เปิดอยู่ตอนนี้จะถูกแทนที่ ถ้ายังอยากเก็บไว้ ให้ส่งออกก่อน</p>
            <PrimaryButton className="mt-3" variant="lime" onClick={() => onImport(result.state)}>
              เปิดแผนนี้
            </PrimaryButton>
          </div>
        )}
      </section>

      <section className="mt-6 grid grid-cols-2 gap-2 pb-2">
        <PrimaryButton variant="ghost" onClick={onSample} className="text-sm">
          โหลดแผนตัวอย่าง
        </PrimaryButton>
        <PrimaryButton variant="ghost" onClick={onReset} className="text-sm text-danger">
          เริ่มใหม่ทั้งหมด
        </PrimaryButton>
      </section>
    </Sheet>
  );
}
