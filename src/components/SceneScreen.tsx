import { ArrowLeft, Check, Film, Loader2, Sparkles, Volume2 } from 'lucide-react';
import { useState } from 'react';
import {
  CHARACTER_PRESETS,
  OUTFIT_SWATCHES,
  PLACE_PRESETS,
  SITUATION_PRESETS,
  STYLE_OPTIONS,
  VOICE_OPTIONS,
} from '../data/presets';
import type { SceneConfig } from '../types';

interface SceneScreenProps {
  scene: SceneConfig;
  isGenerating: boolean;
  errorMessage: string | null;
  onChange: (next: SceneConfig) => void;
  onBack: () => void;
  onGenerateStoryboard: () => void;
}

function StylePreviewImage({ src, alt, title }: { src: string; alt: string; title: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#DCE7E4] to-[#E8E4DA] p-4 text-center">
        <span className="font-display text-base font-semibold text-[#1C2321]">{title}</span>
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
    />
  );
}

export function SceneScreen({
  scene,
  isGenerating,
  errorMessage,
  onChange,
  onBack,
  onGenerateStoryboard,
}: SceneScreenProps) {
  const [testingVoice, setTestingVoice] = useState(false);

  const updateField = <K extends keyof SceneConfig>(key: K, value: SceneConfig[K]) => {
    onChange({ ...scene, [key]: value });
  };

  const handleTestVoice = async () => {
    if (testingVoice) return;
    setTestingVoice(true);
    try {
      const res = await fetch('/api/tts/beat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: 'Hi! I am ready to tell your thirty-second movie English story.',
          voiceName: scene.voiceName,
          mood: 'cheerful',
        }),
      });
      const data = await res.json();
      if (res.ok && data.audioDataUrl) {
        const audio = new Audio(data.audioDataUrl);
        await audio.play();
      }
    } catch {
      // ignore sample preview errors
    } finally {
      setTestingVoice(false);
    }
  };

  const canGenerate =
    scene.place.trim().length > 0 &&
    scene.characters.trim().length > 0 &&
    scene.situation.trim().length > 0 &&
    !isGenerating;

  return (
    <section className="mx-auto max-w-6xl px-4 pb-28 pt-6 sm:px-6 lg:pb-14">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[#2B6E63]">Step 2 of 5 · Scene & Visual Style</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#1C2321] sm:text-3xl">
            Design your story world
          </h1>
          <p className="mt-2 max-w-2xl text-base leading-relaxed text-[#5A6561]">
            Pick an everyday setting, original student characters, and an animation style. Your
            character outfit and palette stay consistent across every beat.
          </p>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#DFDDD4] bg-white px-4 py-2 text-sm font-medium text-[#1C2321] transition-colors hover:bg-[#F1EFE9] whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Expressions
        </button>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mb-6 rounded-2xl border border-[#E5B8B8] bg-[#FDF2F2] p-4 text-base text-[#7F2323]"
        >
          {errorMessage}
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        <div className="space-y-6 lg:col-span-6">
          <div className="rounded-2xl border border-[#E4E1D8] bg-white p-5 sm:p-6">
            <label htmlFor="scene-place" className="block text-base font-semibold text-[#1C2321]">
              Place
            </label>
            <p className="mt-0.5 text-sm text-[#5A6561]">Where does the 30-second clip happen?</p>
            <input
              id="scene-place"
              type="text"
              value={scene.place}
              onChange={(e) => updateField('place', e.target.value)}
              placeholder="e.g., Outdoor university baseball stadium cheering booth"
              className="mt-3 min-h-[48px] w-full rounded-xl border border-[#DFDDD4] bg-[#FCFBF8] px-4 py-2.5 text-base text-[#1C2321] focus:border-[#2B6E63] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2B6E63]/20"
            />
            <div className="mt-3 flex flex-wrap gap-2">
              {PLACE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => updateField('place', preset)}
                  className={`min-h-[40px] rounded-lg px-3 py-1.5 text-left text-xs font-medium transition-colors ${
                    scene.place === preset
                      ? 'bg-[#2B6E63] text-white'
                      : 'bg-[#F3F1EB] text-[#454F4C] hover:bg-[#E7E4DA]'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[#E4E1D8] bg-white p-5 sm:p-6">
            <label
              htmlFor="scene-characters"
              className="block text-base font-semibold text-[#1C2321]"
            >
              Characters (Original, Non-Celebrity)
            </label>
            <p className="mt-0.5 text-sm text-[#5A6561]">
              Everyday students or friends — no real people or movie characters.
            </p>
            <input
              id="scene-characters"
              type="text"
              value={scene.characters}
              onChange={(e) => updateField('characters', e.target.value)}
              placeholder="e.g., Minjun (college part-timer) and Jisoo (team captain)"
              className="mt-3 min-h-[48px] w-full rounded-xl border border-[#DFDDD4] bg-[#FCFBF8] px-4 py-2.5 text-base text-[#1C2321] focus:border-[#2B6E63] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2B6E63]/20"
            />
            <div className="mt-3 flex flex-wrap gap-2">
              {CHARACTER_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => updateField('characters', preset)}
                  className={`min-h-[40px] rounded-lg px-3 py-1.5 text-left text-xs font-medium transition-colors ${
                    scene.characters === preset
                      ? 'bg-[#2B6E63] text-white'
                      : 'bg-[#F3F1EB] text-[#454F4C] hover:bg-[#E7E4DA]'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>

            <div className="mt-5 border-t border-[#ECEAE2] pt-4">
              <span className="block text-sm font-medium text-[#1C2321]">
                Consistent Outfit Color (Locked across all 4 beats)
              </span>
              <div className="mt-2.5 flex flex-wrap gap-2.5">
                {OUTFIT_SWATCHES.map((swatch) => {
                  const selected = scene.outfitColor === swatch.hex;
                  return (
                    <button
                      key={swatch.hex}
                      type="button"
                      onClick={() => updateField('outfitColor', swatch.hex)}
                      className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                        selected
                          ? 'border-[#2B6E63] bg-[#EEF5F3] text-[#1C2321]'
                          : 'border-[#DFDDD4] bg-white text-[#5A6561] hover:bg-[#F7F6F2]'
                      }`}
                    >
                      <span
                        className="h-4 w-4 rounded-full border border-black/15"
                        style={{ backgroundColor: swatch.hex }}
                      />
                      {swatch.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E4E1D8] bg-white p-5 sm:p-6">
            <label
              htmlFor="scene-situation"
              className="block text-base font-semibold text-[#1C2321]"
            >
              Situation
            </label>
            <p className="mt-0.5 text-sm text-[#5A6561]">
              What happens from the opening hook to the confident close?
            </p>
            <textarea
              id="scene-situation"
              rows={3}
              value={scene.situation}
              onChange={(e) => updateField('situation', e.target.value)}
              placeholder="Describe the mini story arc..."
              className="mt-3 w-full rounded-xl border border-[#DFDDD4] bg-[#FCFBF8] px-4 py-3 text-base leading-relaxed text-[#1C2321] focus:border-[#2B6E63] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2B6E63]/20"
            />
            <div className="mt-3 flex flex-wrap gap-2">
              {SITUATION_PRESETS.map((preset, idx) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => updateField('situation', preset)}
                  className={`min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    scene.situation === preset
                      ? 'bg-[#2B6E63] text-white'
                      : 'bg-[#F3F1EB] text-[#454F4C] hover:bg-[#E7E4DA]'
                  }`}
                >
                  Story Preset {idx + 1}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-6 lg:col-span-6">
          <div className="rounded-2xl border border-[#E4E1D8] bg-white p-5 sm:p-6">
            <h2 className="text-base font-semibold text-[#1C2321]">Animation Style Menu</h2>
            <p className="mt-0.5 text-sm text-[#5A6561]">
              All 4 beats will be rendered in this look with unified character colors.
            </p>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {STYLE_OPTIONS.map((styleOption) => {
                const isSelected = scene.style === styleOption.id;
                return (
                  <button
                    key={styleOption.id}
                    type="button"
                    onClick={() => updateField('style', styleOption.id)}
                    className={`group overflow-hidden rounded-2xl border text-left transition-all ${
                      isSelected
                        ? 'border-[#2B6E63] bg-[#F1F7F5] ring-2 ring-[#2B6E63]/25'
                        : 'border-[#E4E1D8] bg-[#FCFBF8] hover:border-[#C7C4B8]'
                    }`}
                  >
                    <div className="relative aspect-video w-full overflow-hidden bg-[#EAE7DE]">
                      <StylePreviewImage
                        src={styleOption.imagePath}
                        alt={`${styleOption.title} preview`}
                        title={styleOption.title}
                      />
                      {isSelected && (
                        <span className="absolute right-2.5 top-2.5 inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#2B6E63] text-white shadow">
                          <Check className="h-4 w-4" />
                        </span>
                      )}
                    </div>
                    <div className="p-3.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-base font-semibold text-[#1C2321]">
                          {styleOption.title}
                        </span>
                        <span className="text-xs text-[#5A6561]">{styleOption.koreanLabel}</span>
                      </div>
                      <p className="mt-1 text-sm leading-snug text-[#5A6561]">
                        {styleOption.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-[#E4E1D8] bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#1C2321]">English Voice Narrator</h2>
                <p className="mt-0.5 text-sm text-[#5A6561]">
                  Natural English voice synced word-for-word with subtitles.
                </p>
              </div>
              <button
                type="button"
                onClick={handleTestVoice}
                disabled={testingVoice}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#DFDDD4] bg-[#FCFBF8] px-3.5 py-2 text-sm font-medium text-[#1C2321] transition-colors hover:bg-[#F1EFE9] whitespace-nowrap shrink-0"
              >
                {testingVoice ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#2B6E63]" />
                ) : (
                  <Volume2 className="h-4 w-4 text-[#2B6E63]" />
                )}
                Preview Voice
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {VOICE_OPTIONS.map((v) => {
                const selected = scene.voiceName === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => updateField('voiceName', v.id)}
                    className={`min-h-[52px] rounded-xl border px-3 py-2 text-left transition-colors ${
                      selected
                        ? 'border-[#2B6E63] bg-[#EEF5F3] text-[#1C2321]'
                        : 'border-[#DFDDD4] bg-white text-[#5A6561] hover:bg-[#F7F6F2]'
                    }`}
                  >
                    <div className="text-sm font-semibold text-[#1C2321]">{v.label}</div>
                    <div className="text-xs text-[#5A6561]">{v.tone}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="hidden lg:block">
            <button
              type="button"
              onClick={onGenerateStoryboard}
              disabled={!canGenerate}
              className="inline-flex min-h-[58px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[#2B6E63] px-6 py-4 text-lg font-semibold text-white transition-colors hover:bg-[#22584F] disabled:cursor-not-allowed disabled:bg-[#C6D1CE]"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  Writing 4-Beat Storyboard...
                </>
              ) : (
                <>
                  <Sparkles className="h-5 w-5" />
                  Generate 4-Beat Storyboard
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile bottom CTA */}
      <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-[#E4E1D8] bg-[#F8F7F4]/95 px-4 py-3 backdrop-blur-md lg:hidden">
        <button
          type="button"
          onClick={onGenerateStoryboard}
          disabled={!canGenerate}
          className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#2B6E63] px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-[#22584F] disabled:cursor-not-allowed disabled:bg-[#C6D1CE]"
        >
          {isGenerating ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              Writing Storyboard...
            </>
          ) : (
            <>
              <Film className="h-5 w-5" />
              Generate 4-Beat Storyboard
            </>
          )}
        </button>
      </div>
    </section>
  );
}
