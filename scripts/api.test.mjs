// End-to-end API test suite for Tanbirul Academy.
//
// Runs against a running site - start it first (npm run dev), then:
//   node --test scripts/api.test.mjs
//
// Env: API_URL (default http://localhost:3000/api), MAILPIT_URL (default
// http://localhost:8026), ADMIN_EMAIL / ADMIN_PASSWORD (the seeded first admin).
//
// Every account, course and post the suite creates carries a unique run id and is
// deleted again at the end, so it can run against the demo database repeatedly.
// Only Node's built-in test runner and fetch are used - no dependencies.

import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';

const API = (process.env.API_URL ?? 'http://localhost:3000/api').replace(/\/$/, '');
const MAILPIT = (process.env.MAILPIT_URL ?? 'http://localhost:8026').replace(/\/$/, '');
const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? 'admin@tanbirulacademy.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? 'Admin12345';
const RUN = Date.now().toString(36);
const PASSWORD = 'TestPass123';

// ------------------------------------------------------------------ helpers --
// The API allows 10 logins a minute. The suite waits for a free slot instead of
// failing, except where the limit itself is under test (`wait: false`).
async function api(method, path, { token, body, headers = {}, wait = true } = {}) {
  const request = {
    method,
    headers: {
      Accept: 'application/json',
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  };
  let response = await fetch(API + path, request);
  for (let i = 0; wait && response.status === 429 && i < 15; i++) {
    await new Promise((r) => setTimeout(r, 5000));
    response = await fetch(API + path, request);
  }
  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  return { status: response.status, body: json };
}

const expectStatus = (res, status, label = '') =>
  assert.equal(res.status, status, `${label} expected ${status}, got ${res.status}: ${JSON.stringify(res.body)?.slice(0, 300)}`);

const email = (name) => `${name}.${RUN}@test.tanbirul.local`;

/**
 * Signs up through the public route and returns { token, id, email }. Sign-up only makes
 * Students, so the admin gives any other role. The JWT identifies the user and the role is
 * read per request, so the same token carries the new role immediately.
 */
async function signUp(name, role) {
  const res = await api('POST', '/account/register', {
    body: { fullName: `${name} ${RUN}`, email: email(name), password: PASSWORD },
  });
  expectStatus(res, 201, `register ${name}`);
  if (role !== 'student') {
    expectStatus(await api('PUT', `/admin-panel/users/${res.body.user.id}/role`, { token: A.admin.token, body: { role } }), 200, `make ${name} ${role}`);
  }
  return { token: res.body.jwt, id: res.body.user.id, email: email(name) };
}

const created = { users: [], courses: [], posts: [] };

// Shared actors, created once.
const A = {};

before(async () => {
  const login = await api('POST', '/auth/local', { body: { identifier: ADMIN_EMAIL, password: ADMIN_PASSWORD } });
  expectStatus(login, 200, 'admin login');
  A.admin = { token: login.body.jwt, id: login.body.user.id };

  A.cm = await signUp('cm', 'content_manager');
  A.cm2 = await signUp('cmtwo', 'content_manager');
  A.inst = await signUp('inst', 'instructor');
  A.inst2 = await signUp('insttwo', 'instructor');
  A.stu = await signUp('stu', 'student');
  A.stu2 = await signUp('stutwo', 'student');
  created.users.push(A.cm, A.cm2, A.inst, A.inst2, A.stu, A.stu2);
});

after(async () => {
  const t = A.admin?.token;
  if (!t) return;
  for (const id of created.posts) await api('DELETE', `/blog-posts/${id}`, { token: t });
  for (const id of created.courses) await api('DELETE', `/courses/${id}`, { token: t });
  for (const u of created.users) await api('DELETE', `/admin-panel/users/${u.id}`, { token: t });
  // Courses reassigned to the admin by user deletion.
  const mine = await api('GET', '/courses/mine', { token: t });
  for (const c of mine.body?.data ?? []) {
    if (c.title.includes(RUN)) await api('DELETE', `/courses/${c.id}`, { token: t });
  }
});

async function makeCourse(token, title, extra = {}) {
  const res = await api('POST', '/courses', { token, body: { title: `${title} ${RUN}`, description: 'Test course', ...extra } });
  expectStatus(res, 201, `create course ${title}`);
  created.courses.push(res.body.data.id);
  return res.body.data;
}
async function makeLesson(token, courseId, title, extra = {}) {
  const res = await api('POST', '/lessons', { token, body: { courseId, title, content: `${title} body`, ...extra } });
  expectStatus(res, 201, `create lesson ${title}`);
  return res.body.data;
}

/** Uploads bytes as a course cover, with whatever name/type the client claims. */
async function uploadCover(token, courseId, bytes, name = 'cover.png', type = 'image/png') {
  const form = new FormData();
  form.append('files', new Blob([bytes], { type }), name);
  const response = await fetch(`${API}/courses/${courseId}/cover`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  });
  return { status: response.status, body: await response.json().catch(() => null) };
}
// A valid 1x1 image.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

// ===================================================== 1. authentication ======
describe('1. Authentication', () => {
  test('sign-up as Student returns a token and the student role', async () => {
    const res = await api('POST', '/account/register', {
      body: { fullName: 'Signup Student', email: email('signup'), password: PASSWORD, role: 'student' },
    });
    expectStatus(res, 201);
    assert.ok(res.body.jwt);
    assert.equal(res.body.user.role, 'student');
    created.users.push({ id: res.body.user.id });
  });

  test('sign-up cannot self-assign any role but student', async () => {
    for (const role of ['admin', 'content_manager', 'instructor', 'superuser', '', null, ['student']]) {
      const res = await api('POST', '/account/register', {
        body: { fullName: 'Hacker', email: email(`hack${role}`), password: PASSWORD, role },
      });
      expectStatus(res, 400, `role=${role}`);
    }
  });

  test('sign-up validates name, email, password length and duplicate email', async () => {
    expectStatus(await api('POST', '/account/register', { body: { fullName: '', email: email('v1'), password: PASSWORD, role: 'student' } }), 400, 'no name');
    expectStatus(await api('POST', '/account/register', { body: { fullName: 'X', email: 'not-an-email', password: PASSWORD, role: 'student' } }), 400, 'bad email');
    expectStatus(await api('POST', '/account/register', { body: { fullName: 'X', email: email('v2'), password: 'short', role: 'student' } }), 400, 'short password');
    expectStatus(await api('POST', '/account/register', { body: { fullName: 'X', email: A.stu.email, password: PASSWORD, role: 'student' } }), 400, 'duplicate email');
  });

  test("There is no second way to sign up (sign-up only through role rules)", async () => {
    const res = await api('POST', '/auth/local/register', { body: { username: `x${RUN}`, email: email('bypass'), password: PASSWORD } });
    expectStatus(res, 404);
  });

  test('login with the right password works, the wrong one is refused', async () => {
    const ok = await api('POST', '/auth/local', { body: { identifier: A.stu.email, password: PASSWORD } });
    expectStatus(ok, 200);
    assert.ok(ok.body.jwt);
    const bad = await api('POST', '/auth/local', { body: { identifier: A.stu.email, password: 'WrongPass999' } });
    expectStatus(bad, 400);
  });

  test('/account/me returns the role from the server; anonymous is refused', async () => {
    const me = await api('GET', '/account/me', { token: A.cm.token });
    expectStatus(me, 200);
    assert.equal(me.body.data.role, 'content_manager');
    expectStatus(await api('GET', '/account/me'), 403);
    expectStatus(await api('GET', '/account/me', { token: 'not.a.jwt' }), 401);
  });

  test('forgot password emails a link to the frontend, and the code resets the password', async (t) => {
    const mailUp = await fetch(`${MAILPIT}/api/v1/info`).then((r) => r.ok).catch(() => false);
    if (!mailUp) return t.skip('Mailpit not reachable - start it with docker compose up -d');

    const user = await signUp('reset', 'student');
    created.users.push(user);
    expectStatus(await api('POST', '/auth/forgot-password', { body: { email: user.email } }), 200);

    let link = '';
    for (let i = 0; i < 20 && !link; i++) {
      await new Promise((r) => setTimeout(r, 250));
      const list = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${user.email}`)}`).then((r) => r.json());
      const id = list.messages?.[0]?.ID;
      if (id) {
        const msg = await fetch(`${MAILPIT}/api/v1/message/${id}`).then((r) => r.json());
        link = msg.HTML?.match(/href="([^"]+)"/)?.[1] ?? '';
      }
    }
    assert.match(link, /\/reset-password\?code=/);
    const code = new URL(link).searchParams.get('code');

    const mismatch = await api('POST', '/auth/reset-password', { body: { code, password: 'NewPass12345', passwordConfirmation: 'Different123' } });
    expectStatus(mismatch, 400, 'mismatched confirmation');
    const reset = await api('POST', '/auth/reset-password', { body: { code, password: 'NewPass12345', passwordConfirmation: 'NewPass12345' } });
    expectStatus(reset, 200);
    assert.ok(reset.body.jwt);
    const login = await api('POST', '/auth/local', { body: { identifier: user.email, password: 'NewPass12345' } });
    expectStatus(login, 200, 'login with new password');
  });
});

// ================================================ 2. permission matrix ========
describe('2. Permission matrix (enforced by the API)', () => {
  const roles = () => ({ admin: A.admin.token, content_manager: A.cm.token, instructor: A.inst.token, student: A.stu.token, anonymous: undefined });

  test('Manage users & assign roles: Admin only', async () => {
    for (const [role, token] of Object.entries(roles())) {
      const res = await api('GET', '/admin-panel/users', { token });
      expectStatus(res, role === 'admin' ? 200 : 403, `GET users as ${role}`);
      const put = await api('PUT', `/admin-panel/users/${A.stu2.id}/role`, { token, body: { role: 'student' } });
      expectStatus(put, role === 'admin' ? 200 : 403, `PUT role as ${role}`);
    }
  });

  test('Create a course: Admin, Content Manager, Instructor - not Student or anonymous', async () => {
    for (const [role, token] of Object.entries(roles())) {
      const res = await api('POST', '/courses', { token, body: { title: `Matrix ${role} ${RUN}` } });
      const allowed = ['admin', 'content_manager', 'instructor'].includes(role);
      expectStatus(res, allowed ? 201 : 403, `create as ${role}`);
      if (res.status === 201) created.courses.push(res.body.data.id);
    }
  });

  test('Edit / delete any course: Admin + Content Manager any, Instructor own only', async () => {
    const instCourse = await makeCourse(A.inst.token, 'Owned by inst');
    const otherCourse = await makeCourse(A.inst2.token, 'Owned by inst2');

    expectStatus(await api('PUT', `/courses/${instCourse.id}`, { token: A.inst.token, body: { description: 'own edit' } }), 200, 'instructor own');
    expectStatus(await api('PUT', `/courses/${otherCourse.id}`, { token: A.inst.token, body: { description: 'x' } }), 403, 'instructor other');
    expectStatus(await api('DELETE', `/courses/${otherCourse.id}`, { token: A.inst.token }), 403, 'instructor delete other');
    expectStatus(await api('PUT', `/courses/${otherCourse.id}`, { token: A.cm.token, body: { description: 'cm edit' } }), 200, 'cm any');
    expectStatus(await api('PUT', `/courses/${otherCourse.id}`, { token: A.admin.token, body: { description: 'admin edit' } }), 200, 'admin any');
    expectStatus(await api('PUT', `/courses/${otherCourse.id}`, { token: A.stu.token, body: { description: 'x' } }), 403, 'student');
    expectStatus(await api('DELETE', `/courses/${instCourse.id}`, { token: A.inst.token }), 200, 'instructor delete own');
  });

  test('Lessons add / edit / delete: Admin + CM any, Instructor own courses, Student never', async () => {
    const course = await makeCourse(A.inst2.token, 'Lesson perms');
    expectStatus(await api('POST', '/lessons', { token: A.inst.token, body: { courseId: course.id, title: 'x' } }), 403, 'other instructor add');
    expectStatus(await api('POST', '/lessons', { token: A.stu.token, body: { courseId: course.id, title: 'x' } }), 403, 'student add');
    const lesson = await makeLesson(A.inst2.token, course.id, 'Own lesson');
    expectStatus(await api('PUT', `/lessons/${lesson.id}`, { token: A.inst.token, body: { title: 'hijack' } }), 403, 'other instructor edit');
    expectStatus(await api('DELETE', `/lessons/${lesson.id}`, { token: A.inst.token }), 403, 'other instructor delete');
    expectStatus(await api('PUT', `/lessons/${lesson.id}`, { token: A.cm.token, body: { title: 'CM edit' } }), 200, 'cm edit');
    expectStatus(await api('POST', '/lessons', { token: A.admin.token, body: { courseId: course.id, title: 'Admin lesson' } }), 201, 'admin add');
    expectStatus(await api('DELETE', `/lessons/${lesson.id}`, { token: A.inst2.token }), 200, 'owner delete');
  });

  test('Create quizzes: Admin + CM any, Instructor own courses, Student never', async () => {
    const course = await makeCourse(A.inst2.token, 'Quiz perms');
    const quiz = { questions: [{ type: 'mcq', prompt: 'Q', options: ['a', 'b'], correctIndex: 0 }] };
    expectStatus(await api('PUT', `/courses/${course.id}/quiz`, { token: A.inst.token, body: quiz }), 403, 'other instructor');
    expectStatus(await api('PUT', `/courses/${course.id}/quiz`, { token: A.stu.token, body: quiz }), 403, 'student');
    expectStatus(await api('PUT', `/courses/${course.id}/quiz`, { token: A.inst2.token, body: quiz }), 200, 'owner');
    expectStatus(await api('PUT', `/courses/${course.id}/quiz`, { token: A.cm.token, body: quiz }), 200, 'cm');
    expectStatus(await api('DELETE', `/courses/${course.id}/quiz`, { token: A.inst.token }), 403, 'other instructor delete');
  });

  test('View student progress: Admin + CM all, Instructor own courses, Student own only', async () => {
    const course = await makeCourse(A.inst2.token, 'Progress perms');
    await makeLesson(A.inst2.token, course.id, 'L1');
    expectStatus(await api('POST', '/enrollments', { token: A.stu.token, body: { courseId: course.id } }), 201);

    expectStatus(await api('GET', `/courses/${course.id}/progress`, { token: A.admin.token }), 200, 'admin');
    expectStatus(await api('GET', `/courses/${course.id}/progress`, { token: A.cm.token }), 200, 'cm');
    expectStatus(await api('GET', `/courses/${course.id}/progress`, { token: A.inst2.token }), 200, 'owner instructor');
    expectStatus(await api('GET', `/courses/${course.id}/progress`, { token: A.inst.token }), 403, 'other instructor');
    expectStatus(await api('GET', `/courses/${course.id}/progress`, { token: A.stu.token }), 403, 'student - all students');
    expectStatus(await api('GET', `/courses/${course.id}/my-progress`, { token: A.stu.token }), 200, 'student own');
    expectStatus(await api('GET', `/courses/${course.id}/my-progress`, { token: A.stu2.token }), 403, 'student not enrolled');
    expectStatus(await api('GET', `/courses/${course.id}/my-progress`, { token: A.inst2.token }), 403, 'staff on student route');
    expectStatus(await api('GET', `/quiz-attempts/course/${course.id}`, { token: A.inst.token }), 403, 'other instructor results');
  });

  test('Write / manage blog posts: Admin + Content Manager only', async () => {
    for (const [role, token] of Object.entries(roles())) {
      const res = await api('POST', '/blog-posts', { token, body: { title: `Matrix post ${role} ${RUN}`, body: 'Body text', status: 'draft' } });
      expectStatus(res, ['admin', 'content_manager'].includes(role) ? 201 : 403, `create post as ${role}`);
      if (res.status === 201) created.posts.push(res.body.data.id);
      expectStatus(await api('GET', '/blog-posts/mine', { token }), ['admin', 'content_manager'].includes(role) ? 200 : 403, `editor list as ${role}`);
    }
  });

  test('Enroll in a course: Student only', async () => {
    const course = await makeCourse(A.cm.token, 'Enroll perms');
    for (const [role, token] of Object.entries(roles())) {
      const res = await api('POST', '/enrollments', { token, body: { courseId: course.id } });
      expectStatus(res, role === 'student' ? 201 : 403, `enroll as ${role}`);
    }
  });

  test('Take quizzes: Student only (and only when enrolled)', async () => {
    const course = await makeCourse(A.cm.token, 'Take quiz perms');
    expectStatus(await api('PUT', `/courses/${course.id}/quiz`, { token: A.cm.token, body: { questions: [{ prompt: 'Q', options: ['a', 'b'], correctIndex: 1 }] } }), 200);
    for (const token of [A.admin.token, A.cm.token, A.inst.token, undefined]) {
      expectStatus(await api('POST', `/courses/${course.id}/quiz/submit`, { token, body: { answers: [1] } }), 403, 'non-student submit');
    }
    expectStatus(await api('POST', `/courses/${course.id}/quiz/submit`, { token: A.stu.token, body: { answers: [1] } }), 403, 'student not enrolled');
    expectStatus(await api('GET', `/courses/${course.id}/quiz`, { token: A.stu.token }), 403, 'not enrolled cannot even read it');
    expectStatus(await api('POST', '/enrollments', { token: A.stu.token, body: { courseId: course.id } }), 201);
    expectStatus(await api('POST', `/courses/${course.id}/quiz/submit`, { token: A.stu.token, body: { answers: [1] } }), 200, 'enrolled student');
  });

  test('A role change takes effect on the very next request (role read server-side)', async () => {
    const u = await signUp('promote', 'student');
    created.users.push(u);
    expectStatus(await api('POST', '/courses', { token: u.token, body: { title: `Nope ${RUN}` } }), 403, 'as student');
    expectStatus(await api('PUT', `/admin-panel/users/${u.id}/role`, { token: A.admin.token, body: { role: 'instructor' } }), 200);
    const res = await api('POST', '/courses', { token: u.token, body: { title: `Now allowed ${RUN}` } });
    expectStatus(res, 201, 'after promotion');
    created.courses.push(res.body.data.id);
  });
});

// ================================================ 3. course management ========
describe('3. Course management', () => {
  test('lessons get sequential order, carry text or a video URL, and list in order', async () => {
    const course = await makeCourse(A.inst.token, 'Ordered');
    const l1 = await makeLesson(A.inst.token, course.id, 'First', { content: 'Text lesson' });
    const l2 = await makeLesson(A.inst.token, course.id, 'Second', { videoUrl: 'https://www.youtube.com/watch?v=abc', content: '' });
    const l3 = await makeLesson(A.inst.token, course.id, 'Third');
    assert.deepEqual([l1.order, l2.order, l3.order], [1, 2, 3]);
    assert.equal(l2.videoUrl, 'https://www.youtube.com/watch?v=abc');

    const detail = await api('GET', `/courses/${course.slug}`);
    expectStatus(detail, 200);
    assert.deepEqual(detail.body.data.lessons.map((l) => l.title), ['First', 'Second', 'Third']);
    assert.equal(detail.body.data.lessons[1].hasVideo, true);
    assert.ok(!('content' in detail.body.data.lessons[0]), 'public detail must not leak lesson bodies');

    expectStatus(await api('PUT', `/lessons/${l3.id}`, { token: A.inst.token, body: { title: 'Third (edited)', content: 'Edited body' } }), 200);
    const edited = await api('GET', `/lessons/${l3.id}`, { token: A.inst.token });
    assert.equal(edited.body.data.title, 'Third (edited)');
    assert.equal(edited.body.data.content, 'Edited body');
  });

  test('validation: a course needs a title, a lesson needs a title and a real course', async () => {
    expectStatus(await api('POST', '/courses', { token: A.inst.token, body: { title: '   ' } }), 400, 'blank title');
    const course = await makeCourse(A.inst.token, 'Validation');
    expectStatus(await api('POST', '/lessons', { token: A.inst.token, body: { courseId: course.id, title: '' } }), 400, 'blank lesson');
    expectStatus(await api('POST', '/lessons', { token: A.inst.token, body: { courseId: course.id, title: 'X' } }), 400, 'lesson title under 2 chars');
    expectStatus(await api('POST', '/courses', { token: A.inst.token, body: { title: 'AB' } }), 400, 'course title under 3 chars');
    expectStatus(await api('POST', '/lessons', { token: A.inst.token, body: { courseId: 'doesnotexist', title: 'x' } }), 404, 'unknown course');
    expectStatus(await api('PUT', '/courses/doesnotexist', { token: A.admin.token, body: { title: 'x' } }), 404, 'unknown course edit');
  });

  test('two courses with the same title get unique slugs', async () => {
    const a = await makeCourse(A.inst.token, 'Same title');
    const b = await makeCourse(A.inst.token, 'Same title');
    assert.notEqual(a.slug, b.slug);
    assert.equal(b.slug, `${a.slug}-2`);
  });

  test('an instructor always owns what they create; an admin can assign an owner', async () => {
    const own = await makeCourse(A.inst.token, 'Ownership', { ownerId: A.inst2.id });
    assert.equal(own.owner.id, A.inst.id, 'instructor cannot hand a course to someone else');
    const assigned = await makeCourse(A.admin.token, 'Assigned', { ownerId: A.inst2.id });
    assert.equal(assigned.owner.id, A.inst2.id);
    expectStatus(await api('PUT', `/courses/${assigned.id}`, { token: A.inst2.token, body: { description: 'mine now' } }), 200);
  });

  test('public responses name the course owner and blog author without their email', async () => {
    const course = await makeCourse(A.inst.token, 'Public owner');
    const post = await api('POST', '/blog-posts', {
      token: A.cm.token,
      body: { title: `Public author ${RUN}`, body: 'Body', status: 'published' },
    });
    expectStatus(post, 201);
    created.posts.push(post.body.data.id);

    const detail = await api('GET', `/courses/${course.slug}`);
    assert.equal(detail.body.data.owner.id, A.inst.id, 'owner still named');
    const article = await api('GET', `/blog-posts/${post.body.data.slug}`);
    assert.equal(article.body.data.author.id, A.cm.id, 'author still named');

    for (const res of [detail, article, await api('GET', '/courses?pageSize=50'), await api('GET', '/blog-posts')]) {
      expectStatus(res, 200);
      const raw = JSON.stringify(res.body);
      assert.ok(!raw.includes('"email"') && !raw.includes('@test.tanbirul.local'), 'no email address');
    }
  });

  test('"my courses" for staff: an Instructor sees only their own, a CM sees every course', async () => {
    await makeCourse(A.inst2.token, 'Inst2 library');
    const inst = await api('GET', '/courses/mine', { token: A.inst.token });
    assert.ok(inst.body.data.every((c) => c.owner?.id === A.inst.id));
    const cm = await api('GET', '/courses/mine', { token: A.cm.token });
    assert.ok(cm.body.data.some((c) => c.owner?.id === A.inst2.id));
  });

  test('cover upload: owner only, real PNG/JPG/WebP only, 2 MB limit, old files are deleted', async () => {
    const fileStatus = async (url) => (await fetch(new URL(url, API))).status;
    const course = await makeCourse(A.inst.token, 'Cover');

    expectStatus(await uploadCover(null, course.id, PNG), 403, 'anonymous');
    expectStatus(await uploadCover(A.stu.token, course.id, PNG), 403, 'student');
    expectStatus(await uploadCover(A.inst2.token, course.id, PNG), 403, 'other instructor');
    expectStatus(await uploadCover(A.inst.token, course.id, Buffer.from('<svg onload="x"/>')), 400, 'fake PNG');
    const tooBig = Buffer.concat([PNG, Buffer.alloc(2 * 1024 * 1024)]);
    expectStatus(await uploadCover(A.inst.token, course.id, tooBig), 413, 'over 2 MB');

    const first = await uploadCover(A.inst.token, course.id, PNG);
    expectStatus(first, 200, 'owner');
    const firstUrl = first.body.data.coverImageUrl;
    assert.equal(first.body.data.hasUploadedCover, true);
    assert.equal(await fileStatus(firstUrl), 200, 'file is served');
    assert.equal((await api('GET', `/courses/${course.slug}`)).body.data.coverImageUrl, firstUrl, 'public page shows it');

    await api('PUT', `/courses/${course.id}`, { token: A.inst.token, body: { description: 'edited' } });
    assert.equal(await fileStatus(firstUrl), 200, 'editing other fields keeps the cover');

    const second = await uploadCover(A.cm.token, course.id, PNG);
    expectStatus(second, 200, 'content manager');
    const secondUrl = second.body.data.coverImageUrl;
    assert.notEqual(secondUrl, firstUrl);
    assert.equal(await fileStatus(firstUrl), 404, 'replaced file deleted');

    const link = 'https://example.com/cover.png';
    const linked = await api('PUT', `/courses/${course.id}`, { token: A.inst.token, body: { coverImageUrl: link } });
    assert.deepEqual([linked.body.data.coverImageUrl, linked.body.data.hasUploadedCover], [link, false]);
    assert.equal(await fileStatus(secondUrl), 404, 'file deleted when a link replaces it');

    const third = await uploadCover(A.inst.token, course.id, PNG);
    expectStatus(await api('DELETE', `/courses/${course.id}`, { token: A.inst.token }), 200);
    assert.equal(await fileStatus(third.body.data.coverImageUrl), 404, 'file deleted with the course');
  });

  test('deleting a course removes its lessons, quiz, enrollments and progress', async () => {
    const course = await makeCourse(A.inst.token, 'Cascade');
    const lesson = await makeLesson(A.inst.token, course.id, 'Only lesson');
    await api('PUT', `/courses/${course.id}/quiz`, { token: A.inst.token, body: { questions: [{ prompt: 'Q', options: ['a', 'b'], correctIndex: 0 }] } });
    await api('POST', '/enrollments', { token: A.stu2.token, body: { courseId: course.id } });
    await api('POST', '/lesson-progresses/complete', { token: A.stu2.token, body: { lessonId: lesson.id } });

    expectStatus(await api('DELETE', `/courses/${course.id}`, { token: A.inst.token }), 200);
    expectStatus(await api('GET', `/courses/${course.id}`), 404);
    expectStatus(await api('GET', `/lessons/${lesson.id}`, { token: A.admin.token }), 404, 'lesson gone');
    const mine = await api('GET', '/enrollments/me', { token: A.stu2.token });
    assert.ok(!mine.body.data.some((e) => e.course.id === course.id), 'enrollment gone');
  });
});

// ====================================================== 4. enrollment =========
describe('4. Enrollment and lesson viewing', () => {
  test('student browses, enrolls once (idempotent), and the course shows under My Courses', async () => {
    const course = await makeCourse(A.inst.token, 'Enroll flow');
    await makeLesson(A.inst.token, course.id, 'L1');
    const list = await api('GET', `/courses?q=${encodeURIComponent('Enroll flow ' + RUN)}`);
    expectStatus(list, 200);
    assert.equal(list.body.data.length, 1, 'catalogue search finds it');

    const first = await api('POST', '/enrollments', { token: A.stu.token, body: { courseId: course.slug } });
    expectStatus(first, 201);
    const again = await api('POST', '/enrollments', { token: A.stu.token, body: { courseId: course.id } });
    expectStatus(again, 200);
    assert.equal(again.body.data.alreadyEnrolled, true);

    const mine = await api('GET', '/enrollments/me', { token: A.stu.token });
    assert.equal(mine.body.data.filter((e) => e.course.id === course.id).length, 1, 'exactly one row');
    const other = await api('GET', '/enrollments/me', { token: A.stu2.token });
    assert.ok(!other.body.data.some((e) => e.course.id === course.id), 'not in another student\'s list');
  });

  test('enrolling in an unknown course is a 404; no courseId is a 400', async () => {
    expectStatus(await api('POST', '/enrollments', { token: A.stu.token, body: { courseId: 'nope' } }), 404);
    expectStatus(await api('POST', '/enrollments', { token: A.stu.token, body: {} }), 400);
  });

  test('lesson bodies: enrolled student yes, not enrolled no, anonymous no, owner yes', async () => {
    const course = await makeCourse(A.inst.token, 'Gated');
    const lesson = await makeLesson(A.inst.token, course.id, 'Secret', { content: 'Paid content' });
    expectStatus(await api('GET', `/lessons/${lesson.id}`), 403, 'anonymous');
    expectStatus(await api('GET', `/lessons/${lesson.id}`, { token: A.stu2.token }), 403, 'not enrolled');
    expectStatus(await api('GET', `/lessons/${lesson.id}`, { token: A.inst2.token }), 403, 'other instructor');
    expectStatus(await api('GET', `/lessons/${lesson.id}`, { token: A.inst.token }), 200, 'owner');
    await api('POST', '/enrollments', { token: A.stu2.token, body: { courseId: course.id } });
    const res = await api('GET', `/lessons/${lesson.id}`, { token: A.stu2.token });
    expectStatus(res, 200, 'enrolled');
    assert.equal(res.body.data.content, 'Paid content');
  });

  test('my-progress lists the lessons in sequence for the course player', async () => {
    const course = await makeCourse(A.inst.token, 'Sequence');
    for (const t of ['One', 'Two', 'Three']) await makeLesson(A.inst.token, course.id, t);
    await api('POST', '/enrollments', { token: A.stu.token, body: { courseId: course.id } });
    const res = await api('GET', `/courses/${course.slug}/my-progress`, { token: A.stu.token });
    expectStatus(res, 200);
    assert.deepEqual(res.body.data.lessons.map((l) => l.order), [1, 2, 3]);
  });
});

// ===================================================== 5. progress ============
describe('5. Progress tracking', () => {
  let course;
  let lessons;
  before(async () => {
    course = await makeCourse(A.inst.token, 'Progress');
    lessons = [];
    for (const t of ['P1', 'P2', 'P3', 'P4', 'P5']) lessons.push(await makeLesson(A.inst.token, course.id, t));
    for (const s of [A.stu, A.stu2]) await api('POST', '/enrollments', { token: s.token, body: { courseId: course.id } });
  });

  const progressOf = async (token) => (await api('GET', `/courses/${course.id}/my-progress`, { token })).body.data.progress;

  test('a new enrollment starts at 0%', async () => {
    const p = await progressOf(A.stu.token);
    assert.deepEqual([p.completed, p.total, p.percentage], [0, 5, 0]);
  });

  test('3 of 5 lessons complete = 60%, and the write returns the same number as a fresh read', async () => {
    let last;
    for (const l of lessons.slice(0, 3)) {
      last = await api('POST', '/lesson-progresses/complete', { token: A.stu.token, body: { lessonId: l.id } });
      expectStatus(last, 200);
    }
    assert.equal(last.body.data.progress.percentage, 60);
    const p = await progressOf(A.stu.token);
    assert.deepEqual([p.completed, p.total, p.percentage], [3, 5, 60]);
  });

  test('completing the same lesson twice does not double count', async () => {
    await api('POST', '/lesson-progresses/complete', { token: A.stu.token, body: { lessonId: lessons[0].id } });
    await api('POST', '/lesson-progresses/complete', { token: A.stu.token, body: { lessonId: lessons[0].id } });
    assert.equal((await progressOf(A.stu.token)).completed, 3);
  });

  test('progress is per student: the second student is unaffected', async () => {
    const p = await progressOf(A.stu2.token);
    assert.equal(p.percentage, 0);
  });

  test('progress persists (stored rows, re-read with a new login session)', async () => {
    const login = await api('POST', '/auth/local', { body: { identifier: A.stu.email, password: PASSWORD } });
    const p = await progressOf(login.body.jwt);
    assert.equal(p.percentage, 60);
    const mine = await api('GET', '/enrollments/me', { token: login.body.jwt });
    assert.equal(mine.body.data.find((e) => e.course.id === course.id).progress.percentage, 60, 'My Courses agrees');
  });

  test('un-completing a lesson lowers it again', async () => {
    const res = await api('POST', '/lesson-progresses/uncomplete', { token: A.stu.token, body: { lessonId: lessons[2].id } });
    expectStatus(res, 200);
    assert.equal(res.body.data.progress.percentage, 40);
  });

  test('instructor sees the same per-student numbers on the course progress screen', async () => {
    const res = await api('GET', `/courses/${course.id}/progress`, { token: A.inst.token });
    expectStatus(res, 200);
    const byId = Object.fromEntries(res.body.data.students.map((s) => [s.student.id, s.progress.percentage]));
    assert.equal(byId[A.stu.id], 40);
    assert.equal(byId[A.stu2.id], 0);
  });

  test('deleting a lesson recomputes: never above 100%, deleted completions ignored', async () => {
    // stu has P1, P2 complete (2/5). Delete P1 (completed) and P5 (not): 1/3 = 33%.
    await api('DELETE', `/lessons/${lessons[0].id}`, { token: A.inst.token });
    await api('DELETE', `/lessons/${lessons[4].id}`, { token: A.inst.token });
    const p = await progressOf(A.stu.token);
    assert.deepEqual([p.completed, p.total, p.percentage], [1, 3, 33]);
  });

  test('cannot mark progress in a course you are not enrolled in; staff cannot mark at all', async () => {
    const other = await makeCourse(A.inst.token, 'Not enrolled');
    const l = await makeLesson(A.inst.token, other.id, 'Locked lesson');
    expectStatus(await api('POST', '/lesson-progresses/complete', { token: A.stu.token, body: { lessonId: l.id } }), 403, 'not enrolled');
    expectStatus(await api('POST', '/lesson-progresses/complete', { token: A.inst.token, body: { lessonId: l.id } }), 403, 'staff');
    expectStatus(await api('POST', '/lesson-progresses/complete', { token: A.stu.token, body: {} }), 400, 'no lessonId');
    expectStatus(await api('POST', '/lesson-progresses/complete', { token: A.stu.token, body: { lessonId: 'nope' } }), 404, 'unknown lesson');
    expectStatus(await api('POST', '/lesson-progresses/uncomplete', { token: A.stu.token, body: { lessonId: l.id } }), 403, 'uncomplete not enrolled');
  });

  test('a course with no lessons reports 0%, not NaN', async () => {
    const empty = await makeCourse(A.inst.token, 'Empty');
    await api('POST', '/enrollments', { token: A.stu.token, body: { courseId: empty.id } });
    const p = (await api('GET', `/courses/${empty.id}/my-progress`, { token: A.stu.token })).body.data.progress;
    assert.deepEqual([p.completed, p.total, p.percentage], [0, 0, 0]);
  });
});

// ===================================================== 6. quiz ================
describe('6. Quiz with auto-grading (+ written answers)', () => {
  let course;
  before(async () => {
    course = await makeCourse(A.inst.token, 'Quiz');
    await makeLesson(A.inst.token, course.id, 'Q lesson');
    await api('POST', '/enrollments', { token: A.stu.token, body: { courseId: course.id } });
  });

  test('quiz validation rejects bad questions', async () => {
    const put = (questions) => api('PUT', `/courses/${course.id}/quiz`, { token: A.inst.token, body: { questions } });
    expectStatus(await put([]), 400, 'no questions');
    expectStatus(await put([{ prompt: '', options: ['a', 'b'], correctIndex: 0 }]), 400, 'empty prompt');
    expectStatus(await put([{ prompt: 'Q', options: ['only one'], correctIndex: 0 }]), 400, 'one option');
    expectStatus(await put([{ prompt: 'Q', options: ['a', 'b'], correctIndex: 5 }]), 400, 'answer out of range');
    expectStatus(await put([{ type: 'written', prompt: '' }]), 400, 'written without prompt');
    expectStatus(await put([{ prompt: 'Q', options: ['a', '', 'b'], correctIndex: 1 }]), 400, 'answer marked on a blank option');
  });

  test('MCQ-only quiz: students never see the answer key; score is computed on submit', async () => {
    const res = await api('PUT', `/courses/${course.id}/quiz`, {
      token: A.inst.token,
      body: {
        title: 'MCQ quiz',
        passingScore: 150, // clamped to 100
        questions: [
          { prompt: '2+2', options: ['3', '4', '5'], correctIndex: 1 },
          { prompt: 'Capital of Bangladesh', options: ['Dhaka', 'Chittagong'], correctIndex: 0 },
          { prompt: 'JS keyword for constants', options: ['var', 'let', 'const'], correctIndex: 2 },
          { prompt: 'HTTP OK', options: ['200', '404', '500'], correctIndex: 0 },
          { prompt: 'Empty options dropped', options: ['', 'yes', '  ', 'no'], correctIndex: 1 },
        ],
      },
    });
    expectStatus(res, 200);
    assert.equal(res.body.data.passingScore, 100, 'pass mark clamped');
    assert.deepEqual(res.body.data.questions[4].options, ['yes', 'no'], 'blank options removed');
    assert.equal(res.body.data.questions[4].correctIndex, 0, 'answer index re-mapped after removal');
    await api('PUT', `/courses/${course.id}/quiz`, { token: A.inst.token, body: { ...res.body.data, passingScore: 60 } });

    const student = await api('GET', `/courses/${course.id}/quiz`, { token: A.stu.token });
    const raw = JSON.stringify(student.body);
    assert.ok(!raw.includes('correctIndex') && !raw.includes('modelAnswer'), 'no answer key for students');

    const all = await api('POST', `/courses/${course.id}/quiz/submit`, { token: A.stu.token, body: { answers: [1, 0, 2, 0, 0] } });
    expectStatus(all, 200);
    assert.deepEqual([all.body.data.score, all.body.data.totalQuestions, all.body.data.percentage, all.body.data.passed, all.body.data.status], [5, 5, 100, true, 'graded']);

    const some = await api('POST', `/courses/${course.id}/quiz/submit`, { token: A.stu.token, body: { answers: [1, 1, 'const', null] } });
    // q1 right, q2 wrong, q3 a string is not an option index, q4/q5 unanswered
    assert.deepEqual([some.body.data.score, some.body.data.percentage, some.body.data.passed], [1, 20, false]);

    expectStatus(await api('POST', `/courses/${course.id}/quiz/submit`, { token: A.stu.token, body: { answers: 'all of them' } }), 400, 'answers not an array');
  });

  test('MCQ explanation: saved for staff, hidden before submitting, shown in the review', async () => {
    const own = await makeCourse(A.inst.token, 'Explained');
    await api('POST', '/enrollments', { token: A.stu.token, body: { courseId: own.id } });
    const put = (explanation) =>
      api('PUT', `/courses/${own.id}/quiz`, {
        token: A.inst.token,
        body: {
          questions: [
            { prompt: '2+2', options: ['3', '4'], correctIndex: 1, explanation },
            { prompt: '1+1', options: ['2', '3'], correctIndex: 0 },
          ],
        },
      });

    expectStatus(await put('x'.repeat(2001)), 400, 'explanation too long');
    const saved = await put('  Two pairs make four.  ');
    expectStatus(saved, 200);
    assert.deepEqual(saved.body.data.questions.map((q) => q.explanation), ['Two pairs make four.', null]);

    const unsubmitted = await api('GET', `/courses/${own.id}/quiz`, { token: A.stu.token });
    expectStatus(unsubmitted, 200);
    assert.ok(!/explanation|Two pairs/.test(JSON.stringify(unsubmitted.body)), 'hidden before submitting');

    const sub = await api('POST', `/courses/${own.id}/quiz/submit`, { token: A.stu.token, body: { answers: [0, 0] } });
    assert.deepEqual(sub.body.data.review.map((r) => r.explanation), ['Two pairs make four.', null]);

    const mine = await api('GET', '/quiz-attempts/me', { token: A.stu.token });
    assert.equal(mine.body.data.find((a) => a.id === sub.body.data.id).review[0].explanation, 'Two pairs make four.');
  });

  test('a student cannot forge a score: extra fields are ignored', async () => {
    const res = await api('POST', `/courses/${course.id}/quiz/submit`, {
      token: A.stu.token,
      body: { answers: [0, 1, 0, 1, 1], score: 5, percentage: 100, passed: true },
    });
    assert.equal(res.body.data.score, 0);
    assert.equal(res.body.data.percentage, 0);
  });

  test('results are stored and viewable later, newest first, only by their owner', async () => {
    const mine = await api('GET', '/quiz-attempts/me', { token: A.stu.token });
    const here = mine.body.data.filter((a) => a.courseId === course.id);
    assert.ok(here.length >= 3);
    assert.equal(here[0].percentage, 0, 'newest first');
    assert.ok(here.every((a) => Array.isArray(a.review) && a.review.length === a.totalQuestions));
    const other = await api('GET', '/quiz-attempts/me', { token: A.stu2.token });
    assert.ok(!other.body.data.some((a) => a.courseId === course.id));
    const staff = await api('GET', `/quiz-attempts/course/${course.id}`, { token: A.inst.token });
    expectStatus(staff, 200);
    assert.ok(staff.body.data.some((a) => a.student?.id === A.stu.id));
  });

  test('written question: pending review, marked by the owner, MCQ marks cannot be overridden', async () => {
    await api('PUT', `/courses/${course.id}/quiz`, {
      token: A.inst.token,
      body: {
        passingScore: 50,
        questions: [
          { type: 'mcq', prompt: 'Pick b', options: ['a', 'b'], correctIndex: 1 },
          { type: 'written', prompt: 'Explain closures', modelAnswer: 'A function plus its lexical scope' },
          { type: 'written', prompt: 'Explain hoisting' },
        ],
      },
    });
    const student = await api('GET', `/courses/${course.id}/quiz`, { token: A.stu.token });
    assert.deepEqual(student.body.data.questions.map((q) => q.type), ['mcq', 'written', 'written']);
    assert.ok(!JSON.stringify(student.body).includes('lexical scope'), 'model answer hidden');

    const sub = await api('POST', `/courses/${course.id}/quiz/submit`, {
      token: A.stu.token,
      body: { answers: [1, 'A closure keeps access to the variables of its outer function.', '   '] },
    });
    expectStatus(sub, 200);
    const d = sub.body.data;
    assert.equal(d.status, 'pending_review');
    assert.equal(d.passed, null, 'no verdict while pending');
    assert.equal(d.pendingCount, 1, 'blank written answer is wrong automatically, not pending');
    assert.equal(d.score, 1);

    const grade = (token, grades) => api('PUT', `/quiz-attempts/${d.id}/grade`, { token, body: { grades } });
    expectStatus(await grade(A.inst2.token, [{ questionIndex: 1, correct: true }]), 403, 'other instructor');
    expectStatus(await grade(A.stu.token, [{ questionIndex: 1, correct: true }]), 403, 'student');
    expectStatus(await grade(A.inst.token, []), 400, 'empty grades');

    const marked = await grade(A.inst.token, [
      { questionIndex: 1, correct: true, feedback: 'Spot on' },
      { questionIndex: 0, correct: false }, // MCQ: must be ignored
    ]);
    expectStatus(marked, 200);
    assert.deepEqual([marked.body.data.status, marked.body.data.score, marked.body.data.percentage, marked.body.data.passed], ['graded', 2, 67, true]);

    const mine = await api('GET', '/quiz-attempts/me', { token: A.stu.token });
    const attempt = mine.body.data.find((a) => a.id === d.id);
    assert.equal(attempt.review[1].feedback, 'Spot on', 'student sees feedback');
    assert.equal(attempt.review[0].isCorrect, true, 'MCQ grade unchanged');

    expectStatus(await grade(A.cm.token, [{ questionIndex: 1, correct: false }]), 200, 'CM can re-mark any course');
  });

  test('deleting a quiz removes its attempts', async () => {
    expectStatus(await api('DELETE', `/courses/${course.id}/quiz`, { token: A.inst.token }), 200);
    const staff = await api('GET', `/quiz-attempts/course/${course.id}`, { token: A.inst.token });
    assert.equal(staff.body.data.length, 0);
    const student = await api('GET', `/courses/${course.id}/quiz`, { token: A.stu.token });
    assert.equal(student.body.data, null);
    expectStatus(await api('POST', `/courses/${course.id}/quiz/submit`, { token: A.stu.token, body: { answers: [] } }), 404, 'no quiz');
  });
});

// ====================================================== 7. blog ===============
describe('7. Blog - writing and control', () => {
  test('draft is invisible to the public (list and URL), publish shows it, unpublish hides it', async () => {
    const res = await api('POST', '/blog-posts', { token: A.cm.token, body: { title: `Draft post ${RUN}`, body: 'Draft body', excerpt: 'x', coverImageUrl: 'https://example.com/a.jpg' } });
    expectStatus(res, 201);
    const post = res.body.data;
    created.posts.push(post.id);
    assert.equal(post.status, 'draft', 'draft by default');
    assert.equal(post.publishedDate, null);

    const inList = async () => (await api('GET', '/blog-posts?pageSize=50')).body.data.some((p) => p.id === post.id);
    assert.equal(await inList(), false, 'not in public list');
    expectStatus(await api('GET', `/blog-posts/${post.slug}`), 404, 'draft URL 404');
    expectStatus(await api('GET', `/blog-posts/${post.slug}`, { token: A.stu.token }), 404, 'draft hidden from students too');

    const pub = await api('PUT', `/blog-posts/${post.id}`, { token: A.cm.token, body: { status: 'published' } });
    expectStatus(pub, 200);
    assert.ok(pub.body.data.publishedDate, 'publish date stamped');
    assert.equal(await inList(), true);
    const read = await api('GET', `/blog-posts/${post.slug}`);
    expectStatus(read, 200, 'anyone can read');
    assert.equal(read.body.data.body, 'Draft body');

    expectStatus(await api('PUT', `/blog-posts/${post.id}`, { token: A.cm.token, body: { status: 'draft' } }), 200);
    assert.equal(await inList(), false, 'unpublished again');
  });

  test('Admin controls every post; a Content Manager only their own', async () => {
    const cmPost = (await api('POST', '/blog-posts', { token: A.cm.token, body: { title: `CM post ${RUN}`, body: 'b' } })).body.data;
    const adminPost = (await api('POST', '/blog-posts', { token: A.admin.token, body: { title: `Admin post ${RUN}`, body: 'b' } })).body.data;
    created.posts.push(cmPost.id, adminPost.id);

    expectStatus(await api('PUT', `/blog-posts/${adminPost.id}`, { token: A.cm.token, body: { title: 'hijack' } }), 403, 'cm edits admin post');
    expectStatus(await api('PUT', `/blog-posts/${cmPost.id}`, { token: A.cm2.token, body: { title: 'hijack' } }), 403, 'cm edits other cm post');
    expectStatus(await api('DELETE', `/blog-posts/${cmPost.id}`, { token: A.cm2.token }), 403, 'cm deletes other cm post');
    expectStatus(await api('GET', `/blog-posts/editor/${cmPost.id}`, { token: A.cm2.token }), 403, 'cm opens other cm draft');
    expectStatus(await api('PUT', `/blog-posts/${cmPost.id}`, { token: A.admin.token, body: { title: `Admin edited ${RUN}` } }), 200, 'admin edits cm post');

    const cmList = await api('GET', '/blog-posts/mine', { token: A.cm2.token });
    assert.ok(!cmList.body.data.some((p) => p.id === cmPost.id), 'cm list shows only own posts');
    const adminList = await api('GET', '/blog-posts/mine', { token: A.admin.token });
    assert.ok(adminList.body.data.some((p) => p.id === cmPost.id), 'admin list shows every post');

    expectStatus(await api('DELETE', `/blog-posts/${cmPost.id}`, { token: A.admin.token }), 200, 'admin deletes cm post');
    expectStatus(await api('GET', `/blog-posts/editor/${cmPost.id}`, { token: A.admin.token }), 404);
  });

  test('validation and unique slugs', async () => {
    expectStatus(await api('POST', '/blog-posts', { token: A.cm.token, body: { title: '', body: 'b' } }), 400, 'no title');
    expectStatus(await api('POST', '/blog-posts', { token: A.cm.token, body: { title: 'T', body: '' } }), 400, 'no body');
    const a = (await api('POST', '/blog-posts', { token: A.cm.token, body: { title: `Twin ${RUN}`, body: 'b' } })).body.data;
    const b = (await api('POST', '/blog-posts', { token: A.cm.token, body: { title: `Twin ${RUN}`, body: 'b' } })).body.data;
    created.posts.push(a.id, b.id);
    assert.notEqual(a.slug, b.slug);
  });
});

// ================================================= 8. admin panel =============
describe('8. Admin panel', () => {
  test('stats are counted from the database and add up', async () => {
    const res = await api('GET', '/admin-panel/stats', { token: A.admin.token });
    expectStatus(res, 200);
    const s = res.body.data;
    assert.equal(s.totalUsers, s.usersByRole.reduce((sum, r) => sum + r.count, 0));
    assert.deepEqual(s.usersByRole.map((r) => r.role).sort(), ['admin', 'content_manager', 'instructor', 'student']);
    for (const k of ['courses', 'lessons', 'enrollments', 'quizzes', 'quizAttempts']) assert.equal(typeof s[k], 'number', k);
    assert.ok(s.usersByRole.find((r) => r.role === 'content_manager').count >= 2);
  });

  test('admin adds a user with any role; validation and duplicates are refused', async () => {
    const res = await api('POST', '/admin-panel/users', {
      token: A.admin.token,
      body: { fullName: 'New Teacher', email: email('newteacher'), password: PASSWORD, role: 'instructor' },
    });
    expectStatus(res, 201);
    created.users.push({ id: res.body.data.id });
    assert.equal(res.body.data.role, 'instructor');
    expectStatus(await api('POST', '/admin-panel/users', { token: A.admin.token, body: { fullName: 'Dup', email: email('newteacher'), password: PASSWORD, role: 'student' } }), 400, 'duplicate');
    expectStatus(await api('POST', '/admin-panel/users', { token: A.admin.token, body: { fullName: 'X', email: email('badrole'), password: PASSWORD, role: 'god' } }), 400, 'unknown role');
    expectStatus(await api('POST', '/admin-panel/users', { token: A.admin.token, body: { fullName: 'X', email: email('shortpw'), password: '123', role: 'student' } }), 400, 'short password');
    const login = await api('POST', '/auth/local', { body: { identifier: email('newteacher'), password: PASSWORD } });
    expectStatus(login, 200, 'new user can sign in');
  });

  test('search finds users by name or email', async () => {
    const res = await api('GET', `/admin-panel/users?q=${encodeURIComponent(`cmtwo.${RUN}`)}`, { token: A.admin.token });
    assert.equal(res.body.data.length, 1);
    assert.equal(res.body.data[0].role, 'content_manager');
  });

  test('only an admin changes a name, and only the name changes', async () => {
    const rename = (token, fullName, id = A.stu2.id) => api('PUT', `/admin-panel/users/${id}`, { token, body: { fullName, role: 'admin', email: email('stolen') } });
    for (const actor of [A.cm, A.inst, A.stu2, {}]) expectStatus(await rename(actor.token, 'Nope'), 403, 'not an admin');

    const res = await rename(A.admin.token, `  Renamed ${RUN} `);
    expectStatus(res, 200);
    const { fullName, role, email: address } = res.body.data;
    assert.deepEqual([fullName, role, address], [`Renamed ${RUN}`, 'student', A.stu2.email]);

    for (const bad of ['', '   ', undefined, 'n'.repeat(101)]) expectStatus(await rename(A.admin.token, bad), 400, `name ${bad}`);
    expectStatus(await rename(A.admin.token, 'X', 99999999), 404, 'unknown user');
    expectStatus(await rename(A.admin.token, 'X', 'abc'), 400, 'impossible id');
  });

  test('an admin cannot change their own role or delete themselves; bad input refused', async () => {
    expectStatus(await api('PUT', `/admin-panel/users/${A.admin.id}/role`, { token: A.admin.token, body: { role: 'student' } }), 400, 'own role');
    expectStatus(await api('DELETE', `/admin-panel/users/${A.admin.id}`, { token: A.admin.token }), 400, 'delete self');
    expectStatus(await api('PUT', `/admin-panel/users/${A.stu2.id}/role`, { token: A.admin.token, body: { role: 'wizard' } }), 400, 'unknown role');
    expectStatus(await api('PUT', '/admin-panel/users/99999999/role', { token: A.admin.token, body: { role: 'student' } }), 404, 'unknown user');
  });

  test('deleting a user removes their learning data and hands their courses to the admin', async () => {
    const teacher = await signUp('leaving', 'instructor');
    const learner = await signUp('leaver', 'student');
    const course = await makeCourse(teacher.token, 'Orphan check');
    await api('POST', '/enrollments', { token: learner.token, body: { courseId: course.id } });

    expectStatus(await api('DELETE', `/admin-panel/users/${learner.id}`, { token: A.admin.token }), 200);
    const prog = await api('GET', `/courses/${course.id}/progress`, { token: A.admin.token });
    assert.equal(prog.body.data.students.length, 0, 'enrollment removed with the student');

    const del = await api('DELETE', `/admin-panel/users/${teacher.id}`, { token: A.admin.token });
    expectStatus(del, 200);
    assert.equal(del.body.data.reassignedCourses, 1);
    const after = await api('GET', `/courses/${course.id}`);
    assert.equal(after.body.data.owner.id, A.admin.id, 'course survives, owned by the admin');
  });
});

// ================================================= 9. corner cases ============
describe('9. Corner cases', () => {
  const times = (n, work) => Promise.all(Array.from({ length: n }, work));
  let course;
  let lesson;
  before(async () => {
    course = await makeCourse(A.inst.token, 'Corner');
    lesson = await makeLesson(A.inst.token, course.id, 'Corner lesson');
    await api('POST', '/enrollments', { token: A.stu.token, body: { courseId: course.id } });
  });

  test('a course can only be handed to an existing staff member; a bad owner does not crash the server', async () => {
    for (const ownerId of ['abc', -1, 1.5, 99999999, 99999999999999, {}, A.stu.id]) {
      const res = await api('POST', '/courses', { token: A.admin.token, body: { title: `Bad owner ${RUN}`, ownerId } });
      expectStatus(res, 400, `create ownerId=${JSON.stringify(ownerId)}`);
      expectStatus(await api('PUT', `/courses/${course.id}`, { token: A.admin.token, body: { ownerId } }), 400, 'update');
    }
    expectStatus(await api('GET', '/courses'), 200, 'server still up');
    assert.equal((await api('GET', `/courses/${course.id}`)).body.data.owner.id, A.inst.id, 'owner unchanged');
  });

  test('NUL characters are refused everywhere instead of breaking the database', async () => {
    const bad = 'a\u0000b';
    const requests = [
      ['POST', '/courses', A.inst.token, { title: bad }],
      ['POST', '/lessons', A.inst.token, { courseId: course.id, title: 'Fine', content: bad }],
      ['PUT', `/courses/${course.id}/quiz`, A.inst.token, { questions: [{ prompt: 'Q', options: ['a', bad], correctIndex: 0 }] }],
      ['POST', `/courses/${course.id}/quiz/submit`, A.stu.token, { answers: [bad] }],
      ['POST', '/blog-posts', A.cm.token, { title: 'Fine title', body: bad }],
      ['POST', '/account/register', undefined, { fullName: bad, email: email('nul'), password: PASSWORD, role: 'student' }],
      ['GET', '/courses/%00', undefined, undefined],
      ['GET', '/courses?q=%00', undefined, undefined],
    ];
    for (const [method, path, token, body] of requests) expectStatus(await api(method, path, { token, body }), 400, `${method} ${path}`);
    expectStatus(await api('GET', '/courses'), 200, 'server still up');
  });

  test('malformed bodies are a 400, never a 500', async () => {
    const response = await fetch(`${API}/courses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${A.inst.token}` },
      body: '{"title":',
    });
    assert.equal(response.status, 400);
    for (const body of [[], {}, { title: null }, { title: 42 }, { title: ['x'] }]) {
      expectStatus(await api('POST', '/courses', { token: A.inst.token, body }), 400, JSON.stringify(body));
    }
  });

  test('ids must be plain strings: a filter object cannot match some other record', async () => {
    const any = { $ne: null };
    expectStatus(await api('POST', '/enrollments', { token: A.stu2.token, body: { courseId: any } }), 400);
    expectStatus(await api('POST', '/lesson-progresses/complete', { token: A.stu.token, body: { lessonId: any } }), 400);
    expectStatus(await api('POST', '/lessons', { token: A.admin.token, body: { courseId: any, title: 'Anywhere' } }), 400);
  });

  test('paging and search accept any query string', async () => {
    for (const query of ['page=0', 'page=-3', 'page=abc', 'page=1.5', 'page=1e30', 'pageSize=0', 'pageSize=2.5', 'pageSize=9999', 'q=%25', 'q=%27', 'q=a&q=b', 'q[$ne]=x']) {
      for (const path of ['/courses', '/blog-posts']) {
        const res = await api('GET', `${path}?${query}`);
        expectStatus(res, 200, `${path}?${query}`);
        assert.ok(Number.isInteger(res.body.meta.page) && res.body.meta.page >= 1, query);
        assert.ok(res.body.meta.pageSize >= 1 && res.body.meta.pageSize <= 50, query);
      }
    }
    const none = await api('GET', `/courses?q=nothing-matches-${RUN}`);
    assert.deepEqual([none.body.data.length, none.body.meta.total], [0, 0]);
    const first = await api('GET', '/courses?pageSize=1&page=1');
    const second = await api('GET', '/courses?pageSize=1&page=2');
    assert.notEqual(first.body.data[0].id, second.body.data[0].id, 'pages do not overlap');
  });

  test('length limits: the maximum is accepted, one more is refused', async () => {
    const pad = (n) => RUN.padEnd(n, 'x');
    await makeCourse(A.inst.token, 'x'.repeat(120 - RUN.length - 1));
    expectStatus(await api('POST', '/courses', { token: A.inst.token, body: { title: pad(121) } }), 400, 'course title 121');
    await makeLesson(A.inst.token, course.id, pad(160));
    expectStatus(await api('POST', '/lessons', { token: A.inst.token, body: { courseId: course.id, title: pad(161) } }), 400, 'lesson title 161');
    expectStatus(await api('POST', '/blog-posts', { token: A.cm.token, body: { title: pad(161), body: 'b' } }), 400, 'post title 161');
    expectStatus(await api('POST', '/blog-posts', { token: A.cm.token, body: { title: 'Fine title', body: 'b', excerpt: 'x'.repeat(301) } }), 400, 'excerpt 301');
    expectStatus(await api('POST', '/courses', { token: A.inst.token, body: { title: 'Fine title', coverImageUrl: `https://e.com/${'a'.repeat(2000)}` } }), 400, 'cover link');
  });

  test('titles: "Mine" does not collide with a route, non-Latin and markup titles survive as typed', async () => {
    const mine = (await api('POST', '/courses', { token: A.inst.token, body: { title: 'Mine' } })).body.data;
    created.courses.push(mine.id);
    expectStatus(await api('GET', `/courses/${mine.slug}`), 200, 'reachable by its slug');

    for (const title of [`বাংলা কোর্স ${RUN}`, `<script>alert(1)</script> ${RUN}`, `Emoji 🎓 & "quotes" ${RUN}`]) {
      const res = await api('POST', '/courses', { token: A.inst.token, body: { title } });
      expectStatus(res, 201, title);
      created.courses.push(res.body.data.id);
      assert.equal((await api('GET', `/courses/${res.body.data.slug}`)).body.data.title, title);
    }
    const a = (await api('POST', '/courses', { token: A.inst.token, body: { title: 'বাংলা' } })).body.data;
    const b = (await api('POST', '/courses', { token: A.inst.token, body: { title: 'গণিত' } })).body.data;
    created.courses.push(a.id, b.id);
    assert.ok(a.slug && b.slug && a.slug !== b.slug, 'titles without Latin letters still get distinct slugs');
  });

  test('lessons: order stays in range, only web links are accepted as video', async () => {
    const post = (extra) => api('POST', '/lessons', { token: A.inst.token, body: { courseId: course.id, title: 'Order', ...extra } });
    for (const order of [1.5, 1e12]) expectStatus(await post({ order }), 400, `order ${order}`);
    for (const order of [-1, 0, 'abc', null]) expectStatus(await post({ order }), 201, `order ${order} falls back to the end`);
    for (const videoUrl of ['javascript:alert(1)', 'data:text/html,x', 'not a link']) {
      expectStatus(await post({ videoUrl }), 400, videoUrl);
      expectStatus(await api('PUT', `/lessons/${lesson.id}`, { token: A.inst.token, body: { videoUrl } }), 400, `update ${videoUrl}`);
    }
  });

  test('double clicks: simultaneous enroll / complete requests store exactly one row', async () => {
    const own = await makeCourse(A.inst.token, 'Race');
    const first = await makeLesson(A.inst.token, own.id, 'Race one');
    await makeLesson(A.inst.token, own.id, 'Race two');

    const enrolls = await times(8, () => api('POST', '/enrollments', { token: A.stu.token, body: { courseId: own.id } }));
    assert.deepEqual(enrolls.map((r) => r.status).sort(), [200, 200, 200, 200, 200, 200, 200, 201]);
    const report = async () => (await api('GET', `/courses/${own.id}/progress`, { token: A.inst.token })).body.data.students;
    assert.equal((await report()).length, 1, 'student listed once');

    const completes = await times(8, () => api('POST', '/lesson-progresses/complete', { token: A.stu.token, body: { lessonId: first.id } }));
    assert.ok(completes.every((r) => r.status === 200));
    const p = (await api('GET', `/courses/${own.id}/my-progress`, { token: A.stu.token })).body.data.progress;
    assert.deepEqual([p.completed, p.total, p.percentage], [1, 2, 50]);

    const undone = await api('POST', '/lesson-progresses/uncomplete', { token: A.stu.token, body: { lessonId: first.id } });
    assert.equal(undone.body.data.progress.completed, 0);
    expectStatus(await api('POST', '/lesson-progresses/uncomplete', { token: A.stu.token, body: { lessonId: first.id } }), 200, 'undo twice');
  });

  test('double-submitted sign-up makes one account; the same name at two domains makes two', async () => {
    const body = { fullName: 'Race', email: email('race'), password: PASSWORD, role: 'student' };
    const results = await times(5, () => api('POST', '/account/register', { body }));
    for (const r of results) if (r.status === 201) created.users.push(r.body.user);
    assert.deepEqual(results.map((r) => r.status).sort(), [201, 400, 400, 400, 400]);

    const twin = await api('POST', '/account/register', { body: { ...body, email: `race.${RUN}@other.tanbirul.local` } });
    expectStatus(twin, 201);
    created.users.push(twin.body.user);
    assert.notEqual(twin.body.user.username, results.find((r) => r.status === 201).body.user.username);
  });

  test('sign-up: email case is ignored, limits apply, a username cannot pose as an email', async () => {
    const reg = (extra) => api('POST', '/account/register', { body: { fullName: 'Edge', email: email('edge'), password: PASSWORD, role: 'student', ...extra } });
    expectStatus(await reg({ email: A.stu.email.toUpperCase() }), 400, 'same email in capitals');
    expectStatus(await reg({ username: A.stu.email }), 400, "somebody else's email as username");
    expectStatus(await reg({ fullName: 'n'.repeat(101) }), 400, 'long name');
    expectStatus(await reg({ email: `${'e'.repeat(250)}@x.io` }), 400, 'long email');
    expectStatus(await reg({ password: 'p'.repeat(73) }), 400, 'over 72 bytes');
    expectStatus(await reg({ password: '1234567' }), 400, '7 characters');
    const ok = await reg({ password: '12345678' });
    expectStatus(ok, 201, '8 characters');
    created.users.push(ok.body.user);
    expectStatus(await api('POST', '/auth/reset-password', { body: { code: 'wrong', password: PASSWORD, passwordConfirmation: PASSWORD } }), 400, 'wrong reset code');
    expectStatus(await api('POST', '/auth/forgot-password', { body: { email: email('nobody') } }), 200, 'unknown email is not revealed');
  });

  test('a deleted user\'s token stops working at once', async () => {
    const u = await signUp('ghost', 'instructor');
    expectStatus(await api('DELETE', `/admin-panel/users/${u.id}`, { token: A.admin.token }), 200);
    expectStatus(await api('GET', '/account/me', { token: u.token }), 401);
    expectStatus(await api('POST', '/courses', { token: u.token, body: { title: `Ghost ${RUN}` } }), 401);
    expectStatus(await api('DELETE', `/admin-panel/users/${u.id}`, { token: A.admin.token }), 404, 'deleted twice');
  });

  test('admin panel refuses impossible user ids', async () => {
    for (const id of ['abc', '0', '-1', '1.5', '99999999999999']) {
      expectStatus(await api('DELETE', `/admin-panel/users/${id}`, { token: A.admin.token }), 400, `delete ${id}`);
      expectStatus(await api('PUT', `/admin-panel/users/${id}/role`, { token: A.admin.token, body: { role: 'student' } }), 400, `role ${id}`);
    }
  });

  test('quiz: ambiguous keys refused, odd answers are wrong but never an error', async () => {
    const put = (question, extra = {}) =>
      api('PUT', `/courses/${course.id}/quiz`, { token: A.inst.token, body: { questions: [{ prompt: 'Q', options: ['a', 'b'], correctIndex: 0, ...question }], ...extra } });
    for (const correctIndex of [null, undefined, '', '0', 0.5, -1, 2]) expectStatus(await put({ correctIndex }), 400, `correctIndex ${correctIndex}`);
    expectStatus(await put({ options: ['same', ' same '] }), 400, 'identical options');
    expectStatus(await api('PUT', `/courses/${course.id}/quiz`, { token: A.inst.token, body: { questions: [null] } }), 400, 'null question');
    assert.equal((await put({}, { passingScore: -5 })).body.data.passingScore, 0, 'pass mark clamped up');

    const submit = async (answers) => {
      const res = await api('POST', `/courses/${course.id}/quiz/submit`, { token: A.stu.token, body: { answers } });
      expectStatus(res, 200, JSON.stringify(answers));
      return res.body.data.score;
    };
    for (const answers of [[], [null], [99], [-1], [0.5], ['0'], [{}], [[0]]]) assert.equal(await submit(answers), 0, JSON.stringify(answers));
    assert.equal(await submit([0, 0, 0]), 1, 'extra answers do not add marks');
  });

  test('editing a quiz does not rewrite results that were already stored', async () => {
    const put = (correctIndex) =>
      api('PUT', `/courses/${course.id}/quiz`, { token: A.inst.token, body: { questions: [{ prompt: 'Flip', options: ['a', 'b'], correctIndex }] } });
    await put(0);
    const before = (await api('POST', `/courses/${course.id}/quiz/submit`, { token: A.stu.token, body: { answers: [0] } })).body.data;
    await put(1);
    const stored = (await api('GET', '/quiz-attempts/me', { token: A.stu.token })).body.data.find((a) => a.id === before.id);
    assert.deepEqual([stored.score, stored.review[0].correctIndex], [1, 0]);
  });

  test('written answers are capped at 5000 characters; marks for unknown questions are ignored', async () => {
    await api('PUT', `/courses/${course.id}/quiz`, { token: A.inst.token, body: { questions: [{ type: 'written', prompt: 'Essay' }] } });
    const sub = (await api('POST', `/courses/${course.id}/quiz/submit`, { token: A.stu.token, body: { answers: ['x'.repeat(6000)] } })).body.data;
    assert.equal(sub.review[0].answerText.length, 5000);
    const grade = (body) => api('PUT', `/quiz-attempts/${sub.id}/grade`, { token: A.inst.token, body });
    const ignored = await grade({ grades: [{ questionIndex: 7, correct: true }, { questionIndex: 0, correct: 'yes' }, null] });
    expectStatus(ignored, 200);
    assert.equal(ignored.body.data.status, 'pending_review');
    expectStatus(await grade({ grades: 'all' }), 400);
    expectStatus(await api('PUT', '/quiz-attempts/nope/grade', { token: A.inst.token, body: { grades: [{ questionIndex: 0, correct: true }] } }), 404);
  });

  test('cover upload: no file or two files are refused, a renamed extension is corrected', async () => {
    const send = async (form) =>
      (await fetch(`${API}/courses/${course.id}/cover`, { method: 'POST', headers: { Authorization: `Bearer ${A.inst.token}` }, body: form })).status;
    const empty = new FormData();
    empty.append('other', 'x');
    assert.equal(await send(empty), 400, 'no file');
    const two = new FormData();
    two.append('files', new Blob([PNG]), 'a.png');
    two.append('files', new Blob([PNG]), 'b.png');
    assert.equal(await send(two), 400, 'two files');
    expectStatus(await uploadCover(A.inst.token, course.id, Buffer.alloc(0)), 400, 'empty file');
    expectStatus(await uploadCover(A.inst.token, 'nope', PNG), 404, 'unknown course');

    const renamed = await uploadCover(A.inst.token, course.id, PNG, '../../evil.html', 'text/html');
    expectStatus(renamed, 200);
    assert.match(renamed.body.data.coverImageUrl, /^\/uploads\/[\w-]+\.png$/, 'stored under a safe name as PNG');
    const cleared = await api('PUT', `/courses/${course.id}`, { token: A.inst.token, body: { coverImageUrl: '' } });
    assert.deepEqual([cleared.body.data.coverImageUrl, cleared.body.data.hasUploadedCover], [null, false]);
  });

  test('unknown records are a 404 on every route', async () => {
    for (const [method, path, token, body] of [
      ['GET', '/courses/nope'],
      ['DELETE', '/courses/nope', A.admin.token],
      ['GET', '/courses/nope/progress', A.admin.token],
      ['GET', '/courses/nope/my-progress', A.stu.token],
      ['GET', '/courses/nope/quiz', A.stu.token],
      ['POST', '/courses/nope/quiz/submit', A.stu.token, { answers: [] }],
      ['GET', '/lessons/nope', A.stu.token],
      ['PUT', '/lessons/nope', A.admin.token, { title: 'Nope' }],
      ['DELETE', '/lessons/nope', A.admin.token],
      ['GET', '/blog-posts/nope'],
      ['PUT', '/blog-posts/nope', A.admin.token, { title: 'Nope' }],
      ['DELETE', '/blog-posts/nope', A.admin.token],
      ['GET', '/quiz-attempts/course/nope', A.admin.token],
    ]) expectStatus(await api(method, path, { token, body }), 404, `${method} ${path}`);
  });
});

// ======================================= 10. brute-force protection (last) ===
describe('10. Login rate limit', () => {
  test('repeated failed logins from one client are throttled (429)', async () => {
    let throttled = false;
    for (let i = 0; i < 15 && !throttled; i++) {
      const res = await api('POST', '/auth/local', { body: { identifier: `nobody.${RUN}@x.io`, password: 'wrong' }, wait: false });
      throttled = res.status === 429;
    }
    assert.ok(throttled, 'expected a 429 within 15 attempts');
  });

  test('a made-up visitor header does not get around the limit', async () => {
    const body = { identifier: `nobody.${RUN}@x.io`, password: 'wrong' };
    for (const headers of [{ 'X-Visitor-IP': '203.0.113.50' }, { 'X-Real-IP': '203.0.113.51' }, { Forwarded: 'for=203.0.113.52' }]) {
      expectStatus(await api('POST', '/auth/local', { body, headers, wait: false }), 429, JSON.stringify(headers));
    }
  });
});
