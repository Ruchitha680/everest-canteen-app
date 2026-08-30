import strings from '../../../constants/strings.json';
import type { TicketCategoryId } from '../types';

export interface ReportIssueDraft {
  title: string;
  location: string;
  description: string;
  category: TicketCategoryId | '';
}

export interface ReportIssueErrors {
  title?: string;
  location?: string;
  description?: string;
  category?: string;
}

export const MAX_TITLE_LENGTH = 30;
export const MAX_LOCATION_LENGTH = 30;
export const MAX_DESCRIPTION_LENGTH = 50;

const TITLE_REGEX = /^[a-zA-Z\s]+$/;
const LOCATION_REGEX = /^[a-zA-Z0-9\s,\/.#]+$/;

/**
 * Report-an-Issue field validation (spec 007 FR-009): all fields are
 * required after trimming; title/location allow letters and common
 * punctuation; description has a minimum length.
 */
export function validateReportIssue(
  draft: ReportIssueDraft,
): ReportIssueErrors {
  const errors: ReportIssueErrors = {};
  const trimmedTitle = draft.title.trim();
  const trimmedLocation = draft.location.trim();
  const trimmedDescription = draft.description.trim();

  if (trimmedTitle.length === 0) {
    errors.title = strings.tickets.titleRequired;
  } else if (trimmedTitle.length > MAX_TITLE_LENGTH) {
    errors.title = strings.tickets.titleTooLong;
  } else if (!TITLE_REGEX.test(trimmedTitle)) {
    errors.title = strings.tickets.titleInvalid;
  }

  if (trimmedLocation.length === 0) {
    errors.location = strings.tickets.locationRequired;
  } else if (trimmedLocation.length > MAX_LOCATION_LENGTH) {
    errors.location = strings.tickets.locationTooLong;
  } else if (!LOCATION_REGEX.test(trimmedLocation)) {
    errors.location = strings.tickets.locationInvalid;
  }

  if (trimmedDescription.length > 0 && trimmedDescription.length < 3) {
    errors.description = strings.tickets.descriptionTooShort;
  } else if (trimmedDescription.length > MAX_DESCRIPTION_LENGTH) {
    errors.description = strings.tickets.descriptionTooLong;
  }

  if (!draft.category) {
    errors.category = strings.tickets.categoryRequired;
  }

  return errors;
}
