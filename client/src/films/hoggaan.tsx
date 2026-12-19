import type { ArtworkProps, FilmModule } from './engine';
import { Bubble, Campus, Defs, Ground, Icon, K, Line, Scene, Sun, TitleCard, titleScript, VIEW } from './kit';
import { LOOKS, Student } from './rig';

/**
 * HOGGAAN — every student has a voice → leadership begins by listening → ideas guide decisions →
 * responsibility and teamwork → leadership that serves. The leader is a generic student, not the candidate.
 */
function Artwork({ name, number, line }: ArtworkProps) {
  return (
    <svg viewBox={VIEW} className="h-full w-full" role="presentation">
      <Defs />
      <Scene k="s1">
        <Campus op={0.35} />
        <Ground />
        {[180, 340, 500, 660, 820].map((x, i) => (
          <Bubble key={x} k="voice" x={x} y={i % 2 ? 300 : 330} w={84} h={56}>
            <Icon g="wave" x={0} y={0} s={0.9} c={[K.green, K.blue, K.ink, '#7B2E3A', K.gold][i]} />
          </Bubble>
        ))}
        <Student id="g1a" look={LOOKS.abdi} />
        <Student id="g1b" look={LOOKS.hodan} />
        <Student id="g1c" look={LOOKS.omar} />
        <Student id="g1d" look={LOOKS.sagal} />
        <Student id="g1e" look={LOOKS.yusuf} />
      </Scene>

      <Scene k="s2">
        <Ground />
        {/* sound arcs travel from the speakers to the listening leader */}
        {[0, 1, 2].map((i) => (
          <path key={i} data-k="arc" d={`M${600 - i * 26} ${380 - i * 6} q-16 24 0 48`} stroke={K.green} strokeWidth="4" fill="none" strokeLinecap="round" opacity="0" />
        ))}
        <Icon k="heard" g="check" x={330} y={330} s={0.9} />
        <Student id="g2l" look={LOOKS.amina} />
        <Student id="g2a" look={LOOKS.abdi} />
        <Student id="g2b" look={LOOKS.hodan} />
        <Student id="g2c" look={LOOKS.omar} />
      </Scene>

      <Scene k="s3">
        <Ground />
        {/* a decision board: ideas fly in and become ticked items */}
        <rect x="380" y="170" width="300" height="230" rx="14" fill="#fff" stroke={K.green} strokeWidth="4" />
        <rect x="380" y="170" width="300" height="40" rx="14" fill={K.green} />
        <rect x="524" y="400" width="12" height="160" fill="#B9C9C0" />
        {[0, 1, 2].map((i) => (
          <g key={i} data-k="item">
            <Icon g="check" x={420} y={250 + i * 52} s={0.7} />
            <rect x={446} y={243 + i * 52} width={[170, 140, 190][i]} height="14" rx="7" fill={K.light} />
          </g>
        ))}
        <Icon k="idea" g="bulb" x={160} y={260} s={0.9} />
        <Icon k="idea" g="bulb" x={250} y={230} s={0.9} />
        <Icon k="idea" g="bulb" x={850} y={240} s={0.9} />
        <Line k="flow" d="M180 280 C260 220 330 220 400 250" dash op={0.6} />
        <Line k="flow" d="M830 260 C760 220 720 240 680 290" dash op={0.6} />
        <Student id="g3a" look={LOOKS.abdi} />
        <Student id="g3b" look={LOOKS.hodan} />
        <Student id="g3c" look={LOOKS.ifrah} />
        <Student id="g3d" look={LOOKS.khalid} />
      </Scene>

      <Scene k="s4">
        <Campus op={0.3} />
        <Ground />
        {/* building a small community bench together: planks are carried and placed */}
        <g data-k="frame">
          <rect x="560" y="500" width="14" height="60" fill="#8A6A4A" />
          <rect x="760" y="500" width="14" height="60" fill="#8A6A4A" />
        </g>
        <g data-k="plank">
          <rect x="540" y="486" width="256" height="16" rx="5" fill="#B0875B" />
        </g>
        <g data-k="carry" transform="translate(-200 494)">
          <rect x="-80" y="-6" width="160" height="14" rx="5" fill="#B0875B" />
        </g>
        <Icon k="done" g="star" x={668} y={430} s={0.9} />
        <Student id="g4a" look={LOOKS.yusuf} />
        <Student id="g4b" look={LOOKS.sagal} />
        <Student id="g4c" look={LOOKS.amina} />
      </Scene>

      <Scene k="s5" sky="dawn">
        <Sun cx={860} cy={160} />
        <Ground />
        <g data-k="path">
          <path d="M120 600 C380 590 640 585 1000 575 L1000 610 C640 615 380 618 120 620 Z" fill="#FFF1C8" opacity="0.8" />
        </g>
        {/* the leader walks behind, lighting the way for the others */}
        <g data-k="lamp-glow" transform="translate(-220 470)">
          <circle cx="0" cy="0" r="80" fill="url(#film-glow)" />
        </g>
        <Student id="g5a" look={LOOKS.hodan} />
        <Student id="g5b" look={LOOKS.abdi} />
        <Student id="g5c" look={LOOKS.ifrah} />
        <Student id="g5l" look={LOOKS.amina} />
      </Scene>

      <TitleCard k="finale" n={number} name={name} line={line} />
    </svg>
  );
}

const hoggaan: FilmModule = {
  Artwork,
  cast: {
    s1: {
      g1a: { x: 180, y: 590 },
      g1b: { x: 340, y: 570, face: -1 },
      g1c: { x: 500, y: 590 },
      g1d: { x: 660, y: 570, face: -1 },
      g1e: { x: 820, y: 590, face: -1 },
    },
    s2: {
      g2l: { x: 330, y: 590 },
      g2a: { x: 620, y: 575, face: -1 },
      g2b: { x: 720, y: 600, face: -1 },
      g2c: { x: 820, y: 580, face: -1 },
    },
    s3: {
      g3a: { x: 150, y: 600 },
      g3b: { x: 250, y: 585 },
      g3c: { x: 820, y: 600, face: -1 },
      g3d: { x: 910, y: 585, face: -1 },
    },
    s4: {
      g4a: { x: -120, y: 600 },
      g4b: { x: -280, y: 600 },
      g4c: { x: 880, y: 590, face: -1 },
    },
    s5: {
      g5a: { x: 80, y: 600 },
      g5b: { x: -20, y: 600 },
      g5c: { x: -120, y: 600 },
      g5l: { x: -260, y: 600 },
    },
  },
  scripts: {
    s1: [
      { at: 0.06, d: 0.14, el: 'voice', fx: 'pop', stagger: 0.1 },
      { at: 0.06, d: 0.3, who: 'g1a', gesture: 'talk', times: 2 },
      { at: 0.16, d: 0.3, who: 'g1b', gesture: 'talk', times: 2 },
      { at: 0.26, d: 0.3, who: 'g1c', gesture: 'talk', times: 2 },
      { at: 0.36, d: 0.3, who: 'g1d', gesture: 'talk', times: 2 },
      { at: 0.46, d: 0.3, who: 'g1e', gesture: 'talk', times: 2 },
      { at: 0.8, d: 0.16, el: 'voice', fx: 'pulse', stagger: 0.02 },
    ],
    s2: [
      { at: 0.02, d: 0.2, who: 'g2l', pose: 'listen' },
      { at: 0.1, d: 0.5, who: 'g2a', gesture: 'talk', times: 3 },
      { at: 0.12, d: 0.5, el: 'arc', to: { opacity: 1, x: -200, ease: 'power1.inOut', stagger: 0.12 } },
      { at: 0.3, d: 0.4, who: 'g2l', gesture: 'nod', times: 2 },
      { at: 0.4, d: 0.4, who: 'g2c', gesture: 'talk', times: 2 },
      { at: 0.7, d: 0.1, el: 'arc', fx: 'out' },
      { at: 0.74, d: 0.14, el: 'heard', fx: 'pop' },
      { at: 0.76, d: 0.18, who: 'g2l', pose: { lean: 0, head: 0, aRu: -55, aRl: -5 } },
    ],
    s3: [
      { at: 0.04, d: 0.12, who: 'g3a', pose: 'raise' },
      { at: 0.08, d: 0.14, el: 'idea', fx: 'pop', stagger: 0.06 },
      { at: 0.12, d: 0.12, who: 'g3d', pose: 'raise' },
      { at: 0.3, d: 0.3, el: 'flow', fx: 'draw' },
      { at: 0.45, d: 0.25, el: 'idea', to: { x: 120, y: -20, opacity: 0, stagger: 0.05 } },
      { at: 0.5, d: 0.14, el: 'item', fx: 'rise', stagger: 0.1 },
      { at: 0.56, d: 0.14, who: 'g3a', pose: 'rest' },
      { at: 0.6, d: 0.14, who: 'g3d', pose: 'rest' },
      { at: 0.82, d: 0.14, who: 'g3b', gesture: 'clap', times: 2 },
      { at: 0.82, d: 0.14, who: 'g3c', gesture: 'clap', times: 2 },
    ],
    s4: [
      { at: 0, d: 0.1, el: 'frame', fx: 'fade' },
      { at: 0.02, d: 0.05, who: 'g4a', pose: 'carry' },
      { at: 0.02, d: 0.05, who: 'g4b', pose: 'carry' },
      { at: 0.04, d: 0.5, who: 'g4a', walk: 560 },
      { at: 0.04, d: 0.5, who: 'g4b', walk: 400 },
      { at: 0.04, d: 0.5, el: 'carry', to: { x: 480, ease: 'none' } },
      { at: 0.2, d: 0.3, who: 'g4c', walk: 820 },
      { at: 0.5, d: 0.12, who: 'g4c', pose: 'hand' },
      { at: 0.56, d: 0.04, el: 'carry', fx: 'out' },
      { at: 0.56, d: 0.1, el: 'plank', fx: 'drop' },
      { at: 0.6, d: 0.12, who: 'g4a', pose: { aRu: -5, aRl: -12, aLu: 7, aLl: -10, lean: 0 } },
      { at: 0.6, d: 0.12, who: 'g4b', pose: { aRu: -5, aRl: -12, aLu: 7, aLl: -10, lean: 0 } },
      { at: 0.7, d: 0.15, el: 'done', fx: 'pop' },
      { at: 0.74, d: 0.24, who: 'g4a', gesture: 'cheer', times: 2 },
      { at: 0.74, d: 0.24, who: 'g4c', gesture: 'cheer', times: 2 },
    ],
    s5: [
      { at: 0, d: 0.3, el: 'path', fx: 'fade' },
      { at: 0.04, d: 0.8, who: 'g5a', walk: 700 },
      { at: 0.04, d: 0.8, who: 'g5b', walk: 600 },
      { at: 0.04, d: 0.8, who: 'g5c', walk: 500 },
      { at: 0.04, d: 0.05, who: 'g5l', pose: { aRu: -60, aRl: -40 } },
      { at: 0.06, d: 0.8, who: 'g5l', walk: 360 },
      { at: 0.06, d: 0.8, el: 'lamp-glow', to: { x: 400, ease: 'none' } },
    ],
    finale: titleScript,
  },
};
export default hoggaan;
