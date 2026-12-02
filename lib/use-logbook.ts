"use client";

import { useSyncExternalStore } from "react";
import {
  type CatchEntry,
  type ChecklistId,
  type Gear,
  type Settings,
  type SpeciesId,
  type ThemeName,
} from "@/lib/domain";
import { osloToday } from "@/lib/format";
import { emptyBook, loadBook, saveBook, type StoredBook } from "@/lib/storage";
import { applyTheme } from "@/lib/theme";

type LogSnap = { ready: boolean; book: StoredBook };

const serverLog: LogSnap = { ready: false, book: emptyBook() };
let clientLog: LogSnap | null = null;
const listeners = new Set<() => void>();

function emit(next: StoredBook) {
  clientLog = { ready: true, book: next };
  saveBook(next);
  for (const listener of listeners) listener();
}

function currentBook(): StoredBook {
  if (typeof window === "undefined") return serverLog.book;
  if (!clientLog) clientLog = { ready: true, book: loadBook() };
  return clientLog.book;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): LogSnap {
  if (typeof window === "undefined") return serverLog;
  if (!clientLog) clientLog = { ready: true, book: loadBook() };
  return clientLog;
}

function update(recipe: (book: StoredBook) => StoredBook) {
  emit(recipe(currentBook()));
}

export type LogbookApi = {
  ready: boolean;
  settings: Settings;
  gear: Gear[];
  catches: CatchEntry[];
  checklist: StoredBook["checklist"];
  hasExamples: boolean;
  setTheme: (theme: ThemeName) => void;
  saveSettings: (patch: Partial<Omit<Settings, "version" | "prices">>) => void;
  setPrice: (id: SpeciesId, price: number) => void;
  saveGear: (gear: Gear) => void;
  removeGear: (id: string) => void;
  haulGear: (id: string) => void;
  resetGear: (id: string) => void;
  saveCatch: (entry: CatchEntry) => void;
  removeCatch: (id: string) => void;
  toggleCheck: (id: ChecklistId) => void;
  removeExamples: () => void;
  resetAll: () => void;
};

export function useLogbook(): LogbookApi {
  const snap = useSyncExternalStore(subscribe, getSnapshot, () => serverLog);
  const { book, ready } = snap;
  return {
    ready,
    settings: book.settings,
    gear: book.gear,
    catches: book.catches,
    checklist: book.checklist,
    hasExamples: book.gear.some((item) => item.example) || book.catches.some((item) => item.example),
    setTheme: (theme) => {
      applyTheme(theme);
      update((current) => ({ ...current, settings: { ...current.settings, theme } }));
    },
    saveSettings: (patch) => {
      update((current) => ({ ...current, settings: { ...current.settings, ...patch, version: 1 } }));
    },
    setPrice: (id, price) => {
      update((current) => ({
        ...current,
        settings: { ...current.settings, prices: { ...current.settings.prices, [id]: price } },
      }));
    },
    saveGear: (gear) => {
      update((current) => ({
        ...current,
        gear: current.gear.some((item) => item.id === gear.id)
          ? current.gear.map((item) => (item.id === gear.id ? gear : item))
          : [gear, ...current.gear],
      }));
    },
    removeGear: (id) => {
      update((current) => ({ ...current, gear: current.gear.filter((item) => item.id !== id) }));
    },
    haulGear: (id) => {
      const hauledAt = new Date().toISOString();
      update((current) => ({
        ...current,
        gear: current.gear.map((item) => (item.id === id ? { ...item, active: false, hauledAt } : item)),
      }));
    },
    resetGear: (id) => {
      const setAt = new Date().toISOString();
      update((current) => ({
        ...current,
        gear: current.gear.map((item) =>
          item.id === id ? { ...item, active: true, hauledAt: null, setAt, example: false } : item,
        ),
      }));
    },
    saveCatch: (entry) => {
      update((current) => ({
        ...current,
        catches: current.catches.some((item) => item.id === entry.id)
          ? current.catches.map((item) => (item.id === entry.id ? entry : item))
          : [entry, ...current.catches],
      }));
    },
    removeCatch: (id) => {
      update((current) => ({ ...current, catches: current.catches.filter((item) => item.id !== id) }));
    },
    toggleCheck: (id) => {
      const date = osloToday();
      update((current) => {
        const day = { ...(current.checklist[date] ?? {}) };
        day[id] = !day[id];
        return { ...current, checklist: { ...current.checklist, [date]: day } };
      });
    },
    removeExamples: () => {
      update((current) => ({
        ...current,
        gear: current.gear.filter((item) => !item.example),
        catches: current.catches.filter((item) => !item.example),
      }));
    },
    resetAll: () => {
      const fresh = emptyBook();
      applyTheme(fresh.settings.theme);
      emit(fresh);
    },
  };
}
