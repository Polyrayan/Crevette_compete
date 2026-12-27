import { useState } from 'preact/hooks';
import { AVATARS } from '../content/avatars';
import { cleanCode } from '../net/peer';
import { Creature, Face } from './art';
import { Button } from './kit';
import { play, unlock } from './sound';
import { loadPrefs, storePrefs } from './storage';

interface Props {
  code: string; notice: string | null; resumeHost: string | null; resumeSeat: { code: string; name: string } | null;
  onCreate: (who: { name: string; avatar: string }) => void; onJoin: (who: { name: string; avatar: string; code: string }) => void;
  onResumeHost: () => void; onResumeSeat: () => void; onRules: () => void; onLearn: () => void; onScreen: () => void;
}

export function Logo() {
  return (
    <div class="logo">
      <div class="logo-shrimp"><Creature species="crevette" tint="rose" size={150} /></div>
      <h1><span class="logo-a"><i>Les</i>Crevettes</span><span class="logo-b">de Compète</span></h1>
      <p>Produit de la baie · Élevé en plein air · Vendu sans scrupule</p>
    </div>
  );
}

export function Home(props: Props) {
  const prefs = loadPrefs();
  const [mode, setMode] = useState<'menu' | 'create' | 'join'>(props.code ? 'join' : 'menu');
  const [name, setName] = useState(prefs.name);
  const [code, setCode] = useState(props.code);
  const [index, setIndex] = useState(() => Math.max(0, prefs.avatar ? AVATARS.findIndex((a) => a.id === prefs.avatar) : Math.floor(Math.random() * AVATARS.length)));
  const avatar = AVATARS[index];
  const turn = (by: number) => { unlock(); play('plop'); setIndex((i) => (i + by + AVATARS.length) % AVATARS.length); };
  const ready = name.trim().length > 0 && (mode === 'create' || code.length === 4);
  const go = () => {
    if (!ready) return;
    unlock();
    storePrefs({ name: name.trim(), avatar: avatar.id });
    if (mode === 'create') props.onCreate({ name, avatar: avatar.id }); else props.onJoin({ name, avatar: avatar.id, code });
  };

  if (mode === 'menu') {
    return (
      <main class="screen home">
        <Logo />
        {props.notice && <p class="notice" role="alert">{props.notice}</p>}
        <div class="home-actions">
          {props.resumeHost && <Button big tone="sea" onPress={props.onResumeHost}>Reprendre ma table {props.resumeHost}</Button>}
          {props.resumeSeat && <Button big tone="sea" onPress={props.onResumeSeat}>Retourner à la table {props.resumeSeat.code}</Button>}
          <Button big tone="yolk" onPress={() => setMode('create')}>Créer une partie</Button>
          <Button big tone="cream" onPress={() => setMode('join')}>Rejoindre</Button>
          <Button big tone="plum" onPress={props.onLearn}>Apprendre à jouer · 2 min</Button>
          <div class="links"><button type="button" class="link" onClick={props.onRules}>Règles en bref</button><button type="button" class="link" onClick={props.onScreen}>Cet écran est la télé</button></div>
        </div>
        <p class="fine">4 à 12 joueurs, chacun son téléphone, moins de 30 minutes</p>
      </main>
    );
  }
  return (
    <main class="screen home form">
      <button type="button" class="round back" aria-label="Retour" onClick={() => setMode('menu')}>‹</button>
      <h1 class="title">{mode === 'create' ? 'Nouvelle table' : 'À table !'}</h1>
      {props.notice && <p class="notice" role="alert">{props.notice}</p>}
      <form onSubmit={(e) => { e.preventDefault(); go(); }}>
        <div class="mirror">
          <button type="button" class="round" aria-label="Crevette précédente" onClick={() => turn(-1)}>‹</button>
          <div class="mirror-face" key={avatar.id} style={{ '--tint': avatar.color }}><Face id={avatar.id} size={158} /></div>
          <button type="button" class="round" aria-label="Crevette suivante" onClick={() => turn(1)}>›</button>
        </div>
        <p class="mirror-name" aria-live="polite">{avatar.name}</p>
        {mode === 'join' && (
          <label class="field">
            <span>Code de la table</span>
            <input class="code-input" value={code} onInput={(e) => setCode(cleanCode(e.currentTarget.value))} placeholder="BCDF" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck={false} maxLength={4} inputMode="text" />
          </label>
        )}
        <label class="field">
          <span>Ton pseudo</span>
          <input value={name} onInput={(e) => setName(e.currentTarget.value)} placeholder="Tata Suzanne" maxLength={12} autocomplete="nickname" enterkeyhint="go" />
        </label>
        <Button big tone="yolk" disabled={!ready} onPress={go}>{mode === 'create' ? 'Ouvrir la table' : 'Rejoindre la table'}</Button>
      </form>
    </main>
  );
}
