import { AlertTriangle, ArrowRight, CheckCircle2, Plus, RotateCcw, Trash2 } from 'lucide-react';
import type { ExpressionItem } from '../types';
import { DEFAULT_EXPRESSIONS } from '../data/presets';

interface InputScreenProps {
  expressions: ExpressionItem[];
  onChange: (next: ExpressionItem[]) => void;
  onNext: () => void;
}

export function InputScreen({ expressions, onChange, onNext }: InputScreenProps) {
  const filledExpressions = expressions.filter((e) => e.expression.trim().length > 0);
  const uniqueMovies = Array.from(
    new Set(
      filledExpressions
        .map((e) => e.movie.trim())
        .filter((m) => m.length > 0)
        .map((m) => m.toLowerCase())
    )
  );

  const hasEnoughExpressions = filledExpressions.length >= 5;
  const hasMultipleMovies = uniqueMovies.length >= 2;
  const canProceed = hasEnoughExpressions && hasMultipleMovies;

  const updateRow = (id: string, field: keyof ExpressionItem, value: string) => {
    onChange(
      expressions.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  const addRow = () => {
    onChange([
      ...expressions,
      {
        id: `expr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        expression: '',
        koreanMeaning: '',
        movie: '',
      },
    ]);
  };

  const removeRow = (id: string) => {
    if (expressions.length <= 5) {
      onChange(
        expressions.map((item) =>
          item.id === id
            ? { ...item, expression: '', koreanMeaning: '', movie: '' }
            : item
        )
      );
      return;
    }
    onChange(expressions.filter((item) => item.id !== id));
  };

  const clearAll = () => {
    onChange(
      Array.from({ length: 5 }, (_, idx) => ({
        id: `expr-empty-${idx + 1}-${Date.now()}`,
        expression: '',
        koreanMeaning: '',
        movie: '',
      }))
    );
  };

  const loadSample = () => {
    onChange(DEFAULT_EXPRESSIONS.map((item) => ({ ...item })));
  };

  return (
    <section className="mx-auto max-w-6xl px-4 pb-28 pt-6 sm:px-6 lg:pb-14">
      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-8">
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-medium text-[#2B6E63]">Step 1 of 5 · Expression Notebook</p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#1C2321] sm:text-3xl">
                Collect your movie English expressions
              </h1>
              <p className="mt-2 max-w-2xl text-base leading-relaxed text-[#5A6561]">
                Enter at least 5 English expressions from 2 or more movies. Every phrase you type
                will appear word-for-word in your 30-second animated story.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={loadSample}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#DFDDD4] bg-white px-4 py-2 text-sm font-medium text-[#1C2321] transition-colors hover:bg-[#F1EFE9] whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-4 w-4 text-[#2B6E63]" />
                Load Sample
              </button>
              <button
                type="button"
                onClick={clearAll}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#DFDDD4] bg-white px-4 py-2 text-sm font-medium text-[#5A6561] transition-colors hover:bg-[#F1EFE9] hover:text-[#1C2321] whitespace-nowrap shrink-0"
              >
                Clear All
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {expressions.map((item, idx) => (
              <div
                key={item.id}
                className="rounded-2xl border border-[#E4E1D8] bg-white p-4 sm:p-5"
              >
                <div className="mb-3 flex items-center justify-between gap-3">
                  <span className="font-mono-tabular text-sm font-medium text-[#5A6561]">
                    Expression {String(idx + 1).padStart(2, '0')}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeRow(item.id)}
                    aria-label={
                      expressions.length <= 5
                        ? `Clear expression ${idx + 1}`
                        : `Remove expression ${idx + 1}`
                    }
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#5A6561] transition-colors hover:bg-[#F5F3EE] hover:text-[#A33B3B]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-12">
                  <div className="sm:col-span-5">
                    <label
                      htmlFor={`expr-text-${item.id}`}
                      className="mb-1.5 block text-sm font-medium text-[#1C2321]"
                    >
                      English Expression
                    </label>
                    <input
                      id={`expr-text-${item.id}`}
                      type="text"
                      value={item.expression}
                      onChange={(e) => updateRow(item.id, 'expression', e.target.value)}
                      placeholder="e.g., Be in charge of"
                      className="min-h-[48px] w-full rounded-xl border border-[#DFDDD4] bg-[#FCFBF8] px-3.5 py-2.5 text-base text-[#1C2321] placeholder:text-[#9AA39F] focus:border-[#2B6E63] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2B6E63]/20"
                    />
                  </div>

                  <div className="sm:col-span-4">
                    <label
                      htmlFor={`expr-ko-${item.id}`}
                      className="mb-1.5 block text-sm font-medium text-[#1C2321]"
                    >
                      Korean Meaning
                    </label>
                    <input
                      id={`expr-ko-${item.id}`}
                      type="text"
                      value={item.koreanMeaning}
                      onChange={(e) => updateRow(item.id, 'koreanMeaning', e.target.value)}
                      placeholder="e.g., ~을 맡다, 담당하다"
                      className="min-h-[48px] w-full rounded-xl border border-[#DFDDD4] bg-[#FCFBF8] px-3.5 py-2.5 text-base text-[#1C2321] placeholder:text-[#9AA39F] focus:border-[#2B6E63] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2B6E63]/20"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label
                      htmlFor={`expr-movie-${item.id}`}
                      className="mb-1.5 block text-sm font-medium text-[#1C2321]"
                    >
                      Source Movie
                    </label>
                    <input
                      id={`expr-movie-${item.id}`}
                      type="text"
                      value={item.movie}
                      onChange={(e) => updateRow(item.id, 'movie', e.target.value)}
                      placeholder="e.g., Inside Out 2"
                      className="min-h-[48px] w-full rounded-xl border border-[#DFDDD4] bg-[#FCFBF8] px-3.5 py-2.5 text-base text-[#1C2321] placeholder:text-[#9AA39F] focus:border-[#2B6E63] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2B6E63]/20"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={addRow}
            className="mt-4 inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-[#C7C4B8] bg-[#F3F1EB] px-5 py-3 text-base font-medium text-[#1C2321] transition-colors hover:border-[#2B6E63] hover:bg-[#EAF1EE]"
          >
            <Plus className="h-5 w-5 text-[#2B6E63]" />
            Add Another Expression
          </button>
        </div>

        <aside className="lg:sticky lg:top-20 lg:col-span-4">
          <div className="rounded-2xl border border-[#E4E1D8] bg-white p-5 sm:p-6">
            <h2 className="text-lg font-semibold text-[#1C2321]">Ready Check</h2>
            <p className="mt-1 text-sm text-[#5A6561]">
              Make sure your story weaves together diverse movie phrases.
            </p>

            <div className="mt-5 space-y-3 border-t border-[#ECEAE2] pt-4">
              <div className="flex items-center justify-between text-base">
                <span className="flex items-center gap-2 text-[#1C2321]">
                  {hasEnoughExpressions ? (
                    <CheckCircle2 className="h-5 w-5 text-[#2B6E63]" />
                  ) : (
                    <AlertTriangle className="h-5 w-5 text-[#C97A2B]" />
                  )}
                  Expressions filled
                </span>
                <span className="font-mono-tabular font-semibold text-[#1C2321]">
                  {filledExpressions.length} / 5+
                </span>
              </div>

              <div className="flex items-center justify-between text-base">
                <span className="flex items-center gap-2 text-[#1C2321]">
                  {hasMultipleMovies ? (
                    <CheckCircle2 className="h-5 w-5 text-[#2B6E63]" />
                  ) : (
                    <AlertTriangle className="h-5 w-5 text-[#C97A2B]" />
                  )}
                  Different movies
                </span>
                <span className="font-mono-tabular font-semibold text-[#1C2321]">
                  {uniqueMovies.length} / 2+
                </span>
              </div>
            </div>

            {(!hasEnoughExpressions || !hasMultipleMovies) && (
              <div
                role="alert"
                className="mt-5 rounded-xl border border-[#E8C59B] bg-[#FDF6EC] p-4 text-sm leading-relaxed text-[#7C4B16]"
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#C97A2B]" />
                  <div>
                    <p className="font-semibold">More input needed before continuing</p>
                    <ul className="mt-1 list-disc space-y-1 pl-4">
                      {!hasEnoughExpressions && (
                        <li>
                          Please fill in at least 5 English expressions (currently{' '}
                          {filledExpressions.length}).
                        </li>
                      )}
                      {!hasMultipleMovies && (
                        <li>
                          Please include expressions from at least 2 different movies (currently{' '}
                          {uniqueMovies.length}).
                        </li>
                      )}
                    </ul>
                  </div>
                </div>
              </div>
            )}

            <div className="mt-6 hidden lg:block">
              <button
                type="button"
                onClick={onNext}
                disabled={!canProceed}
                className="inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-xl bg-[#2B6E63] px-6 py-3.5 text-base font-semibold text-white transition-colors hover:bg-[#22584F] disabled:cursor-not-allowed disabled:bg-[#C6D1CE]"
              >
                Next: Choose Scene
                <ArrowRight className="h-5 w-5" />
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* Mobile bottom CTA */}
      <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-[#E4E1D8] bg-[#F8F7F4]/95 px-4 py-3 backdrop-blur-md lg:hidden">
        <button
          type="button"
          onClick={onNext}
          disabled={!canProceed}
          className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#2B6E63] px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-[#22584F] disabled:cursor-not-allowed disabled:bg-[#C6D1CE]"
        >
          {canProceed
            ? 'Next: Choose Scene'
            : !hasEnoughExpressions
            ? `Add ${5 - filledExpressions.length} more expression(s)`
            : 'Add at least 2 different movies'}
          <ArrowRight className="h-5 w-5" />
        </button>
      </div>
    </section>
  );
}
