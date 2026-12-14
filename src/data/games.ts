// 游戏注册表 —— 加新游戏只加一条记录 + 放一份 public/game/<slug>/
export interface Game {
  slug: string;
  title: string;
  seoTitle: string;
  description: string;
  intro: string;
  embed: string;
  height: number;
  tags: string[];
  controls: { label: string; value: string }[];
  tile: string;
  /** 一句话说明，卡片和游戏页副标题用（不超过 90 字符） */
  blurb: string;
  /** 页面里游戏框的最大宽度 */
  frameWidth?: number;
  /** 首页货架上是否露出（未改成全屏玩法的游戏先藏起来） */
  shelf?: boolean;
  live: boolean;
  credit?: string;
}

export const games: Game[] = [
  {
    slug: 'paint-war',
    title: 'Paint War',
    seoTitle: 'Paint War — Paint an Army, Hold the Pit',
    description:
      'Hold the mouse and scribble: every swipe paints soldiers — fire mage, archer, swordsman, axeman, mounted knight. All five kinds fight each other, eight of a kind that stay together for eight seconds fuse into a giant, and you can draw fences that block them and scatter mines that blow up anyone who steps on them — including your own side.',
    intro: 'This one is a fight you can lose: the pit keeps sending enemies at your line, and every swipe paints more of your own troops. Nothing on the field at the start — scribble to paint your own army. Every swipe keeps dropping soldiers. Each kind is its own side. Mages lob short-range fire that splashes over a wide area, archers snipe from far away, knights charge, swordsmen are quick and carry a shield that soaks up most of an arrow or fireball, and axemen hit hard and slow but have the most health of the foot troops. Eight of one kind that stay grouped for eight seconds fuse into a giant: a huge fire ring, a giant arrow, a sweeping greatsword, a giant axe, or a battering charge. Switch to the fence tool and drag to draw wooden walls (lines or closed rings) that units chew through, or the mine tool to scatter mines — friendly fire included.',
    blurb: 'Scribble a squad, then survive the waves. Fuse eight of a kind into a giant.',
    frameWidth: 960,
    embed: '/game/paint-war/',
    tile: '/tiles/paint-war.jpg',
    height: 560,
    tags: ['sandbox', 'brawl', 'toy'],
    controls: [
      { label: 'Paint', value: 'hold the mouse down and scribble — soldiers keep coming (nothing on the field at the start)' },
      { label: 'Challenge', value: '8 waves of enemies, ink to spend, and one upgrade card to pick after every wave — beat it for a rank and a score' },
      { label: 'Fuse', value: 'keep eight of one kind together for eight seconds and they merge into a giant' },
      { label: 'Fence', value: 'pick the fence tool and drag to draw a wall — line or circle, it has hit points and gets smashed' },
      { label: 'Mine', value: 'pick the mine tool and drag to scatter mines — anyone who steps on one gets blown up, friends included' },
      { label: 'Watch', value: 'every kind is its own side — mages and archers snipe from range, knights charge, swordsmen block missiles with their shields' },
    ],
    live: true,
  },
  {
    slug: 'draw-battle',
    title: 'Draw Battle',
    seoTitle: 'Draw Battle — paint two armies and watch them fight',
    description:
      'Paint a little army with your mouse, paint the other side, and watch them go at each other. Five unit types, walls that soak damage and mines that blow up whoever steps on them. No start button and nothing to read first.',
    intro:
      'There is one idea here: the game starts the moment two sides can see each other, so you build the fight by painting it. Foot soldiers trade blows, archers and mages shoot from behind the line, brutes hit slowly and terribly hard, knights sprint in. Drop a wall to delay the charge, mine the approach, then paint the other colour and try to break your own setup. Everything is one drag away — the brush is the whole interface.',
    blurb: 'Paint an army. Paint the other one. They fight the second they meet.',
    frameWidth: 1000,
    embed: '/game/draw-battle/',
    tile: '/tiles/draw-battle.jpg',
    height: 640,
    tags: ['drawing', 'battle', 'sandbox'],
    controls: [
      { label: 'Paint', value: 'drag on the field with a unit selected — every stroke drops a rank of them' },
      { label: 'Erase', value: 'right-drag (or two-finger drag) removes whatever is under the brush' },
      { label: 'Brush', value: 'scroll to make the brush thinner or wider' },
      { label: 'Switch sides', value: 'Blue / Red at the bottom left picks which army you are painting' },
      { label: 'Walls', value: 'drop walls between the armies — troops stop and chew through them' },
      { label: 'Mines', value: 'mines blow up anyone who walks over them, including your own side' },
      { label: 'Keys', value: 'space pauses, C clears the field, M mutes, 1-7 pick a tool' },
    ],
    live: true,
  },
  {
    slug: 'draw-beast',
    title: 'Draw Beast',
    seoTitle: 'Draw Beast — draw a creature, it fights for you',
    description:
      'Draw one creature on a pad and it becomes a fighter. A fat filled body is health and armour, zig-zag edges are damage that cuts through blocks, thin lightweight outlines are fast. Then climb five opponents, each built to punish a different lazy drawing.',
    intro:
      'The drawing is the stat block. Filled area becomes health, line thickness becomes armour, the raggedness of your outline becomes damage and armour-piercing, and anything small and thin gets speed and dodge instead. Nothing is drawn for you: the creature on the pad is the creature in the fight, scaled up and swinging. Five opponents wait in order — Pip teaches you the controls, Thistle punishes armour stacking, Chonk blocks seven damage off every hit so smooth bodies cannot hurt it, Vex outruns anything heavy, and Warden heals faster than a lazy drawing can hit. When you lose, the game tells you exactly which part of the drawing lost it.',
    blurb: 'Draw one creature. Solid is tanky, spiky hits hard, thin is fast. Five opponents.',
    frameWidth: 980,
    frameHint: 'Draw straight onto the pad. The beast in the fight is exactly what you drew.',
    embed: '/game/draw-beast/',
    tile: '/tiles/draw-beast.jpg',
    height: 620,
    tags: ['drawing', 'battle', 'creature'],
    controls: [
      { label: 'Draw', value: 'drag on the pad — stats and a build grade update as you go' },
      { label: 'Shape', value: 'colour the inside in for health, thicken the outline for armour, zig-zag the edge for damage' },
      { label: 'Colour', value: 'five ink colours, purely for you' },
      { label: 'Fight', value: 'pick a fight, then choose an opponent from the ladder' },
      { label: 'Ladder', value: 'five opponents unlock one at a time; each punishes a different lazy shape' },
      { label: 'After', value: 'the result screen tells you which stat lost the fight, not just that you lost' },
    ],
    live: true,
  },
];

export function getGame(slug: string): Game | undefined {
  return games.find((g) => g.slug === slug && g.live);
}

export const liveGames = games.filter((g) => g.live);
