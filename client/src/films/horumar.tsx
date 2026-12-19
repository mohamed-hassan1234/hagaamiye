import type { ArtworkProps, FilmModule } from './engine';
import { Campus, Defs, Ground, Icon, K, Line, Palm, Scene, Sun, TitleCard, titleScript, VIEW } from './kit';
import { LOOKS, Student } from './rig';

/** HORUMAR — a beginning → knowledge as a key → skills open doors → climbing step by step → building together. */
const STEP_W = 92;
const STEP_H = 40;
const STAIR_X = 300;

function Stairs() {
  return (
    <g>
      {Array.from({ length: 5 }, (_, i) => (
        <g key={i} data-k="step">
          <rect x={STAIR_X + i * STEP_W} y={560 - (i + 1) * STEP_H} width={1000} height={STEP_H * (i + 1)} fill={i % 2 ? '#CDEBDB' : '#D8F3E5'} />
          <rect x={STAIR_X + i * STEP_W} y={560 - (i + 1) * STEP_H} width={1000} height="4" fill="#9FD9B9" />
        </g>
      ))}
    </g>
  );
}

function Artwork({ name, number, line }: ArtworkProps) {
  return (
    <svg viewBox={VIEW} className="h-full w-full" role="presentation">
      <Defs />
      <Scene k="s1" sky="dawn">
        <g data-k="dawn">
          <Sun cx={760} cy={300} r={60} />
        </g>
        <Ground />
        <Palm x={900} op={0.6} />
        {/* a seed in the ground that sprouts */}
        <ellipse cx="560" cy="562" rx="40" ry="8" fill="#B8DCC6" />
        <g data-k="sprout">
          <path d="M560 560 C560 530 556 510 560 486" stroke={K.green} strokeWidth="6" fill="none" strokeLinecap="round" />
          <path d="M560 512 C540 500 526 502 518 512 C532 520 546 520 560 512 Z" fill={K.fresh} />
          <path d="M560 496 C580 480 596 482 604 492 C590 504 574 504 560 496 Z" fill={K.green} />
        </g>
        <Icon k="spark" g="star" x={560} y={440} s={0.7} />
        <Student id="h1a" look={LOOKS.sagal} />
      </Scene>

      <Scene k="s2">
        <Campus op={0.35} />
        <Ground />
        {/* books stack into a pile; a key appears */}
        {Array.from({ length: 4 }, (_, i) => (
          <g key={i} data-k="book">
            <rect x={600 - i * 4} y={540 - i * 22} width={120 + (i % 2) * 10} height="20" rx="4" fill={[K.green, K.blue, K.gold, '#7B2E3A'][i]} />
            <rect x={606 - i * 4} y={545 - i * 22} width={108 + (i % 2) * 10} height="4" fill="#fff" opacity="0.6" />
          </g>
        ))}
        <g data-k="keyglow">
          <circle cx="664" cy="380" r="60" fill="url(#film-glow)" />
        </g>
        <Icon k="key" g="key" x={664} y={380} s={1.5} />
        <Icon k="book-hand" g="book" x={418} y={460} s={0.8} />
        <Student id="h2a" look={LOOKS.sagal} />
      </Scene>

      <Scene k="s3">
        <Ground />
        {/* a desk with a laptop; gears turn; doors open */}
        <rect x="360" y="470" width="190" height="12" rx="4" fill="#8A6A4A" />
        <rect x="372" y="482" width="10" height="78" fill="#8A6A4A" />
        <rect x="528" y="482" width="10" height="78" fill="#8A6A4A" />
        <Icon k="laptop" g="laptop" x={470} y={452} s={1.2} />
        <Icon k="gear" g="gear" x={420} y={330} s={1.4} />
        <Icon k="gear" g="gear" x={490} y={300} s={0.9} c={K.green} />
        {[640, 760, 880].map((x, i) => (
          <g key={x} data-k="door">
            <rect x={x - 42} y={330} width="84" height="230" rx="8" fill="#fff" stroke={K.green} strokeWidth="3" />
            <rect x={x - 34} y={340} width="68" height="212" rx="6" fill={[K.mint, '#E3F4FA', '#FBF4E6'][i]} />
            <Icon g={(['book', 'globe', 'bulb'] as const)[i]} x={x} y={420} s={0.8} />
          </g>
        ))}
        <Student id="h3a" look={LOOKS.sagal} />
      </Scene>

      <Scene k="s4" sky="dawn">
        <Sun cx={850} cy={150} />
        <Ground />
        <Stairs />
        <g data-k="flag">
          <line x1="900" y1="360" x2="900" y2="260" stroke={K.dark} strokeWidth="4" />
          <path d="M900 262 h52 l-12 14 l12 14 h-52 z" fill={K.green} />
        </g>
        {[0, 1, 2, 3].map((i) => (
          <Icon key={i} k="milestone" g={(['book', 'gear', 'doc', 'star'] as const)[i]} x={STAIR_X + i * STEP_W + 46} y={560 - (i + 1) * STEP_H - 70} s={0.7} />
        ))}
        <Student id="h4a" look={LOOKS.sagal} />
      </Scene>

      <Scene k="s5" sky="dawn">
        <Sun cx={500} cy={200} r={64} />
        <Ground />
        {/* the tree that grew from the first seed */}
        <g data-k="tree">
          <path d="M500 560 C496 480 504 420 500 340" stroke="#8A6A4A" strokeWidth="18" fill="none" strokeLinecap="round" />
          <path d="M500 420 C470 400 450 380 440 350 M500 400 C530 380 550 360 556 330" stroke="#8A6A4A" strokeWidth="9" fill="none" strokeLinecap="round" />
          <circle cx="500" cy="300" r="90" fill={K.green} />
          <circle cx="430" cy="340" r="60" fill={K.fresh} />
          <circle cx="572" cy="336" r="62" fill="#1E8F50" />
        </g>
        <Line k="ground-line" d="M140 600 H860" c={K.green} w={6} op={0.5} />
        <Student id="h5a" look={LOOKS.sagal} />
        <Student id="h5b" look={LOOKS.khalid} />
        <Student id="h5c" look={LOOKS.hodan} />
        <Student id="h5d" look={LOOKS.omar} />
      </Scene>

      <TitleCard k="finale" n={number} name={name} line={line} />
    </svg>
  );
}

/* stairs: each step lifts the walker; the walk is split per step so the feet stay on the treads */
const climb = (startAt: number, per: number) =>
  Array.from({ length: 5 }, (_, i) => [
    { at: startAt + i * per, d: per * 0.55, who: 'h4a', walk: STAIR_X + i * STEP_W + 40 },
    { at: startAt + i * per + per * 0.5, d: per * 0.35, who: 'h4a', pose: { lift: (i + 1) * STEP_H } },
  ]).flat();

const horumar: FilmModule = {
  Artwork,
  cast: {
    s1: { h1a: { x: 380, y: 590, o: 1 } },
    s2: { h2a: { x: 200, y: 590 } },
    s3: { h3a: { x: 150, y: 590 } },
    s4: { h4a: { x: 120, y: 560 } },
    s5: {
      h5a: { x: 300, y: 600 },
      h5b: { x: 390, y: 600 },
      h5c: { x: 610, y: 600, face: -1 },
      h5d: { x: 700, y: 600, face: -1 },
    },
  },
  scripts: {
    s1: [
      { at: 0, d: 0.7, el: 'dawn', to: { y: -120, ease: 'power1.out' } },
      { at: 0.08, d: 0.3, who: 'h1a', walk: 480 },
      { at: 0.42, d: 0.2, who: 'h1a', pose: { lean: 14, head: 22, aRu: -40, aRl: -30 } },
      { at: 0.5, d: 0.35, el: 'sprout', fx: 'grow' },
      { at: 0.8, d: 0.16, el: 'spark', fx: 'pop' },
      { at: 0.82, d: 0.15, who: 'h1a', pose: { lean: 0, head: -10, aRu: -5, aRl: -12 } },
    ],
    s2: [
      { at: 0.02, d: 0.3, el: 'book', fx: 'drop', stagger: 0.06 },
      { at: 0.06, d: 0.35, who: 'h2a', walk: 410 },
      { at: 0.4, d: 0.14, who: 'h2a', pose: 'read' },
      { at: 0.4, d: 0.12, el: 'book-hand', fx: 'pop' },
      { at: 0.55, d: 0.3, el: 'keyglow', fx: 'fade' },
      { at: 0.58, d: 0.2, el: 'key', fx: 'pop' },
      { at: 0.75, d: 0.2, el: 'key', fx: 'pulse' },
      { at: 0.7, d: 0.14, who: 'h2a', pose: 'lookUp' },
    ],
    s3: [
      { at: 0.02, d: 0.3, who: 'h3a', walk: 330 },
      { at: 0.08, d: 0.14, el: 'laptop', fx: 'pop' },
      { at: 0.3, d: 0.14, who: 'h3a', pose: { aRu: -70, aRl: -40, aLu: -60, aLl: -50 } },
      { at: 0.3, d: 0.14, el: 'gear', fx: 'pop', stagger: 0.04 },
      { at: 0.38, d: 0.6, el: 'gear', fx: 'spin' },
      { at: 0.5, d: 0.14, el: 'door', fx: 'rise', stagger: 0.08 },
      { at: 0.8, d: 0.14, who: 'h3a', pose: { aRu: -5, aRl: -12, aLu: 7, aLl: -10, face: 1, head: -6 } },
    ],
    s4: [
      { at: 0, d: 0.1, el: 'step', fx: 'fade' },
      { at: 0.02, d: 0.14, el: 'milestone', fx: 'pop', stagger: 0.03 },
      { at: 0.05, d: 0.12, who: 'h4a', walk: STAIR_X - 20 },
      ...climb(0.17, 0.13),
      { at: 0.86, d: 0.1, el: 'flag', fx: 'rise' },
      { at: 0.88, d: 0.1, who: 'h4a', pose: 'raise' },
    ],
    s5: [
      { at: 0, d: 0.5, el: 'tree', fx: 'grow' },
      { at: 0.2, d: 0.3, el: 'ground-line', fx: 'draw' },
      { at: 0.45, d: 0.18, who: 'h5a', pose: 'raise' },
      { at: 0.5, d: 0.18, who: 'h5b', pose: 'raise' },
      { at: 0.5, d: 0.18, who: 'h5c', pose: 'raise' },
      { at: 0.55, d: 0.18, who: 'h5d', pose: 'raise' },
    ],
    finale: titleScript,
  },
};
export default horumar;
