import { ArrowLeft, ArrowRight, CheckCircle2, Film, Layers } from 'lucide-react';
import { useState } from 'react';
import { STYLE_OPTIONS } from '../data/presets';
import type { BeatAudioClip, BeatId, SceneConfig, StoryboardData } from '../types';
import { VideoPlayerCanvas } from './VideoPlayerCanvas';

interface VideoScreenProps {
  scene: SceneConfig;
  storyboard: StoryboardData;
  audioClips: BeatAudioClip[];
  onBack: () => void;
  onFinish: () => void;
}

export function VideoScreen({
  scene,
  storyboard,
  audioClips,
  onBack,
  onFinish,
}: VideoScreenProps) {
  const [selectedView, setSelectedView] = useState<BeatId | 'all'>('all');
  const [playingBeatId, setPlayingBeatId] = useState<BeatId>('hook');

  const activeStyle = STYLE_OPTIONS.find((s) => s.id === scene.style);

  return (
    <section className="mx-auto max-w-6xl px-4 pb-28 pt-6 sm:px-6 lg:pb-14">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[#2B6E63]">
            Step 4 of 5 · Beat Clips & 30s Preview
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#1C2321] sm:text-3xl">
            Watch your 4 beat clips come together
          </h1>
          <p className="mt-2 max-w-2xl text-base leading-relaxed text-[#5A6561]">
            Play all 4 clips in order as one 30-second video, or inspect any individual beat.
            Subtitles are burned in word-for-word in white bold text (max 2 lines).
          </p>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#DFDDD4] bg-white px-4 py-2 text-sm font-medium text-[#1C2321] transition-colors hover:bg-[#F1EFE9] whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Storyboard
        </button>
      </div>

      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        <div className="space-y-5 lg:col-span-8">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedView('all')}
              className={`min-h-[44px] rounded-xl px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                selectedView === 'all'
                  ? 'bg-[#2B6E63] text-white'
                  : 'border border-[#DFDDD4] bg-white text-[#1C2321] hover:bg-[#F1EFE9]'
              }`}
            >
              Full 30s Sequence (All 4 Beats)
            </button>
            {storyboard.beats.map((beat, idx) => (
              <button
                key={beat.id}
                type="button"
                onClick={() => setSelectedView(beat.id)}
                className={`min-h-[44px] rounded-xl px-3.5 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  selectedView === beat.id
                    ? 'bg-[#2B6E63] text-white'
                    : 'border border-[#DFDDD4] bg-white text-[#454F4C] hover:bg-[#F1EFE9]'
                }`}
              >
                Clip {idx + 1}: {beat.label}
              </button>
            ))}
          </div>

          <VideoPlayerCanvas
            scene={scene}
            bible={storyboard.characterBible}
            beats={storyboard.beats}
            audioClips={audioClips}
            activeBeatFilter={selectedView}
            onActiveBeatChange={setPlayingBeatId}
            includeClosingCredit={true}
          />
        </div>

        <aside className="space-y-5 lg:col-span-4">
          <div className="rounded-2xl border border-[#E4E1D8] bg-white p-5 sm:p-6">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-[#1C2321]">
              <Layers className="h-5 w-5 text-[#2B6E63]" />
              Style & Continuity Lock
            </h2>
            <div className="mt-3 space-y-2.5 text-sm text-[#454F4C]">
              <div className="flex items-center justify-between">
                <span>Style</span>
                <span className="font-semibold text-[#1C2321]">
                  {activeStyle?.title || scene.style}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Characters</span>
                <span className="font-semibold text-[#1C2321]">
                  {storyboard.characterBible.protagonistName} &{' '}
                  {storyboard.characterBible.companionName}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Locked Outfit</span>
                <span className="inline-flex items-center gap-2 font-medium text-[#1C2321]">
                  <span
                    className="h-4 w-4 rounded-full border border-black/15"
                    style={{ backgroundColor: storyboard.characterBible.protagonistOutfitColor }}
                  />
                  Consistent in 4/4 beats
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Voice & Subtitles</span>
                <span className="font-semibold text-[#1C2321]">
                  {scene.voiceName} · Word-for-word
                </span>
              </div>
            </div>

            <div className="mt-5 border-t border-[#ECEAE2] pt-4">
              <h3 className="text-sm font-semibold text-[#1C2321]">4 Beat Clips</h3>
              <div className="mt-3 space-y-2.5">
                {storyboard.beats.map((beat) => {
                  const isCurrent =
                    selectedView === beat.id ||
                    (selectedView === 'all' && playingBeatId === beat.id);
                  const clipReady = audioClips.some((c) => c.beatId === beat.id);

                  return (
                    <button
                      key={beat.id}
                      type="button"
                      onClick={() => setSelectedView(beat.id)}
                      className={`w-full rounded-xl border p-3 text-left transition-colors ${
                        isCurrent
                          ? 'border-[#2B6E63] bg-[#F1F7F5]'
                          : 'border-[#ECEAE2] bg-[#FCFBF8] hover:border-[#C7C4B8]'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-medium text-[#5A6561]">
                        <span>
                          {beat.timeRange} · {beat.label}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[#2B6E63]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {clipReady ? 'Voice synced' : 'Ready'}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-sm font-medium text-[#1C2321]">
                        {beat.englishLines}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-6 hidden lg:block">
              <button
                type="button"
                onClick={onFinish}
                className="inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-xl bg-[#2B6E63] px-6 py-3.5 text-base font-semibold text-white transition-colors hover:bg-[#22584F]"
              >
                <Film className="h-5 w-5" />
                Go to Final Screen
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
          onClick={onFinish}
          className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#2B6E63] px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-[#22584F]"
        >
          Go to Final Screen & Download
          <ArrowRight className="h-5 w-5" />
        </button>
      </div>
    </section>
  );
}
