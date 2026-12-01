export interface ExpressionItem {
  id: string;
  expression: string;
  koreanMeaning: string;
  movie: string;
}

export type VisualStyleId = '2d-animation' | 'clay' | 'watercolor' | 'live-action';

export type VoiceName = 'Kore' | 'Puck' | 'Zephyr' | 'Charon' | 'Fenrir';

export interface SceneConfig {
  place: string;
  characters: string;
  situation: string;
  style: VisualStyleId;
  voiceName: VoiceName;
  outfitColor: string;
  accentColor: string;
  writerName: string;
}

export interface CharacterBible {
  protagonistName: string;
  protagonistHair: string;
  protagonistOutfitColor: string;
  protagonistAccentColor: string;
  companionName: string;
  companionOutfitColor: string;
  settingPalette: {
    sky: string;
    background: string;
    ground: string;
    propAccent: string;
  };
}

export type BeatId = 'hook' | 'problem' | 'turn' | 'close';

export interface BeatVisualDirection {
  mood: 'cheerful' | 'nervous' | 'mortified' | 'determined' | 'confident';
  action: 'drums' | 'spill' | 'study' | 'practice' | 'applause' | 'talk' | 'walk';
  cameraMotion: 'pan-right' | 'zoom-in' | 'soft-shake' | 'pull-back';
  lighting: 'daylight' | 'stadium' | 'warm-lamp' | 'golden-hour';
  prop: 'drumsticks' | 'notebook' | 'coffee' | 'microphone' | 'scoreboard' | 'none';
  showCompanion: boolean;
}

export interface StoryboardBeat {
  id: BeatId;
  label: 'Hook' | 'Problem' | 'Turn' | 'Close';
  timeRange: '0-7s' | '7-15s' | '15-23s' | '23-30s';
  startSec: number;
  durationSec: number;
  sceneDescription: string;
  englishLines: string;
  subtitleLines: string[];
  usedExpressions: string[];
  visualDirection: BeatVisualDirection;
}

export interface StoryboardData {
  characterBible: CharacterBible;
  beats: StoryboardBeat[];
}

export interface BeatAudioClip {
  beatId: BeatId;
  audioDataUrl: string;
  durationSec: number;
}
