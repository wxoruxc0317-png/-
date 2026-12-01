import type { ExpressionItem, SceneConfig, VisualStyleId, VoiceName } from '../types';

export const DEFAULT_EXPRESSIONS: ExpressionItem[] = [
  {
    id: 'expr-1',
    expression: 'Be in charge of',
    koreanMeaning: '~을 맡다, 책임지다',
    movie: 'Inside Out 2',
  },
  {
    id: 'expr-2',
    expression: "I'm mortified. I totally messed up",
    koreanMeaning: '창피해 죽겠어. 완전 망쳤어',
    movie: 'Inside Out 2',
  },
  {
    id: 'expr-3',
    expression: 'Situational awareness',
    koreanMeaning: '눈치, 상황 파악',
    movie: 'Minari',
  },
  {
    id: 'expr-4',
    expression: 'level up',
    koreanMeaning: '한 단계 성장하다',
    movie: 'Inside Out 2',
  },
  {
    id: 'expr-5',
    expression: "I'm confident that",
    koreanMeaning: '~라고 확신해',
    movie: 'Notting Hill',
  },
];

export const DEFAULT_SCENE: SceneConfig = {
  place: 'Outdoor university baseball stadium cheering booth',
  characters: 'Minjun (college part-timer) and Jisoo (cheering team captain)',
  situation:
    'Working part-time playing the drums at a baseball game, messing up the cheering beat, practicing hard, and succeeding in the next game.',
  style: '2d-animation',
  voiceName: 'Kore',
  outfitColor: '#6F9A84',
  accentColor: '#D8A45C',
  writerName: 'Yu taewoo',
};

export interface StyleOption {
  id: VisualStyleId;
  title: string;
  koreanLabel: string;
  description: string;
  imagePath: string;
}

export const STYLE_OPTIONS: StyleOption[] = [
  {
    id: '2d-animation',
    title: '2D Animation',
    koreanLabel: '2D 애니메이션',
    description: 'Clean ink outlines, warm cel shading, gentle slice-of-life colors',
    imagePath: '/src/assets/images/style_2d_animation_1796153755446.jpg',
  },
  {
    id: 'clay',
    title: 'Clay',
    koreanLabel: '클레이 스톱모션',
    description: 'Tactile miniature figures, soft studio key lights, handcrafted warmth',
    imagePath: '/src/assets/images/style_clay_1796153756450.jpg',
  },
  {
    id: 'watercolor',
    title: 'Watercolor',
    koreanLabel: '수채화 일러스트',
    description: 'Soft translucent washes, textured paper grain, calm storybook daylight',
    imagePath: '/src/assets/images/style_watercolor_1796153755841.jpg',
  },
  {
    id: 'live-action',
    title: 'Live-Action Style',
    koreanLabel: '실사 영화 스타일',
    description: '35mm film framing, soft depth-of-field bokeh, natural golden hour',
    imagePath: '/src/assets/images/style_live_action_1796153757007.jpg',
  },
];

export const VOICE_OPTIONS: Array<{
  id: VoiceName;
  label: string;
  tone: string;
}> = [
  { id: 'Kore', label: 'Kore', tone: 'Warm & Clear' },
  { id: 'Puck', label: 'Puck', tone: 'Bright & Friendly' },
  { id: 'Zephyr', label: 'Zephyr', tone: 'Calm & Gentle' },
  { id: 'Charon', label: 'Charon', tone: 'Steady & Deep' },
  { id: 'Fenrir', label: 'Fenrir', tone: 'Upbeat & Crisp' },
];

export const OUTFIT_SWATCHES = [
  { label: 'Sage Hoodie', hex: '#6F9A84' },
  { label: 'Slate Blue', hex: '#5D7A99' },
  { label: 'Warm Oat', hex: '#B89B7A' },
  { label: 'Soft Rose', hex: '#B57B82' },
  { label: 'Muted Lavender', hex: '#837A9C' },
];

export const PLACE_PRESETS = [
  'Outdoor university baseball stadium cheering booth',
  'Sunlit campus library study lounge',
  'Cozy university café near the main gate',
  'Student club band rehearsal studio',
];

export const CHARACTER_PRESETS = [
  'Minjun (college part-timer) and Jisoo (cheering team captain)',
  'Hana (freshman) and Junho (club senior)',
  'Seojun (exchange student) and Mina (study partner)',
];

export const SITUATION_PRESETS = [
  'Working part-time playing the drums at a baseball game, messing up the cheering beat, practicing hard, and succeeding in the next game.',
  'Giving a first English club presentation, forgetting the slide cues, practicing with a friend, and finishing with confidence.',
  'Taking drink orders at a busy campus café, mixing up an order awkwardly, learning the routine, and handling the rush smoothly.',
];
