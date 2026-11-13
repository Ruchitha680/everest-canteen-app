import { useCallback, useEffect, useRef, useState } from 'react';

import strings from '../../../../constants/strings.json';
import type {
  TicketCategoryId,
  TicketDraft,
  TicketEditDraft,
} from '../../types';
import {
  validateReportIssue,
  type ReportIssueErrors,
} from '../../services/reportIssueValidation';

const DEFAULT_CATEGORY: TicketCategoryId = 'electrician';

interface UseReportIssueFormOptions {
  visible: boolean;
  isEditMode: boolean;
  initialValues?: TicketEditDraft;
  onSubmit: (draft: TicketDraft) => Promise<boolean>;
}

export function useReportIssueForm({
  visible,
  isEditMode,
  initialValues,
  onSubmit,
}: UseReportIssueFormOptions) {
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<TicketCategoryId>(DEFAULT_CATEGORY);
  const [errors, setErrors] = useState<ReportIssueErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  const prevVisibleRef = useRef(false);
  useEffect(() => {
    if (visible) {
      if (!prevVisibleRef.current) {
        if (isEditMode && initialValues) {
          setTitle(initialValues.title);
          setLocation(initialValues.location);
          setDescription(
            typeof initialValues.description === 'string'
              ? initialValues.description
              : '',
          );
          setCategory(initialValues.category);
        } else {
          setTitle('');
          setLocation('');
          setDescription('');
          setCategory(DEFAULT_CATEGORY);
        }
        setErrors({});
        setSubmitError(null);
        submittingRef.current = false;
      }
    }
    prevVisibleRef.current = visible;
  }, [visible, isEditMode, initialValues]);

  const clearError = useCallback((field: keyof ReportIssueErrors) => {
    setErrors((current) => ({ ...current, [field]: undefined }));
  }, []);

  const onTitleChange = useCallback(
    (text: string) => {
      setTitle(text);
      clearError('title');
    },
    [clearError],
  );

  const onLocationChange = useCallback(
    (text: string) => {
      setLocation(text);
      clearError('location');
    },
    [clearError],
  );

  const onDescriptionChange = useCallback(
    (text: string) => {
      setDescription(text);
      clearError('description');
    },
    [clearError],
  );

  const onCategoryChange = useCallback(
    (id: string) => {
      setCategory(id as TicketCategoryId);
      clearError('category');
    },
    [clearError],
  );

  async function submit(): Promise<void> {
    if (submittingRef.current) {
      return;
    }
    const nextErrors = validateReportIssue({
      title,
      location,
      description,
      category,
    });
    if (Object.values(nextErrors).some(Boolean)) {
      setErrors(nextErrors);
      return;
    }
    if (
      isEditMode &&
      initialValues &&
      title.trim() === initialValues.title &&
      location.trim() === initialValues.location &&
      category === initialValues.category &&
      description.trim() === (initialValues.description ?? '').trim()
    ) {
      setSubmitError(strings.tickets.noChanges);
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    setSubmitError(null);
    const succeeded = await onSubmit({
      title: title.trim(),
      location: location.trim(),
      category,
      description: description.trim(),
    });
    if (succeeded) {
      setTitle('');
      setLocation('');
      setDescription('');
      setCategory(DEFAULT_CATEGORY);
    } else {
      setSubmitError(
        isEditMode
          ? strings.tickets.updateFailed
          : strings.tickets.reportFailed,
      );
    }
    submittingRef.current = false;
    setSubmitting(false);
  }

  return {
    title,
    location,
    description,
    category,
    errors,
    submitError,
    submitting,
    onTitleChange,
    onLocationChange,
    onDescriptionChange,
    onCategoryChange,
    submit,
  };
}

export type ReportIssueForm = ReturnType<typeof useReportIssueForm>;
