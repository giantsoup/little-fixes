const leads = [
  {
    name: "positive",
    color: "orange",
    paint: "#ff7143",
    edge: "#a33420",
    shine: "#ffb584",
    sign: "M-10 0H10M0-10V10",
  },
  {
    name: "negative",
    color: "blue",
    paint: "#4dbaff",
    edge: "#145581",
    shine: "#adebff",
    sign: "M-10 0H10",
  },
] as const;

function wire(path: string, paint: string, edge: string, shine: string) {
  return `<g fill="none" stroke-linecap="round">
    <path d="${path}" transform="translate(0 5)" stroke="#0c2928" stroke-opacity=".42" stroke-width="21"/>
    <path d="${path}" stroke="${edge}" stroke-width="20"/>
    <path d="${path}" stroke="${paint}" stroke-width="15"/>
    <path d="${path}" transform="translate(0 -4)" stroke="${shine}" stroke-width="3"/>
  </g>`;
}

export function lamp(
  positive: boolean,
  negative: boolean,
  shorted: boolean,
  reduced: boolean,
): string {
  const on = positive && negative && !shorted;
  const status = shorted
    ? "Protection tripped. Bulb off."
    : on
      ? "Bulb on. Current flows from plus through the bulb to minus."
      : "Open circuit. Bulb off.";
  const sides = leads.map((lead, i) => {
    const attached = i === 0 ? positive : negative;
    const x = attached ? 236 : 144;
    const path = `M236 419 H165 C43 419 45 232 136 232 H${x}`;
    return {
      ...lead,
      x,
      path,
      attached,
      transform: i === 0 ? "" : "translate(700 0) scale(-1 1)",
    };
  });
  return `<div class="lf-lamp" role="group" aria-label="Battery and bulb. ${status}">
  <style>
    .lf-lamp { width:100%; height:100%; aspect-ratio:700/520; container-type:size; display:grid; place-items:center; pointer-events:none }
    .lf-lamp .lf-picture { position:relative; width:min(100cqw,134.61538cqh); aspect-ratio:700/520 }
    .lf-lamp .lf-picture > svg { display:block; width:100%; height:100%; overflow:visible; pointer-events:none }
    .lf-lamp button[data-act] { position:absolute; top:44.61538%; transform:translate(-50%,-50%); background:transparent; padding:0; width:10.6%; min-width:44px; min-height:44px; aspect-ratio:1; border-radius:50%; pointer-events:auto }
    .lf-lamp button[data-act]:focus-visible { outline:4px solid #fff9df; outline-offset:1px }
    @media (hover:hover) { .lf-lamp button[data-act]:hover { box-shadow:inset 0 0 0 3px #fff9df } }
    ${
      on && !reduced
        ? `@media (prefers-reduced-motion:no-preference) {
      @keyframes lf-current { to { stroke-dashoffset:-38 } }
      .lf-lamp .lf-flow { animation:lf-current 1.35s linear infinite }
      .lf-lamp .lf-return { animation-direction:reverse }
    }`
        : ""
    }
  </style>
  <div class="lf-picture">
  <svg viewBox="0 0 700 520" aria-hidden="true" fill="none" stroke-linejoin="round" stroke-linecap="round">
    <defs>
      <radialGradient id="lf-halo"><stop stop-color="#fffca8"/><stop offset=".43" stop-color="#ffb029" stop-opacity=".58"/><stop offset="1" stop-color="#ffb029" stop-opacity="0"/></radialGradient>
      <radialGradient id="lf-glass" cx=".46" cy=".43" r=".6">
        ${on ? '<stop stop-color="#fffef2"/><stop offset=".53" stop-color="#fff6a6"/><stop offset="1" stop-color="#ffab32"/>' : '<stop stop-color="#d3ede4" stop-opacity=".23"/><stop offset=".82" stop-color="#cef5e5" stop-opacity=".45"/><stop offset="1" stop-color="#e0f8e9" stop-opacity=".8"/>'}
      </radialGradient>
      <linearGradient id="lf-steel"><stop stop-color="#586e6b"/><stop offset=".27" stop-color="#fffde0"/><stop offset=".74" stop-color="#a9b6a6"/><stop offset="1" stop-color="#4a6462"/></linearGradient>
      <linearGradient id="lf-case" x2="0" y2="1"><stop stop-color="#526965"/><stop offset="1" stop-color="#243b3b"/></linearGradient>
      <filter id="lf-shadow" x="-30%" y="-40%" width="160%" height="200%"><feDropShadow dx="0" dy="9" stdDeviation="7" flood-color="#081f1e" flood-opacity=".52"/></filter>
    </defs>
    ${
      on
        ? `<circle cx="350" cy="107" r="175" fill="url(#lf-halo)"/>
      <g stroke="#ffe99c" stroke-width="6">${[-90, -60, -30, 0, 30, 60, 90].map((a) => `<path transform="rotate(${a} 350 107)" d="M350 24V9"/>`).join("")}</g>`
        : ""
    }
    <g filter="url(#lf-shadow)">
      <rect x="194" y="196" width="312" height="83" rx="24" fill="#8a8d76" stroke="#173936" stroke-width="4"/>
      <rect x="194" y="189" width="312" height="78" rx="24" fill="#fff6db" stroke="#e2d8b9" stroke-width="3"/>
      <rect x="177" y="362" width="346" height="124" rx="26" fill="#152c2e" stroke="#112c2d" stroke-width="5"/>
      <rect x="177" y="351" width="346" height="121" rx="26" fill="url(#lf-case)" stroke="#172f30" stroke-width="4"/>
      <path d="M191 371Q195 361 209 361H491Q505 361 509 371" stroke="#798983" stroke-width="3"/>
    </g>
    <g class="lf-cap" fill="#fff6db" text-anchor="middle" font-size="22" font-weight="780">
      <text x="350" y="254" fill="#243c3a">Bulb</text>
      <text x="350" y="448">Battery</text>
    </g>
    <g transform="translate(318 381)">
      <rect width="59" height="30" rx="5" stroke="#fff6db" stroke-width="3"/>
      <path d="M62 9h4v12h-4" fill="#fff6db"/>
      <path d="M8 7h12v16H8zM24 7h12v16H24zM40 7h11v16H40z" fill="${shorted ? "#ff8051" : "#b9f3d9"}"/>
    </g>
    <path d="M317 177C317 154 286 149 286 105A64 64 0 1 1 414 105C414 149 383 154 383 177Z" fill="url(#lf-glass)" stroke="${on ? "#ffefad" : "#c5e5d8"}" stroke-width="4"/>
    <path d="M301 97Q306 69 330 61M300 112l2 7" stroke="#fffdec" stroke-opacity=".84" stroke-width="8"/>
    <path d="M339 178L328 111M361 178L372 111" stroke="#44534a" stroke-width="4"/>
    <path d="M328 111l5-9 6 14 6-14 6 14 6-14 6 14 5-14 4 9" stroke="${on ? "#ec6d19" : "#223733"}" stroke-width="4"/>
    <rect x="315" y="173" width="70" height="44" rx="10" fill="url(#lf-steel)" stroke="#354944" stroke-width="3"/>
    <path d="M316 186l68-5M316 198l68-5" stroke="#465953" stroke-width="5"/>
    <rect x="292" y="204" width="116" height="24" rx="10" fill="#223b39"/>
    <rect x="294" y="201" width="112" height="20" rx="9" fill="url(#lf-case)" stroke="#213a39" stroke-width="3"/>
    <path d="M307 206H393" stroke="#81928a" stroke-width="3"/>
    ${
      shorted
        ? `${wire("M236 419V371Q236 331 276 331H424Q464 331 464 371V419", "#ffc044", "#903f1c", "#ffeb98")}
      <rect x="239" y="285" width="222" height="35" rx="12" fill="#ffaf78"/>
      <text x="350" y="309" text-anchor="middle" fill="#41251d" font-size="19" font-weight="800">Protection tripped</text>`
        : ""
    }
    ${sides
      .map(
        ({ x, path, paint, edge, shine, sign, transform, attached }, i) => `
      <g transform="${transform}">
        <circle cx="236" cy="232" r="29" fill="#b5b39a"/>
        <circle cx="236" cy="232" r="24" fill="#e8bc64" stroke="#79562c" stroke-width="3"/>
        <circle cx="236" cy="232" r="14" fill="#142a29" stroke="#ffe4a0" stroke-width="3"/>
        ${wire(path, paint, edge, shine)}
        ${
          on
            ? `<path d="${path}" class="lf-flow ${i ? "lf-return" : ""}" stroke="#fff9e1" stroke-width="4" stroke-dasharray="1 37"/>
          <g transform="translate(71 325) rotate(${i ? 180 : 0})">
            <path d="M-12 6L0-7 12 6" stroke="${edge}" stroke-width="11"/>
            <path d="M-12 6L0-7 12 6" stroke="#fff9e1" stroke-width="6"/>
          </g>`
            : ""
        }
        <g transform="translate(236 419)">
          <circle r="34" fill="#142c2d"/>
          <circle r="28" fill="${edge}" stroke="${paint}" stroke-width="4"/>
          <circle r="22" fill="#213538"/>
          <path d="${sign}" stroke="#fff9e9" stroke-width="6"/>
        </g>
        <g transform="translate(${x} 232)">
          ${attached ? "" : '<rect x="20" y="-8" width="25" height="16" rx="5" fill="#ffdb8b" stroke="#735330" stroke-width="3"/>'}
          <rect x="-42" y="-13" width="30" height="26" rx="6" fill="${edge}"/>
          <path d="M-36-8V8M-30-8V8" stroke="${paint}" stroke-width="3"/>
          <circle cy="4" r="28" fill="${edge}"/>
          <circle r="27" fill="${paint}" stroke="#fff8df" stroke-width="4"/>
          <circle r="19" fill="${edge}"/>
          <path d="M-17-13Q-9-23 4-21" stroke="${shine}" stroke-width="3"/>
          <path d="${sign}" stroke="#fff9e9" stroke-width="5"/>
        </g>
      </g>`,
      )
      .join("")}
  </svg>
  ${sides.map(({ name, color, attached, x }, i) => `<button type="button" data-act="lead:${name}" style="left:${(i ? 700 - x : x) / 7}%" aria-label="Connect ${color} ${name} wire to bulb" aria-pressed="${attached}"></button>`).join("")}
  </div></div>`;
}
