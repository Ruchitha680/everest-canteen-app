import strings from '../../../../constants/strings.json';
import type { MenuItem } from '../../types';

export const NAME_MIN_LENGTH = 2;
export const NAME_MAX_LENGTH = 60;
export const DESCRIPTION_MAX_LENGTH = 150;

export type ItemFormField =
  'name' | 'description' | 'price' | 'minQty' | 'maxQty';

export type ItemFormErrors = {
  [K in ItemFormField]?: string | null;
};

/** Digits with one decimal point — blocks letters, signs and junk.
 *  Decimal-length is validated separately so pastes get a specific error. */
const PRICE_PATTERN = /^\d*(\.\d+)?$/;

/** A name must carry at least one real letter in any language. */
const HAS_LETTER_PATTERN = /\p{L}/u;

export interface DraftFields {
  name: string;
  description: string;
  price: string;
  minQuantity: string;
  maxQuantity?: string;
  categoryId: string;
}

export function sanitizePriceInput(text: string): string {
  const cleaned = text.replace(/[^0-9.]/g, '');
  const [whole, ...rest] = cleaned.split('.');
  return rest.length > 0 ? `${whole}.${rest.join('')}` : cleaned;
}

export function validateName(raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return strings.menu.nameRequired;
  }
  if (!HAS_LETTER_PATTERN.test(trimmed)) {
    return strings.menu.nameNumeric;
  }
  if (/^\d/.test(trimmed)) {
    return strings.menu.nameStartsWithNumber;
  }
  if (trimmed.length < NAME_MIN_LENGTH) {
    return strings.menu.nameTooShort;
  }
  if (trimmed.length > NAME_MAX_LENGTH) {
    return strings.menu.nameTooLong;
  }
  return null;
}

export function validateDescription(raw: string): string | null {
  if (raw.trim().length === 0) {
    return strings.menu.descriptionRequired;
  }
  if (raw.trim().length > DESCRIPTION_MAX_LENGTH) {
    return strings.menu.descriptionTooLong;
  }
  return null;
}

export function validatePrice(raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return strings.menu.priceRequired;
  }
  if (!PRICE_PATTERN.test(trimmed)) {
    return strings.menu.priceInvalid;
  }
  const value = Number(trimmed);
  if (!Number.isFinite(value)) {
    return strings.menu.priceInvalid;
  }
  if (value <= 0) {
    return strings.menu.priceTooLow;
  }
  if (value > 500) {
    return strings.menu.priceTooHigh;
  }
  // "1.234" style inputs sneak past the pattern's length cap when pasted.
  const decimals = trimmed.split('.')[1];
  if (decimals !== undefined && decimals.length > 2) {
    return strings.menu.pricePrecision;
  }
  return null;
}

export function validateMinQty(raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return strings.menu.minQtyRequired;
  }
  const value = Number(trimmed);
  if (!Number.isInteger(value)) {
    return strings.menu.minQtyNotWhole;
  }
  if (value < 1) {
    return strings.menu.minQtyAtLeastOne;
  }
  return null;
}

export function validateMaxQty(
  raw: string | undefined,
  minQty: string,
): string | null {
  if (raw === undefined || raw.trim().length === 0) {
    return strings.menu.maxQtyRequired;
  }
  const trimmed = raw.trim();
  const value = Number(trimmed);
  if (!Number.isInteger(value)) {
    return strings.menu.maxQtyNotWhole;
  }
  if (value < 1) {
    return strings.menu.maxQtyAtLeastOne;
  }
  const min = Number(minQty.trim());
  if (Number.isInteger(min) && value < min) {
    return strings.menu.maxQtyTooLow;
  }
  return null;
}

/**
 * True when another item (excluding the one being edited) already uses the
 * same case-insensitive, trimmed name inside the same category.
 */
export function isDuplicateName(
  items: Pick<MenuItem, 'id' | 'name' | 'categoryId'>[],
  rawName: string,
  categoryId: string,
  excludeId?: string,
): boolean {
  const candidate = rawName.trim().toLowerCase();
  return items.some(
    (item) =>
      item.id !== excludeId &&
      item.categoryId === categoryId &&
      item.name.trim().toLowerCase() === candidate,
  );
}

/** Single entry point shared by the Add and Edit forms. */
export function validateDraft(
  fields: DraftFields,
  items: Pick<MenuItem, 'id' | 'name' | 'categoryId'>[] = [],
  editingItemId?: string,
): ItemFormErrors {
  let nameError = validateName(fields.name);
  if (
    nameError === null &&
    isDuplicateName(items, fields.name, fields.categoryId, editingItemId)
  ) {
    nameError = strings.menu.nameDuplicate;
  }
  return {
    name: nameError,
    description: validateDescription(fields.description),
    price: validatePrice(fields.price),
    minQty: validateMinQty(fields.minQuantity),
    maxQty: validateMaxQty(fields.maxQuantity, fields.minQuantity),
  };
}
