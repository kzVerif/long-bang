"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import type { Pocket, PocketColor } from "@/lib/model";
import { formatBaht, sanitizeAmountInput } from "@/lib/money";

/* Static class maps so Tailwind can see every class. */
export const BG: Record<PocketColor, string> = {
  peach: "bg-pocket-peach",
  mint: "bg-pocket-mint",
  sky: "bg-pocket-sky",
  lilac: "bg-pocket-lilac",
  butter: "bg-pocket-butter",
  rose: "bg-pocket-rose",
  sand: "bg-pocket-sand",
  aqua: "bg-pocket-aqua",
};
export const FILL: Record<PocketColor, string> = {
  peach: "bg-pocket-peach-ink",
  mint: "bg-pocket-mint-ink",
  sky: "bg-pocket-sky-ink",
  lilac: "bg-pocket-lilac-ink",
  butter: "bg-pocket-butter-ink",
  rose: "bg-pocket-rose-ink",
  sand: "bg-pocket-sand-ink",
  aqua: "bg-pocket-aqua-ink",
};
export const COLOR_LABEL: Record<PocketColor, string> = {
  peach: "ส้มพีช",
  mint: "เขียวมินต์",
  sky: "ฟ้า",
  lilac: "ม่วง",
  butter: "เหลือง",
  rose: "ชมพู",
  sand: "ขาว",
  aqua: "เขียวน้ำทะเล",
};

export function Baht({ satang, hidden, className = "" }: { satang: number; hidden?: boolean; className?: string }) {
  return (
    <span className={`tabular-nums ${className}`}>
      {hidden ? "••••••" : formatBaht(satang)}
      <span className="ml-1 text-[0.7em] font-medium opacity-60">฿</span>
    </span>
  );
}

export function GoalBar({ pocket, className = "" }: { pocket: Pocket; className?: string }) {
  if (!pocket.goal) return null;
  const pct = Math.min(100, (pocket.balance / pocket.goal) * 100);
  return (
    <div className={className}>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-ink/10">
        <div className={`h-full rounded-full ${FILL[pocket.color]}`} style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-ink/60">
        <span>เป้า {formatBaht(pocket.goal)}</span>
        <span className="tabular-nums">{Math.floor(pct)}%</span>
      </div>
    </div>
  );
}

export function EmojiBadge({ emoji, size = "md" }: { emoji: string; size?: "sm" | "md" | "lg" }) {
  const s = { sm: "size-9 text-lg", md: "size-11 text-2xl", lg: "size-16 text-4xl" }[size];
  return (
    <span className={`grid shrink-0 place-items-center rounded-2xl bg-white/80 shadow-[inset_0_0_0_1px_rgb(0_0_0/0.06)] ${s}`}>
      <span aria-hidden>{emoji}</span>
    </span>
  );
}

/** Visual body of a pocket — used by grid tiles and the drag ghost. */
export function PocketFace({ pocket, hidden }: { pocket: Pocket; hidden?: boolean }) {
  return (
    <div
      className={`relative flex h-full min-h-40 flex-col rounded-[26px] p-4 text-left ${BG[pocket.color]} ${
        pocket.isMain ? "ring-2 ring-ink" : "ring-1 ring-black/5"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <EmojiBadge emoji={pocket.emoji} />
        {pocket.isMain && (
          <span className="rounded-full bg-ink px-2 py-0.5 text-[11px] font-semibold text-lime">หลัก</span>
        )}
      </div>
      <div className="mt-auto pt-3">
        <div className="truncate text-sm font-medium text-ink/70">{pocket.name}</div>
        <Baht satang={pocket.balance} hidden={hidden} className="block text-xl font-bold leading-tight" />
        <GoalBar pocket={pocket} className="mt-2" />
      </div>
    </div>
  );
}

export function PocketRow({ pocket, right, hidden }: { pocket: Pocket; right?: ReactNode; hidden?: boolean }) {
  return (
    <div className={`flex items-center gap-3 rounded-2xl p-3 ${BG[pocket.color]} ring-1 ring-black/5`}>
      <EmojiBadge emoji={pocket.emoji} size="sm" />
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-semibold">{pocket.name}</div>
        <Baht satang={pocket.balance} hidden={hidden} className="text-xs text-ink/70" />
      </div>
      {right}
    </div>
  );
}

/* ---------- Bottom sheet ---------- */

export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const t = setTimeout(() => {
      const first = panelRef.current?.querySelector<HTMLElement>("[data-autofocus]");
      (first ?? panelRef.current)?.focus();
    }, 60);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      prevFocus?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center">
      <div className="anim-fade absolute inset-0 bg-ink/45 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="anim-sheet relative flex max-h-[92dvh] w-full max-w-md flex-col rounded-t-[30px] bg-paper shadow-2xl outline-none sm:rounded-[30px]"
      >
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-ink/15 sm:hidden" aria-hidden />
        <div className="flex items-center justify-between gap-3 px-5 pt-3 pb-2">
          <h2 id={titleId} className="text-lg font-bold">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="grid size-9 place-items-center rounded-full bg-ink/5 hover:bg-ink/10"
            aria-label="ปิด"
          >
            <IconX />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4">{children}</div>
        {footer && <div className="border-t border-line px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">{footer}</div>}
      </div>
    </div>
  );
}

export function PrimaryButton({
  children,
  className = "",
  variant = "ink",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "ink" | "lime" | "danger" | "ghost" }) {
  const v = {
    ink: "bg-ink text-paper hover:bg-ink-2 disabled:bg-ink/25",
    lime: "bg-lime text-ink hover:brightness-95 disabled:opacity-40",
    danger: "bg-danger text-white hover:brightness-95 disabled:opacity-40",
    ghost: "bg-ink/5 text-ink hover:bg-ink/10 disabled:opacity-40",
  }[variant];
  return (
    <button
      type="button"
      className={`flex h-13 w-full items-center justify-center gap-2 rounded-2xl px-5 text-base font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed ${v} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

/* ---------- Amount field ---------- */

export function AmountField({
  value,
  onChange,
  label,
  error,
  autoFocus,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
  error?: string | null;
  autoFocus?: boolean;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium text-muted">
        {label}
      </label>
      <div
        className={`mt-1.5 flex items-baseline gap-2 rounded-2xl bg-white px-4 py-3 ring-2 transition focus-within:ring-ink ${
          error ? "ring-danger" : "ring-transparent"
        }`}
      >
        <input
          id={id}
          data-autofocus={autoFocus ? "" : undefined}
          inputMode="decimal"
          autoComplete="off"
          placeholder="0"
          value={value}
          onChange={(e) => onChange(sanitizeAmountInput(e.target.value))}
          className="w-full min-w-0 bg-transparent text-4xl font-bold tabular-nums outline-none placeholder:text-ink/20"
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-err` : undefined}
        />
        <span className="text-2xl font-semibold text-muted">฿</span>
      </div>
      {error && (
        <p id={`${id}-err`} className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export function Chip({ children, onClick, active }: { children: ReactNode; onClick: () => void; active?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-9 shrink-0 rounded-full px-3.5 text-sm font-medium transition ${
        active ? "bg-ink text-paper" : "bg-white text-ink ring-1 ring-line hover:ring-ink/40"
      }`}
    >
      {children}
    </button>
  );
}

/* ---------- Icons ---------- */

const svg = {
  width: 20,
  height: 20,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

export const IconX = () => (
  <svg {...svg}>
    <path d="M18 6 6 18M6 6l12 12" />
  </svg>
);
export const IconPlus = () => (
  <svg {...svg}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);
export const IconEye = ({ off }: { off?: boolean }) => (
  <svg {...svg}>
    {off ? (
      <>
        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
        <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
        <path d="m1 1 22 22" />
      </>
    ) : (
      <>
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8Z" />
        <circle cx="12" cy="12" r="3" />
      </>
    )}
  </svg>
);
export const IconArrowDown = () => (
  <svg {...svg}>
    <path d="M12 5v14M19 12l-7 7-7-7" />
  </svg>
);
export const IconSwap = () => (
  <svg {...svg}>
    <path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4" />
  </svg>
);
export const IconDownload = () => (
  <svg {...svg}>
    <path d="M12 3v12M7 10l5 5 5-5M5 21h14" />
  </svg>
);
export const IconUpload = () => (
  <svg {...svg}>
    <path d="M12 21V9M7 14l5-5 5 5M5 3h14" />
  </svg>
);
export const IconMore = () => (
  <svg {...svg}>
    <circle cx="5" cy="12" r="1.2" />
    <circle cx="12" cy="12" r="1.2" />
    <circle cx="19" cy="12" r="1.2" />
  </svg>
);
export const IconPencil = () => (
  <svg {...svg}>
    <path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
  </svg>
);
export const IconTrash = () => (
  <svg {...svg}>
    <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />
  </svg>
);
export const IconHand = () => (
  <svg {...svg}>
    <path d="M18 11V6a2 2 0 0 0-4 0M14 10V4a2 2 0 0 0-4 0v2M10 10.5V6a2 2 0 0 0-4 0v8" />
    <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />
  </svg>
);
