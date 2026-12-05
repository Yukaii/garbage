/**
 * Taipei's pedestrian trash bins (臺北市行人專用清潔箱, https://data.gov.tw/dataset/121355).
 *
 * Two Big5 CSV resources with the same columns (行政區,地址,經度,緯度,備註,設置單位):
 * - street: kerbside bins placed by the EPA, exact positions
 * - venue: MRT stations, parks and markets, one row per venue with a count in 備註 ("7處")
 *   and approximate coordinates; the bins themselves are installed by the venue
 *
 * The data branch keeps the upstream rows (Chinese column names) plus `kind`.
 */

const DATASET = 'https://data.taipei/api/dataset/a835f3ba-7f50-4b0d-91a6-9df128632d1c/resource';
export const STREET_BIN_RESOURCES = {
  street: `${DATASET}/267d550f-c6ec-46e0-b8af-fd5a464eb098/download`,
  venue: `${DATASET}/2030d728-9597-437d-81a4-cf2a44c7f114/download`,
} as const;

export type StreetBinKind = keyof typeof STREET_BIN_RESOURCES;

export interface StreetBinRow {
  行政區: string;
  地址: string;
  經度: number;
  緯度: number;
  備註: string;
  設置單位: string;
  kind: StreetBinKind;
}

const COLUMNS = ['行政區', '地址', '經度', '緯度', '備註', '設置單位'] as const;

/** Minimal RFC 4180 parser: quoted fields, doubled quotes, CRLF. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += ch;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter(r => r.some(cell => cell.trim()));
}

/** Drop a closing parenthesis with no opening one: "台大站4號出入口)" → "台大站4號出入口" */
export function balanceParens(address: string): string {
  let depth = 0;
  let out = '';
  for (const ch of address) {
    if (ch === '(' || ch === '（') depth++;
    else if (ch === ')' || ch === '）') {
      if (depth === 0) continue;
      depth--;
    }
    out += ch;
  }
  return out.trim();
}

/** Taipei's longitudes are ~121.5 and latitudes ~25.0; a row with them swapped is repaired. */
function coordinates(lngText: string, latText: string): { lng: number; lat: number } {
  const a = Number(lngText);
  const b = Number(latText);
  return a < 90 && b > 90 ? { lng: b, lat: a } : { lng: a, lat: b };
}

/** Parse one decoded CSV resource. Throws if the header changed (a schema change must fail loudly). */
export function parseStreetBinCsv(text: string, kind: StreetBinKind): StreetBinRow[] {
  const [header, ...rows] = parseCsv(text.replace(/^﻿/, ''));
  const names = header?.map(name => name.trim());
  if (!names || COLUMNS.some((column, i) => names[i] !== column)) {
    throw new Error(`Unexpected ${kind} bin CSV header: ${JSON.stringify(names)}`);
  }
  return rows.map(cells => {
    const { lng, lat } = coordinates(cells[2] ?? '', cells[3] ?? '');
    return {
      行政區: (cells[0] ?? '').trim(),
      地址: balanceParens(cells[1] ?? ''),
      經度: lng,
      緯度: lat,
      備註: (cells[4] ?? '').trim(),
      設置單位: (cells[5] ?? '').trim(),
      kind,
    };
  });
}

/** Download and decode a Big5 resource (data.taipei serves `text/csv;charset=BIG-5`). */
async function fetchBig5(url: string, { retries = 3, timeoutMs = 60_000 } = {}): Promise<string> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
      if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
      return new TextDecoder('big5').decode(await res.arrayBuffer());
    } catch (error) {
      lastError = error;
      console.warn(`  attempt ${attempt}/${retries} failed for ${url}: ${(error as Error).message}`);
      if (attempt < retries) await Bun.sleep(2_000 * 2 ** (attempt - 1));
    }
  }
  throw new Error(`Giving up on ${url}: ${(lastError as Error)?.message}`);
}

export async function fetchStreetBins(): Promise<StreetBinRow[]> {
  const rows: StreetBinRow[] = [];
  for (const kind of Object.keys(STREET_BIN_RESOURCES) as StreetBinKind[]) {
    rows.push(...parseStreetBinCsv(await fetchBig5(STREET_BIN_RESOURCES[kind]), kind));
  }
  return rows;
}
