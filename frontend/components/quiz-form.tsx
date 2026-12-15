'use client';

import { useState, useTransition } from 'react';

import { submitQuizAction, type SubmittedAnswer } from '@frontend/actions/quiz';
import type { QuizForStudent, QuizResult } from '@frontend/lib/types';
import { AnswerReview, AttemptVerdict } from './answer-review';
import { Alert, Button, Card } from './ui';

/**
 * Taking the quiz / exam.
 *
 * The component holds the picked option (MCQ) or typed text (written) per
 * question and posts only those. It never receives `correctIndex` beforehand -
 * the score and the per-question review come back from the API after
 * grading. Written answers come back as "awaiting review".
 */
export function QuizForm({ courseId, quiz }: { courseId: string; quiz: QuizForStudent }) {
  const blank = () => quiz.questions.map((question) => (question.type === 'written' ? '' : null));

  const [answers, setAnswers] = useState<SubmittedAnswer[]>(blank);
  const [result, setResult] = useState<QuizResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const isAnswered = (answer: SubmittedAnswer) =>
    typeof answer === 'number' || (typeof answer === 'string' && answer.trim().length > 0);
  const answeredCount = answers.filter(isAnswered).length;
  const total = quiz.questions.length;

  const setAnswer = (questionIndex: number, value: SubmittedAnswer) => {
    setAnswers((current) => current.map((existing, index) => (index === questionIndex ? value : existing)));
  };

  const submit = () => {
    if (answeredCount < total && !window.confirm(`You answered ${answeredCount} of ${total}. Submit anyway?`)) {
      return;
    }

    setError(null);

    startTransition(async () => {
      const response = await submitQuizAction(courseId, answers);

      if (!response.ok) {
        setError(response.message);
        return;
      }

      setResult(response.result);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  };

  const retake = () => {
    setResult(null);
    setAnswers(blank());
  };

  if (result) {
    return (
      <div className="space-y-6">
        <Card className="p-6">
          <AttemptVerdict attempt={result} />

          <div className="mt-5 flex flex-wrap gap-3">
            <Button type="button" variant="secondary" onClick={retake}>
              Retake the quiz
            </Button>
          </div>

          <p className="mt-3 text-xs text-slate-500">
            This attempt is saved — you can find it again under “My Results”.
          </p>
        </Card>

        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Review</h2>
          <AnswerReview review={result.review} />
        </div>
      </div>
    );
  }

  const progress = total === 0 ? 0 : Math.round((answeredCount / total) * 100);

  return (
    <div className="space-y-6">
      <div className="sticky top-[4.5rem] z-10 -mx-2 rounded-xl border border-slate-200 bg-white/90 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="text-slate-600 dark:text-slate-400">
            {total} question{total === 1 ? '' : 's'} · pass mark {quiz.passingScore}%
          </span>
          <span className="font-semibold text-brand-700 dark:text-brand-400">
            {answeredCount} / {total} answered
          </span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-brand-400 to-brand-600 transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {quiz.questions.map((question, questionIndex) => (
        <Card key={question.index} className="p-5">
          <fieldset>
            <legend className="flex w-full items-start justify-between gap-3 text-sm font-semibold text-slate-900 dark:text-white">
              <span className="whitespace-pre-line">
                {questionIndex + 1}. {question.prompt}
              </span>
              <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                {question.type === 'written' ? 'Written' : 'MCQ'}
              </span>
            </legend>

            {question.type === 'written' ? (
              <div className="mt-3">
                <label className="sr-only" htmlFor={`answer-${questionIndex}`}>
                  Your answer
                </label>
                <textarea
                  id={`answer-${questionIndex}`}
                  className="field min-h-[7rem]"
                  rows={5}
                  maxLength={5000}
                  placeholder="Write your answer here…"
                  value={typeof answers[questionIndex] === 'string' ? (answers[questionIndex] as string) : ''}
                  onChange={(event) => setAnswer(questionIndex, event.target.value)}
                />
                <p className="mt-1 text-xs text-slate-500">
                  Marked by your instructor — your score updates once it is reviewed.
                </p>
              </div>
            ) : (
              <div className="mt-3 space-y-2">
                {question.options.map((option, optionIndex) => (
                  <label
                    key={optionIndex}
                    className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-200 px-3 py-2.5 text-sm transition hover:border-brand-400 has-checked:border-brand-500 has-checked:bg-brand-50 dark:border-slate-700 dark:hover:border-brand-500 dark:has-checked:border-brand-400 dark:has-checked:bg-brand-900/30"
                  >
                    <input
                      type="radio"
                      className="accent-brand-600"
                      name={`question-${questionIndex}`}
                      checked={answers[questionIndex] === optionIndex}
                      onChange={() => setAnswer(questionIndex, optionIndex)}
                    />
                    <span className="text-slate-700 dark:text-slate-300">{option}</span>
                  </label>
                ))}
              </div>
            )}
          </fieldset>
        </Card>
      ))}

      {error ? <Alert tone="error">{error}</Alert> : null}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" onClick={submit} disabled={pending}>
          {pending ? 'Grading…' : 'Submit answers'}
        </Button>
        {answeredCount < total ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Unanswered questions are marked wrong — you can retake the quiz afterwards.
          </p>
        ) : null}
      </div>
    </div>
  );
}
