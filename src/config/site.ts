// 站点全局配置 —— 换站只改这里，页面不用动
export const site = {
  name: 'DoodlePop',
  brandHtml: 'Doodle<span>Pop</span>',
  domain: 'https://doodlepop.pages.dev',
  locale: 'en',
  defaultGame: 'draw-battle',
  email: 'zhaoshaolong101@gmail.com',
  tagline: 'Silly little games with no instructions. Draw it, poke it, watch it go.',
  nav: [
    { label: 'Play', href: '/play/' },
    { label: 'Games', href: '/games/' },
    { label: 'About', href: '/about/' },
  ],
  footerLinks: [
    { label: 'Games', href: '/games/' },
    { label: 'Privacy', href: '/privacy/' },
    { label: 'Terms', href: '/terms/' },
    { label: 'Contact', href: '/contact/' },
  ],
  adsEnabled: false,
  adsenseClientId: '',
  credit: 'Built from scratch. No instructions, no accounts, no saving throw.',
};

export type Site = typeof site;
