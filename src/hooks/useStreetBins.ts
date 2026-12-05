import { useEffect, useState } from 'react';
import { parseStreetBins, STREET_BINS_URL, type StreetBin } from '../utils/streetBins';

const STORAGE_KEY = 'layers.streetBins';
/** Set once the visitor has used the toggle, so the how-to-toggle guidance stops showing. */
const GUIDED_KEY = 'layers.streetBins.guided';

// localStorage access lives outside the hook: React Compiler can't analyze try/catch around value blocks
function readSetting(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== 'off';
  } catch {
    return true;
  }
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

/** Whether the visitor has toggled the layer before (first-time guidance shows until then). */
export function useStreetBinsGuided(): [boolean, () => void] {
  const [guided, setGuided] = useState(readGuided);
  const markGuided = () => {
    setGuided(true);
    writeGuided();
  };
  return [guided, markGuided];
}

/** Whether the street-bin layer is shown: on by default, the visitor's choice remembered per device. */
export function useStreetBinsSetting(): [boolean, (shown: boolean) => void] {
  const [shown, setShown] = useState(readSetting);
  const update = (next: boolean) => {
    setShown(next);
    writeSetting(next);
  };
  return [shown, update];
}

/**
 * Street bins, fetched the first time `enabled` is true (the layer is on and Taipei is in view)
 * and kept afterwards. A missing file (before the data branch has it) or a network error leaves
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
