import type { ArtworkProps, FilmModule } from './engine';
import { Campus, Defs, Ground, Icon, K, Line, Scene, Sun, TitleCard, titleScript, VIEW } from './kit';
import { LOOKS, Student } from './rig';

/**
 * CADAALAD — every student has rights → opportunity reaches everyone → every voice is heard →
 * fairness builds trust → equal rights. Positive framing only: no conflict or misconduct is shown.
 */
const ROW = [170, 300, 430, 570, 700, 830];

function Scale({ k }: { k?: string }) {
  return (
    <g data-k={k}>
      <rect x="494" y="250" width="12" height="230" fill={K.dark} />
      <path d="M450 480 h100 l-10 -16 h-80 z" fill={K.dark} />
      <circle cx="500" cy="246" r="10" fill={K.gold} />
      <g data-k="beam">
        <rect x="360" y="242" width="280" height="9" rx="4.5" fill={K.dark} />
        <g data-k="pan-l">
          <line x1="372" y1="248" x2="350" y2="320" stroke={K.dark} strokeWidth="2" />
          <line x1="372" y1="248" x2="394" y2="320" stroke={K.dark} strokeWidth="2" />
          <path d="M336 320 h72 a36 14 0 0 1 -72 0 z" fill={K.gold} />
          <Icon g="book" x={372} y={306} s={0.5} />
        </g>
        <g data-k="pan-r">
          <line x1="628" y1="248" x2="606" y2="320" stroke={K.dark} strokeWidth="2" />
          <line x1="628" y1="248" x2="650" y2="320" stroke={K.dark} strokeWidth="2" />
          <path d="M592 320 h72 a36 14 0 0 1 -72 0 z" fill={K.gold} />
          <Icon g="heart" x={628} y={306} s={0.5} c={K.green} />
        </g>
      </g>
    </g>
  );
}

function Artwork({ name, number, line }: ArtworkProps) {
  return (
    <svg viewBox={VIEW} className="h-full w-full" role="presentation">
      <Defs />
      <Scene k="s1">
        <Campus op={0.35} />
        <Ground />
        {ROW.map((x, i) => (
          <Icon key={x} k="right" g={i % 2 ? 'doc' : 'shield'} x={x} y={360} s={0.9} />
        ))}
        {ROW.map((x, i) => (
          <Student key={x} id={`c1${i}`} look={Object.values(LOOKS)[i]} />
        ))}
      </Scene>

      <Scene k="s2" sky="dawn">
        <Sun cx={500} cy={150} r={56} k="source" />
        <Ground />
        {ROW.map((x, i) => (
          <Line key={x} k="ray" d={`M500 200 L${x} 400`} c={K.gold} w={5} op={0.75} />
        ))}
        {ROW.map((x) => (
          <circle key={x} data-k="lit" cx={x} cy={420} r="20" fill="url(#film-glow)" />
        ))}
        {/* a new path is laid so the student further away is reached too */}
        <Line k="newpath" d="M920 610 C870 605 860 600 830 600" c={K.gold} w={10} op={0.9} />
        {ROW.map((x, i) => (
          <Student key={x} id={`c2${i}`} look={Object.values(LOOKS)[i]} />
        ))}
      </Scene>

      <Scene k="s3">
        <Ground />
        {ROW.map((x) => (
          <g key={x} data-k="ring">
            <circle cx={x} cy={300} r="30" fill="none" stroke={K.green} strokeWidth="3" />
            <circle cx={x} cy={300} r="44" fill="none" stroke={K.green} strokeWidth="2" opacity="0.5" />
          </g>
        ))}
        {ROW.map((x, i) => (
          <Student key={x} id={`c3${i}`} look={Object.values(LOOKS)[(i + 2) % 8]} />
        ))}
      </Scene>

      <Scene k="s4">
        <Campus op={0.25} />
        <Ground />
        <Scale />
        <Line k="trust" d="M180 600 C330 560 670 560 820 600" c={K.green} w={4} dash op={0.7} />
        <Icon k="trust-heart" g="heart" x={500} y={540} s={0.8} c={K.green} />
        <Student id="c4a" look={LOOKS.ifrah} />
        <Student id="c4b" look={LOOKS.omar} />
        <Student id="c4c" look={LOOKS.hodan} />
        <Student id="c4d" look={LOOKS.yusuf} />
      </Scene>

      <Scene k="s5" sky="dawn">
        <Ground />
        {/* one shared, level platform */}
        <rect data-k="platform" x="110" y="596" width="780" height="18" rx="9" fill={K.green} />
        <Icon k="equal" g="equal" x={500} y={240} s={3} />
        {ROW.map((x, i) => (
          <Student key={x} id={`c5${i}`} look={Object.values(LOOKS)[(i + 1) % 8]} />
        ))}
      </Scene>

      <TitleCard k="finale" n={number} name={name} line={line} />
    </svg>
  );
}

const row = (p: string, y: number, extra: (i: number) => object = () => ({})) => Object.fromEntries(ROW.map((x, i) => [`${p}${i}`, { x, y, face: i < 3 ? 1 : -1, ...extra(i) }]));

const cadaalad: FilmModule = {
  Artwork,
  cast: {
    s1: row('c1', 590),
    s2: row('c2', 590, (i) => (i === 5 ? { x: 1080, face: -1 } : {})),
    s3: row('c3', 590),
    s4: {
      c4a: { x: 170, y: 600 },
      c4b: { x: 290, y: 600 },
      c4c: { x: 710, y: 600, face: -1 },
      c4d: { x: 830, y: 600, face: -1 },
    },
    s5: row('c5', 596, () => ({ face: 1 })),
  },
  scripts: {
    s1: [
      { at: 0.08, d: 0.14, el: 'right', fx: 'pop', stagger: 0.08 },
      ...ROW.map((_, i) => ({ at: 0.1 + i * 0.08, d: 0.14, who: `c1${i}`, pose: 'lookUp' as const })),
      { at: 0.82, d: 0.15, el: 'right', fx: 'pulse' },
    ],
    s2: [
      { at: 0, d: 0.2, el: 'source', fx: 'pop' },
      { at: 0.02, d: 0.42, who: 'c25', walk: 900 },
      { at: 0.2, d: 0.3, el: 'ray', fx: 'draw', stagger: 0.04 },
      { at: 0.4, d: 0.2, el: 'newpath', fx: 'draw' },
      { at: 0.5, d: 0.26, who: 'c25', walk: 830 },
      { at: 0.6, d: 0.2, el: 'lit', fx: 'fade', stagger: 0.03 },
      ...ROW.map((_, i) => ({ at: 0.66 + i * 0.03, d: 0.12, who: `c2${i}`, pose: 'lookUp' as const })),
    ],
    s3: [
      ...ROW.map((_, i) => ({ at: 0.06 + i * 0.12, d: 0.1, who: `c3${i}`, pose: 'raise' as const })),
      { at: 0.08, d: 0.12, el: 'ring', fx: 'pop', stagger: 0.12 },
      ...ROW.map((_, i) => ({ at: 0.18 + i * 0.12, d: 0.08, who: `c3${i}`, pose: 'rest' as const })),
      { at: 0.86, d: 0.12, el: 'ring', fx: 'pulse' },
    ],
    s4: [
      // the scale starts uneven and settles level; the pans counter-rotate so they always hang straight
      { at: 0, el: 'beam', to: { rotation: -9, svgOrigin: '500 246', duration: 0 } },
      { at: 0, el: 'pan-l', to: { rotation: 9, svgOrigin: '372 248', duration: 0 } },
      { at: 0, el: 'pan-r', to: { rotation: 9, svgOrigin: '628 248', duration: 0 } },
      { at: 0.1, d: 0.4, el: 'beam', to: { rotation: 0, svgOrigin: '500 246', ease: 'elastic.out(1, 0.5)' } },
      { at: 0.1, d: 0.4, el: 'pan-l', to: { rotation: 0, svgOrigin: '372 248', ease: 'elastic.out(1, 0.5)' } },
      { at: 0.1, d: 0.4, el: 'pan-r', to: { rotation: 0, svgOrigin: '628 248', ease: 'elastic.out(1, 0.5)' } },
      { at: 0.3, d: 0.3, who: 'c4b', walk: 420 },
      { at: 0.3, d: 0.3, who: 'c4c', walk: 580 },
      { at: 0.62, d: 0.12, who: 'c4b', pose: 'hand' },
      { at: 0.62, d: 0.12, who: 'c4c', pose: 'hand' },
      { at: 0.6, d: 0.3, el: 'trust', fx: 'draw' },
      { at: 0.75, d: 0.14, el: 'trust-heart', fx: 'pop' },
      { at: 0.8, d: 0.16, who: 'c4a', gesture: 'nod', times: 1 },
      { at: 0.8, d: 0.16, who: 'c4d', gesture: 'nod', times: 1 },
    ],
    s5: [
      { at: 0, d: 0.3, el: 'platform', fx: 'growX' },
      { at: 0.3, d: 0.2, el: 'equal', fx: 'pop' },
      ...ROW.map((_, i) => ({ at: 0.45 + i * 0.03, d: 0.16, who: `c5${i}`, pose: 'raise' as const })),
    ],
    finale: titleScript,
  },
};
export default cadaalad;
