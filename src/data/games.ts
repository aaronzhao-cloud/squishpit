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
  /** 首页货架上是否露出（未改成全屏玩法的游戏先藏起来） */
  shelf?: boolean;
  live: boolean;
  credit?: string;
}

export const games: Game[] = [
  {
    slug: 'pop-pit',
    title: 'Pop Pit',
    seoTitle: 'Pop Pit — Drop Doodle Creatures and Watch Them Brawl',
    description:
      'Pick a creature, tap the ground, and watch a pile of doodles fight each other. No instructions, no account, no download.',
    intro: 'Tap the ground. They fight each other. That is the whole game.',
    embed: '/game/pop-pit/',
    tile: '/tiles/pop-pit.jpg',
    height: 470,
    tags: ['sandbox', 'brawl', 'toy'],
    controls: [
      { label: 'Pick', value: 'choose a creature in the tray at the bottom' },
      { label: 'Drop', value: 'tap or click anywhere on the ground' },
      { label: 'Watch', value: 'they chase and hit each other on their own' },
    ],
    live: true,
  },
  {
    slug: 'draw-battle',
    title: 'Draw Battle',
    seoTitle: 'Draw Battle — Doodle a Fighter and Watch It Fight',
    description:
      'Draw a little creature, and it fights for you. No instructions, no account, no download. Made for two minutes of nonsense.',
    intro: 'Draw something. It fights. That is the whole game.',
    embed: '/game/draw-battle/',
    tile: '/tiles/draw-battle.jpg',
    shelf: false,
    height: 580,
    tags: ['drawing', 'battle', 'toy'],
    controls: [
      { label: 'Draw', value: 'drag on the pad with mouse or finger' },
      { label: 'Fight', value: 'hit the Fight button, then watch' },
      { label: 'Again', value: 'tap anywhere to rematch' },
    ],
    live: true,
  },
];

export function getGame(slug: string): Game | undefined {
  return games.find((g) => g.slug === slug && g.live);
}

export const liveGames = games.filter((g) => g.live);
