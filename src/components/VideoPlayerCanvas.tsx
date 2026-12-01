import { Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  buildTimelineSlots,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  renderClosingCreditFrame,
  renderFrame,
} from '../lib/videoEngine';
import type {
  BeatAudioClip,
  BeatId,
  CharacterBible,
  SceneConfig,
  StoryboardBeat,
} from '../types';

interface VideoPlayerCanvasProps {
  scene: SceneConfig;
  bible: CharacterBible;
  beats: StoryboardBeat[];
  audioClips: BeatAudioClip[];
  activeBeatFilter?: BeatId | 'all';
  onActiveBeatChange?: (beatId: BeatId) => void;
  includeClosingCredit?: boolean;
}

export function VideoPlayerCanvas({
  scene,
  bible,
  beats,
  audioClips,
  activeBeatFilter = 'all',
  onActiveBeatChange,
  includeClosingCredit = true,
}: VideoPlayerCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const activeSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const decodedCacheRef = useRef<Map<string, AudioBuffer>>(new Map());
  const playbackOffsetRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const lastPlayedBeatRef = useRef<string | null>(null);

  const visibleBeats = useMemo(() => {
    if (activeBeatFilter === 'all') return beats;
    return beats.filter((b) => b.id === activeBeatFilter);
  }, [beats, activeBeatFilter]);

  const { slots, totalDurationSec } = useMemo(
    () => buildTimelineSlots(visibleBeats, audioClips),
    [visibleBeats, audioClips]
  );

  const creditDuration = includeClosingCredit && activeBeatFilter === 'all' ? 2.2 : 0;
  const fullDuration = totalDurationSec + creditDuration;

  const stopAudioSource = () => {
    if (activeSourceRef.current) {
      try {
        activeSourceRef.current.stop();
        activeSourceRef.current.disconnect();
      } catch {
        // already stopped
      }
      activeSourceRef.current = null;
    }
  };

  useEffect(() => {
    setIsPlaying(false);
    stopAudioSource();
    lastPlayedBeatRef.current = null;
    setCurrentTimeSec(0);
    playbackOffsetRef.current = 0;
  }, [activeBeatFilter, beats]);

  useEffect(() => {
    if (gainNodeRef.current) {
      gainNodeRef.current.gain.value = isMuted ? 0 : 1;
    }
  }, [isMuted]);

  const ensureAudioContext = async () => {
    if (!audioCtxRef.current) {
      const ctx = new AudioContext();
      const gain = ctx.createGain();
      gain.gain.value = isMuted ? 0 : 1;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      gain.connect(analyser);
      analyser.connect(ctx.destination);
      audioCtxRef.current = ctx;
      gainNodeRef.current = gain;
      analyserRef.current = analyser;
    }
    if (audioCtxRef.current.state === 'suspended') {
      await audioCtxRef.current.resume();
    }
    return audioCtxRef.current;
  };

  const playClipForBeat = async (beatId: BeatId, dataUrl: string, offsetInsideClip: number) => {
    try {
      const ctx = await ensureAudioContext();
      let buffer = decodedCacheRef.current.get(dataUrl);
      if (!buffer) {
        const res = await fetch(dataUrl);
        const arr = await res.arrayBuffer();
        buffer = await ctx.decodeAudioData(arr);
        decodedCacheRef.current.set(dataUrl, buffer);
      }

      if (offsetInsideClip >= buffer.duration) return;

      stopAudioSource();
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      if (gainNodeRef.current) {
        src.connect(gainNodeRef.current);
      } else {
        src.connect(ctx.destination);
      }
      src.start(0, Math.max(0, offsetInsideClip));
      activeSourceRef.current = src;
      lastPlayedBeatRef.current = beatId;
    } catch {
      // ignore decode error gracefully
    }
  };

  // Draw static frame whenever paused or seeking
  useEffect(() => {
    if (isPlaying) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (currentTimeSec >= totalDurationSec && creditDuration > 0) {
      renderClosingCreditFrame(ctx, scene.writerName, 1);
      return;
    }

    const activeSlot =
      slots.find(
        (s) => currentTimeSec >= s.startSec && currentTimeSec < s.startSec + s.durationSec
      ) || slots[0];

    if (activeSlot) {
      renderFrame(ctx, {
        scene,
        bible,
        beat: activeSlot.beat,
        localTime: Math.max(0, currentTimeSec - activeSlot.startSec),
        durationSec: activeSlot.durationSec,
        isSpeaking: false,
        mouthOpenAmount: 0,
      });
    }
  }, [isPlaying, currentTimeSec, slots, totalDurationSec, creditDuration, scene, bible]);

  // Real-time animation loop when playing
  useEffect(() => {
    if (!isPlaying) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const wallStart = performance.now() - playbackOffsetRef.current * 1000;
    const freqData = new Uint8Array(64);

    const step = () => {
      const elapsed = (performance.now() - wallStart) / 1000;
      playbackOffsetRef.current = elapsed;

      if (elapsed >= fullDuration) {
        setCurrentTimeSec(fullDuration);
        setIsPlaying(false);
        stopAudioSource();
        lastPlayedBeatRef.current = null;
        if (creditDuration > 0) {
          renderClosingCreditFrame(ctx, scene.writerName, 1);
        }
        return;
      }

      setCurrentTimeSec(elapsed);

      if (elapsed >= totalDurationSec && creditDuration > 0) {
        stopAudioSource();
        const fade = Math.min(1, (elapsed - totalDurationSec) / 0.4);
        renderClosingCreditFrame(ctx, scene.writerName, fade);
      } else {
        const activeSlot =
          slots.find(
            (s) => elapsed >= s.startSec && elapsed < s.startSec + s.durationSec
          ) || slots[slots.length - 1];

        if (activeSlot) {
          onActiveBeatChange?.(activeSlot.beat.id);
          const localTime = elapsed - activeSlot.startSec;

          if (
            activeSlot.audioClip?.audioDataUrl &&
            lastPlayedBeatRef.current !== activeSlot.beat.id &&
            localTime >= 0.12
          ) {
            void playClipForBeat(
              activeSlot.beat.id,
              activeSlot.audioClip.audioDataUrl,
              Math.max(0, localTime - 0.12)
            );
          }

          const voiceDuration =
            activeSlot.audioClip?.durationSec ?? activeSlot.durationSec * 0.8;
          const isSpeaking = localTime >= 0.12 && localTime <= 0.12 + voiceDuration;

          let mouthOpen = 0;
          if (isSpeaking) {
            if (analyserRef.current && !isMuted) {
              analyserRef.current.getByteFrequencyData(freqData);
              let sum = 0;
              for (let i = 0; i < 16; i++) sum += freqData[i];
              mouthOpen = Math.min(1, (sum / (16 * 255)) * 2.2);
            } else {
              mouthOpen = Math.abs(Math.sin(localTime * 15)) * 0.8;
            }
          }

          renderFrame(ctx, {
            scene,
            bible,
            beat: activeSlot.beat,
            localTime,
            durationSec: activeSlot.durationSec,
            isSpeaking,
            mouthOpenAmount: mouthOpen,
          });
        }
      }

      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      stopAudioSource();
    };
  }, [isPlaying, slots, totalDurationSec, fullDuration, creditDuration, scene, bible, isMuted]);

  const togglePlay = async () => {
    await ensureAudioContext();
    if (isPlaying) {
      setIsPlaying(false);
      stopAudioSource();
      lastPlayedBeatRef.current = null;
    } else {
      if (playbackOffsetRef.current >= fullDuration - 0.1) {
        playbackOffsetRef.current = 0;
        setCurrentTimeSec(0);
      }
      lastPlayedBeatRef.current = null;
      setIsPlaying(true);
    }
  };

  const restartPlayback = async () => {
    await ensureAudioContext();
    stopAudioSource();
    lastPlayedBeatRef.current = null;
    playbackOffsetRef.current = 0;
    setCurrentTimeSec(0);
    setIsPlaying(true);
  };

  const seekTo = (nextSec: number) => {
    const clamped = Math.max(0, Math.min(fullDuration, nextSec));
    stopAudioSource();
    lastPlayedBeatRef.current = null;
    playbackOffsetRef.current = clamped;
    setCurrentTimeSec(clamped);
    if (isPlaying) {
      setIsPlaying(false);
      setTimeout(() => setIsPlaying(true), 20);
    }
  };

  const currentSlot =
    slots.find(
      (s) => currentTimeSec >= s.startSec && currentTimeSec < s.startSec + s.durationSec
    ) || slots[0];

  return (
    <div className="overflow-hidden rounded-2xl border border-[#E4E1D8] bg-white">
      <div className="relative aspect-video w-full bg-[#1C2321]">
        <canvas
          ref={canvasRef}
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          className="h-full w-full object-contain"
        />

        {!isPlaying && (
          <button
            type="button"
            onClick={togglePlay}
            aria-label="Play animated clip"
            className="absolute inset-0 flex items-center justify-center bg-black/20 transition-colors hover:bg-black/30"
          >
            <span className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-[#2B6E63] text-white shadow-lg transition-transform hover:scale-105">
              <Play className="ml-1 h-7 w-7 fill-current" />
            </span>
          </button>
        )}
      </div>

      <div className="space-y-3 border-t border-[#ECEAE2] bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={togglePlay}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#2B6E63] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#22584F] whitespace-nowrap shrink-0"
            >
              {isPlaying ? (
                <>
                  <Pause className="h-4 w-4" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 fill-current" />
                  {activeBeatFilter === 'all' ? 'Play 30s Film' : 'Play Beat Clip'}
                </>
              )}
            </button>

            <button
              type="button"
              onClick={restartPlayback}
              aria-label="Replay from start"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#DFDDD4] bg-[#FCFBF8] text-[#1C2321] transition-colors hover:bg-[#F1EFE9]"
            >
              <RotateCcw className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setIsMuted((m) => !m)}
              aria-label={isMuted ? 'Unmute English voice' : 'Mute English voice'}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#DFDDD4] bg-[#FCFBF8] text-[#1C2321] transition-colors hover:bg-[#F1EFE9]"
            >
              {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
          </div>

          <div className="flex items-center gap-2 text-sm text-[#5A6561]">
            <span className="font-medium text-[#1C2321]">
              {currentTimeSec >= totalDurationSec && creditDuration > 0
                ? 'Closing Credit'
                : currentSlot
                ? `${currentSlot.beat.timeRange} · ${currentSlot.beat.label}`
                : ''}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">
              {currentTimeSec.toFixed(1)}s / {fullDuration.toFixed(1)}s
            </span>
          </div>
        </div>

        <input
          type="range"
          min={0}
          max={fullDuration}
          step={0.1}
          value={Math.min(fullDuration, currentTimeSec)}
          onChange={(e) => seekTo(Number(e.target.value))}
          aria-label="Video timeline scrubber"
          className="h-2.5 w-full cursor-pointer accent-[#2B6E63]"
        />
      </div>
    </div>
  );
}
