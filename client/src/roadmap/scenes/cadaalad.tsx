import type { SceneModule } from '../sceneRunner';
import { scaleSetter, swing } from '../sceneRunner';
import { Book, Floor, Frame, G, Icon, K, LOOKS, MiniZ, Scale, Student } from '../sceneKit';

/** CADAALAD — The Balanced Z: equal value → an abstract imbalance → the scale is built → resources on both sides → balance. */
const TEAL = '#0E8C8C';

const Stack = ({ x, k, n, mirror = false }: { x: number; k: string; n: number; mirror?: boolean }) => (
  <g transform={`translate(${x} 520) scale(${mirror ? -1 : 1} 1)`}>
    {Array.from({ length: n }, (_, i) => (
      <g key={i} data-k={k}>
        <rect x={-58 + (i % 2) * 6} y={-26 - i * 28} width="116" height="26" rx="5" fill={[TEAL, K.fresh, '#2B6CB0', K.gold][i % 4]} />
        <rect x={-50 + (i % 2) * 6} y={-20 - i * 28} width="100" height="5" rx="2.5" fill="#fff" opacity="0.5" />
      </g>
    ))}
  </g>
);

const S1 = () => (
  <Frame>
    <Floor tone="#D3EEEA" />
    <path data-k="axis" d="M500 90 V560" stroke={TEAL} strokeWidth="3" strokeDasharray="3 10" strokeLinecap="round" pathLength={100} />
    <Stack x={290} k="stL" n={3} />
    <Stack x={710} k="stR" n={3} mirror />
    <g data-k="eqL"><Icon g="laptop" x={290} y={400} s={1.4} /></g>
    <g data-k="eqR"><Icon g="laptop" x={710} y={400} s={1.4} /></g>
    <g data-k="eqL"><Icon g="book" x={170} y={500} s={1.3} /></g>
    <g data-k="eqR"><Icon g="book" x={830} y={500} s={1.3} /></g>
    <g data-k="eq"><circle cx="500" cy="260" r="44" fill="#fff" stroke={TEAL} strokeWidth="5" /><g transform="translate(500 261) scale(1.2)">{G.equal(TEAL)}</g></g>
    <Student id="a" look={LOOKS.amina} />
    <Student id="b" look={LOOKS.abdi} />
  </Frame>
);

const S2 = () => (
  <Frame>
    <Floor tone="#D3EEEA" />
    <g data-k="beamg">
      <Scale
        cx={500}
        cy={190}
        arm={250}
        left={
          <g data-k="heavy">
            {[0, 1, 2, 3].map((i) => <rect key={i} x={222 + (i % 2) * 14} y={304 - i * 30} width="84" height="26" rx="5" fill={[TEAL, K.fresh, '#2B6CB0', K.gold][i]} />)}
          </g>
        }
        right={<rect data-k="light" x="724" y="304" width="52" height="26" rx="5" fill={TEAL} opacity="0.85" />}
      />
    </g>
    <Student id="a" look={LOOKS.hodan} />
  </Frame>
);

const S3 = () => (
  <Frame>
    <circle cx="500" cy="320" r="300" fill="url(#film-green-glow)" />
    <Floor tone="#D3EEEA" />
    <Scale cx={500} cy={190} arm={230} />
    <Icon k="star" g="star" x={500} y={120} s={1.2} />
    <Student id="a" look={LOOKS.sagal} />
    <Student id="b" look={LOOKS.yusuf} />
  </Frame>
);

const S4 = () => (
  <Frame>
    <Floor tone="#D3EEEA" />
    <Scale
      cx={500}
      cy={200}
      arm={230}
      left={
        <g>
          <g data-k="itemL"><Icon g="book" x={240} y={312} s={1.1} /></g>
          <g data-k="itemL"><Icon g="laptop" x={298} y={310} s={1.1} /></g>
          <g data-k="itemL"><Icon g="bulb" x={270} y={270} s={1.1} /></g>
        </g>
      }
      right={
        <g>
          <g data-k="itemR"><Icon g="laptop" x={702} y={310} s={1.1} /></g>
          <g data-k="itemR"><Icon g="book" x={760} y={312} s={1.1} /></g>
          <g data-k="itemR"><Icon g="bulb" x={730} y={270} s={1.1} /></g>
        </g>
      }
    />
    <Student id="a" look={LOOKS.amina} />
    <Student id="b" look={LOOKS.abdi} />
  </Frame>
);

const S5 = () => (
  <Frame>
    <circle data-k="aura" cx="500" cy="330" r="310" fill="url(#film-green-glow)" />
    <Floor tone="#D3EEEA" />
    <MiniZ x={250} y={90} w={500} h={440} k="zout" c={TEAL} sw={5} />
    <Scale cx={500} cy={230} arm={200} left={<g data-k="itemL"><Icon g="book" x={300} y={352} s={1.2} /></g>} right={<g data-k="itemR"><Icon g="book" x={700} y={352} s={1.2} /></g>} />
    <Icon k="ok" g="check" x={500} y={150} s={1.4} />
    <Student id="a" look={LOOKS.hodan} />
    <Student id="b" look={LOOKS.yusuf} />
    <Student id="c" look={LOOKS.ifrah} />
    <Student id="d" look={LOOKS.khalid} />
  </Frame>
);

const mod: SceneModule = {
  scenes: [
    {
      Art: S1,
      dur: 6,
      cast: { a: { x: 400, y: 575, s: 1.15, face: 1 }, b: { x: 600, y: 575, s: 1.15, face: -1 } },
      script: [
        { at: 0, d: 0.3, el: 'axis', fx: 'draw' },
        { at: 0.12, d: 0.14, el: 'stL', fx: 'rise', stagger: 0.1 },
        { at: 0.12, d: 0.14, el: 'stR', fx: 'rise', stagger: 0.1 },
        { at: 0.36, d: 0.16, el: 'eqL', fx: 'pop', stagger: 0.08 },
        { at: 0.36, d: 0.16, el: 'eqR', fx: 'pop', stagger: 0.08 },
        { at: 0.5, d: 0.2, who: 'a', pose: 'open' },
        { at: 0.5, d: 0.2, who: 'b', pose: 'open' },
        { at: 0.68, d: 0.16, el: 'eq', fx: 'pop' },
      ],
    },
    {
      Art: S2,
      dur: 6.4,
      cast: { a: { x: 120, y: 585, s: 1.1 } },
      script: [
        { at: 0, d: 0.2, el: 'beamg', fx: 'fade' },
        { at: 0.16, d: 0.2, el: 'heavy', fx: 'rise' },
        { at: 0.3, d: 0.2, el: 'light', fx: 'rise' },
        { at: 0.5, d: 0.2, who: 'a', pose: 'think' },
      ],
      extra: (tl, q, D) => {
        // abstract imbalance: the beam tips to the heavier side and stays there
        const set = scaleSetter(q, 500, 190, 250);
        swing(tl, [0, -4, -16], D * 0.35, D * 0.4, set, 'power2.out');
      },
    },
    {
      Art: S3,
      dur: 7.2,
      cast: { a: { x: 220, y: 585, s: 1.1 }, b: { x: 790, y: 585, s: 1.1, face: -1 } },
      script: [
        { at: 0, d: 0.2, el: 'sc-base', fx: 'rise' },
        { at: 0.1, d: 0.2, el: 'sc-post', fx: 'grow' },
        { at: 0.3, d: 0.14, el: 'sc-pivot', fx: 'pop' },
        { at: 0.34, d: 0.2, el: 'sc-beam', fx: 'fade' },
        { at: 0.5, d: 0.2, el: 'sc-chain', fx: 'fade' },
        { at: 0.54, d: 0.2, el: 'sc-panL-in', fx: 'drop' },
        { at: 0.58, d: 0.2, el: 'sc-panR-in', fx: 'drop' },
        { at: 0.5, d: 0.2, who: 'a', pose: 'listen' },
        { at: 0.5, d: 0.2, who: 'b', pose: 'listen' },
        { at: 0.84, d: 0.12, el: 'star', fx: 'pop' },
      ],
      extra: (tl, q, D) => {
        const set = scaleSetter(q, 500, 190, 230);
        // pivot motion: it swings, overshoots and decays around level
        swing(tl, [-14, 9, -5, 2.5, -1, 0], D * 0.58, D * 0.4, set);
      },
    },
    {
      Art: S4,
      dur: 7,
      cast: { a: { x: 150, y: 585, s: 1.1 }, b: { x: 850, y: 585, s: 1.1, face: -1 } },
      script: [
        { at: 0.04, d: 0.14, who: 'a', pose: 'carry' },
        { at: 0.04, d: 0.14, who: 'b', pose: 'carry' },
        { at: 0.16, d: 0.14, el: 'itemL', fx: 'drop', stagger: 0.12 },
        { at: 0.2, d: 0.14, el: 'itemR', fx: 'drop', stagger: 0.12 },
        { at: 0.3, d: 0.16, who: 'a', pose: 'hand' },
        { at: 0.3, d: 0.16, who: 'b', pose: 'hand' },
        { at: 0.8, d: 0.14, who: 'a', gesture: 'nod', times: 2 },
        { at: 0.8, d: 0.14, who: 'b', gesture: 'nod', times: 2 },
      ],
      extra: (tl, q, D) => {
        const set = scaleSetter(q, 500, 200, 230);
        // the scale approaches equilibrium as resources are added on both sides
        swing(tl, [-12, 7, -3, 1.5, 0.4], D * 0.2, D * 0.7, set);
      },
    },
    {
      Art: S5,
      dur: 7.4,
      cast: { a: { x: 130, y: 590, s: 1.05 }, b: { x: 230, y: 600, s: 1.05 }, c: { x: 770, y: 600, s: 1.05, face: -1 }, d: { x: 870, y: 590, s: 1.05, face: -1 } },
      script: [
        { at: 0, d: 0.3, el: 'aura', fx: 'fade' },
        { at: 0.04, d: 0.42, el: 'zout', fx: 'draw' },
        { at: 0.3, d: 0.12, el: 'itemL', fx: 'pop' },
        { at: 0.3, d: 0.12, el: 'itemR', fx: 'pop' },
        { at: 0.56, d: 0.14, who: 'a', pose: 'raise' },
        { at: 0.56, d: 0.14, who: 'd', pose: 'raise' },
        { at: 0.62, d: 0.14, who: 'b', pose: 'raise' },
        { at: 0.62, d: 0.14, who: 'c', pose: 'raise' },
        { at: 0.82, d: 0.14, el: 'ok', fx: 'pop' },
      ],
      extra: (tl, q, D) => {
        const set = scaleSetter(q, 500, 230, 200);
        swing(tl, [8, -4, 1.6, -0.6, 0], D * 0.12, D * 0.5, set);
      },
    },
  ],
};
export default mod;
