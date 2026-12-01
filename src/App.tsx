import { useState } from 'react';
import { FinalScreen } from './components/FinalScreen';
import { InputScreen } from './components/InputScreen';
import { SceneScreen } from './components/SceneScreen';
import { StoryboardScreen } from './components/StoryboardScreen';
import { VideoScreen } from './components/VideoScreen';
import { DEFAULT_EXPRESSIONS, DEFAULT_SCENE } from './data/presets';
import { measureWavDuration } from './lib/videoEngine';
import type {
  BeatAudioClip,
  ExpressionItem,
  SceneConfig,
  StoryboardData,
} from './types';

type StepId = 1 | 2 | 3 | 4 | 5;

const STEPS: Array<{ id: StepId; label: string }> = [
  { id: 1, label: 'Expressions' },
  { id: 2, label: 'Scene' },
  { id: 3, label: 'Storyboard' },
  { id: 4, label: 'Video' },
  { id: 5, label: 'Final' },
];

export default function App() {
  const [step, setStep] = useState<StepId>(1);
  const [expressions, setExpressions] = useState<ExpressionItem[]>(() =>
    DEFAULT_EXPRESSIONS.map((e) => ({ ...e }))
  );
  const [scene, setScene] = useState<SceneConfig>(() => ({ ...DEFAULT_SCENE }));
  const [storyboard, setStoryboard] = useState<StoryboardData | null>(null);
  const [audioClips, setAudioClips] = useState<BeatAudioClip[]>([]);

  const [isGeneratingStoryboard, setIsGeneratingStoryboard] = useState(false);
  const [storyboardError, setStoryboardError] = useState<string | null>(null);
  const [isBuildingVideo, setIsBuildingVideo] = useState(false);
  const [videoBuildError, setVideoBuildError] = useState<string | null>(null);

  const highestReachableStep: StepId = audioClips.length === 4 && storyboard
    ? 5
    : storyboard
    ? 3
    : 2;

  const handleGenerateStoryboard = async () => {
    if (isGeneratingStoryboard) return;
    setIsGeneratingStoryboard(true);
    setStoryboardError(null);

    try {
      const res = await fetch('/api/storyboard/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ expressions, scene }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not generate storyboard.');
      }

      setStoryboard(data.storyboard as StoryboardData);
      setAudioClips([]);
      setStep(3);
    } catch (err) {
      setStoryboardError(
        err instanceof Error ? err.message : 'Failed to generate storyboard.'
      );
    } finally {
      setIsGeneratingStoryboard(false);
    }
  };

  const handleBuildVideo = async () => {
    if (!storyboard || isBuildingVideo) return;
    setIsBuildingVideo(true);
    setVideoBuildError(null);

    try {
      const generatedClips: BeatAudioClip[] = [];
      for (const beat of storyboard.beats) {
        const res = await fetch('/api/tts/beat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: beat.englishLines,
            voiceName: scene.voiceName,
            mood: beat.visualDirection.mood,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.audioDataUrl) {
          throw new Error(data.error || `Failed to generate voice for ${beat.label}.`);
        }

        const durationSec = await measureWavDuration(data.audioDataUrl);
        generatedClips.push({
          beatId: beat.id,
          audioDataUrl: data.audioDataUrl,
          durationSec,
        });
      }

      setAudioClips(generatedClips);
      setStep(4);
    } catch (err) {
      setVideoBuildError(
        err instanceof Error ? err.message : 'Failed to build English voice clips.'
      );
    } finally {
      setIsBuildingVideo(false);
    }
  };

  const handleResetAll = () => {
    setExpressions(DEFAULT_EXPRESSIONS.map((e) => ({ ...e })));
    setScene({ ...DEFAULT_SCENE });
    setStoryboard(null);
    setAudioClips([]);
    setStoryboardError(null);
    setVideoBuildError(null);
    setStep(1);
  };

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#1C2321]">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="z-30 border-b border-[#E4E1D8] bg-[#F8F7F4]/95 backdrop-blur-md md:sticky md:top-0">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setStep(1)}
            className="font-display text-xl font-bold tracking-tight text-[#1C2321] whitespace-nowrap shrink-0"
          >
            ReelLines
          </button>

          <nav
            aria-label="Creation steps"
            className="hidden items-center gap-6 text-sm font-medium md:flex"
          >
            {STEPS.map((s) => {
              const isCurrent = step === s.id;
              const isUnlocked =
                s.id <= highestReachableStep ||
                (s.id === 4 && audioClips.length === 4) ||
                (s.id === 5 && audioClips.length === 4);

              return (
                <button
                  key={s.id}
                  type="button"
                  disabled={!isUnlocked}
                  onClick={() => isUnlocked && setStep(s.id)}
                  className={`whitespace-nowrap shrink-0 transition-colors ${
                    isCurrent
                      ? 'text-[#2B6E63] underline decoration-2 underline-offset-8'
                      : isUnlocked
                      ? 'text-[#5A6561] hover:text-[#1C2321]'
                      : 'cursor-not-allowed text-[#B6BCB9]'
                  }`}
                >
                  {s.id}. {s.label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={handleResetAll}
            className="inline-flex min-h-[40px] items-center rounded-xl border border-[#DFDDD4] bg-white px-4 py-1.5 text-sm font-medium text-[#1C2321] transition-colors hover:bg-[#F1EFE9] whitespace-nowrap shrink-0"
          >
            Start Over
          </button>
        </div>

        {/* Compact mobile step indicator */}
        <div className="flex items-center justify-between border-t border-[#ECEAE2] px-4 py-1.5 text-xs font-medium text-[#5A6561] md:hidden">
          {STEPS.map((s) => (
            <span
              key={s.id}
              className={`whitespace-nowrap ${
                step === s.id ? 'font-semibold text-[#2B6E63]' : 'text-[#88918D]'
              }`}
            >
              {s.id}. {s.label}
            </span>
          ))}
        </div>
      </header>

      <main>
        {videoBuildError && step === 3 && (
          <div className="mx-auto max-w-6xl px-4 pt-4 sm:px-6">
            <div
              role="alert"
              className="rounded-2xl border border-[#E5B8B8] bg-[#FDF2F2] p-4 text-base text-[#7F2323]"
            >
              {videoBuildError}
            </div>
          </div>
        )}

        {step === 1 && (
          <InputScreen
            expressions={expressions}
            onChange={(next) => {
              setExpressions(next);
              setStoryboard(null);
              setAudioClips([]);
            }}
            onNext={() => setStep(2)}
          />
        )}

        {step === 2 && (
          <SceneScreen
            scene={scene}
            isGenerating={isGeneratingStoryboard}
            errorMessage={storyboardError}
            onChange={(next) => setScene(next)}
            onBack={() => setStep(1)}
            onGenerateStoryboard={handleGenerateStoryboard}
          />
        )}

        {step === 3 && storyboard && (
          <StoryboardScreen
            expressions={expressions}
            scene={scene}
            storyboard={storyboard}
            isBuildingVideo={isBuildingVideo}
            onUpdateStoryboard={(next) => {
              setStoryboard(next);
              setAudioClips([]);
            }}
            onBack={() => setStep(2)}
            onBuildVideo={handleBuildVideo}
          />
        )}

        {step === 4 && storyboard && (
          <VideoScreen
            scene={scene}
            storyboard={storyboard}
            audioClips={audioClips}
            onBack={() => setStep(3)}
            onFinish={() => setStep(5)}
          />
        )}

        {step === 5 && storyboard && (
          <FinalScreen
            expressions={expressions}
            scene={scene}
            storyboard={storyboard}
            audioClips={audioClips}
            onUpdateWriterName={(writerName) => setScene({ ...scene, writerName })}
            onBack={() => setStep(4)}
            onCreateNew={handleResetAll}
          />
        )}
      </main>
    </div>
  );
}
