import type { SceneModule } from '../sceneRunner';
import { Bubble, Book, Campus, Figure, Floor, Frame, G, Icon, K, Line, LOOKS, MiniZ, Palm, Student, Sun, Table } from '../sceneKit';

/** MIDNIMO — The Connected Z: separate places → separate groups → a shared space → a plan → one community. */

const S1 = () => (
  <Frame>
    <circle cx="500" cy="320" r="300" fill="url(#film-green-glow)" />
    <Sun cx={830} cy={150} r={44} k="sun" />
    <Campus op={0.8} />
    <Palm x={70} op={0.8} />
    <Palm x={940} s={0.9} op={0.8} />
    <Floor />
    <Line k="route" d="M-20 600 C180 585 300 580 440 575" c="#28A5D5" w={6} op={0.6} />
    <Line k="route" d="M1020 600 C820 585 700 580 560 575" c={K.gold} w={6} op={0.7} />
    <Icon k="pin" g="pin" x={250} y={400} c="#28A5D5" />
    <Icon k="pin" g="pin" x={750} y={400} c={K.gold} />
    <Icon k="pin" g="pin" x={420} y={430} c="#7B2E3A" />
    <Icon k="pin" g="pin" x={580} y={430} c={K.green} />
    <Bubble k="hi" x={500} y={330} w={120} h={64} tail="down">
      <Icon g="wave" x={0} y={0} s={1.2} />
    </Bubble>
    <Student id="a" look={LOOKS.amina} />
    <Student id="b" look={LOOKS.abdi} />
    <Student id="c" look={LOOKS.hodan} />
    <Student id="d" look={LOOKS.yusuf} />
  </Frame>
);

const S2 = () => (
  <Frame>
    <Campus op={0.5} />
    <Floor />
    {/* two groups, two half-finished lines that do not meet */}
    <Line k="half" d="M300 330 C360 290 420 290 462 322" c={K.green} w={4} />
    <Line k="half" d="M700 330 C640 290 580 290 538 322" c={K.blue} w={4} />
    <g data-k="gap">
      <circle cx="500" cy="326" r="19" fill="#fff" stroke={K.gold} strokeWidth="3" strokeDasharray="4 6" />
      <text x="500" y="334" textAnchor="middle" fontFamily="var(--font-display, sans-serif)" fontWeight="800" fontSize="24" fill="#B58B2A">?</text>
    </g>
    <Bubble k="b" x={230} y={250} w={90} h={62} tail="dots"><Icon g="book" x={0} y={0} s={0.8} /></Bubble>
    <Bubble k="b" x={770} y={250} w={90} h={62} tail="dots"><Icon g="laptop" x={0} y={0} s={0.8} /></Bubble>
    <Student id="a" look={LOOKS.amina} />
    <Student id="b" look={LOOKS.sagal} />
    <Student id="c" look={LOOKS.abdi} />
    <Student id="d" look={LOOKS.yusuf} />
  </Frame>
);

const S3 = () => (
  <Frame>
    <circle cx="500" cy="300" r="320" fill="url(#film-green-glow)" />
    <Campus op={0.45} />
    <Floor />
    {/* shared activity space: a shaded pavilion with a round table */}
    <g data-k="pav">
      <path d="M340 330 L500 250 L660 330 Z" fill="#E3F4EB" stroke="#BFE6D1" strokeWidth="3" />
      <rect x="352" y="330" width="296" height="10" rx="5" fill={K.green} />
      <rect x="362" y="340" width="10" height="220" fill="#CFEBDD" />
      <rect x="628" y="340" width="10" height="220" fill="#CFEBDD" />
    </g>
    <Table x={500} y={470} w={220} />
    {/* the network that forms around the diagonal milestone */}
    {[
      [250, 200], [380, 150], [620, 150], [750, 200], [200, 330], [800, 330],
    ].map(([x, y], i) => (
      <g key={i}>
        <Line k="link" d={`M500 400 Q${(x + 500) / 2} ${(y + 400) / 2 - 40} ${x} ${y}`} c={K.green} w={3} op={0.7} />
        <g data-k="hub2" transform={`translate(${x} ${y})`}>
          <g><circle r="20" fill="#fff" stroke={K.green} strokeWidth="3.5" /><circle r="7" fill={i % 2 ? K.gold : K.fresh} /></g>
        </g>
      </g>
    ))}
    <g data-k="hub">
      <circle cx="500" cy="400" r="36" fill="#fff" stroke={K.green} strokeWidth="4" />
      <g transform="translate(500 402)">{G.heart(K.green)}</g>
    </g>
    <g data-k="shared" transform="translate(0 0)">
      <g data-k="bk"><Book k="bk" x={500} y={438} s={0.28} /></g>
    </g>
    <Student id="a" look={LOOKS.amina} />
    <Student id="b" look={LOOKS.abdi} />
    <Student id="c" look={LOOKS.hodan} />
    <Student id="d" look={LOOKS.yusuf} />
  </Frame>
);

const S4 = () => (
  <Frame>
    <Campus op={0.35} />
    <Floor />
    {/* planning board */}
    <g data-k="board">
      <rect x="290" y="150" width="420" height="250" rx="16" fill="#fff" stroke={K.ink} strokeWidth="5" />
      <rect x="290" y="150" width="420" height="40" rx="16" fill={K.ink} />
      <rect x="290" y="172" width="420" height="18" fill={K.ink} />
      {[0, 1, 2].map((c) => (
        <g key={c}>
          <path d={`M${330 + c * 130} 216 h90`} stroke={K.green} strokeWidth="5" strokeLinecap="round" />
          {[0, 1].map((r) => (
            <rect data-k="note" key={r} x={322 + c * 130} y={238 + r * 70} width="106" height="54" rx="8" fill={['#FFE7A6', '#D8F3E5', '#CFE9F6'][(c + r) % 3]} stroke="#fff" strokeWidth="2" />
          ))}
        </g>
      ))}
    </g>
    <Line k="tick" d="M338 270 l8 9 l14 -16" c={K.deep} w={5} />
    <Line k="tick" d="M468 270 l8 9 l14 -16" c={K.deep} w={5} />
    <Table x={500} y={480} w={420} />
    <g data-k="lap"><Icon g="laptop" x={420} y={462} s={1.3} /></g>
    <g data-k="doc"><Icon g="doc" x={590} y={462} s={1.3} /></g>
    <Student id="a" look={LOOKS.amina} />
    <Student id="b" look={LOOKS.sagal} />
    <Student id="c" look={LOOKS.abdi} />
    <Student id="d" look={LOOKS.khalid} />
  </Frame>
);

const S5 = () => (
  <Frame>
    <circle data-k="pulse" cx="500" cy="330" r="130" fill="none" stroke={K.fresh} strokeWidth="6" />
    <circle cx="500" cy="300" r="300" fill="url(#film-green-glow)" />
    <Sun cx={500} cy={170} r={58} k="sun" />
    <Campus op={0.45} />
    <Palm x={70} op={0.8} />
    <Palm x={940} s={0.9} op={0.8} />
    <Floor />
    {/* connection lines combine into the Z-shaped network */}
    <MiniZ x={370} y={110} w={260} h={180} k="zdraw" c={K.fresh} sw={9} />
    {[[370, 110], [630, 110], [500, 200], [370, 290], [630, 290]].map(([x, y], i) => (
      <circle key={i} data-k="zn" cx={x} cy={y} r="14" fill="#fff" stroke={K.green} strokeWidth="5" />
    ))}
    <Figure k="crowd" x={180} y={540} s={1} c={K.green} scarf />
    <Figure k="crowd" x={820} y={540} s={1} c={K.blue} />
    <Student id="a" look={LOOKS.amina} />
    <Student id="b" look={LOOKS.abdi} />
    <Student id="c" look={LOOKS.hodan} />
    <Student id="d" look={LOOKS.yusuf} />
    <Student id="e" look={LOOKS.sagal} />
    <Student id="f" look={LOOKS.khalid} />
  </Frame>
);

const mod: SceneModule = {
  scenes: [
    {
      Art: S1,
      dur: 6.4,
      cast: { a: { x: -90, y: 560, s: 1.15 }, b: { x: 1090, y: 560, s: 1.15, face: -1 }, c: { x: -90, y: 575, s: 1.25 }, d: { x: 1090, y: 575, s: 1.25, face: -1 } },
      script: [
        { at: 0, d: 0.3, el: 'sun', fx: 'rise' },
        { at: 0.04, d: 0.5, el: 'route', fx: 'draw', stagger: 0.1 },
        { at: 0.06, d: 0.5, who: 'a', walk: 330 },
        { at: 0.1, d: 0.5, who: 'b', walk: 670 },
        { at: 0.2, d: 0.45, who: 'c', walk: 450 },
        { at: 0.24, d: 0.45, who: 'd', walk: 550 },
        { at: 0.6, d: 0.1, el: 'pin', fx: 'drop', stagger: 0.04 },
        { at: 0.74, d: 0.2, who: 'a', gesture: 'wave', times: 2 },
        { at: 0.78, d: 0.16, el: 'hi', fx: 'pop' },
        { at: 0.76, d: 0.2, who: 'd', pose: 'raise' },
      ],
    },
    {
      Art: S2,
      dur: 6,
      cast: { a: { x: 190, y: 570, s: 1.2 }, b: { x: 300, y: 560, s: 1.15 }, c: { x: 700, y: 560, s: 1.15, face: -1 }, d: { x: 810, y: 570, s: 1.2, face: -1 } },
      script: [
        { at: 0.02, d: 0.2, who: 'a', pose: 'think' },
        { at: 0.04, d: 0.2, who: 'b', pose: 'lookUp' },
        { at: 0.18, d: 0.3, el: 'half', fx: 'draw', stagger: 0.1 },
        { at: 0.4, d: 0.16, el: 'b', fx: 'pop', stagger: 0.1 },
        { at: 0.5, d: 0.2, el: 'gap', fx: 'pop' },
        { at: 0.5, d: 0.2, who: 'c', pose: 'think' },
        { at: 0.52, d: 0.2, who: 'd', pose: 'lookUp' },
        { at: 0.75, d: 0.2, el: 'gap', fx: 'pulse' },
      ],
    },
    {
      Art: S3,
      dur: 7.2,
      cast: { a: { x: -80, y: 570, s: 1.1 }, b: { x: 60, y: 575, s: 1.1 }, c: { x: 1080, y: 570, s: 1.1, face: -1 }, d: { x: 960, y: 575, s: 1.1, face: -1 } },
      script: [
        { at: 0, d: 0.3, el: 'pav', fx: 'rise' },
        { at: 0.06, d: 0.35, who: 'a', walk: 340 },
        { at: 0.08, d: 0.35, who: 'b', walk: 250 },
        { at: 0.06, d: 0.35, who: 'c', walk: 660 },
        { at: 0.08, d: 0.35, who: 'd', walk: 750 },
        { at: 0.4, d: 0.12, who: 'c', pose: { face: -1 } },
        // a student offers a book to another and invites her in
        { at: 0.46, d: 0.14, who: 'a', pose: 'reach' },
        { at: 0.5, d: 0.14, who: 'd', pose: 'hand' },
        { at: 0.56, d: 0.18, el: 'hub', fx: 'pop' },
        { at: 0.6, d: 0.28, el: 'link', fx: 'draw', stagger: 0.03 },
        { at: 0.62, d: 0.14, el: 'hub2', fx: 'pop', stagger: 0.04 },
        { at: 0.88, d: 0.1, el: 'hub', fx: 'pulse' },
      ],
      extra: (tl, q) => {
        tl.fromTo(q('bk'), { opacity: 0, y: -30 }, { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out' }, 3.2);
        tl.fromTo(q('bkL'), { scaleX: 0, transformOrigin: '100% 50%' }, { scaleX: 1, duration: 0.5, ease: 'power2.out' }, 3.5);
        tl.fromTo(q('bkR'), { scaleX: 0, transformOrigin: '0% 50%' }, { scaleX: 1, duration: 0.5, ease: 'power2.out' }, 3.5);
      },
    },
    {
      Art: S4,
      dur: 6.8,
      cast: { a: { x: 330, y: 575, s: 1.05, face: 1 }, b: { x: 420, y: 585, s: 1.05, face: 1 }, c: { x: 600, y: 585, s: 1.05, face: -1 }, d: { x: 690, y: 575, s: 1.05, face: -1 } },
      script: [
        { at: 0, d: 0.2, el: 'board', fx: 'rise' },
        { at: 0.16, d: 0.1, el: 'note', fx: 'pop', stagger: 0.04 },
        { at: 0.24, d: 0.12, who: 'a', pose: 'point' },
        { at: 0.28, d: 0.12, who: 'b', pose: 'read' },
        { at: 0.3, d: 0.12, who: 'c', pose: 'listen' },
        { at: 0.36, d: 0.14, el: 'lap', fx: 'rise' },
        { at: 0.4, d: 0.14, el: 'doc', fx: 'rise' },
        { at: 0.55, d: 0.2, who: 'd', gesture: 'talk', times: 2 },
        { at: 0.62, d: 0.1, el: 'tick', fx: 'draw', stagger: 0.12 },
        { at: 0.78, d: 0.16, who: 'a', gesture: 'nod', times: 2 },
        { at: 0.8, d: 0.16, who: 'c', gesture: 'nod', times: 2 },
      ],
    },
    {
      Art: S5,
      dur: 7,
      cast: { a: { x: 250, y: 580, s: 1.1 }, b: { x: 340, y: 590, s: 1.1 }, c: { x: 430, y: 580, s: 1.1 }, d: { x: 570, y: 580, s: 1.1, face: -1 }, e: { x: 660, y: 590, s: 1.1, face: -1 }, f: { x: 750, y: 580, s: 1.1, face: -1 } },
      script: [
        { at: 0, d: 0.3, el: 'sun', fx: 'rise' },
        { at: 0.06, d: 0.2, el: 'crowd', fx: 'pop', stagger: 0.1 },
        { at: 0.16, d: 0.14, who: 'a', pose: 'raise' },
        { at: 0.2, d: 0.14, who: 'b', pose: 'raise' },
        { at: 0.24, d: 0.14, who: 'c', pose: 'raise' },
        { at: 0.24, d: 0.14, who: 'd', pose: 'raise' },
        { at: 0.28, d: 0.14, who: 'e', pose: 'raise' },
        { at: 0.32, d: 0.14, who: 'f', pose: 'raise' },
        { at: 0.38, d: 0.34, el: 'zdraw', fx: 'draw' },
        { at: 0.5, d: 0.12, el: 'zn', fx: 'pop', stagger: 0.1 },
        { at: 0.82, d: 0.16, el: 'zn', fx: 'pulse', stagger: 0.04 },
      ],
      extra: (tl, q) => {
        tl.fromTo(q('pulse'), { attr: { r: 40 }, opacity: 0.8 }, { attr: { r: 300 }, opacity: 0, duration: 1.3, ease: 'power2.out' }, 5.2);
      },
    },
  ],
};
export default mod;
