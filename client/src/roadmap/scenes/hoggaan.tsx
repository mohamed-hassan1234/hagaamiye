import type { SceneModule } from '../sceneRunner';
import { swing, rotAround } from '../sceneRunner';
import { Bubble, CompassArt, Figure, Floor, Frame, G, Icon, K, Line, LOOKS, MiniZ, Sheet, Student } from '../sceneKit';

/** HOGGAAN — The Guiding Z: a compass forms → it searches → a representative listens → a plan → a guiding star. */
const GOLD = '#D7B66B';

const S1 = () => (
  <Frame>
    <Floor tone="#E9F0DF" />
    <CompassArt cx={560} cy={310} r={150} />
    {[0, 1, 2].map((i) => (
      <path key={i} data-k="chev" d={`M${230 + i * 34} 330 l22 -22 l-22 -22`} fill="none" stroke={GOLD} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
    ))}
    <Student id="a" look={LOOKS.sagal} />
  </Frame>
);

const S2 = () => (
  <Frame>
    <Floor tone="#E9F0DF" />
    <CompassArt cx={500} cy={300} r={120} />
    {[
      [220, 170, 'wave'], [350, 90, 'book'], [650, 90, 'bulb'], [780, 170, 'globe'], [180, 330, 'doc'], [820, 330, 'gear'],
    ].map(([x, y, g], i) => (
      <Bubble key={i} k="idea" x={x as number} y={y as number} w={96} h={66} tail="dots">
        <Icon g={g as 'wave'} x={0} y={0} s={0.8} />
      </Bubble>
    ))}
    <Line k="tangle" d="M250 190 C330 260 420 230 460 300 M750 190 C680 260 590 230 540 300 M230 330 C330 330 380 320 430 310" c={K.green} w={3} dash op={0.6} />
    <Student id="a" look={LOOKS.amina} />
    <Student id="b" look={LOOKS.omar} />
  </Frame>
);

const S3 = () => (
  <Frame>
    <circle cx="500" cy="300" r="320" fill="url(#film-green-glow)" />
    <Floor tone="#E9F0DF" />
    <g data-k="board">
      <rect x="640" y="190" width="290" height="250" rx="16" fill="#fff" stroke={K.deep} strokeWidth="5" />
      <path d="M670 230 h120 M670 276 h200 M670 322 h160 M670 368 h200" stroke="#CFEBDD" strokeWidth="9" strokeLinecap="round" />
      <text x="660" y="216" fontFamily="var(--font-display, sans-serif)" fontWeight="800" fontSize="18" fill={K.deep} opacity="0.0">.</text>
    </g>
    <g transform="translate(140 400) scale(0.6)"><CompassArt cx={0} cy={0} r={110} /></g>
    {[
      ['i1', 270, 'bulb'], ['i2', 350, 'doc'], ['i3', 430, 'book'],
    ].map(([k, x, g]) => (
      <g key={k as string} data-k={k as string}><Icon g={g as 'bulb'} x={x as number} y={280} s={1.2} /></g>
    ))}
    <Student id="rep" look={LOOKS.amina} />
    <Student id="s1" look={LOOKS.yusuf} />
    <Student id="s2" look={LOOKS.sagal} />
    <Student id="s3" look={LOOKS.khalid} />
  </Frame>
);

const S4 = () => (
  <Frame>
    <Floor tone="#E9F0DF" />
    <g data-k="plan">
      <rect x="260" y="110" width="480" height="340" rx="18" fill="#fff" stroke={K.deep} strokeWidth="6" />
      <rect x="260" y="110" width="480" height="52" rx="18" fill={K.deep} />
      <rect x="260" y="140" width="480" height="22" fill={K.deep} />
      <circle cx="294" cy="136" r="8" fill={GOLD} />
    </g>
    {[0, 1, 2, 3].map((r) => (
      <g key={r}>
        <rect x="292" y={190 + r * 62} width="30" height="30" rx="8" fill="#fff" stroke={K.deep} strokeWidth="3" />
        <path data-k="row" d={`M346 ${205 + r * 62} h${230 - r * 24}`} stroke={r % 2 ? K.green : GOLD} strokeWidth="14" strokeLinecap="round" pathLength={100} strokeDasharray="100 100" />
        <path data-k="chk" d={`M298 ${205 + r * 62} l8 9 l14 -16`} fill="none" stroke={K.deep} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" pathLength={100} strokeDasharray="100 100" />
      </g>
    ))}
    <g data-k="flyL"><Sheet x={140} y={400} w={60} h={78} c={K.deep} rot={-8} /></g>
    <g data-k="flyR"><Sheet x={860} y={400} w={60} h={78} c={GOLD} rot={8} /></g>
    <Student id="a" look={LOOKS.hodan} />
    <Student id="b" look={LOOKS.abdi} />
    <Student id="c" look={LOOKS.amina} />
  </Frame>
);

const S5 = () => (
  <Frame>
    <circle cx="500" cy="270" r="330" fill="url(#film-glow)" opacity="0.8" />
    <Floor tone="#E9F0DF" />
    <g data-k="cmp" opacity="1"><CompassArt cx={500} cy={280} r={140} /></g>
    <g data-k="starg" transform="translate(500 280)">
      <g>
        <path d="M0 -170 L38 -52 L162 -52 L62 22 L98 140 L0 70 L-98 140 L-62 22 L-162 -52 L-38 -52 Z" fill={GOLD} stroke="#fff" strokeWidth="6" strokeLinejoin="round" />
        <circle r="26" fill="#fff" />
      </g>
    </g>
    <MiniZ x={650} y={110} w={200} h={150} k="zdraw" c={K.deep} sw={9} />
    <path data-k="gl" d="M650 110 H850 L664 260 H850" fill="none" stroke="#FFF6D8" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" pathLength={100} strokeDasharray="14 100" strokeDashoffset="14" />
    <Student id="a" look={LOOKS.amina} />
    <Student id="b" look={LOOKS.hodan} />
    <Student id="c" look={LOOKS.yusuf} />
    <Figure k="fg" x={150} y={540} s={1} c={K.green} scarf />
  </Frame>
);

const mod: SceneModule = {
  scenes: [
    {
      Art: S1,
      dur: 6,
      cast: { a: { x: 250, y: 585, s: 1.15 } },
      script: [
        { at: 0, d: 0.35, el: 'cp-ring', fx: 'draw' },
        { at: 0.18, d: 0.25, el: 'cp-tick', fx: 'fade', stagger: 0.012 },
        { at: 0.34, d: 0.2, el: 'cp-card', fx: 'pop', stagger: 0.08 },
        { at: 0.3, d: 0.2, who: 'a', pose: 'point' },
        { at: 0.5, d: 0.2, el: 'chev', fx: 'fade', stagger: 0.12 },
      ],
      extra: (tl, q, D) => {
        swing(tl, [-70, 40, -18, 8, 0], D * 0.45, D * 0.45, rotAround(q('cp-needle')[0], 560, 310));
      },
    },
    {
      Art: S2,
      dur: 6.4,
      cast: { a: { x: 120, y: 585, s: 1.1 }, b: { x: 880, y: 585, s: 1.1, face: -1 } },
      script: [
        { at: 0, d: 0.3, el: 'cp-ring', fx: 'draw' },
        { at: 0.1, d: 0.15, el: 'idea', fx: 'pop', stagger: 0.1 },
        { at: 0.5, d: 0.3, el: 'tangle', fx: 'fade' },
        { at: 0.2, d: 0.2, who: 'a', pose: 'think' },
        { at: 0.3, d: 0.2, who: 'b', pose: 'lookUp' },
        { at: 0.74, d: 0.2, who: 'a', gesture: 'nod', times: 2 },
      ],
      extra: (tl, q, D) => {
        swing(tl, [0, 80, -70, 120, -110, 60, -30], D * 0.18, D * 0.76, rotAround(q('cp-needle')[0], 500, 300), 'sine.inOut');
      },
    },
    {
      Art: S3,
      dur: 7.2,
      cast: { rep: { x: 500, y: 580, s: 1.2 }, s1: { x: 270, y: 580, s: 1.05, face: 1 }, s2: { x: 360, y: 590, s: 1.05, face: 1 }, s3: { x: 760, y: 590, s: 1.05, face: -1 } },
      script: [
        { at: 0, d: 0.2, el: 'board', fx: 'rise' },
        { at: 0.06, d: 0.2, who: 'rep', pose: 'listen' },
        { at: 0.14, d: 0.25, who: 's1', gesture: 'talk', times: 2 },
        { at: 0.22, d: 0.14, el: 'i1', fx: 'pop' },
        { at: 0.3, d: 0.25, who: 's2', gesture: 'talk', times: 2 },
        { at: 0.38, d: 0.14, el: 'i2', fx: 'pop' },
        { at: 0.46, d: 0.25, who: 's3', gesture: 'talk', times: 2 },
        { at: 0.54, d: 0.14, el: 'i3', fx: 'pop' },
        { at: 0.62, d: 0.2, who: 'rep', pose: 'point' },
        { at: 0.62, d: 0.3, el: 'i1', to: { x: 430, y: -50, opacity: 0, scale: 0.7 } },
        { at: 0.66, d: 0.3, el: 'i2', to: { x: 350, y: -60, opacity: 0, scale: 0.7 } },
        { at: 0.7, d: 0.3, el: 'i3', to: { x: 270, y: -60, opacity: 0, scale: 0.7 } },
      ],
      extra: (tl, q, D) => {
        // the ideas travel to the board; the small compass beside it settles into a direction
        swing(tl, [70, -50, 25, -8, 0], D * 0.5, D * 0.42, rotAround(q('cp-needle')[0], 0, 0));
      },
    },
    {
      Art: S4,
      dur: 6.8,
      cast: { a: { x: 130, y: 585, s: 1.05 }, b: { x: 870, y: 585, s: 1.05, face: -1 }, c: { x: 200, y: 600, s: 1.15 } },
      script: [
        { at: 0, d: 0.25, el: 'plan', fx: 'rise' },
        { at: 0.14, d: 0.12, who: 'a', pose: 'carry' },
        { at: 0.14, d: 0.12, who: 'b', pose: 'carry' },
        { at: 0.2, d: 0.3, el: 'row', fx: 'draw', stagger: 0.12 },
        { at: 0.1, d: 0.12, el: 'flyL', fx: 'fade' },
        { at: 0.1, d: 0.12, el: 'flyR', fx: 'fade' },
        { at: 0.3, d: 0.3, el: 'flyL', to: { x: 360, y: -120, opacity: 0, scale: 0.6 } },
        { at: 0.32, d: 0.3, el: 'flyR', to: { x: -360, y: -120, opacity: 0, scale: 0.6 } },
        { at: 0.56, d: 0.25, el: 'chk', fx: 'draw', stagger: 0.12 },
        { at: 0.5, d: 0.15, who: 'c', pose: 'point' },
        { at: 0.82, d: 0.14, who: 'a', gesture: 'nod', times: 2 },
      ],
    },
    {
      Art: S5,
      dur: 7,
      cast: { a: { x: 330, y: 590, s: 1.1 }, b: { x: 440, y: 600, s: 1.1 }, c: { x: 620, y: 590, s: 1.1, face: -1 } },
      script: [
        { at: 0, d: 0.15, el: 'cp-ring', fx: 'fade' },
        { at: 0.18, d: 0.2, el: 'cmp', fx: 'out' },
        { at: 0.28, d: 0.28, el: 'starg', fx: 'pop', ease: 'power3.out' },
        { at: 0.42, d: 0.3, el: 'zdraw', fx: 'draw' },
        { at: 0.56, d: 0.16, who: 'a', pose: 'raise' },
        { at: 0.6, d: 0.16, who: 'c', pose: 'raise' },
        { at: 0.64, d: 0.16, who: 'b', pose: 'raiseBoth' },
        { at: 0.5, d: 0.2, el: 'fg', fx: 'pop' },
      ],
      extra: (tl, q, D) => {
        tl.fromTo(q('starg')[0], { rotation: -40 }, { rotation: 0, duration: D * 0.3, ease: 'power3.out' }, D * 0.28);
        tl.fromTo(q('gl')[0], { strokeDashoffset: 14, opacity: 1 }, { strokeDashoffset: -100, duration: D * 0.3, ease: 'power2.inOut' }, D * 0.72);
      },
    },
  ],
};
export default mod;
