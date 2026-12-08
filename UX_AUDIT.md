# UX audit — before the enhancement pass

Date: 8 December 2026. Scope: every route and shared component in
`src/app` and `src/components`, read against the live product shape
(8 modules, 24 lessons, 24 problems, 24 quizzes, 120 questions).

## What exists today

Routes: `/`, `/dashboard`, `/lessons`, `/lessons/[module]/[lesson]`,
`/problems/[slug]`, `/achievements`, `/admin`, `/login`, `/register`,
`/forgot-password`, `/reset-password`, `/verify-email`,
`/settings/security`. There is no practice hub, no bookmarks page, and
no cheatsheets page, even though bookmarks and problems already exist
in the data model.

Components are few and page-local: `auth-ui`, `lesson-reader`,
`problem-runner`, `quiz-section`, and nine visualizers sharing
`step-controls`. There is no shared button/card/badge/progress
component, so every page re-declares the same zinc/emerald/amber
utility strings with `dark:` variants.

Data flows are sound and worth keeping: pages read the session cookie
server-side, progress/bookmarks/quiz scores/submissions come from
persisted rows, quiz answers and hidden test cases never reach the
browser, and every write goes through the API with CSRF protection.
The redesign must not weaken any of that.

## Problems found

1. **No global navigation.** Each page invents its own small link row
   (Home / Dashboard / Sign in in different orders). There is no
   active-route indication, no account menu, no sign-out control in
   the chrome, and no mobile menu. A signed-in student cannot reach
   bookmarks, achievements, or security settings from most pages.
2. **No design tokens.** `globals.css` defines only background and
   foreground. Colors, radii, and shadows are hard-coded per page
   (`rounded-lg border-zinc-200 bg-white dark:...` repeated dozens of
   times). Dark mode follows the operating system only; there is no
   persisted user choice and no toggle.
3. **Homepage is a text outline.** It lists the whole curriculum as
   plain text (lesson titles are not links), has no continue-learning
   action for signed-in students, no curriculum grid with progress,
   and no preview of a visualization or the coding workspace.
4. **Dashboard is honest but flat.** Real progress, streak, bookmarks,
   achievements, and recent completions are shown, but there is no
   quiz performance, no current-module context, no first-time empty
   state with a clear first action, and the signed-out state is a
   small centered card that does not explain the value of an account.
5. **Curriculum page has no discovery tools.** No search or filter,
   lesson rows are small text links (hard touch targets), difficulty
   is not shown even though each lesson's problem carries one, and
   module state (not started / in progress / completed) is only a
   fraction. If the database is down the page renders a blank shell
   with HTTP 200 instead of a visible message.
6. **Lesson page buries the learning flow.** Explanation steps show
   one at a time behind pill buttons, so the full lesson cannot be
   scanned or searched. There is no breadcrumb, no difficulty, no
   module progress context, no section navigation, and the
   previous/next footer is two small underlined links. Mark-complete
   and bookmark sit in a generic "Your progress" card.
7. **Visualizations work but explain weakly.** Step controls already
   provide Previous/Play/Next/Reset/Speed with a synchronized label
   and step counter, and timers stop on unmount. Missing: keyboard
   operation, an aria-live explanation, a progress indicator, a
   legend for highlight colors, and consistent token colors (some
   visualizers hard-code hex fills that ignore the theme). Array
   indices are labelled; compared/selected/swapped/sorted states are
   not distinguished by name.
8. **Coding workspace is a single narrow column.** Problem, editor,
   and results stack inside a 3xl column on every screen size, so
   desktop space is wasted. The editor already has line numbers and
   Tab handling, but no Shift+Tab, no run shortcut, no draft saving,
   no edited/starter distinction, and results have no live region.
   The demo-grade runner warning is present and honest and must stay.
9. **Quiz is close, with small gaps.** Question progress, server
   scoring, explanations, and correct/wrong text labels already
   exist. Missing: a progress bar, lettered options, and focus
   movement when the question changes.
10. **Auth pages are consistent but plain.** One shared shell and
    field component exist. Validation errors are not associated with
    fields (`aria-describedby`/`aria-invalid` missing), and the pages
    sit outside any site chrome.
11. **Accessibility basics are uneven.** No skip link, no landmarks
    beyond `main`, focus styles rely on browser defaults in most
    places, several controls are below comfortable touch size, and
    there is no reduced-motion handling.
12. **Database-down states are invisible.** DB-backed pages can
    render an empty shell. The static curriculum outline is accurate
    (it is the seed source), so signed-out reading can fall back to
    it with a clear notice and no invented progress.

## Plan followed

Design tokens and theme first, then global navigation, then the
lesson page and visualizations, the coding workspace, curriculum
discovery, homepage/dashboard, and the supporting areas (practice
hub, bookmarks, cheatsheets, quiz, auth). No schema change, no API
contract change, no new dependency. Honest limits stay labelled:
email delivery is not connected, and the local code runner is
demo-grade with no network isolation; Judge0 remains the production
execution path.
