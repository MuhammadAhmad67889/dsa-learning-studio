import Link from "next/link";
import { countLessons, modules } from "../../prisma/seed-data/curriculum";

export default function Home() {
  const lessonCount = countLessons(modules);

  return (
    <div className="min-h-screen bg-zinc-50 font-sans text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <main className="mx-auto w-full max-w-3xl px-6 py-16 sm:py-24">
        <nav className="flex items-center justify-end gap-4 text-sm">
          <Link className="underline underline-offset-2" href="/lessons">
            Lessons
          </Link>
          <Link className="underline underline-offset-2" href="/dashboard">
            Dashboard
          </Link>
          <Link className="underline underline-offset-2" href="/login">
            Sign in
          </Link>
          <Link
            className="rounded-md bg-zinc-900 px-3 py-1.5 font-medium text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
            href="/register"
          >
            Create account
          </Link>
        </nav>
        <header>
          <h1 className="text-4xl font-bold tracking-tight">
            DSA Learning Studio
          </h1>
          <p className="mt-4 text-lg leading-8 text-zinc-600 dark:text-zinc-400">
            An interactive platform for learning data structures and
            algorithms. Each lesson explains one idea in plain steps, shows it
            working in a step-through visualization, and then tests it with one
            coding problem and one short quiz.
          </p>
          <p className="mt-4 text-base leading-7 text-zinc-600 dark:text-zinc-400">
            {modules.length} modules · {lessonCount} lessons · one problem and
            one quiz per lesson. Progress, bookmarks, and quiz scores are
            tracked per account.
          </p>
          <p className="mt-6 flex flex-wrap gap-3">
            <Link
              className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
              href="/lessons"
            >
              Browse lessons →
            </Link>
            <Link
              className="rounded-md border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900"
              href="/dashboard"
            >
              Your dashboard
            </Link>
          </p>
        </header>

        <section className="mt-12" aria-label="Course outline">
          <h2 className="text-2xl font-semibold tracking-tight">
            Course outline
          </h2>
          <ol className="mt-6 space-y-8">
            {modules.map((courseModule) => (
              <li key={courseModule.slug}>
                <h3 className="text-lg font-semibold">
                  Module {courseModule.order}: {courseModule.title}
                </h3>
                <p className="mt-1 text-zinc-600 dark:text-zinc-400">
                  {courseModule.description}
                </p>
                <ul className="mt-3 space-y-1 border-l-2 border-zinc-200 pl-4 dark:border-zinc-800">
                  {courseModule.lessons.map((lesson) => (
                    <li
                      key={lesson.slug}
                      className="flex items-baseline gap-2 text-sm"
                    >
                      <span className="font-mono text-zinc-500">
                        {courseModule.order}.{lesson.order}
                      </span>
                      <span className="font-medium">{lesson.title}</span>
                      <span className="text-zinc-500">
                        · {lesson.durationMinutes} min
                      </span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-12 rounded-lg border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="text-lg font-semibold">How lessons work</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-zinc-600 dark:text-zinc-400">
            <li>Read the explanation steps, one idea at a time.</li>
            <li>Step through the visualization to see the structure change.</li>
            <li>
              Study the practice problem at the end of each lesson — statement,
              starter code, and worked examples.
            </li>
            <li>
              Mark lessons complete and bookmark the ones you want to revisit;
              your progress and streak live on your dashboard.
            </li>
          </ul>
        </section>
      </main>
    </div>
  );
}
