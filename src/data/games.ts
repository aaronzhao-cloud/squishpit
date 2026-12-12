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
  live: boolean;
  credit?: string;
}

export const games: Game[] = [
  {
    slug: 'draw-battle',
    title: 'Draw Battle',
    seoTitle: 'Draw Battle — Doodle a Fighter and Watch It Fight',
    description:
      'Draw a little creature, and it fights for you. No instructions, no account, no download. Made for two minutes of nonsense.',
    intro: 'Draw something. It fights. That is the whole game.',
    embed: '/game/draw-battle/',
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
