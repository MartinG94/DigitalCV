import React from 'react';
import { Pause, Play } from 'lucide-react';
import { plates, poster } from '../scene/plateArt.js';
import { mountStack } from '../scene/mountStack.js';

function CircuitLines() {
  return (
    <svg className="circuit-lines" viewBox="0 0 640 560" fill="none" aria-hidden="true">
      <g stroke="currentColor" strokeWidth="0.9">
        <path d="M-50 374L320 544L718 361 M-17 341L319 496L670 334 M30 426L306 299L637 451"/>
        <path d="M125 380V39 M204 344V5 M320 292V-30 M426 343V51 M510 378V15" strokeDasharray="2 8"/>
        <path d="M-16 231L97 283M548 269L640 225M-10 115L93 162M564 136L673 86"/>
      </g>
      {Array.from({ length: 54 }, (_, i) => (
        <circle key={i} cx={32 + i * 307 % 580} cy={18 + i * 151 % 515} r={i % 7 === 0 ? 2 : 1}
          opacity={0.22 + (i % 5) * 0.14} fill={plates[i % 3].light} />
      ))}
    </svg>
  );
}

export function StackIllustration() {
  const figure = React.useRef(null);
  const canvas = React.useRef(null);
  const scene = React.useRef(null);
  const [status, setStatus] = React.useState('initial');
  const playing = status === 'playing';
  const ready = playing || status === 'paused';
  const label = playing ? 'Pausar animación' : ready ? 'Reanudar animación' : 'Animar';
  const [selected, setSelected] = React.useState(-1);
  const [hovered, setHovered] = React.useState(-1);
  const active = hovered >= 0 ? hovered : selected;

  React.useEffect(() => {
    if (!window.matchMedia || !window.ResizeObserver) return;
    scene.current = mountStack(figure.current, canvas.current, setStatus);
    return () => scene.current.dispose();
  }, []);
  React.useEffect(() => { scene.current?.select(active); }, [active]);

  return (
    <figure ref={figure} className="stack-figure" aria-label="Arquitectura de DigitalCV">
      <div className="stack-art" aria-hidden="true" role="presentation">
        <CircuitLines />
        {!ready && <img className="stack-poster" src={poster} width="640" height="560" alt="" />}
      </div>
      <div className="stack-dock" aria-hidden="true">
        <canvas className={ready ? 'is-rendered' : ''} ref={canvas} aria-hidden="true" role="presentation" />
      </div>
      {plates.map(({ label, detail }, i) => (
        <button type="button" key={label} className={`layer-key layer-${i}`}
          aria-pressed={selected === i} aria-label={`${label}. ${detail}`}
          onPointerEnter={event => { if (event.pointerType === 'mouse') setHovered(i); }}
          onPointerLeave={() => setHovered(-1)}
          onFocus={event => { if (event.target.matches(':focus-visible')) setHovered(i); }}
          onBlur={() => setHovered(-1)}
          onClick={() => { setSelected(selected === i ? -1 : i); setHovered(-1); }}>
          {label}
        </button>
      ))}
      <figcaption aria-live="polite">
        {plates[active]?.detail || (status === 'unsupported' && 'La animación no está disponible en este navegador.')}
      </figcaption>
      {(ready || status === 'static' || status === 'loading') && (
        <button className="scene-toggle" type="button" onClick={() => scene.current.pause(playing)}
          disabled={status === 'loading'} title={label} aria-label={label}>
          {playing ? <Pause size={15} /> : <Play size={15} />}
          {!ready && <span>{status === 'loading' ? 'Cargando…' : 'Animar'}</span>}
        </button>
      )}
    </figure>
  );
}
