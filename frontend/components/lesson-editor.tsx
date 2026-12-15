'use client';

import { useActionState } from 'react';

import { createLessonAction, deleteLessonAction, updateLessonAction } from '@frontend/actions/lessons';
import type { LessonDetail } from '@frontend/lib/types';
import { Alert, Badge, Card, Field } from './ui';
import { SubmitButton } from './submit-button';

/**
 * The lesson list for one course: add a lesson at the end, edit an existing one,
 * or delete it. Each lesson is its own form, so saving one never touches another.
 */
export function LessonEditor({ courseId, lessons }: { courseId: string; lessons: LessonDetail[] }) {
  return (
    <div className="space-y-4">
      {lessons.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-6 text-sm text-slate-600 dark:text-slate-400">
          No lessons yet. Add the first one below — new lessons go to the end of the course.
        </p>
      ) : (
        <ol className="space-y-3">
          {lessons.map((lesson, index) => (
            <li key={lesson.id}>
              <ExistingLesson courseId={courseId} lesson={lesson} position={index + 1} />
            </li>
          ))}
        </ol>
      )}

      <NewLesson courseId={courseId} nextPosition={lessons.length + 1} />
    </div>
  );
}

function ExistingLesson({
  courseId,
  lesson,
  position,
}: {
  courseId: string;
  lesson: LessonDetail;
  position: number;
}) {
  const [state, formAction] = useActionState(updateLessonAction, null);
  const [deleteState, deleteAction] = useActionState(deleteLessonAction, null);

  return (
    <Card className="p-4">
      <details>
        <summary className="flex cursor-pointer flex-wrap items-center gap-3">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-slate-100 dark:bg-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300">
            {position}
          </span>
          <span className="flex-1 text-sm font-medium text-slate-800 dark:text-slate-200">{lesson.title}</span>
          {lesson.videoUrl ? <Badge>Video</Badge> : null}
          <span className="text-xs text-slate-500 dark:text-slate-400">Edit</span>
        </summary>

        <div className="mt-4 space-y-4 border-t border-slate-100 dark:border-slate-800 pt-4">
          <form action={formAction} className="space-y-4">
            <input type="hidden" name="courseId" value={courseId} />
            <input type="hidden" name="lessonId" value={lesson.id} />

            <div className="grid gap-4 sm:grid-cols-[1fr_6rem]">
              <Field label="Title" htmlFor={`title-${lesson.id}`}>
                <input
                  id={`title-${lesson.id}`}
                  name="title"
                  className="field"
                  defaultValue={lesson.title}
                  required
                />
              </Field>

              <Field label="Order" htmlFor={`order-${lesson.id}`}>
                <input
                  id={`order-${lesson.id}`}
                  name="order"
                  type="number"
                  min={1}
                  className="field"
                  defaultValue={lesson.order}
                />
              </Field>
            </div>

            <Field label="Video URL" htmlFor={`video-${lesson.id}`} hint="Optional YouTube or Vimeo link.">
              <input
                id={`video-${lesson.id}`}
                name="videoUrl"
                type="url"
                className="field"
                defaultValue={lesson.videoUrl ?? ''}
                placeholder="https://…"
              />
            </Field>

            <Field
              label="Lesson notes"
              htmlFor={`content-${lesson.id}`}
              hint="Plain text. Leave a blank line between paragraphs."
            >
              <textarea
                id={`content-${lesson.id}`}
                name="content"
                className="field min-h-32"
                defaultValue={lesson.content}
              />
            </Field>

            {state ? <Alert tone={state.ok ? 'success' : 'error'}>{state.message}</Alert> : null}

            <SubmitButton size="sm" pendingLabel="Saving…">
              Save lesson
            </SubmitButton>
          </form>

          <form action={deleteAction} className="border-t border-slate-100 dark:border-slate-800 pt-4">
            <input type="hidden" name="courseId" value={courseId} />
            <input type="hidden" name="lessonId" value={lesson.id} />

            <SubmitButton
              variant="danger"
              size="sm"
              pendingLabel="Deleting…"
              confirm={`Delete "${lesson.title}"? Student progress for this lesson is removed too.`}
            >
              Delete lesson
            </SubmitButton>

            {deleteState && !deleteState.ok ? <Alert tone="error">{deleteState.message}</Alert> : null}
          </form>
        </div>
      </details>
    </Card>
  );
}

function NewLesson({ courseId, nextPosition }: { courseId: string; nextPosition: number }) {
  const [state, formAction] = useActionState(createLessonAction, null);

  return (
    <Card className="p-5">
      <h3 className="mb-4 text-sm font-semibold text-slate-900 dark:text-white">Add lesson {nextPosition}</h3>

      <form action={formAction} className="space-y-4">
        <input type="hidden" name="courseId" value={courseId} />

        <Field label="Title" htmlFor="new-lesson-title">
          <input
            id="new-lesson-title"
            name="title"
            className="field"
            placeholder="e.g. Working with arrays"
            required
          />
        </Field>

        <Field label="Video URL" htmlFor="new-lesson-video" hint="Optional YouTube or Vimeo link.">
          <input id="new-lesson-video" name="videoUrl" type="url" className="field" placeholder="https://…" />
        </Field>

        <Field label="Lesson notes" htmlFor="new-lesson-content">
          <textarea
            id="new-lesson-content"
            name="content"
            className="field min-h-32"
            placeholder="What the student should read or do."
          />
        </Field>

        {state ? <Alert tone={state.ok ? 'success' : 'error'}>{state.message}</Alert> : null}

        <SubmitButton pendingLabel="Adding…">Add lesson</SubmitButton>
      </form>
    </Card>
  );
}
