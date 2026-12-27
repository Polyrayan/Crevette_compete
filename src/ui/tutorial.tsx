// Les règles en bref : six cartes, passables à tout moment. Le tutoriel jouable est dans practice.tsx.
import { useState } from 'preact/hooks';
import { Creature, Emo, Face, Icon } from './art';
import { CONFIG } from '../config';
import { Button } from './kit';

const PAGES = [
  { art: <div class="tuto-art"><Creature species="crevette" tint="doree" size={110} /><Creature species="huitre" size={90} /><Creature species="crevette" tint="bleue" size={90} /></div>, title: 'Deviens riche', text: 'Tu élèves des crevettes. À la fin, la plus grosse caisse gagne : ce qui n’est pas vendu ne compte pas.' },
  { art: <div class="tuto-art icons">{['raise', 'sell', 'cook', 'build', 'trick'].map((n) => <Icon key={n} name={n} size={58} />)}</div>, title: 'Deux choix par manche', text: 'Tout le monde choisit en secret, en même temps. Élève, cuisine, vends, agrandis… ou fais une crasse.' },
  { art: <div class="tuto-art"><Face id="mayo" size={86} /><Face id="cocktail" size={86} mood="panic" /><Face id="bisque" size={86} /></div>, title: 'Vends ce que les autres ne vendent pas', text: 'Seul à vendre : prix fort. Tous en même temps : prix cassés. Alors parlez, promettez, mentez.' },
  { art: <div class="tuto-art"><Creature species="moule" level={1} size={120} /></div>, title: 'Guette la commande du jour', text: `À chaque manche, les clients s’arrachent une espèce, annoncée la veille : prix x ${CONFIG.order.factor}, sauf pour le luxe. Tout le monde le sait. C’est bien le problème.` },
  { art: <div class="tuto-art steps">{([0, 1, 2] as const).map((level) => <span key={level}><Creature species="crevette" tint="rose" level={level} size={84} /><b>{CONFIG.species.crevette.price * CONFIG.transform.factor ** level} €</b></span>)}</div>, title: 'Cuisine, puis recuisine', text: 'Chaque passage en cuisine triple le prix. Au deuxième, c’est du luxe : le vrai secret des grosses fortunes.' },
  { art: <div class="tuto-art"><Face id="fumee" size={120} mood="smug" /><Emo>🧪</Emo><Face id="guimauve" size={120} mood="panic" /></div>, title: 'Les coups bas sont anonymes', text: 'La victime peut payer une enquête. Et trois fois par partie, la table vote après les choix : de quoi tout chambouler.' },
];

export function Tutorial({ onClose, onPractice }: { onClose: () => void; /** Absent pendant une partie : on n'a pas le temps de s'entraîner. */ onPractice?: () => void }) {
  const [page, setPage] = useState(0);
  const last = page === PAGES.length - 1;
  const { art, title, text } = PAGES[page];
  return (
    <div class="tutorial" role="dialog" aria-modal="true" aria-label="Comment on joue">
      <button type="button" class="link skip" onClick={onClose}>Passer</button>
      <div class="tuto-page" key={page}>{art}<h1 class="title">{title}</h1><p>{text}</p></div>
      <div class="dots" aria-hidden="true">{PAGES.map((_, i) => <i key={i} class={i === page ? 'on' : ''} />)}</div>
      <Button big tone="yolk" onPress={() => (last ? onClose() : setPage(page + 1))}>{last ? 'À l’eau !' : 'Suivant'}</Button>
      {onPractice && <button type="button" class="link" onClick={onPractice}>Plutôt essayer pour de faux · 2 min</button>}
    </div>
  );
}
