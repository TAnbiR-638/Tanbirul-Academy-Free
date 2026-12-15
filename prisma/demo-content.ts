import type { Question } from '../src/server/grading';

/**
 * Courses, quizzes and posts, so a fresh install has something to look at.
 * SEED_DEMO_DATA=true adds them with the demo accounts below; SEED_SAMPLE_CONTENT=true
 * adds them without those accounts, owned by the first admin.
 */

const mcq = (prompt: string, options: string[], correctIndex: number, explanation: string): Question => ({
  type: 'mcq',
  prompt,
  options,
  correctIndex,
  modelAnswer: null,
  explanation,
});

const written = (prompt: string, modelAnswer: string): Question => ({
  type: 'written',
  prompt,
  options: [],
  correctIndex: null,
  modelAnswer,
  explanation: null,
});

/** These passwords are public: use the accounts for a demo only. */
export const DEMO_USERS = [
  { email: 'manager@tanbirulacademy.com', username: 'manager', password: 'Manager12345', fullName: 'Nusrat Jahan', role: 'content_manager' },
  { email: 'instructor@tanbirulacademy.com', username: 'instructor', password: 'Teach12345', fullName: 'Rafid Hasan', role: 'instructor' },
  { email: 'student@tanbirulacademy.com', username: 'student', password: 'Learn12345', fullName: 'Ayesha Karim', role: 'student' },
  // A second student in the same course, so per-student progress is visibly per-student.
  { email: 'student2@tanbirulacademy.com', username: 'student2', password: 'Learn12345', fullName: 'Tanvir Ahmed', role: 'student' },
] as const;

export const DEMO_COURSES: {
  owner: string;
  title: string;
  slug: string;
  description: string;
  coverImageUrl: string;
  lessons: { title: string; content: string; videoUrl?: string }[];
  quiz: { title: string; questions: Question[] };
}[] = [
  {
    owner: 'instructor',
    title: 'Modern JavaScript Foundations',
    slug: 'modern-javascript-foundations',
    description:
      'Start from variables and end up writing async code with confidence. Built for people who want the fundamentals to actually stick.',
    coverImageUrl:
      'https://images.unsplash.com/photo-1579468118864-1b9ea3c0db4a?auto=format&fit=crop&w=1200&q=60',
    lessons: [
      {
        title: 'Values, variables and scope',
        content:
          'let and const are block scoped, var is function scoped. Prefer const until you have a reason to reassign - it removes a whole class of bugs where a value changes somewhere you did not expect.',
      },
      {
        title: 'Functions and the callback pattern',
        content:
          'Functions are values in JavaScript: you can store them, pass them around and return them. That single idea is what makes array methods, event handlers and middleware possible.',
      },
      {
        title: 'Arrays in practice: map, filter, reduce',
        content:
          'map transforms every item, filter keeps some of them, reduce folds the whole list into one value. Most data shaping in a real app is a chain of these three.',
        videoUrl: 'https://www.youtube.com/watch?v=rRgD1yVwIvE',
      },
      {
        title: 'Promises and async / await',
        content:
          'A promise represents a value that is not ready yet. async/await is the same thing with flatter syntax - remember that await only pauses the function it is written in, not the whole program.',
      },
    ],
    quiz: {
      title: 'JavaScript Foundations quiz',
      questions: [
        mcq(
          'Which declaration creates a block scoped binding you cannot reassign?',
          ['var', 'let', 'const', 'function'],
          2,
          'let is block scoped too, but it can be reassigned. const cannot.'
        ),
        mcq(
          'What does Array.prototype.filter return?',
          [
            'The first matching item',
            'A new array with the items that passed the test',
            'The original array, mutated',
            'A boolean',
          ],
          1,
          'filter never changes the original array. For only the first match, use find.'
        ),
        mcq(
          '`await` can only be used inside...',
          ['any function', 'an async function or a module top level', 'a loop', 'a class'],
          1,
          'await pauses the function around it, so that function has to be async. Modules allow it at the top level as well.'
        ),
        written(
          'In one or two sentences, explain when you would choose `let` over `const`.',
          'Use let only when the binding has to be reassigned later (a counter, an accumulator). Default to const otherwise.'
        ),
      ],
    },
  },
  {
    owner: 'manager',
    title: 'Designing Web APIs',
    slug: 'designing-web-apis',
    description:
      'Data models, routes, and role based access control - the parts you need to ship a real backend rather than a demo.',
    coverImageUrl:
      'https://images.unsplash.com/photo-1461749280684-dccba630e2f6?auto=format&fit=crop&w=1200&q=60',
    lessons: [
      {
        title: 'Models and relations',
        content:
          'Model the nouns first. A course has many lessons, a lesson belongs to one course - get the relation direction right and every query afterwards gets easier.',
      },
      {
        title: 'Handlers and shared logic',
        content:
          'A handler reads the request and shapes the response. Rules that several handlers need belong in one shared function. That is what stops two endpoints from disagreeing.',
      },
      {
        title: 'Roles and ownership',
        content:
          'A role check can run before anything else and reject the request outright. An ownership check ("is this my course?") needs the record, so it comes after loading it.',
      },
    ],
    quiz: {
      title: 'Web API quiz',
      questions: [
        mcq(
          'Where does a role check belong?',
          [
            'In the component that renders the button',
            'On the server, before the request is handled',
            'In localStorage',
            'Nowhere, a valid token is enough',
          ],
          1,
          'Hiding a button does not stop anyone from sending the request by hand. Only the server can refuse it.'
        ),
        mcq(
          'Why keep a shared rule in one function?',
          [
            'It runs faster',
            'So every endpoint follows the same rule and they cannot drift apart',
            'Handlers cannot use await',
            'Databases require it',
          ],
          1,
          'With two copies, sooner or later one of them is changed and the other is forgotten.'
        ),
      ],
    },
  },
];

export const DEMO_POSTS = [
  {
    title: 'How we think about progress tracking',
    slug: 'how-we-think-about-progress-tracking',
    excerpt:
      'Storing a percentage is easy and wrong. Here is why we store completions instead and derive the number.',
    body: `A progress bar looks like a number, so the tempting design is to store that number on the enrollment and bump it every time a lesson is finished.

We do not do that. Instead every completed lesson is a row: (student, lesson, completedAt). The percentage is derived on read.

The reason is drift. A stored counter has to be corrected when a lesson is deleted, when a course gains a lesson, when a request is retried, when two tabs submit at once. A derived number cannot drift, because there is nothing to keep in sync - the rows are the truth.

It also gives us the "which lessons are done" list for free, which is what the lesson sidebar needs anyway.`,
    status: 'published',
  },
  {
    title: 'Three habits that help you finish a course',
    slug: 'three-habits-that-help-you-finish-a-course',
    excerpt: 'Starting is easy. These small habits make it more likely that you reach the last lesson.',
    body: `Pick a fixed time. Twenty minutes at the same hour every day is easier to keep than three hours whenever you feel like it.

Write before you move on. After each lesson, close it and write two sentences about what you learned. If you cannot, read it once more - that costs less than finding the gap in the quiz.

Use the quiz as a check, not a verdict. Read the explanation for every question you missed, go back to that lesson, and try again.`,
    status: 'published',
  },
  {
    title: 'Coming soon: study streaks',
    slug: 'coming-soon-study-streaks',
    excerpt: 'A draft, so you can see that unpublished posts stay invisible to students.',
    body: 'This post is saved as a draft. It is filtered out of the public blog query on the server, so it is not merely hidden in the UI - it never leaves the database.',
    status: 'draft',
  },
] as const;
