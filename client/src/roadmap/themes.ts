export type DecorKind = 'network' | 'growth' | 'compass' | 'balance';

export interface RoadmapTheme {
  slug: string;
  decor: DecorKind;
  /** Active-route gradient, start → end. */
  from: string;
  to: string;
  /** Soft glow / mint highlight. */
  glow: string;
  /** Primary and secondary campaign colours. */
  primary: string;
  secondary: string;
  /** UI string key naming the Z ("The Connected Z"). */
  tagKey: string;
}

export const THEMES: Record<string, RoadmapTheme> = {
  midnimo: { slug: 'midnimo', decor: 'network', from: '#0B7A42', to: '#25B86A', glow: '#9BE3BC', primary: '#109C55', secondary: '#D8F3E5', tagKey: 'zConnected' },
  horumar: { slug: 'horumar', decor: 'growth', from: '#1E5FA8', to: '#25B86A', glow: '#9CCBF0', primary: '#1E6FB8', secondary: '#25B86A', tagKey: 'zGrowing' },
  hoggaan: { slug: 'hoggaan', decor: 'compass', from: '#075B38', to: '#D7B66B', glow: '#F1DFA8', primary: '#075B38', secondary: '#D7B66B', tagKey: 'zGuiding' },
  cadaalad: { slug: 'cadaalad', decor: 'balance', from: '#0E8C8C', to: '#25B86A', glow: '#9AE0DA', primary: '#0E8C8C', secondary: '#25B86A', tagKey: 'zBalanced' },
};

export const themeFor = (slug: string): RoadmapTheme => THEMES[slug] ?? THEMES.midnimo;
