"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  addMoney,
  createDefaultState,
  createPocket,
  createSampleState,
  deletePocket,
  mainPocket,
  totalBalance,
  transfer,
  updatePocket,
  type AppState,
  type Pocket,
} from "@/lib/model";
import { formatBaht } from "@/lib/money";
import { downloadProfile } from "@/lib/profile";
import { setAppState, useAppState } from "@/lib/store";
import {
  AddMoneySheet,
  ConfirmSheet,
  HistoryList,
  PocketDetailSheet,
  PocketFormSheet,
  ProfileSheet,
  RenameSheet,
  TransferSheet,
} from "./sheets";
import { Baht, FILL, IconDownload, IconEye, IconHand, IconPlus, IconSwap, IconUpload, PocketFace, Sheet } from "./ui";

type SheetState =
  | { kind: "detail"; id: string }
  | { kind: "transfer"; from: string; to: string | null }
  | { kind: "add"; pocket: string }
  | { kind: "form"; id: string | null }
  | { kind: "delete"; id: string }
  | { kind: "profile" }
  | { kind: "rename" }
  | { kind: "reset" }
  | { kind: "sample" }
  | { kind: "history" };

type Drag = {
  id: string;
  x: number;
  y: number;
  offX: number;
  offY: number;
  w: number;
  h: number;
  overId: string | null;
};

type Pending = {
  id: string;
  pointerId: number;
  pointerType: string;
  startX: number;
  startY: number;
  el: HTMLElement;
  timer: ReturnType<typeof setTimeout> | null;
  moved: boolean;
  active: boolean;
};

const LONG_PRESS_MS = 260;
const MOUSE_DRAG_PX = 6;
const TOUCH_SLOP_PX = 10;

function startDrag(p: Pending, x: number, y: number, setDrag: (d: Drag) => void) {
  const r = p.el.getBoundingClientRect();
  p.active = true;
  navigator.vibrate?.(12);
  setDrag({ id: p.id, x, y, offX: x - r.left, offY: y - r.top, w: r.width, h: r.height, overId: null });
}

export default function PocketApp() {
  const state = useAppState();
  if (!state) return <Skeleton />;
  return <App state={state} />;
}

function App({ state }: { state: AppState }) {
  const [sheet, setSheet] = useState<SheetState | null>(null);
  const [hidden, setHidden] = useState(false);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [flash, setFlash] = useState<{ ids: string[]; n: number }>({ ids: [], n: 0 });
  const [toast, setToast] = useState<{ msg: string; undo: AppState | null; n: number } | null>(null);
  const pending = useRef<Pending | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const total = totalBalance(state);
  const main = mainPocket(state);
  const isEmpty = total === 0 && state.pockets.length === 1;
  const close = useCallback(() => setSheet(null), []);
  const find = (id: string) => state.pockets.find((p) => p.id === id);

  const showToast = useCallback((msg: string, undo: AppState | null) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast((t) => ({ msg, undo, n: (t?.n ?? 0) + 1 }));
    toastTimer.current = setTimeout(() => setToast(null), 5000);
  }, []);

  const commit = (next: AppState, msg?: string, flashIds: string[] = []) => {
    const prev = state;
    setAppState(next);
    if (flashIds.length) setFlash((f) => ({ ids: flashIds, n: f.n + 1 }));
    if (msg) showToast(msg, prev);
  };

  /* ---------- drag & drop between pockets ---------- */

  useEffect(() => {
    const hit = (x: number, y: number, self: string) => {
      const el = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-drop-id]");
      const id = el?.dataset.dropId ?? null;
      return id && id !== self ? id : null;
    };

    const onMove = (e: PointerEvent) => {
      const p = pending.current;
      if (!p || e.pointerId !== p.pointerId) return;
      const dist = Math.hypot(e.clientX - p.startX, e.clientY - p.startY);
      if (!p.active) {
        if (p.pointerType === "mouse" || p.pointerType === "pen") {
          if (dist > MOUSE_DRAG_PX) startDrag(p, e.clientX, e.clientY, setDrag);
        } else if (dist > TOUCH_SLOP_PX) {
          // Finger moved before long-press: it's a scroll, not a drag.
          if (p.timer) clearTimeout(p.timer);
          pending.current = null;
        }
        if (dist > MOUSE_DRAG_PX) p.moved = true;
        if (!p.active) return;
      }
      const overId = hit(e.clientX, e.clientY, p.id);
      setDrag((d) => (d ? { ...d, x: e.clientX, y: e.clientY, overId } : d));
      const edge = 70;
      if (e.clientY < edge) window.scrollBy(0, -14);
      else if (e.clientY > window.innerHeight - edge) window.scrollBy(0, 14);
    };

    const onUp = (e: PointerEvent) => {
      const p = pending.current;
      if (!p || e.pointerId !== p.pointerId) return;
      if (p.timer) clearTimeout(p.timer);
      pending.current = null;
      if (p.active) {
        const target = e.type === "pointerup" ? hit(e.clientX, e.clientY, p.id) : null;
        setDrag(null);
        if (target) setSheet({ kind: "transfer", from: p.id, to: target });
      } else if (!p.moved && e.type === "pointerup") {
        setSheet({ kind: "detail", id: p.id });
      }
    };

    // Stop the page from scrolling while a pocket is being dragged on touch screens.
    const onTouchMove = (e: TouchEvent) => {
      if (pending.current?.active) e.preventDefault();
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("touchmove", onTouchMove);
    };
  }, []);

  const onPocketPointerDown = (e: React.PointerEvent<HTMLElement>, pocket: Pocket) => {
    if (e.button !== 0 || pending.current) return;
    const p: Pending = {
      id: pocket.id,
      pointerId: e.pointerId,
      pointerType: e.pointerType,
      startX: e.clientX,
      startY: e.clientY,
      el: e.currentTarget,
      timer: null,
      moved: false,
      active: false,
    };
    if (e.pointerType === "touch") {
      p.timer = setTimeout(() => {
        if (pending.current === p) startDrag(p, p.startX, p.startY, setDrag);
      }, LONG_PRESS_MS);
    }
    pending.current = p;
  };

  /* ---------- render ---------- */

  const dragging = drag ? find(drag.id) : undefined;
  const unallocated = main.balance;
  const others = state.pockets.length > 1;

  return (
    <div className="mx-auto flex w-full max-w-lg flex-1 flex-col px-4 pt-4 pb-28">
      {/* top bar */}
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="grid size-9 place-items-center rounded-xl bg-ink text-lg font-black text-lime">ล</span>
          <span className="text-lg font-bold tracking-tight">ลองแบ่ง ahsbhabsdashdabd</span>
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => {
              downloadProfile(state);
              showToast("ดาวน์โหลดไฟล์แผนแล้ว", null);
            }}
            className="flex h-9 items-center gap-1.5 rounded-full bg-white px-3 text-sm font-medium ring-1 ring-line hover:ring-ink/40"
          >
            <IconDownload /> <span className="hidden sm:inline">ส่งออก</span>
          </button>
          <button
            type="button"
            onClick={() => setSheet({ kind: "profile" })}
            className="flex h-9 items-center gap-1.5 rounded-full bg-white px-3 text-sm font-medium ring-1 ring-line hover:ring-ink/40"
          >
            <IconUpload /> <span className="hidden sm:inline">นำเข้า</span>
          </button>
        </div>
      </header>

      {/* balance card */}
      <section className="mt-4 rounded-[30px] bg-ink p-5 text-paper">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setSheet({ kind: "profile" })}
            className="truncate rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-paper/80 hover:bg-white/15"
          >
            {state.name}
          </button>
          <button
            type="button"
            onClick={() => setHidden((h) => !h)}
            className="grid size-9 place-items-center rounded-full text-paper/70 hover:bg-white/10"
            aria-label={hidden ? "แสดงยอดเงิน" : "ซ่อนยอดเงิน"}
            aria-pressed={hidden}
          >
            <IconEye off={hidden} />
          </button>
        </div>
        <div className="mt-3 text-sm text-paper/60">เงินทั้งหมดในทุกกระเป๋า</div>
        <Baht satang={total} hidden={hidden} className="block text-4xl font-bold tracking-tight" />

        <Distribution state={state} total={total} />

        <div className="mt-5 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setSheet({ kind: "add", pocket: main.id })}
            className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-lime font-semibold text-ink transition hover:brightness-95 active:scale-[0.98]"
          >
            <IconPlus /> เพิ่มเงิน
          </button>
          <button
            type="button"
            disabled={!others || total === 0}
            onClick={() => {
              const from = main.balance > 0 ? main : state.pockets.find((p) => p.balance > 0) ?? main;
              setSheet({ kind: "transfer", from: from.id, to: null });
            }}
            className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-white/10 font-semibold transition hover:bg-white/15 active:scale-[0.98] disabled:opacity-40"
          >
            <IconSwap /> โยกเงิน
          </button>
        </div>
      </section>

      {isEmpty ? (
        <Onboarding
          onAdd={() => setSheet({ kind: "add", pocket: main.id })}
          onSample={() => commit(createSampleState(), "โหลดแผนตัวอย่างแล้ว")}
        />
      ) : (
        others &&
        unallocated > 0 && (
          <p className="mt-4 rounded-2xl bg-white px-4 py-3 text-sm ring-1 ring-line">
            ยังมี <b className="tabular-nums">{hidden ? "••••" : formatBaht(unallocated)} ฿</b> อยู่ในกระเป๋าหลักที่ยังไม่ได้แบ่ง
            ลองลากกระเป๋าหลักไปวางบนกระเป๋าอื่นดู
          </p>
        )
      )}

      {/* pockets */}
      <div className="mt-6 flex items-end justify-between">
        <h2 className="text-lg font-bold">กระเป๋าของฉัน</h2>
        <button type="button" onClick={() => setSheet({ kind: "history" })} className="text-sm font-medium text-muted hover:text-ink">
          ความเคลื่อนไหว
        </button>
      </div>
      <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
        <IconHand />
        <span>
          <span className="hidden pointer-fine:inline">คลิกค้างแล้วลาก</span>
          <span className="pointer-fine:hidden">กดค้างแล้วลาก</span>
          กระเป๋าไปวางบนอีกใบ เพื่อโยกเงิน
        </span>
      </p>

      <ul className="mt-3 grid grid-cols-2 gap-3">
        {state.pockets.map((p) => {
          const isSource = drag?.id === p.id;
          const isOver = drag?.overId === p.id;
          const flashing = flash.ids.includes(p.id);
          return (
            <li key={p.id} data-drop-id={p.id} className="relative">
              <button
                type="button"
                key={flashing ? `f${flash.n}` : "n"}
                onPointerDown={(e) => onPocketPointerDown(e, p)}
                onClick={(e) => e.detail === 0 && setSheet({ kind: "detail", id: p.id })}
                onContextMenu={(e) => e.preventDefault()}
                aria-label={`${p.name} ${hidden ? "" : `${formatBaht(p.balance)} บาท`} — เปิดรายละเอียด`}
                className={`no-callout block w-full touch-manipulation rounded-[26px] transition duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${
                  isSource ? "scale-95 opacity-30" : ""
                } ${isOver ? "scale-[1.04] ring-4 ring-ink" : ""} ${
                  drag && !isSource && !isOver ? "opacity-90" : ""
                } ${flashing ? "anim-pop" : ""} ${drag ? "cursor-grabbing" : "cursor-grab"}`}
              >
                <PocketFace pocket={p} hidden={hidden} />
              </button>
              {isOver && dragging && (
                <span className="pointer-events-none absolute inset-x-2 -top-3 z-10 rounded-full bg-ink px-2 py-1 text-center text-[11px] font-semibold text-lime">
                  ปล่อยเพื่อโยกเงินมาที่นี่
                </span>
              )}
            </li>
          );
        })}
        <li>
          <button
            type="button"
            onClick={() => setSheet({ kind: "form", id: null })}
            className="flex h-full min-h-40 w-full flex-col items-center justify-center gap-2 rounded-[26px] border-2 border-dashed border-ink/20 text-sm font-semibold text-ink/60 transition hover:border-ink/50 hover:text-ink"
          >
            <span className="grid size-11 place-items-center rounded-full bg-ink text-paper">
              <IconPlus />
            </span>
            สร้างกระเป๋า
          </button>
        </li>
      </ul>

      {/* drag ghost + hint */}
      {drag && dragging && (
        <>
          <div className="anim-fade pointer-events-none fixed inset-x-0 top-3 z-50 flex justify-center px-4">
            <div className="rounded-full bg-ink px-4 py-2 text-sm font-medium text-paper shadow-lg">
              {drag.overId
                ? `โยกจาก ${dragging.name} → ${find(drag.overId)?.name}`
                : `ลาก ${dragging.emoji} ${dragging.name} ไปวางบนกระเป๋าปลายทาง`}
            </div>
          </div>
          <div
            className="pointer-events-none fixed z-50 drop-shadow-2xl"
            style={{
              left: drag.x - drag.offX,
              top: drag.y - drag.offY,
              width: drag.w,
              height: drag.h,
              transform: `scale(${drag.overId ? 0.82 : 1.05}) rotate(-3deg)`,
              transition: "transform 120ms ease-out",
            }}
          >
            <PocketFace pocket={dragging} hidden={hidden} />
          </div>
        </>
      )}

      {/* toast */}
      {toast && (
        <div key={toast.n} className="anim-sheet fixed inset-x-0 bottom-4 z-30 flex justify-center px-4">
          <div role="status" className="flex max-w-md items-center gap-3 rounded-2xl bg-ink py-2.5 pr-2.5 pl-4 text-sm text-paper shadow-xl">
            <span>{toast.msg}</span>
            {toast.undo && (
              <button
                type="button"
                onClick={() => {
                  setAppState(toast.undo!);
                  setToast(null);
                }}
                className="rounded-xl bg-white/10 px-3 py-1.5 font-semibold text-lime hover:bg-white/15"
              >
                เลิกทำ
              </button>
            )}
          </div>
        </div>
      )}

      {/* sheets */}
      {sheet?.kind === "detail" && find(sheet.id) && (
        <PocketDetailSheet
          state={state}
          pocket={find(sheet.id)!}
          hidden={hidden}
          onClose={close}
          onAdd={() => setSheet({ kind: "add", pocket: sheet.id })}
          onTransfer={() => setSheet({ kind: "transfer", from: sheet.id, to: null })}
          onEdit={() => setSheet({ kind: "form", id: sheet.id })}
          onDelete={() => setSheet({ kind: "delete", id: sheet.id })}
        />
      )}

      {sheet?.kind === "transfer" && find(sheet.from) && (
        <TransferSheet
          state={state}
          initialFrom={sheet.from}
          initialTo={sheet.to}
          onClose={close}
          onConfirm={(from, to, amount) => {
            commit(
              transfer(state, from, to, amount),
              `โยก ${formatBaht(amount)} ฿ ไป ${find(to)?.name} แล้ว`,
              [from, to],
            );
            close();
          }}
        />
      )}

      {sheet?.kind === "add" && (
        <AddMoneySheet
          state={state}
          initialPocket={find(sheet.pocket) ? sheet.pocket : main.id}
          onClose={close}
          onConfirm={(id, amount, note) => {
            commit(addMoney(state, id, amount, note), `เพิ่ม ${formatBaht(amount)} ฿ เข้า ${find(id)?.name} แล้ว`, [id]);
            close();
          }}
        />
      )}

      {sheet?.kind === "form" && (
        <PocketFormSheet
          pocket={sheet.id ? find(sheet.id) ?? null : null}
          onClose={close}
          onSave={(draft) => {
            if (sheet.id) {
              commit(updatePocket(state, sheet.id, draft), "บันทึกแล้ว", [sheet.id]);
              setSheet({ kind: "detail", id: sheet.id });
            } else {
              const r = createPocket(state, draft);
              commit(r.state, `สร้างกระเป๋า ${draft.name} แล้ว`, [r.id]);
              close();
            }
          }}
        />
      )}

      {sheet?.kind === "delete" && find(sheet.id) && (
        <ConfirmSheet
          title="ลบกระเป๋านี้?"
          danger
          confirmLabel="ลบ"
          body={
            find(sheet.id)!.balance > 0 ? (
              <>
                เงิน <b>{formatBaht(find(sheet.id)!.balance)} ฿</b> ใน {find(sheet.id)!.name} จะถูกย้ายกลับไปที่
                {" "}{main.emoji} {main.name}
              </>
            ) : (
              <>กระเป๋า {find(sheet.id)!.name} ไม่มีเงินอยู่ ลบได้เลย</>
            )
          }
          onClose={() => setSheet({ kind: "detail", id: sheet.id })}
          onConfirm={() => {
            commit(deletePocket(state, sheet.id), "ลบกระเป๋าแล้ว", [main.id]);
            close();
          }}
        />
      )}

      {sheet?.kind === "profile" && (
        <ProfileSheet
          state={state}
          onClose={close}
          onExport={() => {
            downloadProfile(state);
            showToast("ดาวน์โหลดไฟล์แผนแล้ว", null);
          }}
          onImport={(s) => {
            commit(s, `เปิดแผน "${s.name}" แล้ว`);
            close();
          }}
          onRename={() => setSheet({ kind: "rename" })}
          onSample={() => setSheet({ kind: "sample" })}
          onReset={() => setSheet({ kind: "reset" })}
        />
      )}

      {sheet?.kind === "rename" && (
        <RenameSheet
          name={state.name}
          onClose={() => setSheet({ kind: "profile" })}
          onSave={(name) => {
            commit({ ...state, name });
            setSheet({ kind: "profile" });
          }}
        />
      )}

      {sheet?.kind === "sample" && (
        <ConfirmSheet
          title="โหลดแผนตัวอย่าง?"
          confirmLabel="โหลดเลย"
          body="แผนที่เปิดอยู่จะถูกแทนที่ด้วยตัวอย่างการแบ่งเงินเดือน 25,000 บาท (กดเลิกทำได้ทันทีหลังโหลด)"
          onClose={() => setSheet({ kind: "profile" })}
          onConfirm={() => {
            commit(createSampleState(), "โหลดแผนตัวอย่างแล้ว");
            close();
          }}
        />
      )}

      {sheet?.kind === "reset" && (
        <ConfirmSheet
          title="เริ่มใหม่ทั้งหมด?"
          danger
          confirmLabel="ล้างแผน"
          body="กระเป๋าและยอดเงินทั้งหมดจะถูกลบ เหลือแค่กระเป๋าหลักว่างๆ ถ้าอยากเก็บไว้ ส่งออกไฟล์ก่อนนะ"
          onClose={() => setSheet({ kind: "profile" })}
          onConfirm={() => {
            commit(createDefaultState(), "ล้างแผนแล้ว");
            close();
          }}
        />
      )}

      {sheet?.kind === "history" && (
        <Sheet open onClose={close} title="ความเคลื่อนไหวทั้งหมด">
          <HistoryList state={state} pocketId={null} />
        </Sheet>
      )}
    </div>
  );
}

function Distribution({ state, total }: { state: AppState; total: number }) {
  if (total === 0) return null;
  const parts = state.pockets.filter((p) => p.balance > 0);
  return (
    <div className="mt-4">
      <div className="flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full bg-white/10" role="img" aria-label="สัดส่วนเงินในแต่ละกระเป๋า">
        {parts.map((p) => (
          <div
            key={p.id}
            className={`h-full transition-[width] duration-500 ${p.isMain ? "bg-paper" : FILL[p.color]}`}
            style={{ width: `${(p.balance / total) * 100}%` }}
          />
        ))}
      </div>
      <ul className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-paper/70">
        {parts.map((p) => (
          <li key={p.id} className="flex items-center gap-1.5">
            <span className={`size-2 rounded-full ${p.isMain ? "bg-paper" : FILL[p.color]}`} />
            {p.name} <span className="tabular-nums text-paper">{Math.round((p.balance / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Onboarding({ onAdd, onSample }: { onAdd: () => void; onSample: () => void }) {
  const steps = [
    ["ใส่เงิน", "เช่น เงินเดือนที่ได้ เงินจะเข้ากระเป๋าหลักก่อน"],
    ["สร้างกระเป๋า", "แยกตามเรื่องที่ใช้ เช่น ค่ากิน ค่าเดินทาง เงินออม"],
    ["ลากแบ่ง", "ลากกระเป๋าหลักไปวางบนกระเป๋าอื่น เพื่อโยกเงินเข้าไป"],
  ];
  return (
    <section className="mt-4 rounded-[26px] bg-white p-5 ring-1 ring-line">
      <h2 className="font-bold">แบ่งเงินเป็นกระเป๋า ทำยังไง?</h2>
      <ol className="mt-3 space-y-3">
        {steps.map(([t, d], i) => (
          <li key={t} className="flex gap-3">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-lime text-sm font-bold">{i + 1}</span>
            <span>
              <span className="block text-sm font-semibold">{t}</span>
              <span className="text-sm text-muted">{d}</span>
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button type="button" onClick={onAdd} className="h-11 rounded-2xl bg-ink text-sm font-semibold text-paper">
          ใส่เงินก้อนแรก
        </button>
        <button type="button" onClick={onSample} className="h-11 rounded-2xl bg-ink/5 text-sm font-semibold hover:bg-ink/10">
          ดูแผนตัวอย่าง
        </button>
      </div>
    </section>
  );
}

function Skeleton() {
  return (
    <div className="mx-auto w-full max-w-lg px-4 pt-4" aria-busy="true">
      <div className="h-9 w-32 rounded-xl bg-ink/5" />
      <div className="mt-4 h-56 rounded-[30px] bg-ink/90" />
      <div className="mt-6 grid grid-cols-2 gap-3">
        <div className="h-40 rounded-[26px] bg-ink/5" />
        <div className="h-40 rounded-[26px] bg-ink/5" />
      </div>
    </div>
  );
}
