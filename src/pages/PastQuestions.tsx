import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import NotFound from './NotFound';
import { ArrowLeft, BookOpen, Clock, CheckCircle2, Loader2, Search } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import type { Database } from '@/integrations/supabase/types';
import { useSeo } from '@/hooks/useSeo';
import { stripQuestionHtml } from '@/lib/sanitize';
import { GoogleAdSense } from '@/components/GoogleAdSense';
import { PUBLIC_SUBJECTS, SUBJECT_BLURBS, SUBJECT_GUIDES, SUBJECT_LABELS, MIN_PUBLISHED_QUESTIONS, type PublicSubject } from '@/data/publicSubjects';

/**
 * Public JAMB past-question browser.
 *
 * Why this exists: the question bank was publicly readable in the database but
 * never rendered on any page, so a search engine (and AdSense review) landing on
 * the site saw a marketing page and a login wall - no study content at all. That
 * is the direct cause of the "low value content" and "ads on screens without
 * publisher content" rejections.
 *
 * Real UTME past questions are public domain, so publishing them is not giving
 * the product away - the product is the practice experience, the AI tutoring and
 * the offline app. Showing the questions is what makes the site substantial.
 */

// Subject metadata lives in src/data/publicSubjects.ts so the build-time
// prerenderer generates exactly the pages this component renders.

interface QuestionRow {
  id: string;
  subject: string;
  question: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_answer: string;
  explanation: string | null;
  year: number | null;
  topics: string[] | null;
  is_ai_generated: boolean;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

const optionFor = (row: QuestionRow, letter: string): string => {
  switch (letter.toUpperCase()) {
    case 'A': return row.option_a;
    case 'B': return row.option_b;
    case 'C': return row.option_c;
    default: return row.option_d;
  }
};

const SubjectIndex = () => {
  useSeo({
    title: 'JAMB UTME Past Questions by Subject | Jamb Crash AI',
    description:
      'Real JAMB UTME past questions with answers and explanations, organised by subject. Browse English, Mathematics, Physics, Chemistry, Biology and more - free, no sign-up needed.',
    path: '/past-questions',
  });

  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        // Count server-side per subject. Selecting the rows instead is capped at
        // 1000 by PostgREST, which silently undercounts a bank this size.
        const entries = await Promise.all(
          PUBLIC_SUBJECTS.map(async (subject) => {
            const { count } = await supabase
              .from('jamb_questions')
              .select('id', { count: 'exact', head: true })
              .eq('subject', subject as Database['public']['Enums']['jamb_subject'])
              .eq('is_ai_generated', false)
              .not('explanation', 'is', null)
              .neq('explanation', '');
            return [subject, count ?? 0] as const;
          }),
        );
        if (!alive) return;
        setCounts(Object.fromEntries(entries));
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, []);

  const total = useMemo(
    () => PUBLIC_SUBJECTS.reduce((sum, s) => sum + (counts[s] || 0), 0),
    [counts],
  );

  // Only link subjects that have enough explained questions to be worth a
  // visit. Linking a page holding three questions from the index is how a site
  // ends up looking like a doorway, which is what the review objected to.
  const publishedSubjects = useMemo(
    () =>
      loading
        ? PUBLIC_SUBJECTS
        : PUBLIC_SUBJECTS.filter((s) => (counts[s] || 0) >= MIN_PUBLISHED_QUESTIONS),
    [counts, loading],
  );
  const pendingSubjects = useMemo(
    () =>
      loading
        ? []
        : PUBLIC_SUBJECTS.filter((s) => (counts[s] || 0) < MIN_PUBLISHED_QUESTIONS),
    [counts, loading],
  );

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border/60 bg-background/90 sticky top-0 z-40 backdrop-blur">
        <div className="container max-w-5xl py-4 px-4 flex items-center justify-between gap-4">
          <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="w-4 h-4" /> Home
          </Link>
          <span className="text-sm font-medium">JAMB UTME Past Questions</span>
        </div>
      </header>

      <main className="container max-w-5xl px-4 py-10">
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
          JAMB UTME Past Questions by Subject
        </h1>
        <p className="mt-3 text-muted-foreground max-w-2xl">
          Real UTME past questions, published with the correct option and an explanation of why
          it is right. We only publish a question once we can explain it, so every page here is
          worked material rather than a bare answer key. Nothing needs an account.
        </p>
        <p className="mt-3 text-muted-foreground max-w-2xl">
          Each subject page opens with what that paper actually tests, the traps that recur, and a
          method for working the questions instead of reading them. New to the exam? Start with the{' '}
          <Link to="/jamb-utme-guide" className="text-primary hover:underline">
            UTME format and scoring guide
          </Link>
          .
        </p>

        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {publishedSubjects.map((subject) => (
            <Link
              key={subject}
              to={`/past-questions/${subject}`}
              className="group rounded-xl border border-border/70 bg-card p-5 hover:border-primary/60 hover:bg-primary/5 transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-semibold leading-tight group-hover:text-primary">
                  {SUBJECT_LABELS[subject] || subject}
                </h2>
                <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                  {loading ? <Loader2 className="w-3 h-3 animate-spin inline" /> : `${counts[subject] || 0} questions`}
                </span>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">{SUBJECT_BLURBS[subject]}</p>
            </Link>
          ))}
        </div>

        {pendingSubjects.length > 0 && (
          <p className="mt-4 text-xs text-muted-foreground">
            {pendingSubjects.map((s) => SUBJECT_LABELS[s] || s).join(', ')}{' '}
            {pendingSubjects.length === 1 ? 'is' : 'are'} still having explanations written; those
            pages publish as the work is finished.
          </p>
        )}

        <div className="mt-10 rounded-xl border border-border/70 bg-card p-5 text-sm text-muted-foreground">
          <p>
            <strong className="text-foreground">{total.toLocaleString()} explained past questions</strong>{' '}
            across the UTME subjects. Each entry shows the four options, the correct answer and a
            short explanation of why it is correct. Questions we cannot yet explain stay in the
            app and are not published here.
          </p>
          <p className="mt-2">
            <Link to="/how-we-curate-questions" className="text-primary hover:underline">
              How these questions are sourced and checked
            </Link>
          </p>
        </div>

        {total >= 10 && <GoogleAdSense className="my-8" />}

        <section className="mt-8 rounded-xl border border-border/70 bg-card p-6">
          <h2 className="text-xl font-semibold flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-primary" /> Practice properly
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Browsing past questions is only half the work. The Jamb Crash app times you under real
            exam conditions, adapts to the topics you keep getting wrong, and works fully offline.
          </p>
          <Link
            to="/auth"
            className="mt-4 inline-flex items-center justify-center rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Start practising free
          </Link>
        </section>
      </main>
    </div>
  );
};

const SubjectPage = ({ subject }: { subject: PublicSubject }) => {
  const label = SUBJECT_LABELS[subject] || subject;
  const guide = SUBJECT_GUIDES[subject];

  const [questions, setQuestions] = useState<QuestionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});

  // A subject still waiting on explanations is not a page worth indexing: it is
  // a few questions plus a guide. Keep it reachable for anyone who has the link,
  // but out of the index until the count clears the threshold.
  const thin = !loading && !error && questions.length < MIN_PUBLISHED_QUESTIONS;

  useSeo({
    title: `${label} Past Questions and Answers | Jamb Crash AI`,
    description: `${SUBJECT_BLURBS[subject] || label} Real ${label} JAMB UTME past questions with the correct options and explanations. Free, no sign-up.`,
    path: `/past-questions/${subject}`,
    noindex: thin,
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // Real UTME past questions with an explanation. AI-written practice items
      // stay inside the app; so do questions we cannot explain yet, because a
      // page of bare copied questions is replicated exam material with nothing
      // added, which is what AdSense's "low value content" finding describes.
      const { data, error: err } = await supabase
        .from('jamb_questions')
        .select('id, subject, question, option_a, option_b, option_c, option_d, correct_answer, explanation, year, topics, is_ai_generated')
        .eq('subject', subject)
        .eq('is_ai_generated', false)
        .not('explanation', 'is', null)
        .neq('explanation', '')
        .order('year', { ascending: false })
        .limit(1000);
      if (err) throw err;
      setQuestions(data || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load questions');
    } finally {
      setLoading(false);
    }
  }, [subject]);

  useEffect(() => { void load(); }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return questions;
    return questions.filter(
      (row) =>
        (row.question || '').toLowerCase().includes(q) ||
        (row.topics || []).some((t) => t.toLowerCase().includes(q)),
    );
  }, [questions, query]);

  const toggleReveal = (id: string) =>
    setRevealed((prev) => ({ ...prev, [id]: !prev[id] }));

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border/60 bg-background/90 sticky top-0 z-40 backdrop-blur">
        <div className="container max-w-4xl py-4 px-4 flex items-center justify-between gap-4">
          <Link to="/past-questions" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="w-4 h-4" /> All subjects
          </Link>
          <span className="text-sm font-medium">{label}</span>
        </div>
      </header>

      <main className="container max-w-4xl px-4 py-10">
        <h1 className="text-3xl font-bold tracking-tight">{label} Past Questions</h1>
        <p className="mt-3 text-muted-foreground max-w-2xl">
          {SUBJECT_BLURBS[subject]} Real UTME past questions, each published with the correct
          option and an explanation of why it is right. Try each one before revealing the answer.
        </p>

        {guide && (
          <section className="mt-8 rounded-xl border border-border/70 bg-card p-6">
            <h2 className="text-xl font-semibold">{guide.heading}</h2>
            {guide.paragraphs.map((p) => (
              <p key={p.slice(0, 24)} className="mt-3 text-sm text-muted-foreground leading-relaxed">
                {p}
              </p>
            ))}
            <h3 className="mt-5 text-sm font-semibold">Traps that cost marks</h3>
            <ul className="mt-2 space-y-1.5 text-sm text-muted-foreground">
              {guide.traps.map((t) => (
                <li key={t.slice(0, 24)} className="flex gap-2">
                  <span className="text-primary">•</span>
                  <span>{t}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs text-muted-foreground">
              Reviewed by the Jamb Crash editorial team. Questions and explanations are corrected
              as errors are reported —{' '}
              <Link to="/how-we-curate-questions" className="text-primary hover:underline">
                how these questions are curated
              </Link>
              .
            </p>
          </section>
        )}

        {!loading && !error && (
          <p className="mt-6 text-sm text-muted-foreground">
            {thin ? (
              <>
                <strong className="text-foreground">{questions.length}</strong>{' '}
                {questions.length === 1 ? 'question is' : 'questions are'} published with an
                explanation so far. The rest of the {label} bank is in the app and appears here as
                each explanation is written and reviewed.
              </>
            ) : (
              <>
                <strong className="text-foreground">{questions.length}</strong> explained {label}{' '}
                questions below, newest first.
              </>
            )}
          </p>
        )}

        {!loading && !error && (
          <div className="mt-6 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${label} questions and topics`}
              className="w-full rounded-lg border border-border/70 bg-card pl-9 pr-3 py-2.5 text-sm outline-none focus:border-primary"
            />
          </div>
        )}

        {loading && (
          <div className="mt-12 flex items-center justify-center gap-2 text-muted-foreground">
            <Loader2 className="w-5 h-5 animate-spin" /> Loading past questions…
          </div>
        )}

        {error && (
          <div className="mt-8 rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm">
            {error}
          </div>
        )}

        {!loading && !error && filtered.length === 0 && (
          <p className="mt-12 text-center text-muted-foreground">No questions match that search.</p>
        )}

        <ol className="mt-8 space-y-6">
          {filtered.map((row, i) => {
            const show = !!revealed[row.id];
            const correct = (row.correct_answer || '').trim().toUpperCase();
            return (
              <li key={row.id} className="rounded-xl border border-border/70 bg-card p-5">
                <div className="flex items-start gap-3">
                  <span className="shrink-0 mt-0.5 flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium leading-relaxed">{stripQuestionHtml(row.question)}</p>
                    {(row.year || (row.topics && row.topics.length > 0)) && (
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        {row.year && <span className="inline-flex items-center gap-1"><Clock className="w-3 h-3" />{row.year}</span>}
                        {(row.topics || []).slice(0, 4).map((t) => (
                          <span key={t} className="rounded-full bg-muted px-2 py-0.5">{t}</span>
                        ))}
                      </div>
                    )}

                    <ul className="mt-4 space-y-2">
                      {OPTION_LETTERS.map((letter) => {
                        const isCorrect = show && letter === correct;
                        return (
                          <li
                            key={letter}
                            className={
                              isCorrect
                                ? 'rounded-lg border border-primary/50 bg-primary/10 px-3 py-2 text-sm font-medium'
                                : 'rounded-lg border border-border/60 px-3 py-2 text-sm'
                            }
                          >
                            <span className="font-semibold mr-2">{letter}.</span>
                            {stripQuestionHtml(optionFor(row, letter))}
                          </li>
                        );
                      })}
                    </ul>

                    <button
                      type="button"
                      onClick={() => toggleReveal(row.id)}
                      className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
                    >
                      {show ? 'Hide answer' : 'Show answer'}
                    </button>

                    {show && (
                      <div className="mt-4 rounded-lg border border-primary/40 bg-primary/5 p-4">
                        <p className="flex items-center gap-2 text-sm font-semibold text-primary">
                          <CheckCircle2 className="w-4 h-4" /> Answer: {correct}
                        </p>
                        {row.explanation && (
                          <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                            {stripQuestionHtml(row.explanation)}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>

        {!thin && questions.length >= MIN_PUBLISHED_QUESTIONS && (
          <GoogleAdSense className="my-8" />
        )}

        <section className="mt-8 rounded-xl border border-border/70 bg-card p-6">
          <h2 className="text-xl font-semibold">Practise {label} under exam conditions</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Timed sets, your weak topics marked for you, and full offline support for when the
            network drops on revision night.
          </p>
          <Link
            to="/auth"
            className="mt-4 inline-flex items-center justify-center rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Open the free app
          </Link>
        </section>
      </main>
    </div>
  );
};

const PastQuestions = () => {
  const { subject } = useParams<{ subject: string }>();

  // Unknown subject slug -> a real 404 state (noindex) instead of the subject
  // index, which would make every typo look like a valid duplicate page.
  if (subject && !PUBLIC_SUBJECTS.includes(subject as PublicSubject)) {
    return <NotFound />;
  }

  return subject ? (
    <SubjectPage subject={subject as PublicSubject} />
  ) : (
    <SubjectIndex />
  );
};

export default PastQuestions;
