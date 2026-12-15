'use client';

import { useState, useTransition } from 'react';

import { gradeAttemptAction, type WrittenMark } from '@frontend/actions/quiz';
import { formatDateTime } from '@frontend/lib/format';
import type { StoredAttempt } from '@frontend/lib/types';
import { AnswerRow, ScoreRing, verdictOf } from './answer-review';
import { Alert, Badge, Button, Card } from './ui';

type Mark = { correct: boolean | null; feedback: string };

/**
 * Marking one attempt. MCQ rows are read-only (the answer key graded them);
 * each written row gets Correct / Wrong buttons and an optional comment. The
 * API recomputes the score from all rows when the marks are saved.
 */
export function GradingPanel({
  attempt: initial,
  courseId,
  modelAnswers,
}: {
  attempt: StoredAttempt;
  courseId: string;
  modelAnswers: Record<number, string | null>;
}) {
  const [attempt, setAttempt] = useState(initial);
  const [marks, setMarks] = useState<Record<number, Mark>>(() =>
    Object.fromEntries(
      initial.review
        .filter((row) => row.type === 'written')
        .map((row) => [row.questionIndex, { correct: row.isCorrect, feedback: row.feedback ?? '' }])
    )
  );
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [open, setOpen] = useState(initial.status === 'pending_review');
  const [pending, startTransition] = useTransition();

  const verdict = verdictOf(attempt);
  const writtenCount = Object.keys(marks).length;

  const setMark = (questionIndex: number, patch: Partial<Mark>) =>
    setMarks((current) => ({ ...current, [questionIndex]: { ...current[questionIndex], ...patch } }));

  const save = () => {
    const grades: WrittenMark[] = Object.entries(marks)
      .filter(([, mark]) => mark.correct !== null)
      .map(([questionIndex, mark]) => ({
        questionIndex: Number(questionIndex),
        correct: mark.correct as boolean,
        feedback: mark.feedback,
      }));

    startTransition(async () => {
      const result = await gradeAttemptAction(attempt.id, courseId, grades);
      if (!result.ok) {
        setMessage({ ok: false, text: result.message });
        return;
      }
      setAttempt(result.attempt);
      setMessage({
        ok: true,
        text:
          result.attempt.status === 'graded'
            ? `Marks saved — final score ${result.attempt.percentage}%`
            : 'Marks saved — some answers still need a mark',
      });
    });
  };

  return (
    <Card className="overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex w-full flex-wrap items-center justify-between gap-4 p-5 text-left"
        aria-expanded={open}
      >
        <div className="flex items-center gap-4">
          <ScoreRing percentage={attempt.percentage} pending={attempt.status === 'pending_review'} />
          <div>
            <p className="font-semibold text-slate-900 dark:text-white">
              {attempt.student?.fullName ?? attempt.student?.username ?? 'Student'}
            </p>
            <p className="text-xs text-slate-500">
              {attempt.student?.email} · submitted {formatDateTime(attempt.submittedAt)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-sm text-slate-600 dark:text-slate-400">
            {attempt.score}/{attempt.totalQuestions}
          </span>
          <Badge tone={verdict.tone}>
            {attempt.status === 'pending_review' ? `${attempt.pendingCount} to mark` : verdict.label}
          </Badge>
          <span className="text-slate-400">{open ? '▴' : '▾'}</span>
        </div>
      </button>

      {open ? (
        <div className="space-y-5 border-t border-slate-100 p-5 dark:border-slate-800">
          {attempt.review.map((answer) => (
            <div
              key={answer.questionIndex}
              className="rounded-xl border border-slate-100 p-4 dark:border-slate-800"
            >
              <AnswerRow answer={answer}>
                {answer.type === 'written' ? (
                  <div className="mt-3 space-y-3">
                    {modelAnswers[answer.questionIndex] ? (
                      <p className="rounded-lg border border-dashed border-slate-300 px-3 py-2 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-400">
                        <span className="font-semibold">Model answer: </span>
                        {modelAnswers[answer.questionIndex]}
                      </p>
                    ) : null}

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant={marks[answer.questionIndex]?.correct === true ? 'primary' : 'secondary'}
                        onClick={() => setMark(answer.questionIndex, { correct: true })}
                      >
                        ✓ Correct
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={marks[answer.questionIndex]?.correct === false ? 'danger' : 'ghost'}
                        onClick={() => setMark(answer.questionIndex, { correct: false })}
                      >
                        ✕ Wrong
                      </Button>
                    </div>

                    <input
                      className="field"
                      placeholder="Feedback for the student (optional)"
                      maxLength={1000}
                      value={marks[answer.questionIndex]?.feedback ?? ''}
                      onChange={(event) => setMark(answer.questionIndex, { feedback: event.target.value })}
                    />
                  </div>
                ) : null}
              </AnswerRow>
            </div>
          ))}

          {message ? <Alert tone={message.ok ? 'success' : 'error'}>{message.text}</Alert> : null}

          {writtenCount > 0 ? (
            <Button type="button" onClick={save} disabled={pending}>
              {pending ? 'Saving…' : 'Save marks'}
            </Button>
          ) : (
            <p className="text-xs text-slate-500">Only MCQ questions — this attempt was graded automatically.</p>
          )}
        </div>
      ) : null}
    </Card>
  );
}
