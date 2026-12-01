import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Edit3,
  Film,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { useState } from 'react';
import type { BeatId, ExpressionItem, SceneConfig, StoryboardBeat, StoryboardData } from '../types';
import {
  countWords,
  findVerbatimExpressionsInText,
  getMissingVerbatimExpressions,
  highlightExpressionSegments,
  splitIntoTwoSubtitleLines,
  totalStoryboardWords,
} from '../utils/textHelpers';

interface StoryboardScreenProps {
  expressions: ExpressionItem[];
  scene: SceneConfig;
  storyboard: StoryboardData;
  isBuildingVideo: boolean;
  onUpdateStoryboard: (next: StoryboardData) => void;
  onBack: () => void;
  onBuildVideo: () => void;
}

export function StoryboardScreen({
  expressions,
  scene,
  storyboard,
  isBuildingVideo,
  onUpdateStoryboard,
  onBack,
  onBuildVideo,
}: StoryboardScreenProps) {
  const [editingBeatId, setEditingBeatId] = useState<BeatId | null>(null);
  const [regeneratingBeatId, setRegeneratingBeatId] = useState<BeatId | null>(null);
  const [regenError, setRegenError] = useState<string | null>(null);

  const validExprs = expressions.filter((e) => e.expression.trim().length > 0);
  const allExprStrings = validExprs.map((e) => e.expression.trim());
  const totalWords = totalStoryboardWords(storyboard.beats);
  const wordCountOk = totalWords >= 60 && totalWords <= 70;
  const missingExprs = getMissingVerbatimExpressions(storyboard.beats, validExprs);

  const updateBeatField = (
    beatId: BeatId,
    field: 'sceneDescription' | 'englishLines',
    value: string
  ) => {
    const nextBeats = storyboard.beats.map((b) => {
      if (b.id !== beatId) return b;
      if (field === 'sceneDescription') {
        return { ...b, sceneDescription: value };
      }
      return {
        ...b,
        englishLines: value,
        subtitleLines: splitIntoTwoSubtitleLines(value),
        usedExpressions: findVerbatimExpressionsInText(value, validExprs),
      };
    });
    onUpdateStoryboard({ ...storyboard, beats: nextBeats });
  };

  const handleRegenerateBeat = async (beat: StoryboardBeat) => {
    if (regeneratingBeatId) return;
    setRegeneratingBeatId(beat.id);
    setRegenError(null);
    try {
      const targetExprs =
        beat.usedExpressions.length > 0
          ? beat.usedExpressions
          : missingExprs.slice(0, 1).map((m) => m.expression);

      const res = await fetch('/api/storyboard/regenerate-beat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          beatId: beat.id,
          allBeats: storyboard.beats,
          scene,
          expressions: validExprs,
          targetExpressions: targetExprs,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not regenerate this beat.');
      }

      const nextBeats = storyboard.beats.map((b) =>
        b.id === beat.id ? (data.beat as StoryboardBeat) : b
      );
      onUpdateStoryboard({ ...storyboard, beats: nextBeats });
      setEditingBeatId(null);
    } catch (err) {
      setRegenError(err instanceof Error ? err.message : 'Failed to regenerate beat.');
    } finally {
      setRegeneratingBeatId(null);
    }
  };

  return (
    <section className="mx-auto max-w-6xl px-4 pb-28 pt-6 sm:px-6 lg:pb-14">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[#2B6E63]">Step 3 of 5 · 30s Storyboard</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#1C2321] sm:text-3xl">
            Review & refine your 4 story beats
          </h1>
          <p className="mt-2 max-w-2xl text-base leading-relaxed text-[#5A6561]">
            Every movie expression is highlighted verbatim. Edit any beat directly or regenerate
            one beat without losing the rest of your story.
          </p>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#DFDDD4] bg-white px-4 py-2 text-sm font-medium text-[#1C2321] transition-colors hover:bg-[#F1EFE9] whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Scene
        </button>
      </div>

      {regenError && (
        <div
          role="alert"
          className="mb-6 rounded-2xl border border-[#E5B8B8] bg-[#FDF2F2] p-4 text-base text-[#7F2323]"
        >
          {regenError}
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        <div className="space-y-5 lg:col-span-8">
          {storyboard.beats.map((beat) => {
            const isEditing = editingBeatId === beat.id;
            const isRegenerating = regeneratingBeatId === beat.id;
            const beatWords = countWords(beat.englishLines);
            const highlighted = highlightExpressionSegments(beat.englishLines, allExprStrings);
            const liveSubtitles = splitIntoTwoSubtitleLines(beat.englishLines);

            return (
              <article
                key={beat.id}
                className="rounded-2xl border border-[#E4E1D8] bg-white p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECEAE2] pb-4">
                  <div>
                    <div className="flex items-center gap-2 text-sm text-[#5A6561]">
                      <span className="font-mono-tabular font-semibold text-[#2B6E63]">
                        {beat.timeRange}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-[#1C2321]">{beat.label}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">{beatWords} words</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingBeatId(isEditing ? null : beat.id)}
                      className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                        isEditing
                          ? 'border-[#2B6E63] bg-[#2B6E63] text-white'
                          : 'border-[#DFDDD4] bg-[#FCFBF8] text-[#1C2321] hover:bg-[#F1EFE9]'
                      }`}
                    >
                      <Edit3 className="h-4 w-4" />
                      {isEditing ? 'Done Editing' : 'Edit Beat'}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleRegenerateBeat(beat)}
                      disabled={isRegenerating || regeneratingBeatId !== null}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#DFDDD4] bg-white px-3.5 py-2 text-sm font-medium text-[#1C2321] transition-colors hover:bg-[#F1EFE9] disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      {isRegenerating ? (
                        <Loader2 className="h-4 w-4 animate-spin text-[#2B6E63]" />
                      ) : (
                        <RefreshCw className="h-4 w-4 text-[#2B6E63]" />
                      )}
                      Regenerate Beat
                    </button>
                  </div>
                </div>

                <div className="mt-4 space-y-4">
                  <div>
                    <h3 className="text-sm font-medium text-[#5A6561]">Scene Description</h3>
                    {isEditing ? (
                      <textarea
                        rows={2}
                        value={beat.sceneDescription}
                        onChange={(e) =>
                          updateBeatField(beat.id, 'sceneDescription', e.target.value)
                        }
                        className="mt-1.5 w-full rounded-xl border border-[#DFDDD4] bg-[#FCFBF8] px-3.5 py-2.5 text-base leading-relaxed text-[#1C2321] focus:border-[#2B6E63] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2B6E63]/20"
                      />
                    ) : (
                      <p className="mt-1 text-base leading-relaxed text-[#38423F]">
                        {beat.sceneDescription}
                      </p>
                    )}
                  </div>

                  <div>
                    <h3 className="text-sm font-medium text-[#5A6561]">
                      English Voice Lines (Verbatim Expressions Highlighted)
                    </h3>
                    {isEditing ? (
                      <textarea
                        rows={3}
                        value={beat.englishLines}
                        onChange={(e) => updateBeatField(beat.id, 'englishLines', e.target.value)}
                        className="mt-1.5 w-full rounded-xl border border-[#DFDDD4] bg-[#FCFBF8] px-3.5 py-2.5 text-lg leading-relaxed text-[#1C2321] focus:border-[#2B6E63] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2B6E63]/20"
                      />
                    ) : (
                      <p className="mt-1.5 text-lg leading-relaxed text-[#1C2321]">
                        {highlighted.map((seg, i) =>
                          seg.isHighlight ? (
                            <mark
                              key={i}
                              className="rounded bg-[#DCEEE8] px-1.5 py-0.5 font-semibold text-[#174A41] underline decoration-[#2B6E63]/60 decoration-2 underline-offset-4"
                            >
                              {seg.text}
                            </mark>
                          ) : (
                            <span key={i}>{seg.text}</span>
                          )
                        )}
                      </p>
                    )}
                  </div>

                  <div className="rounded-xl bg-[#242B29] px-4 py-3 text-center">
                    <p className="mb-1 text-xs font-medium text-[#B8C4BF]">
                      Burned-in Subtitle Preview (Max 2 Lines · Matches Voice Word-for-Word)
                    </p>
                    <div className="space-y-0.5 text-base font-bold leading-snug text-white">
                      {liveSubtitles.map((line, i) => (
                        <div key={i}>{line}</div>
                      ))}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        <aside className="space-y-5 lg:sticky lg:top-20 lg:col-span-4">
          <div className="rounded-2xl border border-[#E4E1D8] bg-white p-5 sm:p-6">
            <h2 className="text-lg font-semibold text-[#1C2321]">Script Balance</h2>

            <div className="mt-4 flex items-center justify-between border-b border-[#ECEAE2] pb-4">
              <span className="flex items-center gap-2 text-base text-[#1C2321]">
                {wordCountOk ? (
                  <CheckCircle2 className="h-5 w-5 text-[#2B6E63]" />
                ) : (
                  <AlertTriangle className="h-5 w-5 text-[#C97A2B]" />
                )}
                Total Words
              </span>
              <span className="font-mono-tabular text-lg font-semibold text-[#1C2321]">
                {totalWords} / 60–70
              </span>
            </div>

            {!wordCountOk && (
              <p className="mt-3 rounded-xl border border-[#E8C59B] bg-[#FDF6EC] p-3 text-sm text-[#7C4B16]">
                Target is 60–70 words total for a comfortable 30-second pace. Edit a beat or click
                Regenerate Beat to adjust.
              </p>
            )}

            <div className="mt-4">
              <h3 className="text-sm font-semibold text-[#1C2321]">
                Expression Verbatim Check ({validExprs.length - missingExprs.length}/
                {validExprs.length})
              </h3>
              <ul className="mt-3 space-y-2.5">
                {validExprs.map((item) => {
                  const isPresent = !missingExprs.some((m) => m.id === item.id);
                  return (
                    <li
                      key={item.id}
                      className="flex items-start gap-2.5 text-sm leading-snug"
                    >
                      {isPresent ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#2B6E63]" />
                      ) : (
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#C97A2B]" />
                      )}
                      <div>
                        <span className="font-medium text-[#1C2321]">{item.expression}</span>
                        <div className="text-xs text-[#5A6561]">
                          {item.koreanMeaning} · {item.movie}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="mt-5 border-t border-[#ECEAE2] pt-4">
              <h3 className="text-sm font-semibold text-[#1C2321]">Locked Character Consistency</h3>
              <div className="mt-2.5 flex items-center gap-3 text-sm text-[#454F4C]">
                <span
                  className="h-6 w-6 rounded-lg border border-black/15 shrink-0"
                  style={{ backgroundColor: storyboard.characterBible.protagonistOutfitColor }}
                />
                <span>
                  {storyboard.characterBible.protagonistName} &{' '}
                  {storyboard.characterBible.companionName}
                </span>
              </div>
            </div>

            <div className="mt-6 hidden lg:block">
              <button
                type="button"
                onClick={onBuildVideo}
                disabled={isBuildingVideo}
                className="inline-flex min-h-[56px] w-full items-center justify-center gap-2 rounded-xl bg-[#2B6E63] px-6 py-3.5 text-base font-semibold text-white transition-colors hover:bg-[#22584F] disabled:cursor-not-allowed disabled:bg-[#C6D1CE]"
              >
                {isBuildingVideo ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Creating Voice & Beat Clips...
                  </>
                ) : (
                  <>
                    <Film className="h-5 w-5" />
                    Make 30s Animated Video
                  </>
                )}
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* Mobile bottom CTA */}
      <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-[#E4E1D8] bg-[#F8F7F4]/95 px-4 py-3 backdrop-blur-md lg:hidden">
        <button
          type="button"
          onClick={onBuildVideo}
          disabled={isBuildingVideo}
          className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#2B6E63] px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-[#22584F] disabled:cursor-not-allowed disabled:bg-[#C6D1CE]"
        >
          {isBuildingVideo ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              Creating Voice & Clips...
            </>
          ) : (
            <>
              <Film className="h-5 w-5" />
              Make 30s Animated Video
            </>
          )}
        </button>
      </div>
    </section>
  );
}
