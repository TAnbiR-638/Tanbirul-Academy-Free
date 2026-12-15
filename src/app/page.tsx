import { getSession } from '@frontend/lib/session';
import { homePathFor } from '@shared/roles';
import { listCourses, listPublishedPosts } from '@frontend/lib/data';
import { formatDate } from '@frontend/lib/format';
import { CourseCard } from '@frontend/components/course-card';
import Link from 'next/link';

export default async function HomePage() {
  const [user, courses, posts] = await Promise.all([
    getSession(),
    listCourses({ page: 1 }),
    listPublishedPosts({ page: 1 }),
  ]);

  const featured = courses.data.slice(0, 3);
  const latestPosts = posts.data.slice(0, 2);

  return (
    <div className="space-y-0 -mx-4 -mt-10">

      {/* ── HERO ─────────────────────────────────────────────────── */}
      <section
        className="relative overflow-hidden flex items-center justify-center min-h-[88vh] bg-cover bg-center bg-no-repeat"
        style={{
          backgroundImage: "url('/hero-bg.jpg')"
        }}
      >
        {/* Overlay to ensure text readability */}
        <div className="absolute inset-0 bg-white/80 dark:bg-slate-950/90 transition-colors duration-300 backdrop-blur-sm"></div>

        <div className="relative z-10 mx-auto w-full max-w-4xl px-5 py-24 text-center">
          <div className="animate-fade-up flex flex-col items-center">
            <div
              className="mb-6 inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-semibold uppercase tracking-widest bg-brand-50/50 dark:bg-brand-950/20 text-brand-700 dark:text-brand-400 border border-brand-200 dark:border-brand-500/20 shadow-sm"
            >
              <span
                className="inline-block h-1.5 w-1.5 rounded-full bg-brand-500 shadow-[0_0_8px_rgba(20,184,166,0.8)]"
              />
              Tanbirul Academy
            </div>

            <h1
              className="text-5xl font-extrabold leading-tight tracking-tight sm:text-6xl lg:text-7xl text-slate-900 dark:text-white transition-colors duration-300"
              style={{ fontFamily: 'Space Grotesk, sans-serif' }}
            >
              Learn Smarter, <br className="hidden sm:block" />
              <span className="bg-gradient-to-r from-brand-600 to-brand-400 bg-clip-text text-transparent">Grow Faster.</span>
            </h1>

            <p className="mt-8 max-w-2xl text-lg sm:text-xl leading-relaxed text-slate-700 dark:text-slate-300 transition-colors duration-300">
              Tanbirul Academy hosts structured courses with ordered lessons, auto-graded quizzes and real-time progress tracking.
            </p>

            <div className="mt-12 flex flex-wrap justify-center gap-4">
              {user ? (
                <Link
                  href={homePathFor(user.role)}
                  className="rounded-xl px-8 py-4 text-sm font-semibold text-white transition-all duration-300 hover:scale-105 hover:shadow-[0_0_30px_rgba(20,184,166,0.5)] shadow-brand bg-gradient-to-r from-brand-500 to-brand-600"
                >
                  Go to Dashboard →
                </Link>
              ) : (
                <Link
                  href="/register"
                  className="rounded-xl px-8 py-4 text-sm font-semibold text-white transition-all duration-300 hover:scale-105 hover:shadow-[0_0_30px_rgba(20,184,166,0.5)] shadow-brand bg-gradient-to-r from-brand-500 to-brand-600"
                >
                  Start for Free →
                </Link>
              )}
              <Link
                href="/courses"
                className="rounded-xl px-8 py-4 text-sm font-semibold transition-all duration-300 hover:scale-105 border border-slate-300 dark:border-brand-500/30 text-slate-700 dark:text-brand-400 bg-white dark:bg-brand-950/10 hover:bg-slate-50 dark:hover:bg-brand-950/30"
              >
                Browse Courses
              </Link>
            </div>
          </div>
        </div>
      </section>



      {/* ── WHY TANBIRUL ACADEMY ─────────────────────────────────── */}
      <section className="mx-auto max-w-7xl px-5 py-20">
        <div className="mb-12 text-center">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest" style={{ color: '#0d9488' }}>Why Choose Us</p>
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
            Everything you need to{' '}
            <span
              style={{
                background: 'linear-gradient(135deg, #14b8a6, #0d9488)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
              }}
            >
              succeed
            </span>
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-base text-slate-500 dark:text-slate-400">
            A full-featured LMS built for modern learners — structured, measurable, and beautifully designed.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              icon: '📚', title: 'Structured Curriculum',
              desc: 'Courses are broken into ordered lessons so learners always know what comes next.',
              accent: '#14b8a6',
            },
            {
              icon: '⚡', title: 'MCQ & Written Exams',
              desc: 'MCQs are graded instantly; written answers are marked by instructors with feedback.',
              accent: '#a3e635',
            },
            {
              icon: '📊', title: 'Real-time Progress',
              desc: 'Track progress through an intuitive dashboard with completion indicators.',
              accent: '#f59e0b',
            },
            {
              icon: '👥', title: 'Multi-role System',
              desc: 'Students, Instructors, Content Managers, and Admins — each with tailored access.',
              accent: '#e879f9',
            },
            {
              icon: '✍️', title: 'Integrated Blog',
              desc: 'Publish articles and tutorials alongside your courses on the same platform.',
              accent: '#38bdf8',
            },
            {
              icon: '🔐', title: 'Secure & Reliable',
              desc: 'httpOnly sessions and role checks enforced on the server — not just hidden buttons.',
              accent: '#fb923c',
            },
          ].map((f) => (
            <div
              key={f.title}
              className="glass-card-light rounded-2xl p-6 transition-all duration-300 hover:shadow-lg hover:-translate-y-1"
              style={{ borderColor: `${f.accent}22` }}
            >
              <div
                className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl text-xl"
                style={{ background: `${f.accent}18`, border: `1px solid ${f.accent}30` }}
              >
                {f.icon}
              </div>
              <h3 className="text-base font-semibold text-slate-800 dark:text-slate-100" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
                {f.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── FEATURED COURSES ─────────────────────────────────────── */}
      {featured.length > 0 && (
        <section className="bg-brand-50 px-5 py-20 dark:bg-slate-900/60">
          <div className="mx-auto max-w-7xl">
            <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-widest" style={{ color: '#0d9488' }}>Catalogue</p>
                <h2 className="text-3xl font-bold text-slate-900 dark:text-white sm:text-4xl" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
                  Fresh from the catalogue
                </h2>
                <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                  {courses.meta.total} course{courses.meta.total === 1 ? '' : 's'} available right now.
                </p>
              </div>
              <Link
                href="/courses"
                className="rounded-lg px-5 py-2.5 text-sm font-semibold transition-all duration-200 hover:scale-105"
                style={{ background: 'linear-gradient(135deg,#14b8a6,#0d9488)', color: '#fff' }}
              >
                See all courses →
              </Link>
            </div>

            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {featured.map((course) => (
                <CourseCard key={course.id} course={course} href={`/courses/${course.slug}`} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── BLOG PREVIEWS ────────────────────────────────────────── */}
      {latestPosts.length > 0 && (
        <section className="mx-auto max-w-7xl px-5 py-20">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-widest" style={{ color: '#0d9488' }}>Blog</p>
              <h2 className="text-3xl font-bold text-slate-900 dark:text-white sm:text-4xl" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
                From the blog
              </h2>
            </div>
            <Link href="/blog" className="text-sm font-semibold transition-colors hover:text-brand-700" style={{ color: '#0d9488' }}>
              All posts →
            </Link>
          </div>

          <div className="grid gap-6 sm:grid-cols-2">
            {latestPosts.map((post) => (
              <div
                key={post.id}
                className="glass-card-light rounded-2xl p-7 transition-all duration-300 hover:shadow-lg hover:-translate-y-1"
              >
                <p className="text-xs font-medium" style={{ color: '#0d9488' }}>{formatDate(post.publishedDate)}</p>
                <h3 className="mt-2 text-lg font-semibold text-slate-800 dark:text-slate-100" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
                  <Link href={`/blog/${post.slug}`} className="transition-colors hover:text-brand-700">
                    {post.title}
                  </Link>
                </h3>
                {post.excerpt && <p className="mt-2.5 text-sm leading-relaxed text-slate-500 dark:text-slate-400">{post.excerpt}</p>}
                <Link
                  href={`/blog/${post.slug}`}
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold transition-colors hover:text-brand-700"
                  style={{ color: '#0d9488' }}
                >
                  Read more →
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ── CTA BANNER ───────────────────────────────────────────── */}
      <section
        className="relative overflow-hidden"
        style={{ background: 'linear-gradient(135deg, #030a09 0%, #0a1a18 50%, #0f766e 100%)' }}
      >
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: 'radial-gradient(ellipse at 70% 50%, rgba(20,184,166,0.15) 0%, transparent 60%)',
          }}
        />
        <div className="relative mx-auto max-w-4xl px-5 py-24 text-center">
          <p
            className="mb-4 inline-block rounded-full px-4 py-1.5 text-xs font-semibold uppercase tracking-widest"
            style={{ background: 'rgba(163,230,53,0.12)', color: '#a3e635', border: '1px solid rgba(163,230,53,0.25)' }}
          >
            Ready to level up?
          </p>
          <h2
            className="text-4xl font-bold sm:text-5xl"
            style={{ fontFamily: 'Space Grotesk, sans-serif', color: '#f0fdfa' }}
          >
            Start your learning journey <span className="gradient-text">today.</span>
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-base" style={{ color: 'rgba(240,253,250,0.55)' }}>
            Join hundreds of students already learning on Tanbirul Academy. Create your free account and enroll in your first course in minutes.
          </p>
          <div className="mt-10 flex flex-wrap justify-center gap-4">
            <Link
              href="/register"
              className="rounded-xl px-8 py-4 text-sm font-semibold text-white transition-all duration-200 hover:scale-105"
              style={{ background: 'linear-gradient(135deg,#14b8a6,#0d9488)', boxShadow: '0 0 28px rgba(20,184,166,0.45)' }}
            >
              Create Free Account
            </Link>
            <Link
              href="/courses"
              className="rounded-xl px-8 py-4 text-sm font-semibold transition-all duration-200 hover:scale-105"
              style={{ background: 'rgba(20,184,166,0.1)', color: '#5eead4', border: '1px solid rgba(20,184,166,0.3)' }}
            >
              Browse Courses
            </Link>
          </div>
        </div>
      </section>

    </div>
  );
}

