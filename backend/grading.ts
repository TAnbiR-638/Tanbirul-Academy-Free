/**
 * Exam grading, in one place. Every question is worth one mark.
 *   - mcq:     graded on submit - the picked option against `correctIndex`.
 *   - written: `isCorrect: null` until a staff member marks it.
 * Score and percentage are always recomputed from the rows, so an attempt can
 * never disagree with its own answers.
 */
export type Question = {
  type: 'mcq' | 'written';
  prompt: string;
  options: string[];
  correctIndex: number | null;
  modelAnswer: string | null;
  explanation: string | null;
};

export type ReviewRow = {
  questionIndex: number;
  type: 'mcq' | 'written';
  prompt: string;
  options: string[];
  selectedIndex: number | null;
  correctIndex: number | null;
  answerText: string | null;
  isCorrect: boolean | null;
  feedback: string;
  explanation: string | null;
};

const MAX_WRITTEN_LENGTH = 5000;

export const gradeSubmission = (questions: Question[], submitted: unknown[]): ReviewRow[] =>
  questions.map((question, questionIndex) => {
    const raw = submitted[questionIndex];
    const shared = { questionIndex, type: question.type, prompt: question.prompt, options: question.options };

    if (question.type === 'written') {
      const answerText = typeof raw === 'string' ? raw.trim().slice(0, MAX_WRITTEN_LENGTH) : '';
      return {
        ...shared,
        selectedIndex: null,
        correctIndex: null,
        answerText,
        // An empty answer needs no human: it is simply wrong.
        isCorrect: answerText ? null : false,
        feedback: answerText ? '' : 'No answer given.',
        explanation: null,
      };
    }

    // An unanswered MCQ counts as wrong rather than blocking the submission.
    const selectedIndex = typeof raw === 'number' && Number.isInteger(raw) && raw >= 0 ? raw : null;
    return {
      ...shared,
      selectedIndex,
      correctIndex: question.correctIndex,
      answerText: null,
      isCorrect: selectedIndex !== null && selectedIndex === question.correctIndex,
      feedback: '',
      explanation: question.explanation,
    };
  });

export const summarise = (review: ReviewRow[]) => {
  const totalQuestions = review.length;
  const score = review.filter((row) => row.isCorrect === true).length;
  const pendingCount = review.filter((row) => row.isCorrect === null).length;
  return {
    score,
    totalQuestions,
    percentage: totalQuestions === 0 ? 0 : Math.round((score / totalQuestions) * 100),
    pendingCount,
    status: pendingCount > 0 ? ('pending_review' as const) : ('graded' as const),
  };
};

/** Applies staff marks to written rows. MCQ rows are never touched: the key graded them. */
export const applyMarks = (review: ReviewRow[], grades: unknown[]): ReviewRow[] => {
  const marks = new Map<number, { correct: boolean; feedback?: unknown }>();
  for (const grade of grades as ({ questionIndex?: unknown; correct?: unknown; feedback?: unknown } | null)[]) {
    if (typeof grade?.questionIndex === 'number' && typeof grade.correct === 'boolean') {
      marks.set(grade.questionIndex, { correct: grade.correct, feedback: grade.feedback });
    }
  }

  return review.map((row) => {
    const mark = marks.get(row.questionIndex);
    if (!mark || row.type !== 'written') return row;
    return {
      ...row,
      isCorrect: mark.correct,
      feedback: typeof mark.feedback === 'string' ? mark.feedback.trim().slice(0, 1000) : row.feedback,
    };
  });
};
