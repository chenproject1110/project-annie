import type { Ref } from 'react';

/**
 * Annie, drawn from the site she stands for: her cape is the A of the mark with its dot, and her
 * hair is a week, seven folded leaves of which today's is orange.
 */

/** What her face, her arms and the air around her do in each mood. How she moves is in annie.css. */
const LOOKS = {
  hello: { eyes: 'open', mouth: 'smile', arms: 'wave' },
  happy: { eyes: 'glad', mouth: 'grin', arms: 'down', red: true },
  laugh: { eyes: 'tight', mouth: 'laugh', arms: 'down', red: true, air: 'joy' },
  love: { eyes: 'heart', mouth: 'smile', arms: 'cheeks', red: true, air: 'hearts' },
  wow: { eyes: 'star', mouth: 'oh', arms: 'fists', air: 'sparks' },
  cheer: { eyes: 'glad', mouth: 'laugh', arms: 'high', red: true, air: 'paper' },
  proud: { eyes: 'shut', brows: 'up', mouth: 'smug', arms: 'hips', air: 'sparks' },
  wink: { eyes: 'wink', mouth: 'tongue', arms: 'peace', air: 'spark' },
  listening: { eyes: 'glad', mouth: 'curve', arms: 'down', air: 'notes' },
  shy: { eyes: 'side', brows: 'worried', mouth: 'wave', arms: 'cheeks', red: true, air: 'flush' },
  peek: { eyes: 'open', mouth: 'curve', arms: 'eyes' },
  looking: { eyes: 'side', brows: 'up', mouth: 'flat', arms: 'down' },
  confused: { eyes: 'open', brows: 'one', mouth: 'wave', arms: 'chin', air: 'what' },
  lost: { eyes: 'wet', brows: 'worried', mouth: 'frown', arms: 'down', air: 'drop' },
  cry: { eyes: 'crying', brows: 'worried', mouth: 'wail', arms: 'fists', red: true, air: 'tears' },
  pout: { eyes: 'half', brows: 'angry', mouth: 'pout', arms: 'crossed', red: true, air: 'huff' },
  shock: { eyes: 'dot', brows: 'up', mouth: 'shout', arms: 'cheeks', air: 'gloom' },
  dizzy: { eyes: 'swirl', brows: 'worried', mouth: 'wave', arms: 'down', air: 'stars' },
  asleep: { eyes: 'sleep', mouth: 'snore', arms: 'down', air: 'zzz' },
} as const;

export type Mood = keyof typeof LOOKS;
export const MOODS = Object.keys(LOOKS) as Mood[];

interface Look {
  eyes: keyof typeof EYE | 'wink';
  brows?: keyof typeof BROW;
  mouth: keyof typeof MOUTH;
  arms: keyof typeof ARMS;
  /** Redder cheeks. */
  red?: boolean;
  air?: keyof typeof AIR;
}

/** Left to right, Monday first: where each leaf starts at the crown, and its two lower corners. */
const LEAVES = [
  'M106 42C70 48 50 74 46 110L31 172L61 184L74 116Z',
  'M109 41C84 50 70 72 63 104L64 126L89 108L98 74Z',
  'M113 40C100 52 90 76 86 101L91 117L110 101L112 70Z',
  'M117 39L106 99L120 116L134 99L123 39Z',
  'M127 40C140 52 150 76 154 101L149 117L130 101L128 70Z',
  'M131 41C156 50 170 72 177 104L176 126L151 108L142 74Z',
  'M134 42C170 48 190 74 194 110L209 172L179 184L166 116Z',
];
/** Paper catches the light on every other side of a fold. */
const LIT = [1, 0, 1, 0, 1, 0, 1];

/* ---- eyes, each drawn around 0,0 as the right one; the left one is its mirror ---- */

const ball = (look = 0, wet = false) => (
  <g className="eye">
    <ellipse className="ink" rx="10.5" ry="14.5" />
    <g className="gaze">
      <ellipse className="iris" cx={look} cy="5.5" rx="7" ry="7.4" />
      <circle className="glint" cx={3.4 + look * 0.6} cy="-5.4" r={wet ? 4.6 : 4} />
      <circle className="glint" cx={-3.6 + look * 0.6} cy="6.4" r={wet ? 2.6 : 1.7} />
    </g>
    {wet && <path className="tear" d="M-10 9q10 8 20 0q-2 8 -10 8t-10 -8z" />}
  </g>
);
const EYE = {
  open: ball(),
  side: ball(3.4),
  wet: ball(0, true),
  star: (
    <g className="eye">
      <ellipse className="ink" rx="11.5" ry="15" />
      <path className="gold" d="M0 -11l3.2 7.4 8 .8-6 5.3 1.8 7.8L0 6.2l-7 4.1 1.8-7.8-6-5.3 8-.8z" />
    </g>
  ),
  heart: (
    <path className="heart" d="M0 13C-20 0 -13 -15 -5.6 -12.6Q-1.4 -11.4 0 -6.6Q1.4 -11.4 5.6 -12.6C13 -15 20 0 0 13Z" />
  ),
  glad: <path className="line" d="M-11 5Q0 -13 11 5" />,
  tight: <path className="line" d="M9 -9L-8 0L9 9" />,
  shut: <path className="line" d="M-11 -2Q0 9 11 -2" />,
  sleep: <path className="line" d="M-11 0Q0 9 11 0M11 0l4.5 3" />,
  crying: <path className="line" d="M-11 -1Q0 9 11 -1M-6 5l-1 5M6 5l1 5" />,
  half: (
    <g className="eye">
      <path className="ink" d="M-11 -3h22q0 15 -11 15t-11 -15z" />
      <ellipse className="iris" cx="3" cy="4" rx="5.6" ry="5.4" />
      <circle className="glint" cx="5" cy="1.4" r="2.2" />
      <path className="line" d="M-13 -3h26" />
    </g>
  ),
  dot: (
    <g>
      <ellipse className="white" rx="12" ry="14" />
      <circle className="ink" r="3.2" />
    </g>
  ),
  swirl: <path className="line thin spin" d="M0 0q3 -3 5 1t-4 6t-10 -4t4 -12t14 4t-5 17" />,
};

/** Also drawn as the right one: its inner end is at the left. */
const BROW = {
  up: 'M-8 -24Q1 -29 10 -23',
  worried: 'M-10 -26Q0 -24 9 -18',
  angry: 'M-11 -13Q0 -19 11 -22',
  one: 'M-9 -27Q1 -33 10 -26',
};

const MOUTH = {
  smile: (
    <>
      <path className="mouth" d="M107 152q13 4 26 0q-2 17 -13 17t-13 -17z" />
      <path className="tongue" d="M113 164q7 -5 14 0q-3 5 -7 5t-7 -5z" />
    </>
  ),
  grin: (
    <>
      <path className="mouth" d="M104 150q16 5 32 0q-3 19 -16 19t-16 -19z" />
      <path className="tongue" d="M111 164q9 -7 18 0q-3 5 -9 5t-9 -5z" />
    </>
  ),
  laugh: (
    <>
      <path className="mouth" d="M102 148q18 5 36 0q-2 24 -18 24t-18 -24z" />
      <path className="tongue" d="M109 165q11 -9 22 0q-4 7 -11 7t-11 -7z" />
    </>
  ),
  curve: <path className="line thin" d="M110 153q10 10 20 0" />,
  smug: <path className="line thin" d="M107 153q6 8 13 1q7 7 13 -1" />,
  tongue: (
    <>
      <path className="tongue" d="M119 158h12v5q0 6 -6 6t-6 -6z" />
      <path className="line thin" d="M108 154q12 9 24 0" />
    </>
  ),
  flat: <path className="line thin" d="M115 158h9" />,
  wave: <path className="line thin" d="M107 158q4.400 -6 8.700 0t8.700 0t8.600 0" />,
  frown: <path className="line thin" d="M111 162q9 -8 18 0" />,
  wail: (
    <>
      <path className="mouth" d="M103 168q2 -17 17 -17t17 17q-17 -6 -34 0z" />
      <path className="tongue" d="M111 165q9 -7 18 0q-9 -3 -18 0z" />
    </>
  ),
  pout: <path className="line thin" d="M113 161q7 -8 14 0" />,
  oh: <ellipse className="mouth" cx="120" cy="160" rx="6" ry="7.500" />,
  shout: <path className="mouth" d="M108 154q12 -7 24 0l-3 15q-9 5 -18 0z" />,
  snore: <ellipse className="mouth" cx="120" cy="158" rx="3.600" ry="4.400" />,
};

/* ---- arms: some hang behind her hair, some are held up in front of it ---- */

const DOWN = 'M88 206q-24 8 -33 32l15 8q8 -16 24 -22z';
/** An arm on the left, or its mirror on the right. */
const Arm = ({ d, at, r = 9.5, right, up }: { d: string; at: [number, number]; r?: number; right?: boolean; up?: boolean }) => (
  <g transform={right ? 'translate(240) scale(-1 1)' : undefined}>
    <g className={up ? 'arm raised' : 'arm'}>
      <path className="sleeve" d={d} />
      <circle className="hand" cx={at[0]} cy={at[1]} r={r} />
    </g>
  </g>
);
const both = (d: string, at: [number, number], up?: boolean) => (
  <>
    <Arm d={d} at={at} up={up} />
    <Arm d={d} at={at} up={up} right />
  </>
);
const hanging = both(DOWN, [61, 245]);
const oneDown = <Arm d={DOWN} at={[61, 245]} />;

const ARMS: Record<string, { back?: JSX.Element; mid?: JSX.Element; front?: JSX.Element }> = {
  down: { back: hanging },
  wave: { back: oneDown, front: <Arm d="M94 204q-40 -2 -50 -34l-14 7q10 46 60 48q14 -9 4 -21z" at={[36, 167]} right up /> },
  high: { front: both('M92 204q-46 -6 -56 -52l-15 5q8 62 70 67q14 -8 1 -20z', [28, 147], true) },
  fists: { front: both('M92 226q-26 -4 -22 -40l17 1q0 16 16 20q5 14 -11 19z', [79, 184]) },
  hips: { back: both('M92 202Q44 208 44 232q10 16 46 10l-2 -14q-18 4 -24 -2q8 -8 30 -8z', [90, 236]) },
  crossed: {
    mid: (
      <>
        <path className="sleeve" d="M150 202Q184 214 172 236Q166 246 150 243L92 229L96 213L148 224Q154 222 146 216Z" />
        <circle className="hand" cx="92" cy="220" r="9" />
        <path className="sleeve" d="M90 202Q56 214 68 236Q74 246 90 243L142 236L139 220L92 224Q86 222 94 216Z" />
        <circle className="hand" cx="146" cy="227" r="9" />
      </>
    ),
  },
  cheeks: { front: both('M96 214q-36 -4 -30 -46l17 1q-2 22 22 28q8 12 -9 17z', [77, 163]) },
  chin: { back: oneDown, front: <Arm d="M90 214q-22 14 10 12q22 -4 22 -36l-13 -4q-2 20 -19 28z" at={[116, 183]} right /> },
  peace: {
    back: oneDown,
    front: (
      <g className="arm raised">
        <path className="sleeve" d="M146 204q40 -2 44 -40l16 4q-2 54 -56 58q-15 -8 -4 -22z" />
        <path className="finger edge" d="M197 154l-7 -19M201 153l8 -18" />
        <circle className="hand" cx="199" cy="159" r="10" />
        <path className="finger" d="M197 154l-7 -19M201 153l8 -18" />
      </g>
    ),
  },
  eyes: {
    front: both('M94 216q-46 -12 -30 -72l21 2q-8 38 24 50q6 15 -15 20z', [77, 142], false),
  },
};

/** Her hands over her eyes, with fingers that part now and then. */
const Cover = ({ right }: { right?: boolean }) => (
  <g transform={right ? 'translate(240) scale(-1 1)' : undefined}>
    <g className={right ? 'fingers far' : 'fingers'}>
      <rect className="hand" x="80" y="117" width="35" height="13.5" rx="6.700" />
      <rect className="hand" x="77" y="128" width="39" height="13.5" rx="6.700" />
      <rect className="hand" x="79" y="139" width="35" height="13.5" rx="6.700" />
    </g>
  </g>
);

/* ---- the air around her ---- */

const HEART = 'M0 9C-14 0 -9 -11 -4 -9Q-1 -8 0 -4.500Q1 -8 4 -9C9 -11 14 0 0 9Z';
const SPARK = 'M0 -11Q1.500 -1.500 11 0Q1.500 1.500 0 11Q-1.500 1.500 -11 0Q-1.500 -1.500 0 -11Z';
/** The outer group puts it in its place, the inner one moves. */
const at = (x: number, y: number, s: number, n: number, d: string, className: string) => (
  <g key={n} transform={`translate(${x} ${y}) scale(${s})`}>
    <path className={className} style={{ '--k': n } as React.CSSProperties} d={d} />
  </g>
);

const AIR = {
  hearts: [at(28, 70, 1.3, 0, HEART, 'heart float'), at(214, 54, 1.6, 1, HEART, 'heart float'), at(196, 14, 1, 2, HEART, 'heart float')],
  sparks: [at(24, 60, 1.2, 0, SPARK, 'gold twinkle'), at(218, 40, 1.5, 1, SPARK, 'gold twinkle'), at(204, 82, 0.8, 2, SPARK, 'gold twinkle')],
  spark: [at(222, 112, 1.1, 0, SPARK, 'gold twinkle'), at(178, 118, 0.7, 1, SPARK, 'gold twinkle')],
  joy: [at(70, 142, 1, 0, 'M0 0q-9 2 -11 10q8 3 11 -10z', 'tear hop'), at(170, 142, 1, 1, 'M0 0q9 2 11 10q-8 3 -11 -10z', 'tear hop')],
  /* seven bits of paper, one a day */
  paper: [22, 56, 92, 124, 158, 190, 220].map((x, i) =>
    at(x, 6 + ((i * 17) % 23), 1, i, i % 2 ? 'M-6 -4L5 -6L6 4L-5 6Z' : 'M-5 -6L6 -3L3 6L-6 4Z', `bit fall${i === 3 ? ' today' : i % 2 ? '' : ' lit'}`),
  ),
  notes: [
    at(24, 84, 1, 0, 'M-3 9a4.500 3.600 0 1 1 -1 -2V-11l11 -3v6l-8 2.200z', 'note float'),
    at(222, 62, 1.15, 1, 'M-3 9a4.500 3.600 0 1 1 -1 -2V-11l11 -3v6l-8 2.200z', 'note float'),
  ],
  flush: <path className="flush" d="M78 158l5 -8M86 159l5 -8M149 159l5 -8M157 158l5 -8" />,
  what: (
    <g className="bob">
      <path className="ask" d="M196 34q1 -13 13 -13t13 12q0 8 -8 12q-5 3 -5 9" />
      <circle className="ask-dot" cx="209" cy="67" r="4" />
    </g>
  ),
  drop: at(182, 92, 1.1, 0, 'M0 -13Q10 0 10 6A10 10 0 0 1 -10 6Q-10 0 0 -13Z', 'tear slide'),
  tears: (
    <g>
      <path className="tear stream" d="M86 143q-6 10 -7 30q6 5 13 1q1 -18 5 -29z" />
      <path className="tear stream" d="M154 143q6 10 7 30q-6 5 -13 1q-1 -18 -5 -29z" />
      {[at(66, 172, 0.7, 0, 'M0 -11Q8 0 8 5A8 8 0 0 1 -8 5Q-8 0 0 -11Z', 'tear splash'), at(174, 172, 0.7, 1, 'M0 -11Q8 0 8 5A8 8 0 0 1 -8 5Q-8 0 0 -11Z', 'tear splash')]}
    </g>
  ),
  huff: (
    <g>
      <g className="bob">
        <path className="vein" d="M190 58q8 0 8 -8M204 50q0 8 8 8M212 64q-8 0 -8 8M198 72q0 -8 -8 -8" />
      </g>
      <path className="puff" d="M176 176q10 -8 20 -2q10 -2 10 7q-2 8 -12 6q-12 5 -18 -11z" />
    </g>
  ),
  gloom: <path className="gloom" d="M92 112v12M102 112v16M138 112v16M148 112v12" />,
  stars: (
    <g className="orbit">
      {[at(52, 40, 0.9, 0, SPARK, 'gold'), at(120, 14, 1.1, 1, SPARK, 'gold'), at(188, 40, 0.9, 2, SPARK, 'gold')]}
    </g>
  ),
  zzz: (
    <g className="zzz">
      <path d="M186 60h14l-14 16h14" />
      <path d="M208 34h10l-10 12h10" />
    </g>
  ),
};

interface AnnieProps {
  mood?: Mood;
  /** 0 is Monday. Without it no leaf is lit. */
  day?: number;
  size?: number;
  /** Only her head, for small places. */
  head?: boolean;
  label?: string;
  className?: string;
  /** For Friend.tsx, which moves her. */
  at?: Ref<SVGSVGElement>;
  onClick?: () => void;
}

export function Annie({ mood = 'hello', day, size = 200, head, label, className = '', at: ref, onClick }: AnnieProps) {
  const look: Look = LOOKS[mood];
  const arms = ARMS[look.arms];
  const [left, right] = look.eyes === 'wink' ? [EYE.open, EYE.glad] : [EYE[look.eyes], EYE[look.eyes]];
  const brow = look.brows && BROW[look.brows];
  // Looking to one side is the one thing both eyes do the same way.
  const same = look.eyes === 'open' || look.eyes === 'side' || look.eyes === 'wet' || look.eyes === 'half' || look.eyes === 'wink';
  const air = look.air && AIR[look.air];
  return (
    <svg
      ref={ref}
      onClick={onClick}
      className={`annie ${mood} ${className}`}
      width={size}
      height={head ? size * 0.86 : size * 1.25}
      viewBox={head ? '8 8 224 192' : '0 0 240 300'}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {!head && <ellipse className="ground" cx="120" cy="287" rx="58" ry="6" />}
      <g className="whole">
        {!head && (
          <g className="body">
            <path className="boot" d="M97 262h18v19q0 5-5 5H93q-7 0-5-6z" />
            <path className="boot" d="M143 262h-18v19q0 5 5 5h17q7 0 5-6z" />
            <path className="dress" d="M120 176L88 270h64z" />
            {arms.back}
            {/* the A */}
            <path className="paper" d="M110 164h10v26L94 272H56z" />
            <path className="paper dim" d="M130 164h-10v26l26 82h38z" />
            <circle className="dot" cx="120" cy="226" r="9" />
            {arms.mid}
          </g>
        )}
        <g className="head">
          <g className="turn">
            <path
              className="back"
              d="M120 38C72 38 48 74 48 116l-7 50q32 24 79 24t79 -24l-7 -50C192 74 168 38 120 38Z"
            />
            <path className="skin" d="M66 112q0 -40 54 -40t54 40v16q0 46 -54 52q-54 -6 -54 -52z" />
            <g className="face">
              <ellipse className={look.red ? 'blush red' : 'blush'} cx="80" cy="155" rx="10" ry="6" />
              <ellipse className={look.red ? 'blush red' : 'blush'} cx="160" cy="155" rx="10" ry="6" />
              <g className="eyes">
                <g transform={same ? 'translate(95 137)' : 'translate(95 137) scale(-1 1)'}>{left}</g>
                <g transform="translate(145 137)">{right}</g>
              </g>
              {MOUTH[look.mouth]}
            </g>
            <g className="week">
              {LEAVES.map((d, i) => (
                <path
                  key={i}
                  d={d}
                  className={`leaf${LIT[i] ? ' lit' : ''}${i === day ? ' today' : ''}`}
                  style={{ '--n': i - 3 } as React.CSSProperties}
                />
              ))}
            </g>
            {/* over the hair, as they always are */}
            {brow && (
              <g className="face">
                <path className="line thin" transform="translate(95 137) scale(-1 1)" d={look.brows === 'one' ? 'M-9 -20h18' : brow} />
                <path className="line thin" transform="translate(145 137)" d={brow} />
              </g>
            )}
            {mood === 'listening' && (
              <g className="phones">
                <path className="band" d="M44 130C40 60 76 26 120 26s80 34 76 104" />
                <rect className="cup" x="30" y="118" width="24" height="42" rx="12" />
                <rect className="cup" x="186" y="118" width="24" height="42" rx="12" />
              </g>
            )}
            {(look.air === 'flush' || look.air === 'tears' || look.air === 'gloom' || look.air === 'joy' || look.air === 'drop') && air}
            {!head && arms.front}
            {!head && look.arms === 'eyes' && (
              <>
                <Cover />
                <Cover right />
              </>
            )}
          </g>
        </g>
      </g>
      {!(look.air === 'flush' || look.air === 'tears' || look.air === 'gloom' || look.air === 'joy' || look.air === 'drop') && air}
    </svg>
  );
}
