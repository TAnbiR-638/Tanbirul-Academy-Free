// Website test suite for Tanbirul Academy: every page for every role, plus the forms.
//
// Runs against the running site - start it first (npm run dev), then:
//   node --test scripts/pages.test.mjs
//
// Env: SITE_URL (default http://localhost:3000), API_URL, ADMIN_EMAIL, ADMIN_PASSWORD.
//
// Forms are submitted the way a browser without JavaScript does it, which runs the
// same Server Actions. What only happens inside the browser (previews, the quiz
// editor's buttons) is not covered here. Everything created is deleted at the end.

import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';

const SITE = (process.env.SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
const API = (process.env.API_URL ?? 'http://localhost:3000/api').replace(/\/$/, '');
const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? 'admin@tanbirulacademy.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? 'Admin12345';
const RUN = Date.now().toString(36);
const PASSWORD = 'TestPass123';
const email = (name) => `${name}.${RUN}@pages.tanbirul.local`;
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

// ------------------------------------------------------------------ helpers --
async function api(method, path, { token, body } = {}) {
  const response = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, body: await response.json().catch(() => null) };
}

async function must(method, path, options) {
  const res = await api(method, path, options);
  assert.ok(res.status < 300, `${method} ${path}: ${res.status} ${JSON.stringify(res.body)?.slice(0, 300)}`);
  return res.body;
}

const ENTITIES = { '&quot;': '"', '&#x27;': "'", '&lt;': '<', '&gt;': '>', '&amp;': '&' };
const decode = (text) => text.replace(/&(quot|#x27|lt|gt|amp);/g, (entity) => ENTITIES[entity]);

const result = async (response) => {
  const location = response.headers.get('location');
  return {
    status: response.status,
    location: location && new URL(location, SITE).href.replace(SITE, ''),
    cookies: response.headers.getSetCookie(),
    type: response.headers.get('content-type'),
    html: await response.text(),
  };
};

const open = async (path, token) =>
  result(await fetch(SITE + path, { redirect: 'manual', headers: token ? { Cookie: `ta_token=${token}` } : {} }));

/** Logs in through the form, waiting when the 10-logins-a-minute limit is used up. */
async function submitLogin(path, values) {
  let page = await submit(path, 'identifier', values);
  for (let i = 0; i < 15 && page.html.includes('Too many sign-in attempts'); i++) {
    await new Promise((r) => setTimeout(r, 5000));
    page = await submit(path, 'identifier', values);
  }
  return page;
}

/** Fills in the form that holds the field `field` on `path` and submits it. */
async function submit(path, field, values, token, visitorIp) {
  const page = await open(path, token);
  const form = page.html.match(/<form[\s\S]*?<\/form>/g)?.find((html) => html.includes(`name="${field}"`));
  assert.ok(form, `no form with "${field}" on ${path} (status ${page.status})`);

  const data = new FormData();
  for (const [tag] of form.matchAll(/<input[^>]*type="hidden"[^>]*>/g)) {
    data.append(decode(tag.match(/name="([^"]*)"/)[1]), decode(tag.match(/value="([^"]*)"/)?.[1] ?? ''));
  }
  for (const [name, value] of Object.entries(values)) {
    if (value instanceof File) data.set(name, value, value.name);
    else data.set(name, value);
  }
  return result(
    await fetch(SITE + path, {
      method: 'POST',
      body: data,
      redirect: 'manual',
      headers: {
        ...(token ? { Cookie: `ta_token=${token}` } : {}),
        ...(visitorIp ? { 'X-Forwarded-For': visitorIp } : {}),
      },
    })
  );
}

const tokenFrom = (cookies) => cookies.map((c) => c.match(/^ta_token=([^;]+)/)?.[1]).find(Boolean);

const expectPage = (page, label, text) => {
  assert.equal(page.status, 200, `${label}: expected 200, got ${page.status} -> ${page.location}`);
  if (text) assert.ok(decode(page.html).includes(text), `${label}: missing "${text}"`);
};
const expectRedirect = (page, label, to) => {
  assert.ok([303, 307].includes(page.status), `${label}: expected a redirect, got ${page.status}`);
  assert.equal(page.location, to, label);
};

// --------------------------------------------------------------- shared data --
const T = {}; // tokens per role
const D = {}; // records
const userIds = [];
const courseIds = [];

before(async () => {
  // Log in as the admin; after the API suite the login rate limit may need a minute.
  let login;
  for (let i = 0; i < 15; i++) {
    login = await api('POST', '/auth/local', { body: { identifier: ADMIN_EMAIL, password: ADMIN_PASSWORD } });
    if (login.status !== 429) break;
    await new Promise((r) => setTimeout(r, 5000));
  }
  assert.equal(login.status, 200, `admin login: ${login.status}`);
  T.admin = login.body.jwt;

  for (const [name, role] of [['manager', 'content_manager'], ['teacher', 'instructor'], ['teacher2', 'instructor'], ['learner', 'student'], ['outsider', 'student']]) {
    const res = await must('POST', '/account/register', { body: { fullName: `Page ${name}`, email: email(name), password: PASSWORD } });
    userIds.push(res.user.id);
    if (role !== 'student') await must('PUT', `/admin-panel/users/${res.user.id}/role`, { token: T.admin, body: { role } });
    T[name] = res.jwt;
  }

  const makeCourse = async (title) => {
    const course = (await must('POST', '/courses', { token: T.teacher, body: { title: `${title} ${RUN}`, description: 'For the page tests' } })).data;
    courseIds.push(course.id);
    return course;
  };
  const makeLesson = async (courseId, title, extra) =>
    (await must('POST', '/lessons', { token: T.teacher, body: { courseId, title, content: `${title} body`, ...extra } })).data;

  D.course = await makeCourse('Page course');
  D.lesson = await makeLesson(D.course.id, 'Opening lesson', { videoUrl: 'https://youtu.be/abc123' });
  D.unsafe = await makeLesson(D.course.id, 'Lookalike video', { videoUrl: 'https://evilyoutube.com/embed/x' });
  D.other = await makeCourse('Other course');
  D.otherLesson = await makeLesson(D.other.id, 'Foreign lesson');
  D.empty = await makeCourse('Empty course');
  D.markup = await makeCourse('<script>alert("x")</script>');
  await must('PUT', `/courses/${D.course.id}/quiz`, {
    token: T.teacher,
    body: { questions: [{ prompt: 'Two plus two', options: ['3', '4'], correctIndex: 1, explanation: 'Secret explanation text' }, { type: 'written', prompt: 'Say why', modelAnswer: 'Secret model answer' }] },
  });
  for (const id of [D.course.id, D.other.id, D.empty.id]) await must('POST', '/enrollments', { token: T.learner, body: { courseId: id } });

  const post = (title, status) => must('POST', '/blog-posts', { token: T.manager, body: { title: `${title} ${RUN}`, body: 'Post body', status } });
  D.published = (await post('Published post', 'published')).data;
  D.draft = (await post('Draft post', 'draft')).data;
});

after(async () => {
  if (!T.admin) return;
  for (const post of [D.published, D.draft]) if (post) await api('DELETE', `/blog-posts/${post.id}`, { token: T.admin });
  const mine = (await api('GET', '/courses/mine', { token: T.admin })).body?.data ?? [];
  for (const course of mine) {
    if (course.title.includes(RUN)) await api('DELETE', `/courses/${course.id}`, { token: T.admin });
  }
  for (const id of userIds) await api('DELETE', `/admin-panel/users/${id}`, { token: T.admin });
});

// ===================================================== public ==================
describe('Public pages', () => {
  test('every public page renders signed out', async () => {
    for (const [path, text] of [
      ['/', 'Tanbirul'],
      ['/courses', 'Course Catalogue'],
      [`/courses/${D.course.slug}`, D.course.title],
      [`/courses/${D.empty.slug}`, D.empty.title],
      ['/blog', 'Blog'],
      [`/blog/${D.published.slug}`, 'Post body'],
      ['/login', 'Welcome back'],
      ['/register', 'Create'],
      ['/forgot-password', 'password'],
      ['/reset-password', 'Choose a new password'],
      ['/reset-password?code=abc', 'Choose a new password'],
    ]) expectPage(await open(path), path, text);
  });

  test('unknown pages, courses and posts are a 404, and so is a draft', async () => {
    for (const path of ['/nope', '/courses/nope', '/courses/mine', '/blog/nope', `/blog/${D.draft.slug}`]) {
      assert.equal((await open(path)).status, 404, path);
    }
    assert.equal((await open(`/blog/${D.draft.slug}`, T.learner)).status, 404, 'draft as student');
  });

  test('catalogue: search, no results, strange paging', async () => {
    expectPage(await open(`/courses?q=${encodeURIComponent(`Page course ${RUN}`)}`), 'search', D.course.title);
    expectPage(await open(`/courses?q=none-${RUN}`), 'no results', 'No courses match');
    for (const query of ['page=abc', 'page=-1', 'page=0', 'q=', 'q=a&q=b', 'q=%25%27%22']) expectPage(await open(`/courses?${query}`), query);
    for (const path of ['/courses', '/blog']) {
      const past = await open(`${path}?page=9999`);
      assert.equal(past.status, 307, `${path} past the end`);
      expectPage(await open(past.location), `${path} last page`);
    }
  });

  test('user text is escaped, never run as markup', async () => {
    const page = await open(`/courses/${D.markup.slug}`);
    expectPage(page, 'markup title');
    assert.ok(!page.html.includes('<script>alert("x")</script>'), 'raw script tag in the page');
    const search = await open(`/courses?q=${encodeURIComponent('"><img src=x onerror=alert(1)>')}`);
    assert.ok(!search.html.includes('<img src=x'), 'raw tag from the search box');
  });

  test('public pages do not contain staff email addresses', async () => {
    for (const path of ['/courses', `/courses/${D.course.slug}`, '/blog', `/blog/${D.published.slug}`]) {
      const { html } = await open(path);
      assert.ok(!html.includes('@pages.tanbirul.local'), path);
      assert.ok(!html.includes('$2b$10$'), `${path} contains a password hash`);
    }
  });

  test('/uploads serves only image files', async () => {
    for (const path of ['/uploads/missing.png', '/uploads/x.html', '/uploads/..%2fadmin', '/uploads/%00.png']) {
      assert.equal((await open(path)).status, 404, path);
    }
  });
});

// ===================================================== access ==================
describe('Who may open what', () => {
  const protectedPaths = () => [
    '/dashboard', '/my-courses', '/my-results', `/learn/${D.course.slug}`, `/learn/${D.course.slug}/quiz`,
    '/manage', '/manage/courses/new', `/manage/courses/${D.course.id}`, '/manage/blog', '/admin', '/admin/users',
  ];

  test('signed out: every protected page goes to /login and remembers the address', async () => {
    for (const path of protectedPaths()) {
      expectRedirect(await open(path), path, `/login?next=${encodeURIComponent(path)}`);
    }
  });

  test('a refused token is signed out instead of looping between /login and /dashboard', async () => {
    for (const path of ['/dashboard', '/my-courses', '/manage', '/admin']) {
      expectRedirect(await open(path, 'not.a.token'), path, '/login?expired=1');
    }
    const login = await open('/login?expired=1', 'not.a.token');
    expectPage(login, 'login', 'Your session has ended');
    assert.ok(login.cookies.some((c) => /^ta_token=;/.test(c)), 'cookie removed');
    for (const path of ['/', '/courses', '/blog']) expectPage(await open(path, 'not.a.token'), `${path} stays public`);
  });

  test('signed in: /dashboard, /login and /register lead to the role\'s own home', async () => {
    for (const [role, home] of [['admin', '/admin'], ['manager', '/manage'], ['teacher', '/manage'], ['learner', '/my-courses']]) {
      expectRedirect(await open('/dashboard', T[role]), role, home);
      expectRedirect(await open('/login', T[role]), `${role} on /login`, '/dashboard');
      expectRedirect(await open('/register', T[role]), `${role} on /register`, '/dashboard');
    }
  });

  test('each role is sent home from pages it may not use', async () => {
    const student = ['/my-courses', '/my-results', `/learn/${D.course.slug}`, `/learn/${D.course.slug}/quiz`];
    const staff = ['/manage', '/manage/courses/new', `/manage/courses/${D.course.id}`];
    const blog = ['/manage/blog', '/manage/blog/new', `/manage/blog/${D.draft.id}`];
    const admin = ['/admin', '/admin/users'];
    for (const [role, home, paths] of [
      ['learner', '/my-courses', [...staff, ...blog, ...admin]],
      ['teacher', '/manage', [...student, ...blog, ...admin]],
      ['manager', '/manage', [...student, ...admin]],
      ['admin', '/admin', student],
    ]) {
      for (const path of paths) expectRedirect(await open(path, T[role]), `${role} on ${path}`, home);
    }
  });

  test("an instructor cannot open another instructor's course editor", async () => {
    for (const tab of ['', '/quiz', '/grading']) {
      expectRedirect(await open(`/manage/courses/${D.course.id}${tab}`, T.teacher2), tab || 'editor', '/manage');
    }
    assert.equal((await open(`/manage/courses/${D.course.id}/students`, T.teacher2)).status, 404, 'students');
  });
});

// ===================================================== student =================
describe('Student pages', () => {
  test('my courses, results, course player, lessons and quiz render', async () => {
    for (const [path, text] of [
      ['/my-courses', D.course.title],
      ['/my-results', 'Results'],
      [`/learn/${D.course.slug}`, 'Opening lesson'],
      [`/learn/${D.empty.slug}`, D.empty.title],
      [`/learn/${D.course.slug}/lessons/${D.lesson.id}`, 'Opening lesson body'],
      [`/learn/${D.course.slug}/quiz`, 'Two plus two'],
    ]) expectPage(await open(path, T.learner), path, text);
  });

  test('a student with no courses or results gets empty pages, not errors', async () => {
    expectPage(await open('/my-courses', T.outsider), 'my-courses');
    expectPage(await open('/my-results', T.outsider), 'my-results');
  });

  test('not enrolled: the player leads to the course page', async () => {
    for (const path of ['', '/quiz', `/lessons/${D.lesson.id}`]) {
      expectRedirect(await open(`/learn/${D.course.slug}${path}`, T.outsider), path || 'player', `/courses/${D.course.slug}`);
    }
  });

  test('a lesson opens only under its own course', async () => {
    assert.equal((await open(`/learn/${D.course.slug}/lessons/${D.otherLesson.id}`, T.learner)).status, 404, 'lesson of another course');
    assert.equal((await open(`/learn/${D.course.slug}/lessons/nope`, T.learner)).status, 404, 'unknown lesson');
  });

  test('only real YouTube / Vimeo links are embedded', async () => {
    const good = await open(`/learn/${D.course.slug}/lessons/${D.lesson.id}`, T.learner);
    assert.ok(good.html.includes('src="https://www.youtube.com/embed/abc123"'));
    const bad = await open(`/learn/${D.course.slug}/lessons/${D.unsafe.id}`, T.learner);
    expectPage(bad, 'lookalike');
    assert.ok(!bad.html.includes('<iframe'), 'lookalike domain must not be embedded');
  });

  test('the quiz page holds no answers; the stored result shows the explanation', async () => {
    const quiz = (await open(`/learn/${D.course.slug}/quiz`, T.learner)).html;
    for (const secret of ['correctIndex', 'Secret explanation text', 'Secret model answer']) assert.ok(!quiz.includes(secret), secret);
    await must('POST', `/courses/${D.course.id}/quiz/submit`, { token: T.learner, body: { answers: [0, 'Because'] } });
    const results = await open('/my-results', T.learner);
    expectPage(results, 'results', 'Secret explanation text');
    assert.ok(!results.html.includes('Secret model answer'), 'model answer stays with staff');
  });
});

// ===================================================== staff ===================
describe('Staff pages', () => {
  test('instructor: library, editor and every course tab', async () => {
    const base = `/manage/courses/${D.course.id}`;
    for (const [path, text] of [
      ['/manage', D.course.title],
      ['/manage/courses/new', 'New course'],
      [base, 'Course details'],
      [`${base}/quiz`, 'Secret explanation text'],
      [`${base}/grading`, 'Page learner'],
      [`${base}/students`, 'Page learner'],
      [`/manage/courses/${D.empty.id}/quiz`, 'Pass mark'],
      [`/manage/courses/${D.empty.id}/grading`],
    ]) expectPage(await open(path, T.teacher), path, text);
    assert.ok(!(await open('/manage', T.teacher2)).html.includes(D.course.title), 'library shows own courses only');
  });

  test('content manager and admin: any course, and the blog editor', async () => {
    for (const role of ['manager', 'admin']) {
      for (const [path, text] of [
        [`/manage/courses/${D.course.id}`, 'Course details'],
        ['/manage/blog', D.draft.title],
        ['/manage/blog/new', 'draft'],
        [`/manage/blog/${D.draft.id}`, 'Post body'],
      ]) expectPage(await open(path, T[role]), `${role} ${path}`, text);
    }
  });

  test('admin: dashboard, user list and user search', async () => {
    expectPage(await open('/admin', T.admin), 'admin', 'Users by role');
    expectPage(await open('/admin/users', T.admin), 'users', email('learner'));
    expectPage(await open('/admin/users', T.admin), 'edit button', 'Edit the name of Page learner');
    const search = await open(`/admin/users?q=${encodeURIComponent(email('teacher2'))}`, T.admin);
    expectPage(search, 'search', email('teacher2'));
    assert.ok(!search.html.includes(email('learner')), 'others filtered out');
    expectPage(await open(`/admin/users?q=nobody-${RUN}`, T.admin), 'no match');
  });

  test('unknown records are a 404', async () => {
    for (const path of ['/manage/courses/nope', '/manage/courses/nope/quiz', '/manage/courses/nope/grading', '/manage/courses/nope/students', '/manage/blog/nope']) {
      assert.equal((await open(path, T.admin)).status, 404, path);
    }
  });
});

// ===================================================== forms ===================
describe('Forms', () => {
  test('register: creates the account, signs in, and refuses bad input', async () => {
    const values = { fullName: 'Form Person', email: email('form'), password: PASSWORD };
    for (const [label, extra, message] of [
      ['short password', { password: 'short' }, 'at least 8 characters'],
      ['taken email', { email: email('learner') }, 'already exists'],
    ]) {
      const res = await submit('/register', 'fullName', { ...values, ...extra });
      expectPage(res, label, message);
      assert.equal(tokenFrom(res.cookies), undefined, `${label}: no session`);
    }

    // A role added to the form by hand is ignored.
    const ok = await submit('/register', 'fullName', { ...values, role: 'admin' });
    expectRedirect(ok, 'register', '/dashboard');
    const token = tokenFrom(ok.cookies);
    assert.ok(ok.cookies.some((c) => c.startsWith('ta_token=') && /httponly/i.test(c)), 'cookie is httpOnly');
    const me = await must('GET', '/account/me', { token });
    userIds.push(me.data.id);
    assert.equal(me.data.role, 'student');
  });

  test('login: wrong password, right password, and where it may lead', async () => {
    const values = { identifier: email('learner'), password: PASSWORD };
    expectPage(await submitLogin('/login', { ...values, password: 'WrongPass1' }), 'wrong password', 'do not match');
    const ok = await submitLogin('/login?next=%2Fmy-results', values);
    expectRedirect(ok, 'next', '/my-results');
    assert.ok(tokenFrom(ok.cookies));
    for (const next of ['https://evil.example', '//evil.example', '/\\evil.example']) {
      expectRedirect(await submitLogin(`/login?next=${encodeURIComponent(next)}`, values), next, '/dashboard');
    }
  });

  test('login limit: one visitor using it up does not lock out another', async (t) => {
    // A hosting platform sets the visitor address itself, so it can only be played locally.
    if (!/\/\/(localhost|127\.0\.0\.1)/.test(SITE)) return t.skip('needs a local site');

    const address = () => `2001:db8::${Math.floor(Math.random() * 65535).toString(16)}:${Math.floor(Math.random() * 65535).toString(16)}`;
    const attacker = address();
    const visitor = address();
    const attempt = (password, ip) => submit('/login', 'identifier', { identifier: email('learner'), password }, undefined, ip);

    let blocked = false;
    for (let i = 0; i < 15 && !blocked; i++) {
      blocked = (await attempt('WrongPass1', attacker)).html.includes('Too many sign-in attempts');
    }
    assert.ok(blocked, 'the first visitor is limited');
    expectRedirect(await attempt(PASSWORD, visitor), 'the second visitor', '/dashboard');
  });

  test('forgot password gives the same answer whether or not the account exists', async () => {
    for (const name of ['learner', 'nobody']) {
      expectPage(await submit('/forgot-password', 'email', { email: email(name) }), name, 'If an account exists');
    }
  });

  test('course form: create with a cover, replace nothing on a plain save, refuse bad files', async () => {
    const file = (bytes, name, type) => new File([bytes], name, { type });
    const values = { title: `Form course ${RUN}`, description: 'From the form', coverImageUrl: '' };
    const path = '/manage/courses/new';

    for (const [label, cover, message] of [
      ['too big', file(Buffer.concat([PNG, Buffer.alloc(2 * 1024 * 1024)]), 'big.png', 'image/png'), '2 MB or smaller'],
      ['wrong type', file(Buffer.from('GIF89a'), 'x.gif', 'image/gif'), 'PNG, JPG or WebP'],
    ]) expectPage(await submit(path, 'title', { ...values, coverFile: cover }, T.teacher), label, message);

    const created = await submit(path, 'title', { ...values, coverFile: file(PNG, 'cover.png', 'image/png') }, T.teacher);
    assert.equal(created.status, 303);
    assert.match(created.location, /^\/manage\/courses\/\w+$/);
    const id = created.location.split('/').pop();
    const read = async () => (await must('GET', `/courses/${id}`)).data;
    const { coverImageUrl, slug } = await read();

    const image = await open(coverImageUrl);
    assert.deepEqual([image.status, image.type], [200, 'image/png'], 'cover is served by the site');
    expectPage(await open(`/courses/${slug}`), 'public page', coverImageUrl);

    expectPage(await submit(created.location, 'title', { ...values, description: 'Edited' }, T.teacher), 'save', 'Course saved');
    assert.deepEqual([(await read()).coverImageUrl, (await read()).description], [coverImageUrl, 'Edited']);

    const fake = await submit(created.location, 'title', { ...values, coverFile: file(Buffer.from('<html>'), 'fake.png', 'image/png') }, T.teacher);
    expectPage(fake, 'fake png', 'must be a PNG, JPG or WebP image');
    expectPage(await submit(created.location, 'title', { ...values, removeCover: '1' }, T.teacher), 'remove', 'Course saved');
    assert.equal((await read()).coverImageUrl, null);
  });

  test('a form posted without a session changes nothing', async () => {
    const page = await open('/manage/courses/new', T.teacher);
    const form = page.html.match(/<form[\s\S]*?<\/form>/g).find((html) => html.includes('name="title"'));
    const data = new FormData();
    for (const [tag] of form.matchAll(/<input[^>]*type="hidden"[^>]*>/g)) {
      data.append(decode(tag.match(/name="([^"]*)"/)[1]), decode(tag.match(/value="([^"]*)"/)?.[1] ?? ''));
    }
    data.set('title', `Intruder ${RUN}`);
    // Aimed at a public page, so the middleware does not stop it first.
    for (const token of [undefined, T.learner]) {
      await fetch(`${SITE}/courses`, { method: 'POST', body: data, redirect: 'manual', headers: token ? { Cookie: `ta_token=${token}` } : {} });
    }
    const found = await must('GET', `/courses?q=${encodeURIComponent(`Intruder ${RUN}`)}`);
    assert.equal(found.meta.total, 0);
  });
});
