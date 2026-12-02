"use client";

import { useSyncExternalStore } from "react";
import { STORAGE, type ConditionsPayload } from "@/lib/domain";
import { fetchConditions } from "@/lib/fetch-conditions";

export type ConditionsApi = {
  data: ConditionsPayload | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  offline: boolean;
  stale: boolean;
  refresh: () => void;
};

type CondSnap = {
  data: ConditionsPayload | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  offline: boolean;
};

const serverCond: CondSnap = {
  data: null,
  loading: true,
  refreshing: false,
  error: null,
  offline: false,
};

let clientCond: CondSnap = serverCond;
let started = false;
const listeners = new Set<() => void>();

function publish(next: CondSnap) {
  clientCond = next;
  for (const listener of listeners) listener();
}

function readCache(): ConditionsPayload | null {
  try {
    const raw = localStorage.getItem(STORAGE.conditions);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ConditionsPayload;
    if (!parsed || typeof parsed !== "object" || !parsed.verdict || !parsed.fetchedAt) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCache(payload: ConditionsPayload) {
  localStorage.setItem(STORAGE.conditions, JSON.stringify(payload));
}

function isFresh(payload: ConditionsPayload): boolean {
  return new Date(payload.expiresAt).getTime() > Date.now();
}

export function isConditionsStale(payload: ConditionsPayload): boolean {
  return Date.now() - new Date(payload.fetchedAt).getTime() > 3 * 3_600_000;
}

async function refresh(force: boolean) {
  const cached = readCache();
  const online = navigator.onLine;
  if (!online) {
    publish({
      data: cached,
      loading: false,
      refreshing: false,
      offline: true,
      error: cached ? null : "Ingen nett og ingen lagret varsel.",
    });
    return;
  }
  if (cached && isFresh(cached) && !force) {
    publish({ data: cached, loading: false, refreshing: false, offline: false, error: null });
    return;
  }
  publish({
    data: cached,
    loading: !cached,
    refreshing: Boolean(cached),
    offline: false,
    error: null,
  });
  try {
    const body = await fetchConditions();
    writeCache(body);
    publish({ data: body, loading: false, refreshing: false, offline: false, error: null });
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "Kunne ikke hente vær og tidevann.";
    publish({
      data: cached,
      loading: false,
      refreshing: false,
      offline: false,
      error: cached ? `${message} Viser sist lagrede varsel.` : message,
    });
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!started && typeof window !== "undefined") {
    started = true;
    window.addEventListener("online", () => {
      void refresh(false);
    });
    window.addEventListener("offline", () => {
      publish({ ...clientCond, offline: true });
    });
    void refresh(false);
  }
  return () => listeners.delete(listener);
}

export function useConditions(): ConditionsApi {
  const snap = useSyncExternalStore(subscribe, () => clientCond, () => serverCond);
  return {
    ...snap,
    stale: snap.data ? isConditionsStale(snap.data) : false,
    refresh: () => {
      void refresh(true);
    },
  };
}
