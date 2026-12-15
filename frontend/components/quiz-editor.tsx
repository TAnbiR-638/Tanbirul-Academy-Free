'use client';

import { useState, useTransition } from 'react';

import { deleteQuizAction, saveQuizAction, type QuizDraft } from '@frontend/actions/quiz';
import type { ActionState, QuestionType, QuizForStaff } from '@frontend/lib/types';
import { Alert, Badge, Button, Card, Field } from './ui';

/**
 * The exam builder. Questions live in local state while they are being edited and
 * are sent as one payload on save, which keeps the whole quiz consistent - the API
 * replaces the question list in a single write.
 *
 * Two question types:
 *   - MCQ:     options + one correct option, plus an optional explanation the
 *              student sees after submitting. Graded automatically.
 *   - Written: free-text answer, optional model answer for the marker. Marked by
 *              staff on the course's "Grading" tab.
 */

type DraftQuestion = {
  type: QuestionType;
  prompt: string;
  options: string[];
  correctIndex: number;
  modelAnswer: string;
  explanation: string;
};

const OPTION_COUNT = 4;

const blankQuestion = (type: QuestionType = 'mcq'): DraftQuestion => ({
  type,
  prompt: '',
  options: Array.from({ length: OPTION_COUNT }, () => ''),
  correctIndex: 0,
  modelAnswer: '',
  explanation: '',
});

const toDraftQuestions = (quiz: QuizForStaff | null): DraftQuestion[] => {
  if (!quiz || quiz.questions.length === 0) return [blankQuestion()];

  return quiz.questions.map((question) => ({
    type: question.type,
    prompt: question.prompt,
    // Pad short option lists so every MCQ renders the same four rows.
    options: Array.from({ length: Math.max(OPTION_COUNT, question.options.length) }, (_, index) =>
      question.options[index] ?? ''
    ),
    correctIndex: question.correctIndex ?? 0,
    modelAnswer: question.modelAnswer ?? '',
    explanation: question.explanation ?? '',
  }));
};

export function QuizEditor({ courseId, quiz }: { courseId: string; quiz: QuizForStaff | null }) {
  const [title, setTitle] = useState(quiz?.title ?? 'Course quiz');
  const [passingScore, setPassingScore] = useState(quiz?.passingScore ?? 60);
  const [questions, setQuestions] = useState<DraftQuestion[]>(() => toDraftQuestions(quiz));
  const [state, setState] = useState<ActionState>(null);
  const [pending, startTransition] = useTransition();

  const mcqCount = questions.filter((question) => question.type === 'mcq').length;
  const writtenCount = questions.length - mcqCount;

  const patchQuestion = (index: number, patch: Partial<DraftQuestion>) => {
    setQuestions((current) =>
      current.map((question, position) => (position === index ? { ...question, ...patch } : question))
    );
  };

  const patchOption = (questionIndex: number, optionIndex: number, value: string) => {
    setQuestions((current) =>
      current.map((question, position) =>
        position === questionIndex
          ? {
              ...question,
              options: question.options.map((option, slot) => (slot === optionIndex ? value : option)),
            }
          : question
      )
    );
  };

  const addQuestion = (type: QuestionType) => setQuestions((current) => [...current, blankQuestion(type)]);

  const removeQuestion = (index: number) => {
    setQuestions((current) =>
      current.length === 1 ? current : current.filter((_, position) => position !== index)
    );
  };

  const moveQuestion = (index: number, direction: -1 | 1) => {
    setQuestions((current) => {
      const target = index + direction;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const save = () => {
    const draft: QuizDraft = {
      title: title.trim() || 'Course quiz',
      passingScore,
      questions: questions.map((question) => {
        if (question.type === 'written') {
          return {
            type: 'written' as const,
            prompt: question.prompt.trim(),
            options: [],
            correctIndex: null,
            modelAnswer: question.modelAnswer.trim(),
            explanation: '',
          };
        }

        // Blank options are dropped, so a question can have fewer than four choices.
        const options = question.options.map((option) => option.trim());
        const kept = options.filter(Boolean);
        const correct = options[question.correctIndex]?.trim() ?? '';

        return {
          type: 'mcq' as const,
          prompt: question.prompt.trim(),
          options: kept,
          // Indexes shift when empty options are removed - re-find the answer.
          correctIndex: Math.max(0, kept.indexOf(correct)),
          modelAnswer: '',
          explanation: question.explanation.trim(),
        };
      }),
    };

    const invalid = draft.questions.findIndex(
      (question) => !question.prompt || (question.type === 'mcq' && question.options.length < 2)
    );

    if (invalid !== -1) {
      setState({
        ok: false,
        message: `Question ${invalid + 1}: every question needs a prompt, and an MCQ needs at least two options`,
      });
      return;
    }

    const blankAnswer = questions.findIndex(
      (question) => question.type === 'mcq' && !question.options[question.correctIndex]?.trim()
    );
    if (blankAnswer !== -1) {
      setState({ ok: false, message: `Question ${blankAnswer + 1}: the option marked correct is empty` });
      return;
    }

    startTransition(async () => {
      setState(await saveQuizAction(courseId, draft));
    });
  };

  const remove = () => {
    if (!window.confirm('Delete this quiz? Its attempts are deleted with it.')) return;

    startTransition(async () => {
      const result = await deleteQuizAction(courseId);
      setState(result);

      if (result?.ok) {
        setTitle('Course quiz');
        setPassingScore(60);
        setQuestions([blankQuestion()]);
      }
    });
  };

  return (
    <div className="space-y-5">
      <Card className="p-5">
        <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
          <Field label="Quiz / exam title" htmlFor="quiz-title">
            <input
              id="quiz-title"
              className="field"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </Field>

          <Field label="Pass mark (%)" htmlFor="quiz-passing-score">
            <input
              id="quiz-passing-score"
              type="number"
              min={0}
              max={100}
              className="field"
              value={passingScore}
              onChange={(event) => setPassingScore(Number(event.target.value))}
            />
          </Field>
        </div>

        <div className="mt-4 flex flex-wrap gap-2 text-xs">
          <Badge tone="brand">{mcqCount} MCQ · auto-graded</Badge>
          <Badge tone="warning">{writtenCount} written · marked by staff</Badge>
          <Badge>1 mark per question</Badge>
        </div>
      </Card>

      <ol className="space-y-4">
        {questions.map((question, questionIndex) => (
          <li key={questionIndex}>
            <Card className="p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Question {questionIndex + 1}
                  </h3>

                  <div
                    className="flex rounded-lg bg-slate-100 p-0.5 text-xs dark:bg-slate-800"
                    role="radiogroup"
                    aria-label={`Type of question ${questionIndex + 1}`}
                  >
                    {(['mcq', 'written'] as const).map((type) => (
                      <button
                        key={type}
                        type="button"
                        role="radio"
                        aria-checked={question.type === type}
                        onClick={() => patchQuestion(questionIndex, { type })}
                        className={`rounded-md px-3 py-1 font-medium transition ${
                          question.type === type
                            ? 'bg-white text-brand-700 shadow-sm dark:bg-slate-700 dark:text-brand-300'
                            : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                        }`}
                      >
                        {type === 'mcq' ? 'Multiple choice' : 'Written'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => moveQuestion(questionIndex, -1)}
                    disabled={questionIndex === 0}
                    aria-label="Move question up"
                  >
                    ↑
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => moveQuestion(questionIndex, 1)}
                    disabled={questionIndex === questions.length - 1}
                    aria-label="Move question down"
                  >
                    ↓
                  </Button>
                  {questions.length > 1 ? (
                    <Button type="button" variant="ghost" size="sm" onClick={() => removeQuestion(questionIndex)}>
                      Remove
                    </Button>
                  ) : null}
                </div>
              </div>

              <Field label="Question" htmlFor={`prompt-${questionIndex}`}>
                <textarea
                  id={`prompt-${questionIndex}`}
                  className="field min-h-[4.5rem]"
                  rows={2}
                  value={question.prompt}
                  placeholder={
                    question.type === 'mcq' ? 'What do you want to ask?' : 'e.g. Explain the difference between…'
                  }
                  onChange={(event) => patchQuestion(questionIndex, { prompt: event.target.value })}
                />
              </Field>

              {question.type === 'mcq' ? (
                <>
                  <fieldset className="mt-4">
                    <legend className="field-label">Options — select the correct one</legend>

                    <div className="space-y-2">
                      {question.options.map((option, optionIndex) => (
                        <label key={optionIndex} className="flex items-center gap-3">
                          <input
                            type="radio"
                            name={`correct-${questionIndex}`}
                            className="h-4 w-4 accent-brand-600 dark:accent-brand-400"
                            checked={question.correctIndex === optionIndex}
                            onChange={() => patchQuestion(questionIndex, { correctIndex: optionIndex })}
                            aria-label={`Mark option ${optionIndex + 1} as correct`}
                          />
                          <input
                            className="field"
                            value={option}
                            placeholder={`Option ${optionIndex + 1}${optionIndex > 1 ? ' (optional)' : ''}`}
                            onChange={(event) => patchOption(questionIndex, optionIndex, event.target.value)}
                          />
                        </label>
                      ))}
                    </div>
                  </fieldset>

                  <div className="mt-4">
                    <Field
                      label="Answer explanation (optional)"
                      htmlFor={`explanation-${questionIndex}`}
                      hint="Shown to students under this question after they submit."
                    >
                      <textarea
                        id={`explanation-${questionIndex}`}
                        className="field min-h-[4.5rem]"
                        rows={2}
                        maxLength={2000}
                        value={question.explanation}
                        placeholder="Why is this option correct?"
                        onChange={(event) => patchQuestion(questionIndex, { explanation: event.target.value })}
                      />
                    </Field>
                  </div>
                </>
              ) : (
                <div className="mt-4">
                  <Field
                    label="Model answer (optional)"
                    htmlFor={`model-${questionIndex}`}
                    hint="Only staff see this — it is shown next to each student's answer while marking."
                  >
                    <textarea
                      id={`model-${questionIndex}`}
                      className="field min-h-[4.5rem]"
                      rows={3}
                      value={question.modelAnswer}
                      placeholder="What a good answer should contain"
                      onChange={(event) => patchQuestion(questionIndex, { modelAnswer: event.target.value })}
                    />
                  </Field>
                </div>
              )}
            </Card>
          </li>
        ))}
      </ol>

      {state ? <Alert tone={state.ok ? 'success' : 'error'}>{state.message}</Alert> : null}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" onClick={save} disabled={pending}>
          {pending ? 'Saving…' : 'Save quiz'}
        </Button>

        <Button type="button" variant="secondary" onClick={() => addQuestion('mcq')} disabled={pending}>
          + MCQ question
        </Button>

        <Button type="button" variant="secondary" onClick={() => addQuestion('written')} disabled={pending}>
          + Written question
        </Button>

        {quiz ? (
          <Button type="button" variant="danger" onClick={remove} disabled={pending}>
            Delete quiz
          </Button>
        ) : null}
      </div>

      <p className="text-xs text-slate-500 dark:text-slate-400">
        Saving replaces the whole question list. Students only ever receive the questions and options —
        correct answers and model answers stay on the server, and grading happens there. Explanations
        appear once a student has submitted.
      </p>
    </div>
  );
}
