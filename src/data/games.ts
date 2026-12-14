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
    slug: 'paint-war',
    title: 'Paint War',
    seoTitle: 'Paint War — Paint an Army, Watch It Fight Itself',
    description:
      'Hold and drag anywhere to paint soldiers: mage, archer, swordsman, axeman and mounted knight. Each kind is its own side, they roam the whole field, mages and archers shoot from range, and knights flatten people with a charge.',
    intro: 'Drag across the field. Every swipe paints another soldier, and all five kinds fight each other. Mages and archers keep their distance and shoot; knights build up a charge and bowl through whoever is in front; swordsmen and axemen have to close in.',
    embed: '/game/paint-war/',
    tile: '/tiles/paint-war.jpg',
    height: 470,
    tags: ['sandbox', 'brawl', 'toy'],
    controls: [
      { label: 'Pick', value: 'choose one of five fighters in the tray at the bottom' },
      { label: 'Paint', value: 'hold the mouse down and drag — a soldier appears every few pixels' },
      { label: 'Watch', value: 'every kind is its own side — mages and archers snipe from range, knights charge' },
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
