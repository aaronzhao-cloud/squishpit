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
    intro: 'Nothing on the field at the start — scribble to paint your own army. Every swipe keeps dropping soldiers. Each kind is its own side. Mages lob short-range fire that splashes over a wide area, archers snipe from far away, knights charge, swordsmen are quick and carry a shield that soaks up most of an arrow or fireball, and axemen hit hard and slow but have the most health of the foot troops. Eight of one kind that stay grouped for eight seconds fuse into a giant: a huge fire ring, a giant arrow, a sweeping greatsword, a giant axe, or a battering charge. Switch to the fence tool and drag to draw wooden walls (lines or closed rings) that units chew through, or the mine tool to scatter mines — friendly fire included.',
    blurb: 'Scribble an army. Five kinds of soldiers fight each other. You cannot steer them.',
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
    seoTitle: 'Draw Battle — the shape you draw decides the fight',
    description:
      'Draw a creature and it becomes a fighter. Fill a big fat body and you get armour and health; add spikes and you trade health for damage that pierces armour. Hollow outlines and scattered scribbles fall apart. One of three opponents will punish whatever you failed to draw.',
    intro:
      'What you draw is what you fight with, so the drawing matters. A solid fat body gives you 45% armour and a big health pool — that is the answer to Vex, who dodges light attackers. A spiky body gets big hits that punch through Chonk, who shrugs off 8 damage from every tap. One connected body that fills the box earns an S build grade; a hasty scribble earns a D and loses to everyone. The build chip under the pad shows your grade and tells you what is missing.',
    blurb: 'Draw one creature. The shape becomes its stats. Three opponents, three counters.',
    frameWidth: 780,
    embed: '/game/draw-battle/',
    tile: '/tiles/draw-battle.jpg',
    height: 580,
    tags: ['drawing', 'battle', 'toy'],
    controls: [
      { label: 'Draw', value: 'drag on the pad — stat chips and a build grade update live' },
      { label: 'Build', value: 'fill a big body for armour, add spikes for damage; the chip tells you what is weak' },
      { label: 'Pick', value: 'Pip ★ is a pushover, Chonk ★★ blocks small hits, Vex ★★★ dodges light bodies' },
      { label: 'Fight', value: 'hit Fight, then watch it brawl' },
      { label: 'Smash', value: 'rage fills as you land hits — spend it for a big blow' },
      { label: 'Again', value: 'tap anywhere to rematch' },
    ],
    live: true,
  },
];

export function getGame(slug: string): Game | undefined {
  return games.find((g) => g.slug === slug && g.live);
}

export const liveGames = games.filter((g) => g.live);
