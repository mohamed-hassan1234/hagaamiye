import type { ArtworkProps, FilmModule } from './engine';
import { Bubble, Campus, Defs, Figure, Ground, Icon, K, Line, Palm, Scene, Sun, TitleCard, titleScript, VIEW } from './kit';
import { LOOKS, Student } from './rig';

/** MIDNIMO — different places → different dreams → side by side → one connected community. */
function Artwork({ name, number, line }: ArtworkProps) {
  return (
    <svg viewBox={VIEW} className="h-full w-full" role="presentation">
      <Defs />
      <Scene k="s1">
        <Campus op={0.55} />
        <Palm x={70} op={0.7} />
        <Palm x={940} s={0.9} op={0.7} />
        <Ground />
        {/* four routes from four directions, meeting at the campus */}
        <Line k="route" d="M-20 640 C180 610 300 600 420 590" c="#28A5D5" w={6} op={0.55} />
        <Line k="route" d="M1020 640 C820 612 700 600 580 590" c="#D7B66B" w={6} op={0.55} />
        <Line k="route" d="M-20 590 C120 575 220 570 330 565" c="#7B2E3A" w={6} op={0.45} />
        <Line k="route" d="M1020 590 C880 575 780 570 670 565" c="#109C55" w={6} op={0.55} />
        <Icon k="pin1" g="pin" x={230} y={370} c="#28A5D5" />
        <Icon k="pin2" g="pin" x={770} y={370} c="#D7B66B" />
        <Icon k="pin3" g="pin" x={400} y={400} c="#7B2E3A" />
        <Icon k="pin4" g="pin" x={610} y={400} c="#109C55" />
        <Student id="m1a" look={LOOKS.amina} />
        <Student id="m1b" look={LOOKS.abdi} />
        <Student id="m1c" look={LOOKS.hodan} />
        <Student id="m1d" look={LOOKS.yusuf} />
      </Scene>

      <Scene k="s2">
        <Campus op={0.4} />
        <Ground />
        <Bubble k="bub1" x={200} y={300} tail="dots">
          <Icon g="book" x={0} y={0} />
        </Bubble>
        <Bubble k="bub2" x={400} y={250} tail="dots">
          <Icon g="gear" x={0} y={0} />
        </Bubble>
        <Bubble k="bub3" x={600} y={250} tail="dots">
          <Icon g="globe" x={0} y={0} />
        </Bubble>
        <Bubble k="bub4" x={800} y={300} tail="dots">
          <Icon g="bulb" x={0} y={0} />
        </Bubble>
        <Student id="m2a" look={LOOKS.amina} />
        <Student id="m2b" look={LOOKS.abdi} />
        <Student id="m2c" look={LOOKS.hodan} />
        <Student id="m2d" look={LOOKS.yusuf} />
      </Scene>

      <Scene k="s3" sky="dawn">
        <Sun cx={840} cy={170} />
        <Campus op={0.35} />
        <Ground />
        <Line k="together" d="M200 600 C420 610 640 600 960 590" c={K.green} w={10} op={0.8} />
        <path data-k="arrow" d="M950 576 l26 14 l-26 14 z" fill={K.green} />
        <Student id="m3a" look={LOOKS.amina} />
        <Student id="m3b" look={LOOKS.abdi} />
        <Student id="m3c" look={LOOKS.hodan} />
        <Student id="m3d" look={LOOKS.yusuf} />
      </Scene>

      <Scene k="s4">
        <circle cx="500" cy="250" r="260" fill="url(#film-green-glow)" />
        <Ground />
        {Array.from({ length: 10 }, (_, i) => {
          const a = Math.PI * (1.05 + (i / 9) * 0.9);
          const x = 500 + Math.cos(a) * 340;
          const y = 250 + Math.sin(a) * 175;
          return <Line key={i} k="link" d={`M500 250 L${x.toFixed(0)} ${y.toFixed(0)}`} c={K.green} w={2.5} op={0.5} />;
        })}
        {Array.from({ length: 10 }, (_, i) => {
          const a = Math.PI * (1.05 + (i / 9) * 0.9);
          return <Figure key={i} k="crowd" x={500 + Math.cos(a) * 340} y={250 + Math.sin(a) * 175} s={0.75} c={[K.green, K.blue, K.gold, '#7B2E3A'][i % 4]} scarf={i % 2 === 0} />;
        })}
        <g data-k="hub">
          <circle cx="500" cy="250" r="34" fill="#fff" stroke={K.green} strokeWidth="4" />
          <Icon g="heart" x={500} y={252} c={K.green} s={0.9} />
        </g>
        <Student id="m4a" look={LOOKS.amina} />
        <Student id="m4b" look={LOOKS.abdi} />
        <Student id="m4c" look={LOOKS.hodan} />
        <Student id="m4d" look={LOOKS.yusuf} />
      </Scene>

      <Scene k="s5" sky="dawn">
        <g data-k="sunrise">
          <Sun cx={500} cy={330} r={70} />
        </g>
        <Ground />
        <g data-k="rays" opacity="0.5">
          {Array.from({ length: 9 }, (_, i) => (
            <path key={i} d="M500 330 L486 60 L514 60 Z" fill="#FFE7A6" transform={`rotate(${-80 + i * 20} 500 330)`} />
          ))}
        </g>
        <Icon k="trio" g="wave" x={340} y={200} s={1.4} />
        <Icon k="trio" g="heart" x={500} y={160} s={1.3} c={K.green} />
        <Icon k="trio" g="star" x={660} y={200} s={1.4} />
        <Student id="m5a" look={LOOKS.amina} />
        <Student id="m5b" look={LOOKS.abdi} />
        <Student id="m5c" look={LOOKS.hodan} />
        <Student id="m5d" look={LOOKS.yusuf} />
        <Student id="m5e" look={LOOKS.sagal} />
        <Student id="m5f" look={LOOKS.khalid} />
      </Scene>

      <TitleCard k="finale" n={number} name={name} line={line} />
    </svg>
  );
}

const midnimo: FilmModule = {
  Artwork,
  cast: {
    s1: {
      m1a: { x: -90, y: 560 },
      m1b: { x: 1090, y: 560, face: -1 },
      m1c: { x: -90, y: 615, s: 1.38 },
      m1d: { x: 1090, y: 615, s: 1.38, face: -1 },
    },
    s2: {
      m2a: { x: 200, y: 600 },
      m2b: { x: 400, y: 575, face: 1 },
      m2c: { x: 600, y: 575, face: -1 },
      m2d: { x: 800, y: 600, face: -1 },
    },
    s3: {
      m3a: { x: 60, y: 585 },
      m3b: { x: 200, y: 585 },
      m3c: { x: 800, y: 585, face: -1 },
      m3d: { x: 920, y: 585, face: -1 },
    },
    s4: {
      m4a: { x: 290, y: 610, s: 1.36 },
      m4b: { x: 400, y: 610, s: 1.36 },
      m4c: { x: 600, y: 610, s: 1.36, face: -1 },
      m4d: { x: 710, y: 610, s: 1.36, face: -1 },
    },
    s5: {
      m5a: { x: 250, y: 600 },
      m5b: { x: 350, y: 600 },
      m5c: { x: 440, y: 600 },
      m5d: { x: 560, y: 600, face: -1 },
      m5e: { x: 650, y: 600, face: -1 },
      m5f: { x: 750, y: 600, face: -1 },
    },
  },
  scripts: {
    s1: [
      { at: 0, d: 0.6, el: 'route', fx: 'draw', stagger: 0.06 },
      { at: 0.04, d: 0.52, who: 'm1a', walk: 230 },
      { at: 0.08, d: 0.52, who: 'm1b', walk: 770 },
      { at: 0.2, d: 0.5, who: 'm1c', walk: 400 },
      { at: 0.24, d: 0.5, who: 'm1d', walk: 610 },
      { at: 0.58, d: 0.12, el: 'pin1', fx: 'drop' },
      { at: 0.62, d: 0.12, el: 'pin2', fx: 'drop' },
      { at: 0.72, d: 0.12, el: 'pin3', fx: 'drop' },
      { at: 0.76, d: 0.12, el: 'pin4', fx: 'drop' },
      { at: 0.8, d: 0.15, who: 'm1a', pose: 'lookUp' },
      { at: 0.82, d: 0.15, who: 'm1d', pose: 'lookUp' },
    ],
    s2: [
      { at: 0.06, d: 0.18, who: 'm2a', pose: 'think' },
      { at: 0.1, d: 0.16, el: 'bub1', fx: 'pop' },
      { at: 0.22, d: 0.18, who: 'm2b', pose: 'lookUp' },
      { at: 0.26, d: 0.16, el: 'bub2', fx: 'pop' },
      { at: 0.38, d: 0.18, who: 'm2c', pose: 'think' },
      { at: 0.42, d: 0.16, el: 'bub3', fx: 'pop' },
      { at: 0.52, d: 0.18, who: 'm2d', pose: 'lookUp' },
      { at: 0.56, d: 0.16, el: 'bub4', fx: 'pop' },
      { at: 0.72, d: 0.26, el: 'bub1', fx: 'float' },
      { at: 0.75, d: 0.26, el: 'bub3', fx: 'float' },
      { at: 0.78, d: 0.2, who: 'm2a', pose: 'rest' },
    ],
    s3: [
      { at: 0.04, d: 0.34, who: 'm3a', walk: 300 },
      { at: 0.06, d: 0.3, who: 'm3b', walk: 400 },
      { at: 0.04, d: 0.36, who: 'm3c', walk: 500 },
      { at: 0.06, d: 0.3, who: 'm3d', walk: 600 },
      { at: 0.38, d: 0.1, who: 'm3c', pose: { face: 1 } },
      { at: 0.4, d: 0.1, who: 'm3d', pose: { face: 1 } },
      { at: 0.42, d: 0.3, el: 'together', fx: 'draw' },
      { at: 0.68, d: 0.1, el: 'arrow', fx: 'pop' },
      { at: 0.5, d: 0.46, who: 'm3a', walk: 440 },
      { at: 0.5, d: 0.46, who: 'm3b', walk: 540 },
      { at: 0.5, d: 0.46, who: 'm3c', walk: 640 },
      { at: 0.5, d: 0.46, who: 'm3d', walk: 740 },
    ],
    s4: [
      { at: 0, d: 0.2, el: 'hub', fx: 'pop' },
      { at: 0.1, d: 0.4, el: 'link', fx: 'draw', stagger: 0.03 },
      { at: 0.16, d: 0.14, el: 'crowd', fx: 'pop', stagger: 0.035 },
      { at: 0.55, d: 0.3, who: 'm4a', gesture: 'wave', times: 2 },
      { at: 0.58, d: 0.3, who: 'm4d', gesture: 'wave', times: 2 },
      { at: 0.6, d: 0.2, who: 'm4b', pose: 'hand' },
      { at: 0.6, d: 0.2, who: 'm4c', pose: 'hand' },
      { at: 0.78, d: 0.2, el: 'hub', fx: 'pulse' },
    ],
    s5: [
      { at: 0, d: 0.5, el: 'sunrise', fx: 'rise' },
      { at: 0.1, d: 0.4, el: 'rays', fx: 'fade' },
      { at: 0.25, d: 0.2, who: 'm5a', pose: 'raise' },
      { at: 0.28, d: 0.2, who: 'm5b', pose: 'raise' },
      { at: 0.31, d: 0.2, who: 'm5c', pose: 'raise' },
      { at: 0.31, d: 0.2, who: 'm5d', pose: 'raise' },
      { at: 0.34, d: 0.2, who: 'm5e', pose: 'raise' },
      { at: 0.37, d: 0.2, who: 'm5f', pose: 'raise' },
      { at: 0.45, d: 0.18, el: 'trio', fx: 'pop', stagger: 0.08 },
    ],
    finale: titleScript,
  },
};
export default midnimo;
