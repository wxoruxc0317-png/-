import type {
  BeatAudioClip,
  CharacterBible,
  SceneConfig,
  StoryboardBeat,
  VisualStyleId,
} from '../types';
import { splitIntoTwoSubtitleLines } from '../utils/textHelpers';

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

export interface BeatTimingSlot {
  beat: StoryboardBeat;
  audioClip?: BeatAudioClip;
  startSec: number;
  durationSec: number;
}

/**
 * Computes sequential playback slots across all 4 beats, respecting the 30s
 * structure (7s, 8s, 8s, 7s) while never clipping longer user-edited audio.
 */
export function buildTimelineSlots(
  beats: StoryboardBeat[],
  audioClips: BeatAudioClip[]
): { slots: BeatTimingSlot[]; totalDurationSec: number } {
  let cursor = 0;
  const slots: BeatTimingSlot[] = beats.map((beat) => {
    const clip = audioClips.find((c) => c.beatId === beat.id);
    const minSlot = beat.durationSec;
    const needed = clip ? Math.max(minSlot, clip.durationSec + 0.6) : minSlot;
    const slot: BeatTimingSlot = {
      beat,
      audioClip: clip,
      startSec: cursor,
      durationSec: needed,
    };
    cursor += needed;
    return slot;
  });

  return { slots, totalDurationSec: cursor };
}

export async function measureWavDuration(audioDataUrl: string): Promise<number> {
  return new Promise((resolve) => {
    const audio = new Audio();
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => {
      resolve(Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 5.5);
    };
    audio.onerror = () => resolve(5.5);
    audio.src = audioDataUrl;
  });
}

function detectPlaceTheme(place: string): 'stadium' | 'cafe' | 'library' | 'studio' | 'campus' {
  const p = place.toLowerCase();
  if (p.includes('stadium') || p.includes('baseball') || p.includes('field') || p.includes('cheering')) {
    return 'stadium';
  }
  if (p.includes('café') || p.includes('cafe') || p.includes('coffee') || p.includes('bakery')) {
    return 'cafe';
  }
  if (p.includes('library') || p.includes('study') || p.includes('classroom')) {
    return 'library';
  }
  if (p.includes('studio') || p.includes('band') || p.includes('rehearsal') || p.includes('club')) {
    return 'studio';
  }
  return 'campus';
}

function shadeHex(hex: string, percent: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  const r = Math.min(255, Math.max(0, ((num >> 16) & 0xff) + percent));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0xff) + percent));
  const b = Math.min(255, Math.max(0, (num & 0xff) + percent));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

let cachedPaperPattern: CanvasPattern | null = null;
function getWatercolorPaperPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (cachedPaperPattern) return cachedPaperPattern;
  const tile = document.createElement('canvas');
  tile.width = 160;
  tile.height = 160;
  const tctx = tile.getContext('2d');
  if (!tctx) return null;
  tctx.fillStyle = 'rgba(255, 252, 245, 0.14)';
  tctx.fillRect(0, 0, 160, 160);
  for (let i = 0; i < 420; i++) {
    const x = (i * 73) % 160;
    const y = (i * 137) % 160;
    tctx.fillStyle = i % 2 === 0 ? 'rgba(120, 108, 92, 0.045)' : 'rgba(255, 255, 255, 0.06)';
    tctx.fillRect(x, y, 2, 2);
  }
  cachedPaperPattern = ctx.createPattern(tile, 'repeat');
  return cachedPaperPattern;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawStyleShapeFill(
  ctx: CanvasRenderingContext2D,
  style: VisualStyleId,
  baseColor: string,
  outlineColor = '#252B29'
) {
  ctx.fillStyle = baseColor;
  ctx.fill();

  if (style === '2d-animation') {
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = outlineColor;
    ctx.lineJoin = 'round';
    ctx.stroke();
  } else if (style === 'clay') {
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = shadeHex(baseColor, -26);
    ctx.stroke();
  } else if (style === 'watercolor') {
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = shadeHex(baseColor, -34);
    ctx.globalAlpha *= 0.85;
    ctx.stroke();
    ctx.globalAlpha /= 0.85;
  } else {
    // live-action: subtle soft edge, no cartoon ink outline
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = 'rgba(20, 24, 22, 0.12)';
    ctx.stroke();
  }
}

function drawBackgroundScene(
  ctx: CanvasRenderingContext2D,
  scene: SceneConfig,
  bible: CharacterBible,
  beat: StoryboardBeat,
  localTime: number,
  durationSec: number
) {
  const style = scene.style;
  const theme = detectPlaceTheme(scene.place);
  const progress = Math.min(1, Math.max(0, localTime / Math.max(1, durationSec)));

  // Sky / Backdrop gradient tuned to lighting and style
  const skyGrad = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
  if (beat.visualDirection.lighting === 'golden-hour') {
    skyGrad.addColorStop(0, '#F5DEC4');
    skyGrad.addColorStop(0.65, '#E9DFD2');
    skyGrad.addColorStop(1, bible.settingPalette.ground);
  } else if (beat.visualDirection.lighting === 'warm-lamp') {
    skyGrad.addColorStop(0, '#E8E0D1');
    skyGrad.addColorStop(0.65, '#DFD7C6');
    skyGrad.addColorStop(1, '#C5BCA9');
  } else if (beat.visualDirection.lighting === 'stadium') {
    skyGrad.addColorStop(0, '#CFE2E4');
    skyGrad.addColorStop(0.65, bible.settingPalette.background);
    skyGrad.addColorStop(1, '#9EB99E');
  } else {
    skyGrad.addColorStop(0, bible.settingPalette.sky);
    skyGrad.addColorStop(0.65, bible.settingPalette.background);
    skyGrad.addColorStop(1, bible.settingPalette.ground);
  }

  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Subtle camera pan parallax offset
  const panShift =
    beat.visualDirection.cameraMotion === 'pan-right'
      ? -progress * 36
      : beat.visualDirection.cameraMotion === 'pull-back'
      ? (1 - progress) * 20
      : 0;

  ctx.save();
  ctx.translate(panShift, 0);

  if (theme === 'stadium') {
    // Soft stadium stands & cheering lights
    ctx.fillStyle = shadeHex(bible.settingPalette.background, -18);
    ctx.fillRect(-60, 260, CANVAS_WIDTH + 140, 220);

    // Tiered bleacher lines
    ctx.strokeStyle = 'rgba(40, 52, 48, 0.14)';
    ctx.lineWidth = 3;
    for (let y = 290; y <= 430; y += 35) {
      ctx.beginPath();
      ctx.moveTo(-60, y);
      ctx.lineTo(CANVAS_WIDTH + 100, y);
      ctx.stroke();
    }

    // Stadium floodlight towers (no brand logos)
    for (const lx of [220, 1060]) {
      ctx.fillStyle = '#7F8D89';
      ctx.fillRect(lx - 8, 90, 16, 175);
      drawRoundedRect(ctx, lx - 58, 56, 116, 48, 12);
      drawStyleShapeFill(ctx, style, '#EEF3F1');
      for (let i = -36; i <= 36; i += 24) {
        ctx.beginPath();
        ctx.arc(lx + i, 80, 7, 0, Math.PI * 2);
        ctx.fillStyle =
          beat.visualDirection.mood === 'confident' ? '#FFF6CC' : '#E2EAE8';
        ctx.fill();
      }
    }

    // Green outfield grass & wooden cheering booth floor
    ctx.fillStyle = '#90AE8C';
    ctx.fillRect(-60, 460, CANVAS_WIDTH + 140, 260);
    ctx.fillStyle = '#D5C3A5';
    ctx.fillRect(-60, 535, CANVAS_WIDTH + 140, 185);
  } else if (theme === 'cafe') {
    // Cozy cafe wooden wall & sunny window
    ctx.fillStyle = '#EDE4D3';
    ctx.fillRect(-60, 0, CANVAS_WIDTH + 140, 520);

    drawRoundedRect(ctx, 110, 75, 420, 310, 16);
    drawStyleShapeFill(ctx, style, '#DCEAF0');
    // Window crossbars
    ctx.fillStyle = '#C9B396';
    ctx.fillRect(312, 75, 14, 310);
    ctx.fillRect(110, 220, 420, 14);

    // Warm hanging pendant lamps
    for (const lx of [760, 990]) {
      ctx.strokeStyle = '#6A5B4B';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(lx, 0);
      ctx.lineTo(lx, 110);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(lx, 128, 34, Math.PI, 0);
      drawStyleShapeFill(ctx, style, '#D8B37C');
    }

    // Cafe counter & floor
    ctx.fillStyle = '#C4A681';
    ctx.fillRect(-60, 510, CANVAS_WIDTH + 140, 210);
  } else if (theme === 'library') {
    // Library bookshelves & tall arched window
    ctx.fillStyle = '#ECE7DC';
    ctx.fillRect(-60, 0, CANVAS_WIDTH + 140, 520);
    for (const bx of [120, 880]) {
      drawRoundedRect(ctx, bx, 90, 280, 410, 10);
      drawStyleShapeFill(ctx, style, '#C2A887');
      for (let sy = 165; sy <= 425; sy += 85) {
        ctx.fillStyle = '#8F775A';
        ctx.fillRect(bx + 12, sy, 256, 8);
        for (let book = 0; book < 8; book++) {
          ctx.fillStyle = ['#7B9C8D', '#D3A675', '#6E85A3', '#B68084'][book % 4];
          ctx.fillRect(bx + 20 + book * 29, sy - 54, 22, 54);
        }
      }
    }
    drawRoundedRect(ctx, 480, 95, 320, 320, 140);
    drawStyleShapeFill(ctx, style, '#DCE9EC');
    ctx.fillStyle = '#D5C7B0';
    ctx.fillRect(-60, 505, CANVAS_WIDTH + 140, 215);
  } else {
    // Peaceful campus courtyard / studio
    // Soft clouds
    for (let c = 0; c < 3; c++) {
      const cx = ((240 + c * 420 + localTime * 10) % (CANVAS_WIDTH + 200)) - 100;
      const cy = 110 + (c % 2) * 45;
      ctx.beginPath();
      ctx.arc(cx, cy, 42, 0, Math.PI * 2);
      ctx.arc(cx + 38, cy - 10, 52, 0, Math.PI * 2);
      ctx.arc(cx + 80, cy, 38, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.fill();
    }

    // Soft campus buildings silhouette
    drawRoundedRect(ctx, 90, 230, 310, 270, 12);
    drawStyleShapeFill(ctx, style, '#DFD8CA');
    drawRoundedRect(ctx, 860, 200, 330, 300, 12);
    drawStyleShapeFill(ctx, style, '#D9D2C4');

    // Trees
    for (const tx of [180, 1080]) {
      ctx.fillStyle = '#8C745D';
      ctx.fillRect(tx - 12, 340, 24, 160);
      ctx.beginPath();
      ctx.arc(tx, 300, 74, 0, Math.PI * 2);
      drawStyleShapeFill(ctx, style, '#9BB79B');
    }

    ctx.fillStyle = '#B8C5B2';
    ctx.fillRect(-60, 495, CANVAS_WIDTH + 140, 225);
    ctx.fillStyle = '#E1D9C8';
    ctx.fillRect(-60, 535, CANVAS_WIDTH + 140, 185);
  }

  // Live-action bokeh & golden rays overlay
  if (style === 'live-action') {
    for (let i = 0; i < 12; i++) {
      const bx = ((i * 157 + localTime * 12) % (CANVAS_WIDTH + 80)) - 40;
      const by = 85 + ((i * 89) % 340);
      const br = 22 + (i % 4) * 14;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 245, 214, 0.16)';
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawCharacter(
  ctx: CanvasRenderingContext2D,
  opts: {
    x: number;
    y: number;
    scale: number;
    style: VisualStyleId;
    outfitColor: string;
    accentColor: string;
    hairColor: string;
    mood: string;
    action: string;
    prop: string;
    isSpeaking: boolean;
    mouthOpenAmount: number;
    localTime: number;
    isCompanion?: boolean;
  }
) {
  const {
    x,
    y,
    scale,
    style,
    outfitColor,
    accentColor,
    hairColor,
    mood,
    action,
    prop,
    isSpeaking,
    mouthOpenAmount,
    localTime,
    isCompanion,
  } = opts;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Idle breathing & action bounce
  const bob =
    action === 'drums'
      ? Math.sin(localTime * 10) * 5
      : action === 'applause'
      ? Math.abs(Math.sin(localTime * 6)) * -7
      : Math.sin(localTime * 2.5) * 3;

  const tilt =
    mood === 'mortified' && !isCompanion
      ? -0.07 + Math.sin(localTime * 14) * 0.025
      : action === 'study'
      ? 0.06
      : 0;

  // Ground shadow
  ctx.beginPath();
  ctx.ellipse(0, 178, 62, 14, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(28, 35, 33, 0.16)';
  ctx.fill();

  ctx.translate(0, bob);
  ctx.rotate(tilt);

  // Legs (consistent dark denim across all beats)
  drawRoundedRect(ctx, -34, 88, 26, 86, 12);
  drawStyleShapeFill(ctx, style, '#3B4A5B');
  drawRoundedRect(ctx, 8, 88, 26, 86, 12);
  drawStyleShapeFill(ctx, style, '#3B4A5B');

  // Sneakers
  drawRoundedRect(ctx, -40, 162, 36, 16, 8);
  drawStyleShapeFill(ctx, style, '#EFECE4');
  drawRoundedRect(ctx, 6, 162, 36, 16, 8);
  drawStyleShapeFill(ctx, style, '#EFECE4');

  // Torso / Hoodie (consistent locked outfit color across every beat!)
  drawRoundedRect(ctx, -48, -10, 96, 108, 28);
  if (style === 'clay') {
    const grad = ctx.createRadialGradient(-16, 18, 10, 0, 42, 75);
    grad.addColorStop(0, shadeHex(outfitColor, 26));
    grad.addColorStop(1, shadeHex(outfitColor, -18));
    drawStyleShapeFill(ctx, style, outfitColor);
    ctx.fillStyle = grad;
    ctx.fill();
  } else {
    drawStyleShapeFill(ctx, style, outfitColor);
  }

  // Hoodie drawstring / collar accent
  drawRoundedRect(ctx, -20, -10, 40, 18, 9);
  drawStyleShapeFill(ctx, style, accentColor);

  // Arms animated by action
  const leftArmAngle =
    action === 'drums'
      ? -0.45 + Math.sin(localTime * 12) * 0.4
      : action === 'applause'
      ? -0.9 + Math.sin(localTime * 10) * 0.25
      : mood === 'mortified' && !isCompanion
      ? -1.1
      : -0.2;

  const rightArmAngle =
    action === 'drums'
      ? 0.45 - Math.sin(localTime * 12) * 0.4
      : action === 'applause'
      ? 0.9 - Math.sin(localTime * 10) * 0.25
      : mood === 'confident'
      ? 0.55
      : 0.22;

  // Left arm
  ctx.save();
  ctx.translate(-46, 6);
  ctx.rotate(leftArmAngle);
  drawRoundedRect(ctx, -12, 0, 24, 68, 12);
  drawStyleShapeFill(ctx, style, shadeHex(outfitColor, -8));
  ctx.beginPath();
  ctx.arc(0, 70, 12, 0, Math.PI * 2);
  drawStyleShapeFill(ctx, style, '#F3D2BA');
  if (prop === 'drumsticks' && !isCompanion) {
    ctx.strokeStyle = '#C99E67';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 70);
    ctx.lineTo(36, 98);
    ctx.stroke();
  }
  ctx.restore();

  // Right arm
  ctx.save();
  ctx.translate(46, 6);
  ctx.rotate(rightArmAngle);
  drawRoundedRect(ctx, -12, 0, 24, 68, 12);
  drawStyleShapeFill(ctx, style, shadeHex(outfitColor, -8));
  ctx.beginPath();
  ctx.arc(0, 70, 12, 0, Math.PI * 2);
  drawStyleShapeFill(ctx, style, '#F3D2BA');
  if (prop === 'drumsticks' && !isCompanion) {
    ctx.strokeStyle = '#C99E67';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 70);
    ctx.lineTo(-36, 98);
    ctx.stroke();
  }
  ctx.restore();

  // Neck
  drawRoundedRect(ctx, -12, -26, 24, 22, 8);
  drawStyleShapeFill(ctx, style, '#ECC7AD');

  // Head
  const headRadius = style === 'live-action' ? 42 : 47;
  ctx.beginPath();
  ctx.arc(0, -68, headRadius, 0, Math.PI * 2);
  if (style === 'clay') {
    const faceGrad = ctx.createRadialGradient(-14, -82, 8, 0, -68, headRadius);
    faceGrad.addColorStop(0, '#FAE1CE');
    faceGrad.addColorStop(1, '#E8BEA2');
    drawStyleShapeFill(ctx, style, '#F4D3BC');
    ctx.fillStyle = faceGrad;
    ctx.fill();
  } else {
    drawStyleShapeFill(ctx, style, '#F5D6C0');
  }

  // Hair cap (consistent across every beat)
  ctx.beginPath();
  ctx.arc(0, -76, headRadius + 3, Math.PI * 0.96, Math.PI * 2.04);
  ctx.quadraticCurveTo(headRadius + 4, -58, headRadius - 10, -56);
  ctx.quadraticCurveTo(0, -82, -headRadius + 10, -56);
  ctx.quadraticCurveTo(-headRadius - 4, -58, -headRadius - 3, -76);
  drawStyleShapeFill(ctx, style, hairColor);

  // Companion ponytail/bun to visually distinguish the two consistent characters
  if (isCompanion) {
    ctx.beginPath();
    ctx.arc(38, -86, 17, 0, Math.PI * 2);
    drawStyleShapeFill(ctx, style, hairColor);
  }

  // Blush on cheeks
  ctx.fillStyle =
    mood === 'mortified' ? 'rgba(225, 112, 108, 0.55)' : 'rgba(232, 152, 142, 0.35)';
  ctx.beginPath();
  ctx.ellipse(-24, -54, 10, 6, 0, 0, Math.PI * 2);
  ctx.ellipse(24, -54, 10, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Blink every ~3.2 seconds
  const blinkCycle = localTime % 3.2;
  const isBlinking = blinkCycle > 3.04;

  // Eyes & Eyebrows
  ctx.strokeStyle = '#242A28';
  ctx.fillStyle = '#242A28';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';

  for (const ex of [-16, 16]) {
    if (isBlinking) {
      ctx.beginPath();
      ctx.moveTo(ex - 6, -68);
      ctx.lineTo(ex + 6, -68);
      ctx.stroke();
    } else if (mood === 'mortified' && !isCompanion) {
      // > < squint eyes
      ctx.beginPath();
      if (ex < 0) {
        ctx.moveTo(ex - 6, -74);
        ctx.lineTo(ex + 5, -68);
        ctx.lineTo(ex - 6, -62);
      } else {
        ctx.moveTo(ex + 6, -74);
        ctx.lineTo(ex - 5, -68);
        ctx.lineTo(ex + 6, -62);
      }
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(ex, -68, 4.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex - 1.5, -69.5, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#242A28';
    }

    // Eyebrows
    ctx.beginPath();
    if (mood === 'determined') {
      ctx.moveTo(ex - 8, ex < 0 ? -84 : -80);
      ctx.lineTo(ex + 8, ex < 0 ? -80 : -84);
    } else if (mood === 'nervous' || mood === 'mortified') {
      ctx.moveTo(ex - 8, ex < 0 ? -80 : -85);
      ctx.lineTo(ex + 8, ex < 0 ? -85 : -80);
    } else {
      ctx.moveTo(ex - 7, -82);
      ctx.lineTo(ex + 7, -82);
    }
    ctx.stroke();
  }

  // Mouth (animated lip sync when speaking!)
  ctx.strokeStyle = '#3B2825';
  ctx.fillStyle = '#9D4B4B';
  ctx.lineWidth = 2.8;
  const mouthOpen = isSpeaking ? Math.max(2, mouthOpenAmount * 11) : 0;

  if (mouthOpen > 2.5) {
    ctx.beginPath();
    ctx.ellipse(0, -47, 8, mouthOpen, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (mood === 'mortified' || mood === 'nervous') {
    ctx.beginPath();
    ctx.moveTo(-10, -45);
    ctx.quadraticCurveTo(0, -52, 10, -45);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(-11, -49);
    ctx.quadraticCurveTo(0, -40, 11, -49);
    ctx.stroke();
  }

  // Sweat drop when embarrassed/nervous
  if ((mood === 'mortified' || mood === 'nervous') && !isCompanion) {
    const dropY = -98 + ((localTime * 18) % 14);
    ctx.beginPath();
    ctx.moveTo(42, dropY - 10);
    ctx.quadraticCurveTo(50, dropY + 4, 42, dropY + 8);
    ctx.quadraticCurveTo(34, dropY + 4, 42, dropY - 10);
    ctx.fillStyle = '#89C2DF';
    ctx.fill();
  }

  ctx.restore();
}

function drawForegroundProps(
  ctx: CanvasRenderingContext2D,
  style: VisualStyleId,
  bible: CharacterBible,
  beat: StoryboardBeat,
  localTime: number
) {
  const { prop, action, mood } = beat.visualDirection;

  if (prop === 'drumsticks' || action === 'drums') {
    // Draw a friendly snare/cheering drum in front of protagonist
    ctx.save();
    ctx.translate(640, 480);
    // Stand
    ctx.strokeStyle = '#606B68';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, 26);
    ctx.lineTo(0, 100);
    ctx.moveTo(0, 78);
    ctx.lineTo(-34, 108);
    ctx.moveTo(0, 78);
    ctx.lineTo(34, 108);
    ctx.stroke();

    // Drum body
    drawRoundedRect(ctx, -64, -18, 128, 46, 10);
    drawStyleShapeFill(ctx, style, bible.protagonistAccentColor);
    // Drum top rim
    ctx.beginPath();
    ctx.ellipse(0, -18, 64, 14, 0, 0, Math.PI * 2);
    drawStyleShapeFill(ctx, style, '#F6F3EB');

    // Beat ripples when drumming
    if (action === 'drums') {
      const pulse = (localTime * 2.4) % 1;
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.7 * (1 - pulse)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, -18, 64 + pulse * 48, 14 + pulse * 14, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  } else if (prop === 'notebook' || action === 'study') {
    ctx.save();
    ctx.translate(640, 505);
    drawRoundedRect(ctx, -140, 0, 280, 26, 8);
    drawStyleShapeFill(ctx, style, '#C4A681');
    // Open notebook
    drawRoundedRect(ctx, -58, -14, 116, 18, 4);
    drawStyleShapeFill(ctx, style, '#FCFBF8');
    ctx.restore();
  } else if (prop === 'coffee') {
    ctx.save();
    ctx.translate(720, 490);
    drawRoundedRect(ctx, -18, -24, 36, 40, 6);
    drawStyleShapeFill(ctx, style, '#F4F1EA');
    ctx.restore();
  }

  // Positive celebration sparkles on Close beat
  if (mood === 'confident' || action === 'applause') {
    for (let i = 0; i < 8; i++) {
      const sx = 320 + i * 92 + Math.sin(localTime * 2 + i) * 14;
      const sy = 150 + ((i * 53 + localTime * 28) % 180);
      ctx.fillStyle = i % 2 === 0 ? bible.protagonistAccentColor : '#FFF4C9';
      ctx.beginPath();
      ctx.arc(sx, sy, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function applyPostStyleFinish(ctx: CanvasRenderingContext2D, style: VisualStyleId) {
  if (style === 'watercolor') {
    const pattern = getWatercolorPaperPattern(ctx);
    if (pattern) {
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    }
  } else if (style === 'live-action') {
    const vig = ctx.createRadialGradient(
      CANVAS_WIDTH / 2,
      CANVAS_HEIGHT / 2,
      CANVAS_HEIGHT * 0.35,
      CANVAS_WIDTH / 2,
      CANVAS_HEIGHT / 2,
      CANVAS_WIDTH * 0.72
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(18,22,20,0.28)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  }
}

function drawBurnedInSubtitles(
  ctx: CanvasRenderingContext2D,
  englishLines: string
) {
  const lines = splitIntoTwoSubtitleLines(englishLines).slice(0, 2);
  if (lines.length === 0) return;

  // Measured bottom gradient scrim for WCAG legibility across all frames
  const scrim = ctx.createLinearGradient(0, CANVAS_HEIGHT - 190, 0, CANVAS_HEIGHT);
  scrim.addColorStop(0, 'rgba(12, 16, 15, 0)');
  scrim.addColorStop(0.55, 'rgba(12, 16, 15, 0.56)');
  scrim.addColorStop(1, 'rgba(12, 16, 15, 0.82)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, CANVAS_HEIGHT - 190, CANVAS_WIDTH, 190);

  ctx.font = '700 34px "Plus Jakarta Sans", "Apple SD Gothic Neo", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 7;
  ctx.strokeStyle = 'rgba(12, 16, 15, 0.92)';
  ctx.fillStyle = '#FFFFFF';

  const baseY = lines.length === 2 ? CANVAS_HEIGHT - 84 : CANVAS_HEIGHT - 56;
  const lineGap = 44;

  lines.forEach((line, idx) => {
    const y = baseY + idx * lineGap;
    ctx.strokeText(line, CANVAS_WIDTH / 2, y);
    ctx.fillText(line, CANVAS_WIDTH / 2, y);
  });
}

export function renderFrame(
  ctx: CanvasRenderingContext2D,
  params: {
    scene: SceneConfig;
    bible: CharacterBible;
    beat: StoryboardBeat;
    localTime: number;
    durationSec: number;
    isSpeaking: boolean;
    mouthOpenAmount: number;
    showSubtitles?: boolean;
  }
) {
  const {
    scene,
    bible,
    beat,
    localTime,
    durationSec,
    isSpeaking,
    mouthOpenAmount,
    showSubtitles = true,
  } = params;

  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  const progress = Math.min(1, Math.max(0, localTime / Math.max(1, durationSec)));
  const zoomScale =
    beat.visualDirection.cameraMotion === 'zoom-in'
      ? 1 + progress * 0.06
      : beat.visualDirection.cameraMotion === 'pull-back'
      ? 1.07 - progress * 0.07
      : 1;

  const shakeX =
    beat.visualDirection.cameraMotion === 'soft-shake' && localTime < 2.2
      ? Math.sin(localTime * 28) * 4
      : 0;

  ctx.save();
  ctx.translate(CANVAS_WIDTH / 2 + shakeX, CANVAS_HEIGHT / 2);
  ctx.scale(zoomScale, zoomScale);
  ctx.translate(-CANVAS_WIDTH / 2, -CANVAS_HEIGHT / 2);

  drawBackgroundScene(ctx, scene, bible, beat, localTime, durationSec);

  // Companion character (consistent outfit & colors across every beat)
  if (beat.visualDirection.showCompanion) {
    drawCharacter(ctx, {
      x: 470,
      y: 368,
      scale: 0.94,
      style: scene.style,
      outfitColor: bible.companionOutfitColor,
      accentColor: '#EFECE4',
      hairColor: '#3A312D',
      mood: beat.visualDirection.mood === 'mortified' ? 'nervous' : 'cheerful',
      action: beat.visualDirection.action === 'applause' ? 'applause' : 'talk',
      prop: 'none',
      isSpeaking: false,
      mouthOpenAmount: 0,
      localTime: localTime + 0.8,
      isCompanion: true,
    });
  }

  // Protagonist character (exact same character, outfit color, hair, accent in every beat)
  drawCharacter(ctx, {
    x: beat.visualDirection.showCompanion ? 720 : 640,
    y: 365,
    scale: 1.04,
    style: scene.style,
    outfitColor: bible.protagonistOutfitColor,
    accentColor: bible.protagonistAccentColor,
    hairColor: '#222023',
    mood: beat.visualDirection.mood,
    action: beat.visualDirection.action,
    prop: beat.visualDirection.prop,
    isSpeaking,
    mouthOpenAmount,
    localTime,
    isCompanion: false,
  });

  drawForegroundProps(ctx, scene.style, bible, beat, localTime);
  applyPostStyleFinish(ctx, scene.style);

  ctx.restore();

  if (showSubtitles) {
    drawBurnedInSubtitles(ctx, beat.englishLines);
  }
}

export function renderClosingCreditFrame(
  ctx: CanvasRenderingContext2D,
  writerName: string,
  alpha = 1
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#1E2725';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  ctx.fillStyle = '#A8CBBF';
  ctx.font = '600 24px "Outfit", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ReelLines · 30-Second Movie English Story', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 36);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 38px "Outfit", sans-serif';
  ctx.fillText(
    `Made with Google AI Studio · Script by ${writerName || 'Yu taewoo'}`,
    CANVAS_WIDTH / 2,
    CANVAS_HEIGHT / 2 + 24
  );
  ctx.restore();
}

export interface ExportResult {
  blob: Blob;
  mimeType: string;
  extension: string;
}

/**
 * Renders all 4 beats + voice audio + burned-in subtitles + closing credit
 * into a downloadable video file using MediaRecorder + WebAudio.
 */
export async function exportFullVideo(params: {
  scene: SceneConfig;
  bible: CharacterBible;
  slots: BeatTimingSlot[];
  totalDurationSec: number;
  onProgress: (pct: number) => void;
}): Promise<ExportResult> {
  const { scene, bible, slots, totalDurationSec, onProgress } = params;
  const creditDurationSec = 2.4;
  const fullDurationSec = totalDurationSec + creditDurationSec;

  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_WIDTH;
  canvas.height = CANVAS_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');

  const audioCtx = new AudioContext();
  const dest = audioCtx.createMediaStreamDestination();

  // Decode all beat WAV clips up front
  const decodedClips: Array<{
    slot: BeatTimingSlot;
    buffer: AudioBuffer | null;
  }> = [];

  for (const slot of slots) {
    if (slot.audioClip?.audioDataUrl) {
      try {
        const res = await fetch(slot.audioClip.audioDataUrl);
        const arr = await res.arrayBuffer();
        const decoded = await audioCtx.decodeAudioData(arr);
        decodedClips.push({ slot, buffer: decoded });
      } catch {
        decodedClips.push({ slot, buffer: null });
      }
    } else {
      decodedClips.push({ slot, buffer: null });
    }
  }

  const videoStream = canvas.captureStream(30);
  const combinedStream = new MediaStream([
    ...videoStream.getVideoTracks(),
    ...dest.stream.getAudioTracks(),
  ]);

  const preferredMimes = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'video/mp4',
  ];
  const chosenMime =
    preferredMimes.find((m) => MediaRecorder.isTypeSupported(m)) || 'video/webm';
  const extension = chosenMime.includes('mp4') ? 'mp4' : 'webm';

  const recorder = new MediaRecorder(combinedStream, {
    mimeType: chosenMime,
    videoBitsPerSecond: 3_500_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data.size > 0) chunks.push(ev.data);
  };

  // Draw initial frame before starting recorder
  if (slots[0]) {
    renderFrame(ctx, {
      scene,
      bible,
      beat: slots[0].beat,
      localTime: 0,
      durationSec: slots[0].durationSec,
      isSpeaking: false,
      mouthOpenAmount: 0,
    });
  }

  const startAt = audioCtx.currentTime + 0.15;
  for (const item of decodedClips) {
    if (item.buffer) {
      const src = audioCtx.createBufferSource();
      src.buffer = item.buffer;
      src.connect(dest);
      src.start(startAt + item.slot.startSec + 0.15);
    }
  }

  return new Promise<ExportResult>((resolve, reject) => {
    recorder.onerror = () => {
      audioCtx.close().catch(() => {});
      reject(new Error('Video recording failed in this browser.'));
    };

    recorder.onstop = () => {
      audioCtx.close().catch(() => {});
      onProgress(100);
      const blob = new Blob(chunks, { type: chosenMime });
      resolve({ blob, mimeType: chosenMime, extension });
    };

    recorder.start(250);
    const wallStart = performance.now();

    const tick = () => {
      const elapsedSec = (performance.now() - wallStart) / 1000;
      const pct = Math.min(99, Math.round((elapsedSec / fullDurationSec) * 100));
      onProgress(pct);

      if (elapsedSec >= fullDurationSec) {
        renderClosingCreditFrame(ctx, scene.writerName, 1);
        recorder.stop();
        return;
      }

      if (elapsedSec >= totalDurationSec) {
        const fade = Math.min(1, (elapsedSec - totalDurationSec) / 0.45);
        renderClosingCreditFrame(ctx, scene.writerName, fade);
      } else {
        const activeSlot =
          slots.find(
            (s) => elapsedSec >= s.startSec && elapsedSec < s.startSec + s.durationSec
          ) || slots[slots.length - 1];

        if (activeSlot) {
          const localTime = elapsedSec - activeSlot.startSec;
          const voiceDuration = activeSlot.audioClip?.durationSec ?? activeSlot.durationSec * 0.8;
          const isSpeaking = localTime >= 0.15 && localTime <= 0.15 + voiceDuration;
          const mouthOpen = isSpeaking
            ? Math.abs(Math.sin(localTime * 15)) * 0.85
            : 0;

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

      requestAnimationFrame(tick);
    };

    requestAnimationFrame(tick);
  });
}
