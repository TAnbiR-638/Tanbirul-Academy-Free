'use client';

import { useEffect, useRef, useState } from 'react';

import { COVER_TYPES, coverProblem } from '@frontend/lib/cover';
import type { ActionState, CourseDetail } from '@frontend/lib/types';
import { Field } from './ui';

/**
 * The course cover: an image from the device, or a link. A picked file is
 * previewed and checked here, then checked again by the API.
 */
export function CoverField({ course, state }: { course?: CourseDetail; state: ActionState }) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const showFile = (file: File | null) => {
    const message = file ? coverProblem(file) : null;
    // A custom validity message makes the browser block the submit.
    input.current?.setCustomValidity(message ?? '');
    setProblem(message);
    setPreview(file && !message ? URL.createObjectURL(file) : null);
  };

  const clearFile = () => {
    if (input.current) input.current.value = '';
    showFile(null);
  };

  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview]
  );

  // React resets the form once an action finishes, so the preview goes with it.
  useEffect(() => {
    if (state) clearFile();
  }, [state]);

  const saved = course?.coverImageUrl ?? null;
  const shown = preview ?? saved;

  return (
    <div className="space-y-4">
      <Field label="Cover image" htmlFor="coverFile" hint="Optional. PNG, JPG or WebP, up to 2 MB.">
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={shown}
            alt={preview ? 'New cover preview' : 'Current cover'}
            className="mb-2 h-40 w-full rounded-lg bg-slate-100 object-cover dark:bg-slate-800"
          />
        ) : null}

        <input
          ref={input}
          id="coverFile"
          name="coverFile"
          type="file"
          accept={COVER_TYPES.join(',')}
          className="field"
          aria-invalid={Boolean(problem)}
          aria-describedby={problem ? 'coverFile-problem' : undefined}
          onChange={(event) => showFile(event.target.files?.[0] ?? null)}
        />

        {problem ? (
          <p id="coverFile-problem" role="alert" className="mt-1 text-xs text-red-700 dark:text-red-400">
            {problem}
          </p>
        ) : null}
        {preview || problem ? (
          <button
            type="button"
            onClick={clearFile}
            className="mt-1 text-xs font-medium text-brand-700 hover:underline dark:text-brand-400"
          >
            Clear selected file
          </button>
        ) : null}
      </Field>

      <Field label="Or paste an image link" htmlFor="coverImageUrl" hint="Ignored when a file is selected.">
        <input
          id="coverImageUrl"
          name="coverImageUrl"
          type="url"
          className="field"
          defaultValue={course?.hasUploadedCover ? '' : (saved ?? '')}
          placeholder="https://…"
        />
      </Field>

      {course?.hasUploadedCover ? (
        <>
          <input type="hidden" name="hasUploadedCover" value="1" />
          <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
            <input type="checkbox" name="removeCover" value="1" className="h-4 w-4 accent-brand-600" />
            Remove the uploaded cover
          </label>
        </>
      ) : null}
    </div>
  );
}
