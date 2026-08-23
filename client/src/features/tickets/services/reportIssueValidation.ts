import strings from '../../../constants/strings.json';

export interface ReportIssueDraft {
  title: string;
  location: string;
}

export interface ReportIssueErrors {
  title?: string;
  location?: string;
}

/**
 * Report-an-Issue field validation (spec 007 FR-009): title and location are
 * required after trimming; category is always valid (fixed default).
 */
export function validateReportIssue(
  draft: ReportIssueDraft,
): ReportIssueErrors {
  const errors: ReportIssueErrors = {};
  if (draft.title.trim().length === 0) {
    errors.title = strings.tickets.titleRequired;
  }
  if (draft.location.trim().length === 0) {
    errors.location = strings.tickets.locationRequired;
  }
  return errors;
}
