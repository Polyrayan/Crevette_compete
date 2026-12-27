/** 12 crevettes. Chacune a sa couleur et ses accessoires pour être reconnue de loin. */
export interface Avatar { id: string; name: string; color: string; hat?: 'marin' | 'cire' | 'paille' | 'toque' | 'fleur'; glasses?: boolean; moustache?: boolean; scarf?: string }
export const AVATARS: Avatar[] = [
  { id: 'cocktail', name: 'Cocktail', color: '#ff7f6b', hat: 'marin' },
  { id: 'wasabi', name: 'Wasabi', color: '#8fc95b', moustache: true, scarf: '#e8503a' },
  { id: 'mayo', name: 'Mayo', color: '#ffd75e', glasses: true },
  { id: 'bisque', name: 'Bisque', color: '#e8503a', hat: 'cire' },
  { id: 'lagon', name: 'Lagon', color: '#4cc3d9', hat: 'paille', moustache: true },
  { id: 'guimauve', name: 'Guimauve', color: '#ffa9c6', hat: 'fleur' },
  { id: 'myrtille', name: 'Myrtille', color: '#7d86e8', hat: 'marin', glasses: true, moustache: true },
  { id: 'tempura', name: 'Tempura', color: '#f0a04b', hat: 'toque' },
  { id: 'aioli', name: 'Aïoli', color: '#efe3c2', scarf: '#2f6fb5', glasses: true },
  { id: 'menthe', name: 'Menthe', color: '#63d3a6', scarf: '#ffd75e' },
  { id: 'violette', name: 'Violette', color: '#b98be0', hat: 'paille', scarf: '#ff7f6b' },
  { id: 'fumee', name: 'Fumée', color: '#a9b4bd', hat: 'cire', glasses: true, moustache: true },
];
export const BOT_NAMES = ['Robocrabe', 'Capitaine Vis', 'Homardino', 'Turbo-Bigorneau', 'Docteur Palourde', 'Crabotron', 'Sergent Boulon', 'Écrouvisse', 'Bip-Bip', 'Poulpinou', 'Sir Clapotis'];
