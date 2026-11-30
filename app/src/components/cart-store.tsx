"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";

export type CartLine = { itemId: number; qty: number };

type CartContextValue = {
  ready: boolean;
  lines: CartLine[];
  count: number;
  setQty: (itemId: number, qty: number) => void;
  add: (itemId: number, qty: number) => void;
  remove: (itemId: number) => void;
  clear: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);
const STORAGE_KEY = "md_cart_v1";

const round2 = (n: number) => Math.round(n * 100) / 100;

/** The cart lives in a small external store so every component sees the same lines. */
type Listener = () => void;
const EMPTY: CartLine[] = [];
const listeners = new Set<Listener>();
let lines: CartLine[] | null = null; // null until first read on the client

function readStorage(): CartLine[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (l): l is { itemId: number; qty: number } =>
          !!l &&
          typeof l === "object" &&
          typeof (l as { itemId?: unknown }).itemId === "number" &&
          typeof (l as { qty?: unknown }).qty === "number" &&
          (l as { qty: number }).qty > 0,
      )
      .map((l) => ({ itemId: l.itemId, qty: round2(l.qty) }));
  } catch {
    return [];
  }
}

function current(): CartLine[] {
  if (lines === null) lines = readStorage();
  return lines;
}

function notify(): void {
  listeners.forEach((l) => l());
}

function getSnapshot(): CartLine[] {
  return lines ?? EMPTY;
}

function getServerSnapshot(): CartLine[] {
  return EMPTY;
}

/** False until the saved cart has been read on the client, so pages wait instead of showing an empty cart. */
function getReady(): boolean {
  return lines !== null;
}
function getReadyServer(): boolean {
  return false;
}

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function commit(next: CartLine[]): void {
  lines = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage can be unavailable in private modes. The cart still works for the session.
  }
  notify();
}

let initialised = false;


export function CartProvider({ children }: { children: ReactNode }) {
  const stored = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const ready = useSyncExternalStore(subscribe, getReady, getReadyServer);

  // Read the saved cart once on the client. Until then every consumer sees an empty, not-ready cart.
  useEffect(() => {
    if (initialised) return;
    initialised = true;
    current();
    notify();
  }, []);

  const setQty = useCallback((itemId: number, qty: number) => {
    const q = round2(qty);
    const prev = current();
    const next =
      q <= 0
        ? prev.filter((l) => l.itemId !== itemId)
        : prev.some((l) => l.itemId === itemId)
          ? prev.map((l) => (l.itemId === itemId ? { ...l, qty: q } : l))
          : [...prev, { itemId, qty: q }];
    commit(next);
  }, []);

  const add = useCallback(
    (itemId: number, qty: number) => {
      const existing = current().find((l) => l.itemId === itemId)?.qty ?? 0;
      setQty(itemId, existing + qty);
    },
    [setQty],
  );

  const remove = useCallback(
    (itemId: number) => commit(current().filter((l) => l.itemId !== itemId)),
    [],
  );

  const clear = useCallback(() => commit([]), []);

  const count = useMemo(() => stored.length, [stored]);

  return (
    <CartContext.Provider value={{ ready, lines: stored, count, setQty, add, remove, clear }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}
