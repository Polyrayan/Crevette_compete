// Le bassin vivant : un canvas plein cadre où nagent les vrais animaux du joueur.
import { useEffect, useRef } from 'preact/hooks';
import type { Basin, Species, Tint } from '../engine/types';
import { creatureSvg } from './art';

const MAX_SHOWN = 34;
const WATER = {
  bio: { top: '#7ff0e0', mid: '#22c3c3', deep: '#0b7f95', sand: '#ffe2a6', plant: '#2fa36b', glow: 'rgba(255,255,255,.34)' },
  normal: { top: '#a7e1ff', mid: '#3a9fe0', deep: '#1a5fa8', sand: '#f2d49b', plant: '#3b8f86', glow: 'rgba(255,255,255,.22)' },
  toxique: { top: '#eaff6b', mid: '#8fe01e', deep: '#3c8a12', sand: '#c7b36a', plant: '#7a3fa0', glow: 'rgba(240,255,120,.42)' },
};
interface Swimmer { species: Species; tint: Tint; x: number; y: number; dir: 1 | -1; speed: number; phase: number; depth: number; born: number }

const images = new Map<string, HTMLImageElement>();
function sprite(species: Species, tint: Tint, mutant: boolean): HTMLImageElement {
  const key = `${species}-${tint}-${mutant}`;
  const known = images.get(key);
  if (known) return known;
  const image = new Image();
  image.src = `data:image/svg+xml,${encodeURIComponent(creatureSvg(species, tint, mutant))}`;
  images.set(key, image);
  return image;
}
const settled = (species: Species) => species === 'moule' || species === 'huitre';

/** Garde les nageurs déjà présents, retire les disparus et fait apparaître les nouveaux. */
function sync(old: Swimmer[], basin: Basin, now: number): Swimmer[] {
  const totalAlive = Object.values(basin.live).reduce((a, n) => a + (n ?? 0), 0);
  const ratio = Math.min(1, MAX_SHOWN / Math.max(1, totalAlive));
  return (Object.entries(basin.live) as [Tint, number][]).flatMap(([tint, n]) => {
    const wanted = n > 0 ? Math.max(1, Math.round(n * ratio)) : 0;
    const kept = old.filter((s) => s.species === basin.species && s.tint === tint).slice(0, wanted);
    const fresh = Array.from({ length: wanted - kept.length }, (): Swimmer => ({
      species: basin.species, tint, x: 0.08 + Math.random() * 0.84, y: Math.random(), dir: Math.random() < 0.5 ? 1 : -1,
      speed: 0.02 + Math.random() * 0.04, phase: Math.random() * 7, depth: Math.random(), born: old.length ? now : now - 1000,
    }));
    return [...kept, ...fresh];
  });
}

export function Tank({ basin, top = 0.2, bottom = 0.9 }: { basin: Basin; top?: number; bottom?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const data = useRef({ basin, top, bottom });
  data.current = { basin, top, bottom };

  useEffect(() => {
    const node = canvas.current!;
    const ctx = node.getContext('2d')!;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let swimmers: Swimmer[] = []; let known = ''; let frame = 0; let last = 0; let size = { w: 0, h: 0 };
    const bubbles = Array.from({ length: 22 }, () => ({ x: Math.random(), y: Math.random(), r: 1.5 + Math.random() * 5, v: 0.03 + Math.random() * 0.07 }));
    const fit = () => {
      const ratio = Math.min(devicePixelRatio || 1, 2);
      size = { w: node.clientWidth, h: node.clientHeight };
      node.width = size.w * ratio; node.height = size.h * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    const watcher = new ResizeObserver(fit);
    watcher.observe(node);
    fit();

    const scenery = (t: number) => {
      const { w, h } = size;
      const look = WATER[data.current.basin.quality];
      const sea = ctx.createLinearGradient(0, 0, 0, h);
      sea.addColorStop(0, look.top); sea.addColorStop(0.42, look.mid); sea.addColorStop(1, look.deep);
      ctx.fillStyle = sea; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = look.glow;
      for (let i = 0; i < 5; i += 1) {
        const x = w * (0.05 + i * 0.24) + Math.sin(t * 0.25 + i * 2) * 22;
        ctx.globalAlpha = 0.35 + 0.2 * Math.sin(t * 0.5 + i);
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 34, 0); ctx.lineTo(x - 26 - i * 8, h); ctx.lineTo(x - 104 - i * 8, h); ctx.fill();
      }
      ctx.globalAlpha = 1;
      const floor = h * data.current.bottom;
      ctx.fillStyle = look.sand;
      ctx.beginPath(); ctx.moveTo(0, floor + 8);
      for (let x = 0; x <= w; x += 12) ctx.lineTo(x, floor + 6 * Math.sin(x / 46) + 4 * Math.sin(x / 19));
      ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.fill();
      ctx.strokeStyle = look.plant; ctx.lineCap = 'round';
      for (let i = 0; i < 9; i += 1) {
        const x = w * [0.04, 0.09, 0.15, 0.3, 0.72, 0.8, 0.86, 0.92, 0.97][i]; const tall = 34 + ((i * 37) % 48);
        ctx.lineWidth = 5 + (i % 3) * 2;
        ctx.beginPath(); ctx.moveTo(x, floor + 10);
        ctx.quadraticCurveTo(x + Math.sin(t + i) * 14, floor - tall * 0.5, x + Math.sin(t * 0.8 + i) * 20, floor - tall);
        ctx.stroke();
      }
    };

    const draw = (ms: number) => {
      frame = requestAnimationFrame(draw);
      if (document.hidden || ms - last < 30) return; // 30 images par seconde suffisent et ménagent la batterie
      const dt = Math.min(0.1, (ms - last) / 1000); last = ms;
      const { basin: now, top: roof, bottom: floor } = data.current;
      const t = still ? 0 : ms / 1000;
      const signature = `${now.species}${now.quality}${JSON.stringify(now.live)}`;
      if (signature !== known) { swimmers = sync(known.startsWith(now.species) ? swimmers : [], now, ms); known = signature; }
      scenery(t);
      const { w, h } = size;
      ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1.5;
      for (const b of bubbles) {
        if (!still) b.y -= b.v * dt;
        if (b.y < 0) { b.y = 1; b.x = Math.random(); }
        ctx.beginPath(); ctx.arc(b.x * w + Math.sin(t * 2 + b.r) * 4, b.y * h * floor, b.r, 0, 7); ctx.stroke();
      }
      const base = Math.min(w * 0.2, 96) * (swimmers.length > 22 ? 0.74 : swimmers.length > 12 ? 0.86 : 1) * (now.species === 'saumon' ? 1.45 : 1);
      for (const s of [...swimmers].sort((a, b) => a.depth - b.depth)) {
        const image = sprite(s.species, s.tint, now.quality === 'toxique');
        const pop = Math.min(1, (ms - s.born) / 450); const bounce = pop < 1 ? pop * (1.6 - 0.6 * pop) : 1;
        const width = base * (0.72 + s.depth * 0.42) * bounce;
        let y: number; let tilt: number;
        if (settled(s.species)) {
          y = h * floor - 6 - s.y * h * 0.12; tilt = Math.sin(t * 0.6 + s.phase) * 0.06;
        } else {
          if (!still) s.x += s.dir * s.speed * dt * (1 + 0.8 * Math.sin(t * 1.4 + s.phase));
          if (s.x > 0.95) s.dir = -1; else if (s.x < 0.05) s.dir = 1;
          y = h * (roof + s.y * (floor - roof - 0.07)) + Math.sin(t * 1.3 + s.phase) * 7; tilt = Math.sin(t * 2.6 + s.phase) * 0.11;
        }
        ctx.save();
        ctx.translate(s.x * w, y); ctx.rotate(tilt * s.dir); ctx.scale(s.dir, 1 + Math.sin(t * 5 + s.phase) * 0.035);
        if (image.complete && image.naturalWidth) ctx.drawImage(image, -width / 2, -width * 0.35, width, width * 0.7);
        ctx.restore();
      }
    };
    frame = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(frame); watcher.disconnect(); };
  }, []);
  return <canvas ref={canvas} class="tank" aria-hidden="true" />;
}
