/** One measurable region of an expanded dropdown (window coordinates). */
export interface DropdownHitArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface OpenDropdown {
  /**
   * Attempts to close. Returns false when the select is latched against
   * duplicate deliveries of the just-used press (the flicker source) —
   * the caller must then treat the dropdown as still open.
   */
  close: () => boolean;
  triggerArea: DropdownHitArea | null;
  listAreas: DropdownHitArea[];
}

const openDropdowns: OpenDropdown[] = [];

export interface OpenDropdownHandle {
  unregister: () => void;
  /** Publish/refresh the trigger region once measured. */
  setTriggerArea: (area: DropdownHitArea) => void;
  /** Publish/refresh the option-list regions once laid out. */
  setListAreas: (areas: DropdownHitArea[]) => void;
}

function contains(
  area: DropdownHitArea,
  pageX: number,
  pageY: number,
): boolean {
  return (
    pageX >= area.x &&
    pageX <= area.x + area.width &&
    pageY >= area.y &&
    pageY <= area.y + area.height
  );
}

/**
 * Selects register their close callback while expanded. Opening one closes
 * any already-open sibling so only one dropdown is ever expanded.
 */
export function registerOpenDropdown(close: () => boolean): OpenDropdownHandle {
  const entry: OpenDropdown = { close, triggerArea: null, listAreas: [] };
  for (const other of [...openDropdowns]) {
    if (other !== entry) {
      other.close();
    }
  }
  openDropdowns.push(entry);
  return {
    unregister: () => {
      const index = openDropdowns.indexOf(entry);
      if (index >= 0) {
        openDropdowns.splice(index, 1);
      }
    },
    setTriggerArea: (area: DropdownHitArea) => {
      entry.triggerArea = area;
    },
    setListAreas: (areas: DropdownHitArea[]) => {
      entry.listAreas = areas;
    },
  };
}

/**
 * True when the press point lands anywhere on an expanded dropdown's own UI
 * (trigger or option list). Hosts must let these presses reach the select:
 * option rows need their taps, and the trigger's own toggle — guarded
 * against duplicate deliveries — decides open/close itself.
 */
export function isPressInsideOpenDropdown(
  pageX: number,
  pageY: number,
): boolean {
  return openDropdowns.some(
    (entry) =>
      (entry.triggerArea !== null &&
        contains(entry.triggerArea, pageX, pageY)) ||
      entry.listAreas.some((area) => contains(area, pageX, pageY)),
  );
}

/**
 * True when the press point lands within an expanded dropdown's OPTION LIST.
 */
export function isPressInsideOpenList(pageX: number, pageY: number): boolean {
  return openDropdowns.some((entry) =>
    entry.listAreas.some((area) => contains(area, pageX, pageY)),
  );
}

/**
 * Closes every expanded dropdown (e.g. when a press lands anywhere else
 * inside a modal). Returns true when a dropdown was open so callers can
 * swallow that press instead of letting it act underneath. Dropdowns whose
 * close was latched off stay registered — mid-gesture duplicate dispatches
 * then keep hitting the live entry instead of falling through to re-open.
 */
export function dismissOpenDropdowns(): boolean {
  if (openDropdowns.length === 0) {
    return false;
  }
  for (const entry of [...openDropdowns]) {
    const closed = entry.close();
    if (closed) {
      const index = openDropdowns.indexOf(entry);
      if (index >= 0) {
        openDropdowns.splice(index, 1);
      }
    }
  }
  return true;
}
