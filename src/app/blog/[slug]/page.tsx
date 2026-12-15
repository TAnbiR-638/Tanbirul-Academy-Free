import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { getPublishedPost } from '@frontend/lib/data';
import { formatDate, toParagraphs } from '@frontend/lib/format';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPublishedPost(slug);
  return { title: post?.title ?? 'Post' };
}

export default async function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await getPublishedPost(slug);

  if (!post) notFound();

  return (
    <article className="mx-auto max-w-2xl">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-slate-400" aria-label="Breadcrumb">
        <Link href="/blog" className="transition-colors hover:text-brand-600 dark:hover:text-brand-400">
          Blog
        </Link>
        <span>/</span>
        <span className="text-slate-600 dark:text-slate-300 truncate">{post.title}</span>
      </nav>

      {/* Meta */}
      <div className="mt-4">
        <p
          className="text-xs font-semibold tracking-wide uppercase text-brand-600 dark:text-brand-400"
        >
          {formatDate(post.publishedDate)}
        </p>
        <h1
          className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl"
          style={{ fontFamily: 'Space Grotesk, sans-serif' }}
        >
          {post.title}
        </h1>
        <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
          {post.author ? `By ${post.author.fullName || post.author.username}` : 'Tanbirul Academy'}
        </p>
      </div>

      {/* Cover image */}
      {post.coverImageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={post.coverImageUrl}
          alt=""
          className="mt-6 w-full rounded-2xl border border-slate-200 dark:border-slate-800 object-cover shadow-sm"
          style={{ maxHeight: '400px' }}
        />
      ) : (
        <div
          className="mt-6 h-32 w-full rounded-2xl bg-gradient-to-br from-brand-50 to-brand-100 dark:from-slate-800 dark:to-slate-900"
        />
      )}

      {/* Divider */}
      <div className="mt-8 h-px bg-gradient-to-r from-brand-500 to-transparent dark:from-brand-600/50" />

      {/* Body */}
      <div className="mt-8 space-y-5 text-base leading-8 text-slate-700 dark:text-slate-300">
        {toParagraphs(post.body).map((paragraph, index) => (
          <p key={index}>{paragraph}</p>
        ))}
      </div>

      {/* Back */}
      <div className="mt-12 border-t border-slate-200 dark:border-slate-800 pt-6">
        <Link
          href="/blog"
          className="inline-flex items-center gap-2 text-sm font-semibold text-brand-600 dark:text-brand-400 transition-colors"
        >
          ← Back to all posts
        </Link>
      </div>
    </article>
  );
}
