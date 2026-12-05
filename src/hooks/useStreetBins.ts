import { useEffect, useState } from 'react';
import { parseStreetBins, STREET_BINS_URL, type StreetBin } from '../utils/streetBins';

const STORAGE_KEY = 'layers.streetBins';
/** `?bins=1` (links from the static /bins/ pages) shows bins for this visit without saving it. */
export const BINS_URL_PARAM = 'bins';
/** Set once the visitor has used the toggle or answered the discovery callout, so first-time guidance stops showing. */
const GUIDED_KEY = 'layers.streetBins.guided';

// localStorage access lives outside the hook: React Compiler can't analyze try/catch around value blocks
function readSetting(): boolean {
  if (new URLSearchParams(window.location.search).get(BINS_URL_PARAM) === '1') return true;
  try {
    return localStorage.getItem(STORAGE_KEY) === 'on';
  } catch {
    return false;
  }
}

/** The visitor's own choice replaces a `?bins=1` deep link, so a shared URL matches what they chose. */
function clearUrlParam() {
  const params = new URLSearchParams(window.location.search);
  if (!params.has(BINS_URL_PARAM)) return;
  params.delete(BINS_URL_PARAM);
  const query = params.toString();
  window.history.replaceState(window.history.state, '', `${window.location.pathname}${query ? `?${query}` : ''}`);
}

function writeSetting(shown: boolean) {
  try {
    localStorage.setItem(STORAGE_KEY, shown ? 'on' : 'off');
  } catch {
    // Private mode: the choice just isn't remembered
  }
}

function readGuided(): boolean {
  try {
    return localStorage.getItem(GUIDED_KEY) === '1';
  } catch {
    return false;
  }
}

function writeGuided() {
  try {
    localStorage.setItem(GUIDED_KEY, '1');
  } catch {
    // Private mode: the guidance just shows again next visit
  }
}

/** Whether the visitor has used the toggle or the discovery callout (first-time guidance shows until then). */
export function useStreetBinsGuided(): [boolean, () => void] {
  const [guided, setGuided] = useState(readGuided);
  const markGuided = () => {
    setGuided(true);
    writeGuided();
  };
  return [guided, markGuided];
}

/**
 * Whether the street-bin layer is shown: off by default (or on for a `?bins=1` link), the
 * visitor's choice remembered per device.
 */
export function useStreetBinsSetting(): [boolean, (shown: boolean) => void] {
  const [shown, setShown] = useState(readSetting);
  const update = (next: boolean) => {
    setShown(next);
    writeSetting(next);
    clearUrlParam();
  };
  return [shown, update];
}

/**
 * Street bins, fetched the first time `enabled` is true (Taipei is in view and the layer is on,
 * or a first-time visitor might be offered it) and kept afterwards. A missing file (before the data branch has it) or a network error leaves
 * the list empty, which the map shows as no bins.
 */
export function useStreetBins(enabled: boolean): StreetBin[] {
  const [bins, setBins] = useState<StreetBin[] | null>(null);
  const [requested, setRequested] = useState(false);
  if (enabled && !requested) setRequested(true);

  useEffect(() => {
    if (!requested) return;
    let cancelled = false;
    fetch(STREET_BINS_URL)
      .then(res => (res.ok ? res.json() : []))
      .then(rows => !cancelled && setBins(parseStreetBins(Array.isArray(rows) ? rows : [])))
      .catch(() => !cancelled && setBins([]));
    return () => {
      cancelled = true;
    };
  }, [requested]);

  return bins ?? [];
}
