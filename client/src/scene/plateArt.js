// El mismo dibujo sirve de textura para cada pieza y de ilustración sin WebGL.
const repeat = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join('');
const rim = 'x="-160" y="-160" width="320" height="320" rx="26"';

function traces(index, light) {
  return repeat(4, quarter => `<g transform="rotate(${quarter * 90})">
    <circle cx="-133" cy="-133" r="5" fill="#030e23" stroke="${light}" stroke-width="1.3"/>
    <circle cx="-133" cy="-133" r="2" fill="${light}"/>
    <path d="M-113 -141H-53L-48 -136H26L31 -141H114" stroke="${light}" opacity=".6" fill="none"/>
    ${repeat(15, n => `<path d="M${-105 + n * 4} -148v4" stroke="${light}" opacity=".75"/>`)}
    ${repeat(3, n => `<circle cx="${100 + n * 7}" cy="-146" r="1.8" fill="${light}"/>`)}
    ${repeat(index === 0 ? 3 : 9, n => {
      const x = -99 + n * 13;
      return `<path d="M${x} -133v${10 + n * 2}l${28 - n * 2} 28v22" fill="none"
        stroke="${light}" opacity="${index === 0 ? '.25' : '.64'}" stroke-width="1"/>
        <circle cx="${x}" cy="-133" r="1.7" fill="${light}" opacity=".85"/>`;
    })}
    <path d="M118 -113L96 -91H67L47 -71" fill="none" stroke="${light}" stroke-width="1" opacity=".5"/>
    <circle cx="118" cy="-113" r="2.3" fill="${light}"/>
  </g>`);
}

function plateFace({ layers, symbol }, i) {
  const { light, shade, base } = layers[i];
  return `<defs>
    <linearGradient id="face${i}" x1="0" y1="1" x2="1" y2="0">
      <stop stop-color="${shade}"/><stop offset=".23" stop-color="${base}"/>
      <stop offset=".48" stop-color="${base}"/><stop offset=".88" stop-color="${shade}"/>
      <stop offset="1" stop-color="${light}"/>
    </linearGradient>
    <linearGradient id="edge${i}">
      <stop stop-color="white"/><stop offset=".21" stop-color="${light}"/><stop offset=".55" stop-color="${shade}"/>
      <stop offset=".85" stop-color="${light}"/><stop offset="1" stop-color="white"/>
    </linearGradient>
    <linearGradient id="glint${i}" x1="0" x2=".6" y1="0" y2="1">
      <stop stop-color="${light}" stop-opacity=".45"/><stop offset=".34" stop-color="${light}" stop-opacity=".02"/>
      <stop offset=".36" stop-color="white" stop-opacity=".11"/><stop offset=".68" stop-color="white" stop-opacity="0"/>
      <stop offset=".9" stop-color="${light}" stop-opacity=".12"/><stop offset="1" stop-color="${light}" stop-opacity=".6"/>
    </linearGradient>
    <pattern id="grid${i}" width="16" height="16" patternUnits="userSpaceOnUse">
      <path d="M0 16V0H16" fill="none" stroke="${light}" opacity=".26" stroke-width=".85"/>
      <circle r="1.1" fill="${light}" opacity=".72"/>
    </pattern>
  </defs>
  <rect ${rim} fill="url(#face${i})"/>
  <rect ${rim} fill="url(#grid${i})"/>
  <rect ${rim} fill="url(#glint${i})"/>
  <rect x="-157.5" y="-157.5" width="315" height="315" rx="24" fill="none" stroke="url(#edge${i})" stroke-width="4"/>
  <rect x="-151" y="-151" width="302" height="302" rx="20" fill="none" stroke="${light}" stroke-width="1.2"/>
  ${traces(i, light)}
  ${i === 0 ? `<g transform="rotate(-45)" fill="none" stroke-width="14" stroke-linecap="round" stroke-linejoin="round">
    <path d="${symbol}" stroke="${base}" stroke-width="28" transform="translate(0 9)" opacity=".7"/>
    <path d="${symbol}" stroke="${shade}" stroke-width="18" transform="translate(0 5)"/>
    <path d="${symbol}" stroke="${light}" stroke-width="18"/>
    <path d="${symbol}" stroke="#f6ffff" stroke-width="12" transform="translate(0 -2)"/>
  </g>` : `<rect x="-65" y="-65" width="130" height="130" rx="14" fill="${base}" stroke="${light}" stroke-width="3"/>`}`;
}

const svgUrl = svg => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

export function textureUrl(architecture, index) {
  return svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="-160 -160 320 320">
    ${plateFace(architecture, index)}
  </svg>`);
}

function staticPlate(architecture, i, active) {
  const p = architecture.layers[i];
  const body = [[27, p.shade], [25, p.light], [22, p.base], [13, p.shade], [10, p.light], [8, p.base], [4, p.light]];
  return `<g opacity="${active < 0 || active === i ? 1 : 0.62}" transform="translate(320 ${156 + 116 * i})">
    ${body.map(([y, color]) => `<rect transform="translate(0 ${y}) scale(1 .46) rotate(45)" ${rim} fill="${color}"/>`).join('')}
    <g transform="scale(1 .46) rotate(45)">${plateFace(architecture, i)}</g>
    <g fill="${p.light}">${repeat(4, k => `<circle cx="${-137 + k * 8}" cy="${54 + k * 3.68}" r="2"/>`)}</g>
  </g>`;
}

export function posterUrl(architecture, active = -1) {
  return svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 560">
    ${[2, 1, 0].map(i => staticPlate(architecture, i, active)).join('')}
  </svg>`);
}

// Acertar también en las caras visibles del SVG cuando no hay WebGL2.
export function posterLayer(x, y) {
  const halfHeight = (Math.SQRT2 * 160 - Math.abs(x * 640 - 320)) * 0.46;
  if (halfHeight < 0) return -1;
  return [0, 1, 2].findIndex(i => {
    const offset = y * 560 - (156 + 116 * i);
    return offset >= -halfHeight && offset <= halfHeight + 27;
  });
}
