import strings from '../../../constants/strings.json';
import {
  MAX_LOCATION_LENGTH,
  MAX_TITLE_LENGTH,
  validateReportIssue,
} from './reportIssueValidation';

const {
  titleRequired,
  titleInvalid,
  locationRequired,
  locationInvalid,
  descriptionTooShort,
  categoryRequired,
} = strings.tickets;

function tooLongMessage(template: string, max: number, count: number): string {
  return template
    .replace('{max}', String(max))
    .replace('{count}', String(count));
}

describe('reportIssueValidation', () => {
  it('accepts valid input with no errors', () => {
    expect(
      validateReportIssue({
        title: 'Fan noisy',
        location: 'Block C',
        description: 'Wobbling',
        category: 'electrician',
      }),
    ).toEqual({});
  });

  it('rejects a blank title', () => {
    expect(
      validateReportIssue({
        title: '',
        location: 'Block C',
        description: 'Wobbling',
        category: 'electrician',
      }),
    ).toEqual({
      title: titleRequired,
    });
  });

  it('rejects a whitespace-only title', () => {
    expect(
      validateReportIssue({
        title: '   ',
        location: 'x',
        description: 'Wobbling',
        category: 'electrician',
      }),
    ).toEqual({
      title: titleRequired,
    });
  });

  it('rejects a title with digits', () => {
    expect(
      validateReportIssue({
        title: 'Fan 123',
        location: 'Block C',
        description: 'Wobbling',
        category: 'electrician',
      }),
    ).toEqual({
      title: titleInvalid,
    });
  });

  it('rejects a title with symbols', () => {
    expect(
      validateReportIssue({
        title: 'Fan!',
        location: 'Block C',
        description: 'Wobbling',
        category: 'electrician',
      }),
    ).toEqual({
      title: titleInvalid,
    });
  });

  it('accepts a title of exactly 50 characters', () => {
    expect(
      validateReportIssue({
        title: 'Fan'.repeat(16) + 'Fa',
        location: 'Block C',
        description: 'Wobbling',
        category: 'electrician',
      }),
    ).toEqual({});
  });

  it('rejects a title longer than 50 characters', () => {
    const title = 'Fan'.repeat(17);
    expect(
      validateReportIssue({
        title,
        location: 'Block C',
        description: 'Wobbling',
        category: 'electrician',
      }),
    ).toEqual({
      title: tooLongMessage(
        strings.tickets.titleTooLong,
        MAX_TITLE_LENGTH,
        title.length,
      ),
    });
  });

  it('rejects a blank location', () => {
    expect(
      validateReportIssue({
        title: 'Fan',
        location: '',
        description: 'Wobbling',
        category: 'electrician',
      }),
    ).toEqual({
      location: locationRequired,
    });
  });

  it('accepts a location with digits and punctuation', () => {
    expect(
      validateReportIssue({
        title: 'Fan',
        location: 'Block C / Room 9',
        description: 'Wobbling',
        category: 'electrician',
      }),
    ).toEqual({});
  });

  it('rejects a location with invalid symbols', () => {
    expect(
      validateReportIssue({
        title: 'Fan',
        location: 'Room 9!',
        description: 'Wobbling',
        category: 'electrician',
      }),
    ).toEqual({
      location: locationInvalid,
    });
  });

  it('accepts a location of exactly 50 characters', () => {
    expect(
      validateReportIssue({
        title: 'Fan',
        location: 'Block'.repeat(10),
        description: 'Wobbling',
        category: 'electrician',
      }),
    ).toEqual({});
  });

  it('rejects a location longer than 50 characters', () => {
    const location = `${'Block'.repeat(10)}X`;
    expect(
      validateReportIssue({
        title: 'Fan',
        location,
        description: 'Wobbling',
        category: 'electrician',
      }),
    ).toEqual({
      location: tooLongMessage(
        strings.tickets.locationTooLong,
        MAX_LOCATION_LENGTH,
        location.length,
      ),
    });
  });

  it('accepts a blank description (optional)', () => {
    expect(
      validateReportIssue({
        title: 'Fan',
        location: 'Block C',
        description: '',
        category: 'electrician',
      }),
    ).toEqual({});
  });

  it('accepts a whitespace-only description (optional)', () => {
    expect(
      validateReportIssue({
        title: 'Fan',
        location: 'Block C',
        description: '   ',
        category: 'electrician',
      }),
    ).toEqual({});
  });

  it('rejects a description that is too short', () => {
    expect(
      validateReportIssue({
        title: 'Fan',
        location: 'Block C',
        description: 'ab',
        category: 'electrician',
      }),
    ).toEqual({
      description: descriptionTooShort,
    });
  });

  it('accepts a description with 3 characters', () => {
    expect(
      validateReportIssue({
        title: 'Fan',
        location: 'Block C',
        description: 'abc',
        category: 'electrician',
      }),
    ).toEqual({});
  });

  it('accepts a long description (no upper limit)', () => {
    expect(
      validateReportIssue({
        title: 'Fan',
        location: 'Block C',
        description: 'abc'.repeat(100),
        category: 'electrician',
      }),
    ).toEqual({});
  });

  it('rejects a missing category', () => {
    expect(
      validateReportIssue({
        title: 'Fan',
        location: 'Block C',
        description: 'Wobbling',
        category: '',
      }),
    ).toEqual({
      category: categoryRequired,
    });
  });

  it('reports errors for all invalid fields (description optional)', () => {
    expect(
      validateReportIssue({
        title: '  ',
        location: '   ',
        description: '  ',
        category: '',
      }),
    ).toEqual({
      title: titleRequired,
      location: locationRequired,
      category: categoryRequired,
    });
  });
});
