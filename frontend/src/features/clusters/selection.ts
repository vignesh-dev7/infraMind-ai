import { useSyncExternalStore } from 'react';

/** The cluster chosen in the UI; undefined means the backend's default. */
const KEY = 'inframind.cluster';
const listeners = new Set<() => void>();

function read(): string | undefined {
  try {
    return window.localStorage.getItem(KEY) ?? undefined;
  } catch {
    return undefined;
  }
}

let selected = read();

export const getSelectedCluster = () => selected;

export function setSelectedCluster(cluster: string | undefined) {
  selected = cluster;
  try {
    if (cluster) window.localStorage.setItem(KEY, cluster);
    else window.localStorage.removeItem(KEY);
  } catch {
    // The choice then lasts only for this page load.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useSelectedCluster = () => useSyncExternalStore(subscribe, getSelectedCluster);
