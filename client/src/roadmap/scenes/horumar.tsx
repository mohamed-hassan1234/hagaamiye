import type { SceneModule } from '../sceneRunner';
import { Book, Floor, Frame, G, Icon, K, Line, LOOKS, MiniZ, Sheet, Student, Sun, Table } from '../sceneKit';

/** HORUMAR — The Growing Z: knowledge opens → materials scattered → organised ascent → practical skills → achievement. */
const BLUE = '#1E6FB8';

const S1 = () => (
  <Frame>
    <circle cx="500" cy="330" r="290" fill="url(#film-green-glow)" />
    <Floor tone="#D6E8F6" />
    <g data-k="rays" opacity="0.55">
      {Array.from({ length: 7 }, (_, i) => (
        <path key={i} d="M500 400 L486 120 L514 120 Z" fill="#CFE9F6" transform={`rotate(${-60 + i * 20} 500 400)`} />
      ))}
    </g>
    <g data-k="stand"><path d="M470 520 L500 470 L530 520 Z M440 560 H560" stroke="#A88A4E" strokeWidth="14" strokeLinecap="round" fill="#C9A96A" /></g>
    <Book k="bk" x={500} y={400} s={1.7} tone={BLUE} />
    <Icon k="sym" g="bulb" x={420} y={210} s={1.5} />
    <Icon k="sym" g="globe" x={580} y={190} s={1.5} c={BLUE} />
    <Icon k="sym" g="gear" x={500} y={130} s={1.2} c={K.green} />
    <Icon k="sym" g="star" x={350} y={300} s={1} />
    <Icon k="sym" g="doc" x={655} y={290} s={1} c={BLUE} />
    <Student id="a" look={LOOKS.hodan} />
  </Frame>
);

const S2 = () => (
  <Frame>
    <Floor tone="#D6E8F6" />
    <g data-k="loose"><Sheet x={260} y={430} rot={-18} c={BLUE} /></g>
    <g data-k="loose"><Sheet x={420} y={500} rot={12} c={K.ink} w={60} h={78} /></g>
    <g data-k="loose"><Sheet x={720} y={470} rot={24} c={BLUE} /></g>
    <g data-k="loose"><g transform="translate(600 505) rotate(-24)"><path d="M-70 -20 Q-35 -34 0 -20 V30 Q-35 16 -70 30 Z M70 -20 Q35 -34 0 -20 V30 Q35 16 70 30 Z" fill={K.ink} opacity="0.9" /></g></g>
    <g data-k="loose"><g transform="translate(320 520) rotate(8)"><rect x="-60" y="-14" width="120" height="30" rx="5" fill="#C9A96A" /><rect x="-52" y="-8" width="104" height="8" fill="#fff" opacity="0.5" /></g></g>
    <g data-k="lap"><g transform="translate(790 330)">
      <g><rect x="-58" y="-40" width="116" height="76" rx="8" fill={K.dark} /><rect x="-50" y="-32" width="100" height="60" rx="4" fill="#CFE9F6" /><path d="M-76 42 H76 l-10 12 H-66 Z" fill={K.dark} /></g>
      <g data-k="nowifi"><path d="M-22 6 q22 -22 44 0 M-12 14 q12 -12 24 0" stroke="#7B2E3A" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M-26 -14 L26 24" stroke="#7B2E3A" strokeWidth="6" strokeLinecap="round" /></g>
    </g></g>
    <Icon k="q" g="book" x={330} y={190} s={1.3} c={BLUE} />
    <g data-k="q"><circle cx="420" cy="230" r="34" fill="#fff" stroke={BLUE} strokeWidth="3" /><text x="420" y="244" textAnchor="middle" fontFamily="var(--font-display, sans-serif)" fontWeight="800" fontSize="40" fill={BLUE}>?</text></g>
    <Student id="a" look={LOOKS.ifrah} />
  </Frame>
);

const S3 = () => (
  <Frame>
    <circle cx="560" cy="300" r="320" fill="url(#film-green-glow)" />
    <Floor tone="#D6E8F6" />
    {/* ascending steps: the Z's diagonal as a rising sequence */}
    {[0, 1, 2, 3, 4].map((i) => (
      <g key={i} data-k="step">
        <rect x={380 + i * 100} y={500 - i * 62} width="96" height={62 + i * 62 + 60} rx="10" fill={i % 2 ? '#CFE9F6' : K.light} stroke={i % 2 ? BLUE : K.green} strokeWidth="3" />
      </g>
    ))}
    <g data-k="res"><g transform="translate(428 462)"><path d="M-30 0 h60 v16 h-60 Z" fill={BLUE} /><path d="M-26 -16 h52 v16 h-52 Z" fill={K.green} /><path d="M-22 -30 h44 v14 h-44 Z" fill={K.gold} /></g></g>
    <g data-k="res"><Icon g="laptop" x={528} y={392} s={1.3} /></g>
    <g data-k="res"><Icon g="book" x={628} y={330} s={1.3} /></g>
    <g data-k="res"><Icon g="globe" x={728} y={268} s={1.3} c={BLUE} /></g>
    <g data-k="res"><Icon g="bulb" x={828} y={206} s={1.5} /></g>
    <Line k="arrow" d="M400 470 L850 170" c={K.green} w={5} op={0.55} />
    <Student id="a" look={LOOKS.hodan} />
    <Student id="b" look={LOOKS.yusuf} />
  </Frame>
);

const S4 = () => (
  <Frame>
    <Floor tone="#D6E8F6" />
    <rect data-k="bench" x="240" y="440" width="520" height="22" rx="11" fill="#C9A96A" />
    <rect data-k="bench" x="270" y="462" width="16" height="100" fill="#A88A4E" />
    <rect data-k="bench" x="714" y="462" width="16" height="100" fill="#A88A4E" />
    <g data-k="mon"><rect x="330" y="300" width="170" height="116" rx="10" fill={K.dark} /><rect x="342" y="312" width="146" height="90" rx="5" fill="#E9F8F0" /><path d="M400 416 h30 l8 24 h-46 Z" fill={K.dark} /></g>
    {[0, 1, 2, 3].map((i) => (
      <path key={i} data-k="code" d={`M356 ${334 + i * 20} h${60 + ((i * 37) % 50)}`} stroke={i % 2 ? BLUE : K.green} strokeWidth="6" strokeLinecap="round" pathLength={100} strokeDasharray="100 100" />
    ))}
    <g data-k="gear1"><Icon g="gear" x={640} y={400} s={1.7} c={BLUE} /></g>
    <g data-k="gear2"><Icon g="gear" x={705} y={352} s={1.1} c={K.green} /></g>
    <rect x="560" y="250" width="200" height="14" rx="7" fill="#E4EFF7" />
    <rect data-k="prog" x="560" y="250" width="200" height="14" rx="7" fill={K.green} />
    <Icon k="done" g="check" x={790} y={257} s={1.1} />
    <Student id="a" look={LOOKS.ifrah} />
    <Student id="b" look={LOOKS.abdi} />
  </Frame>
);

const S5 = () => (
  <Frame>
    <circle cx="500" cy="300" r="320" fill="url(#film-green-glow)" />
    <g data-k="beam"><path d="M430 560 L470 60 H530 L570 560 Z" fill="#FFF6D8" opacity="0.7" /></g>
    <Floor tone="#D6E8F6" />
    <g data-k="podium">
      <rect x="380" y="500" width="240" height="70" rx="8" fill={K.ink} /><rect x="440" y="440" width="120" height="62" rx="8" fill={BLUE} /><rect x="470" y="388" width="60" height="54" rx="8" fill={K.gold} />
    </g>
    <g data-k="cap"><g transform="translate(500 250)">
      <g>
        <path d="M-90 0 L0 -40 L90 0 L0 40 Z" fill={K.dark} /><path d="M-52 20 V62 Q0 86 52 62 V20 L0 40 Z" fill="#0B7A42" />
        <g data-k="tassel"><path d="M90 0 V54" stroke={K.gold} strokeWidth="5" strokeLinecap="round" /><circle cx="90" cy="60" r="8" fill={K.gold} /></g>
      </g>
    </g></g>
    <g data-k="scroll"><rect x="420" y="330" width="160" height="40" rx="20" fill="#fff" stroke={K.gold} strokeWidth="4" /><path d="M492 330 v40 M508 330 v40" stroke="#E0607E" strokeWidth="6" /></g>
    <g data-k="sprout" transform="translate(790 560)"><path d="M0 0 C0 -60 6 -110 0 -160" stroke={K.green} strokeWidth="9" fill="none" strokeLinecap="round" />{[-1, 1, -1, 1].map((d, i) => <path key={i} d={`M0 ${-30 - i * 32} q${d * 50} -16 ${d * 70} ${-6} q${-d * 30} 26 ${-d * 70} 6 Z`} fill={i % 2 ? K.fresh : K.green} />)}</g>
    <Icon k="sp" g="star" x={300} y={200} s={1.3} />
    <Icon k="sp" g="star" x={700} y={160} s={1} />
    <MiniZ x={150} y={110} w={110} h={90} k="zdraw" c={K.green} sw={6} />
    <Student id="a" look={LOOKS.hodan} />
    <Student id="b" look={LOOKS.yusuf} />
    <Student id="c" look={LOOKS.ifrah} />
  </Frame>
);

const mod: SceneModule = {
  scenes: [
    {
      Art: S1,
      dur: 6.4,
      cast: { a: { x: 250, y: 575, s: 1.2 } },
      script: [
        { at: 0, d: 0.2, el: 'stand', fx: 'rise' },
        { at: 0.1, d: 0.12, el: 'bkC', fx: 'pop' },
        { at: 0.2, d: 0.2, who: 'a', pose: 'lookUp' },
        { at: 0.5, d: 0.3, el: 'rays', fx: 'fade' },
        { at: 0.56, d: 0.18, el: 'sym', fx: 'rise', stagger: 0.07 },
        { at: 0.82, d: 0.14, el: 'sym', fx: 'float', stagger: 0.06 },
      ],
      extra: (tl, q, D) => {
        tl.fromTo(q('bkL'), { scaleX: 0, transformOrigin: '100% 50%' }, { scaleX: 1, duration: D * 0.28, ease: 'power2.inOut' }, D * 0.2);
        tl.fromTo(q('bkR'), { scaleX: 0, transformOrigin: '0% 50%' }, { scaleX: 1, duration: D * 0.28, ease: 'power2.inOut' }, D * 0.28);
        tl.fromTo(q('bkC'), { y: 14 }, { y: 0, duration: D * 0.2, ease: 'power2.out' }, D * 0.1);
      },
    },
    {
      Art: S2,
      dur: 6,
      cast: { a: { x: 490, y: 570, s: 1.25 } },
      script: [
        { at: 0, d: 0.3, el: 'loose', fx: 'rise', stagger: 0.07 },
        { at: 0.3, d: 0.2, who: 'a', pose: 'think' },
        { at: 0.36, d: 0.2, el: 'lap', fx: 'rise' },
        { at: 0.5, d: 0.12, el: 'nowifi', fx: 'pop' },
        { at: 0.6, d: 0.16, el: 'q', fx: 'pop', stagger: 0.1 },
        { at: 0.8, d: 0.14, who: 'a', pose: 'lookUp' },
      ],
      extra: (tl, q, D) => {
        tl.to(q('loose'), { y: '+=8', rotation: '+=4', duration: D * 0.3, yoyo: true, repeat: 1, ease: 'sine.inOut', stagger: 0.1 }, D * 0.55);
      },
    },
    {
      Art: S3,
      dur: 7,
      cast: { a: { x: 300, y: 575, s: 1.15 }, b: { x: 160, y: 580, s: 1.15 } },
      script: [
        { at: 0, d: 0.4, el: 'step', fx: 'grow', stagger: 0.1 },
        { at: 0.3, d: 0.12, el: 'res', fx: 'drop', stagger: 0.12 },
        { at: 0.46, d: 0.3, who: 'a', pose: 'point' },
        { at: 0.5, d: 0.2, who: 'b', pose: 'lookUp' },
        { at: 0.62, d: 0.3, el: 'arrow', fx: 'draw' },
        { at: 0.82, d: 0.14, el: 'res', fx: 'pulse', stagger: 0.05 },
      ],
    },
    {
      Art: S4,
      dur: 6.8,
      cast: { a: { x: 300, y: 590, s: 1.05 }, b: { x: 640, y: 590, s: 1.05, face: -1 } },
      script: [
        { at: 0, d: 0.2, el: 'bench', fx: 'rise' },
        { at: 0.1, d: 0.15, el: 'mon', fx: 'rise' },
        { at: 0.24, d: 0.3, el: 'code', fx: 'draw', stagger: 0.12 },
        { at: 0.2, d: 0.2, who: 'a', pose: 'read' },
        { at: 0.28, d: 0.2, who: 'b', pose: 'hold' },
        { at: 0.35, d: 0.14, el: 'gear1', fx: 'pop' },
        { at: 0.4, d: 0.14, el: 'gear2', fx: 'pop' },
        { at: 0.5, d: 0.3, el: 'gear1', fx: 'spin' },
        { at: 0.5, d: 0.3, el: 'gear2', fx: 'spin', ease: 'none' },
        { at: 0.55, d: 0.3, el: 'prog', fx: 'growX' },
        { at: 0.86, d: 0.12, el: 'done', fx: 'pop' },
      ],
    },
    {
      Art: S5,
      dur: 7.2,
      cast: { a: { x: 250, y: 585, s: 1.1 }, b: { x: 730, y: 585, s: 1.1, face: -1 }, c: { x: 180, y: 600, s: 1.2 } },
      script: [
        { at: 0, d: 0.3, el: 'podium', fx: 'rise' },
        { at: 0.12, d: 0.4, el: 'beam', fx: 'fade' },
        { at: 0.2, d: 0.3, el: 'scroll', fx: 'rise' },
        { at: 0.3, d: 0.3, el: 'cap', fx: 'drop' },
        { at: 0.35, d: 0.3, el: 'sprout', fx: 'grow' },
        { at: 0.5, d: 0.2, who: 'a', pose: 'raise' },
        { at: 0.54, d: 0.2, who: 'b', pose: 'raise' },
        { at: 0.58, d: 0.2, who: 'c', pose: 'raiseBoth' },
        { at: 0.6, d: 0.12, el: 'sp', fx: 'pop', stagger: 0.1 },
        { at: 0.64, d: 0.3, el: 'zdraw', fx: 'draw' },
      ],
      extra: (tl, q, D) => {
        tl.fromTo(q('tassel'), { rotation: -12, transformOrigin: '50% 0%' }, { rotation: 10, duration: D * 0.12, yoyo: true, repeat: 3, ease: 'sine.inOut' }, D * 0.55);
        tl.fromTo(q('podium'), { y: 20 }, { y: 0, duration: D * 0.3, ease: 'power3.out' }, 0);
      },
    },
  ],
};
export default mod;
