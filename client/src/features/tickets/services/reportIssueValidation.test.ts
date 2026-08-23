import strings from '../../../constants/strings.json';
import { validateReportIssue } from './reportIssueValidation';

const { titleRequired, locationRequired } = strings.tickets;

describe('reportIssueValidation', () => {
  it('accepts valid input with no errors', () => {
    expect(
      validateReportIssue({ title: 'Fan noisy', location: 'Block C' }),
    ).toEqual({});
  });

  it('rejects a blank title', () => {
    expect(validateReportIssue({ title: '', location: 'Block C' })).toEqual({
      title: titleRequired,
    });
  });

  it('rejects a whitespace-only title', () => {
    expect(validateReportIssue({ title: '   ', location: 'x' })).toEqual({
      title: titleRequired,
    });
  });

  it('rejects a blank location', () => {
    expect(validateReportIssue({ title: 'Fan', location: '' })).toEqual({
      location: locationRequired,
    });
  });

  it('reports both errors when both fields are whitespace-only', () => {
    expect(validateReportIssue({ title: '  ', location: '   ' })).toEqual({
      title: titleRequired,
      location: locationRequired,
    });
  });
});
