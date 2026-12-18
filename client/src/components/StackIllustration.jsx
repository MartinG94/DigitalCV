import { useLanguage } from '../context/Language.js';
import React from 'react';
import { ArrowRight, Check, CodeXml, HeartPulse, Pause, Play, Route, Smartphone } from 'lucide-react';
import { architectures as spanishArchitectures, englishArchitectures } from '../scene/architectures.js';
import { posterLayer, posterUrl } from '../scene/plateArt.js';
import { mountStack } from '../scene/mountStack.js';

function CircuitLines({ layers }) {
  return (
    <svg className="circuit-lines" viewBox="0 0 640 560" fill="none" aria-hidden="true">
      <g stroke="currentColor" strokeWidth="0.9">
        <path d="M-50 374L320 544L718 361 M-17 341L319 496L670 334 M30 426L306 299L637 451"/>
        <path d="M125 380V39 M204 344V5 M320 292V-30 M426 343V51 M510 378V15" strokeDasharray="2 8"/>
        <path d="M-16 231L97 283M548 269L640 225M-10 115L93 162M564 136L673 86"/>
      </g>
      {Array.from({ length: 54 }, (_, i) => (
        <circle key={i} cx={32 + i * 307 % 580} cy={18 + i * 151 % 515} r={i % 7 === 0 ? 2 : 1}
          opacity={0.22 + (i % 5) * 0.14} fill={layers[i % 3].light} />
      ))}
    </svg>
  );
}

const icons = { digitalcv: CodeXml, salud: HeartPulse, android: Smartphone };

function ArchitecturePicker({ design, onChange, architectures }) {
  const { t } = useLanguage();
  const group = React.useId();
  return (
    <div className="architecture-picker" role="radiogroup" aria-label={t('Elegir arquitectura', 'Choose an architecture')}>
      {architectures.map(option => {
        const Icon = icons[option.id];
        return (
          <label key={option.id}>
            <input type="radio" name={group} value={option.id} checked={option === design}
              onChange={() => onChange(option)} />
            <span><Icon size={17} aria-hidden="true" />{option.name}</span>
          </label>
        );
      })}
    </div>
  );
}

export function StackIllustration() {
  const { t, en } = useLanguage();
  const architectures = en ? englishArchitectures : spanishArchitectures;
  const figure = React.useRef(null);
  const canvas = React.useRef(null);
  const scene = React.useRef(null);
  const hoverPoint = React.useRef(null);
  const [status, setStatus] = React.useState('initial');
  const playing = status === 'playing';
  const ready = playing || status === 'paused';
  const label = playing ? t('Pausar animación', 'Pause animation') : t('Reanudar animación', 'Resume animation');
  const [design, setDesign] = React.useState(architectures[0]);
  const [selected, setSelected] = React.useState(-1);
  const [hovered, setHovered] = React.useState(-1);
  const [step, setStep] = React.useState(-1);
  const pinned = step >= 0 ? step : selected;
  const active = step < 0 && hovered >= 0 ? hovered : pinned;
  const { layers } = design;
  const last = step === layers.length - 1;
  const ActionIcon = step < 0 ? Route : last ? Check : ArrowRight;
  const poster = React.useMemo(() => ready ? null : posterUrl(design, active), [ready, design, active]);

  React.useEffect(() => {
    if (!window.matchMedia || !window.ResizeObserver) return;
    scene.current = mountStack(figure.current, canvas.current, setStatus);
    return () => scene.current.dispose();
  }, []);
  React.useEffect(() => { scene.current?.changeArchitecture(spanishArchitectures.find(item => item.id === design.id)); }, [design]);
  React.useEffect(() => { scene.current?.select(pinned, active); }, [pinned, active]);

  function clearHover() {
    hoverPoint.current = null;
    setHovered(-1);
  }

  function reset() {
    setSelected(-1);
    clearHover();
    setStep(-1);
  }

  function choose(index) {
    if (index < 0) return;
    setStep(-1);
    setSelected(selected === index ? -1 : index);
    clearHover();
  }

  function pick(event) {
    const rect = (ready ? canvas.current : figure.current).getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    return ready ? scene.current.pick(x, y) : posterLayer(x, y);
  }

  function previewLayer(event) {
    if (event.pointerType !== 'mouse') return;
    const { clientX: x, clientY: y } = event;
    const last = hoverPoint.current;
    // Evitar alternancias sobre un borde mientras la pila flota. El clic siempre es preciso.
    if (last && Math.hypot(x - last.x, y - last.y) < 5) return;
    hoverPoint.current = { x, y };
    setHovered(pick(event));
  }

  return (
    <figure className="stack-explorer" aria-label={t(`Arquitectura de ${design.name}`, `${design.name} architecture`)}
      style={{ '--top': layers[0].light, '--middle': layers[1].light, '--bottom': layers[2].light, '--top-ink': layers[0].ink }}>
      <ArchitecturePicker architectures={architectures} design={design} onChange={option => { reset(); setDesign(option); }} />
      <div ref={figure} className="stack-figure">
        <div className="stack-art" aria-hidden="true" role="presentation">
          <CircuitLines layers={layers} />
          {poster && <img className="stack-poster" src={poster} width="640" height="560" alt="" />}
        </div>
        <div className="stack-dock" aria-hidden="true">
          <canvas className={ready ? 'is-rendered' : ''} ref={canvas} aria-hidden="true" role="presentation" />
        </div>
        <div className="stack-surface" aria-hidden="true" data-hit={hovered >= 0}
          onPointerMove={previewLayer} onPointerLeave={clearHover} onClick={event => choose(pick(event))} />
        <div className="stack-controls">
          {layers.map(({ label, tech, detail, light, ink }, i) => (
            <button type="button" key={i} className={`layer-key layer-${i}`}
              style={{ '--neon': light, '--day': ink }}
              aria-pressed={pinned === i}
              aria-label={`${label} · ${tech}. ${detail}`}
              onPointerEnter={event => { if (event.pointerType === 'mouse') setHovered(i); }}
              onPointerLeave={clearHover}
              onFocus={event => { if (event.target.matches(':focus-visible')) setHovered(i); }}
              onBlur={clearHover}
              onClick={() => choose(i)}>
              <span>{label}</span><strong>{tech}</strong>
            </button>
          ))}
          {ready && (
            <button className="scene-toggle" type="button" onClick={() => scene.current.pause(playing)}
              title={label} aria-label={label}>
              {playing ? <Pause size={15} /> : <Play size={15} />}
            </button>
          )}
        </div>
      </div>
      <figcaption className="stack-caption">
        <noscript>
          <div className="stack-guide">
            {architectures.map(option => (
              <details key={option.id}>
                <summary>{option.name} · {option.action}</summary>
                <ol>
                  {option.layers.map(layer => <li key={layer.label}>{layer.detail}</li>)}
                </ol>
              </details>
            ))}
          </div>
        </noscript>
        <div aria-live="polite" aria-atomic="true">
          {step >= 0 && <strong>{step + 1} / {layers.length} · </strong>}
          {layers[active]?.detail || design.action}
        </div>
        <button type="button" onClick={() => {
          setSelected(-1);
          clearHover();
          setStep(last ? -1 : step + 1);
        }}>
          {step < 0 ? t('Ver recorrido', 'Walk through') : last ? t('Finalizar', 'Finish') : t('Siguiente', 'Next')}
          <ActionIcon size={17} aria-hidden="true" />
        </button>
      </figcaption>
    </figure>
  );
}
