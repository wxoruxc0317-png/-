import {
  ArrowLeft,
  BookOpen,
  Download,
  FileText,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { buildTimelineSlots, exportFullVideo, type ExportResult } from '../lib/videoEngine';
import type { BeatAudioClip, ExpressionItem, SceneConfig, StoryboardData } from '../types';
import { VideoPlayerCanvas } from './VideoPlayerCanvas';

interface FinalScreenProps {
  expressions: ExpressionItem[];
  scene: SceneConfig;
  storyboard: StoryboardData;
  audioClips: BeatAudioClip[];
  onUpdateWriterName: (name: string) => void;
  onBack: () => void;
  onCreateNew: () => void;
}

export function FinalScreen({
  expressions,
  scene,
  storyboard,
  audioClips,
  onUpdateWriterName,
  onBack,
  onCreateNew,
}: FinalScreenProps) {
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportError, setExportError] = useState<string | null>(null);
  const [cachedExport, setCachedExport] = useState<ExportResult | null>(null);

  const validExprs = expressions.filter((e) => e.expression.trim().length > 0);
  const { slots, totalDurationSec } = useMemo(
    () => buildTimelineSlots(storyboard.beats, audioClips),
    [storyboard.beats, audioClips]
  );

  const triggerBlobDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  const handleDownloadVideo = async () => {
    if (isExporting) return;
    setExportError(null);

    if (cachedExport) {
      triggerBlobDownload(cachedExport.blob, `reellines-30s-clip.${cachedExport.extension}`);
      return;
    }

    setIsExporting(true);
    setExportProgress(2);
    try {
      const result = await exportFullVideo({
        scene,
        bible: storyboard.characterBible,
        slots,
        totalDurationSec,
        onProgress: setExportProgress,
      });
      setCachedExport(result);
      triggerBlobDownload(result.blob, `reellines-30s-clip.${result.extension}`);
    } catch (err) {
      setExportError(
        err instanceof Error
          ? err.message
          : 'Could not export video in this browser. Try Chrome or Edge desktop/mobile.'
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadScript = () => {
    const lines: string[] = [
      'ReelLines — 30-Second Movie English Story',
      `Made with Google AI Studio · Script by ${scene.writerName || 'Yu taewoo'}`,
      '',
      `Place: ${scene.place}`,
      `Characters: ${scene.characters}`,
      `Style: ${scene.style}`,
      '',
      '=== 4-BEAT STORYBOARD ===',
      ...storyboard.beats.map(
        (b) =>
          `\n[${b.timeRange} · ${b.label}]\nScene: ${b.sceneDescription}\nLines: ${b.englishLines}`
      ),
      '',
      '=== LEARNED MOVIE EXPRESSIONS ===',
      ...validExprs.map(
        (e, i) => `${i + 1}. ${e.expression} — ${e.koreanMeaning} (${e.movie})`
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    triggerBlobDownload(blob, 'reellines-study-script.txt');
  };

  return (
    <section className="mx-auto max-w-6xl px-4 pb-20 pt-6 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[#2B6E63]">Step 5 of 5 · Final Film & Study</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#1C2321] sm:text-3xl">
            Your 30-second English film is ready
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#DFDDD4] bg-white px-4 py-2 text-sm font-medium text-[#1C2321] transition-colors hover:bg-[#F1EFE9] whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Video
          </button>
          <button
            type="button"
            onClick={onCreateNew}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#DFDDD4] bg-white px-4 py-2 text-sm font-medium text-[#1C2321] transition-colors hover:bg-[#F1EFE9] whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-4 w-4 text-[#2B6E63]" />
            New Story
          </button>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        <div className="space-y-5 lg:col-span-8">
          <VideoPlayerCanvas
            scene={scene}
            bible={storyboard.characterBible}
            beats={storyboard.beats}
            audioClips={audioClips}
            activeBeatFilter="all"
            includeClosingCredit={true}
          />

          <div className="rounded-2xl border border-[#E4E1D8] bg-white p-5 sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-base font-semibold text-[#1C2321]">
                  Made with Google AI Studio · Script by {scene.writerName || 'Yu taewoo'}
                </p>
                <p className="mt-0.5 text-sm text-[#5A6561]">
                  Includes English voice, burned-in white subtitles, and closing credit frame.
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <label htmlFor="writer-name" className="text-xs font-medium text-[#5A6561]">
                  Credit Name:
                </label>
                <input
                  id="writer-name"
                  type="text"
                  value={scene.writerName}
                  onChange={(e) => {
                    setCachedExport(null);
                    onUpdateWriterName(e.target.value);
                  }}
                  className="min-h-[40px] w-36 rounded-lg border border-[#DFDDD4] bg-[#FCFBF8] px-3 py-1.5 text-sm text-[#1C2321] focus:border-[#2B6E63] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </div>
        </div>

        <aside className="space-y-5 lg:col-span-4">
          <div className="rounded-2xl border border-[#E4E1D8] bg-white p-5 sm:p-6">
            <h2 className="text-lg font-semibold text-[#1C2321]">Download & Save</h2>
            <p className="mt-1 text-sm text-[#5A6561]">
              Save the rendered 30-second video clip or download your study script for review.
            </p>

            {exportError && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-[#E5B8B8] bg-[#FDF2F2] p-3 text-sm text-[#7F2323]"
              >
                {exportError}
              </div>
            )}

            <div className="mt-5 space-y-3">
              <button
                type="button"
                onClick={handleDownloadVideo}
                disabled={isExporting}
                className="inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-xl bg-[#2B6E63] px-5 py-3.5 text-base font-semibold text-white transition-colors hover:bg-[#22584F] disabled:cursor-not-allowed disabled:bg-[#7CA79F]"
              >
                {isExporting ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Rendering Video ({exportProgress}%)...
                  </>
                ) : (
                  <>
                    <Download className="h-5 w-5" />
                    {cachedExport ? 'Download 30s Video Again' : 'Render & Download Video'}
                  </>
                )}
              </button>

              {isExporting && (
                <div className="space-y-1.5">
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#ECEAE2]">
                    <div
                      className="h-full bg-[#2B6E63] transition-all duration-200"
                      style={{ width: `${exportProgress}%` }}
                    />
                  </div>
                  <p className="text-xs text-[#5A6561]">
                    Recording frames, English voice, and subtitles in real time (~30s)...
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={handleDownloadScript}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[#DFDDD4] bg-[#FCFBF8] px-5 py-3 text-base font-medium text-[#1C2321] transition-colors hover:bg-[#F1EFE9]"
              >
                <FileText className="h-5 w-5 text-[#2B6E63]" />
                Download Study Script (.txt)
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E4E1D8] bg-white p-5 sm:p-6">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-[#1C2321]">
              <BookOpen className="h-5 w-5 text-[#2B6E63]" />
              Expressions Used
            </h2>
            <ul className="mt-4 divide-y divide-[#ECEAE2]">
              {validExprs.map((item) => (
                <li key={item.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="text-base font-semibold text-[#1C2321]">{item.expression}</div>
                  <div className="mt-0.5 text-sm text-[#454F4C]">{item.koreanMeaning}</div>
                  <div className="mt-0.5 text-xs text-[#5A6561]">From {item.movie}</div>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </section>
  );
}
