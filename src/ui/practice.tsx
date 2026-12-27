// Le tutoriel jouable : les vrais écrans du jeu, une table de robots et un guide qui montre quoi toucher.
import { useMemo, useState } from 'preact/hooks';
import { EXTRAS, INTRO, LESSONS, OTHER_STEP } from '../content/lesson';
import { nextLesson, startLesson, strayed } from '../engine/lesson';
import { GameError, setPlan, viewFor } from '../engine';
import type { Action, GameState } from '../engine/types';
import type { ToHost } from '../net/messages';
import { Emo, Face } from './art';
import { Button, euros, TableContext, type Table } from './kit';
import { Manage } from './manage';
import { Reveal } from './reveal';
import { shareLink } from './share';
import { play } from './sound';
import { loadPrefs, storePrefs } from './storage';

export const LESSON_HASH = '#tuto';
export const isLessonUrl = (): boolean => location.hash.toLowerCase() === LESSON_HASH;
const lessonLink = (): string => `${location.origin}${location.pathname}${LESSON_HASH}`;

interface Props { onClose: () => void; say: (text: string) => void }

export function Practice({ onClose, say }: Props) {
  const [stage, setStage] = useState<'intro' | 'play' | 'end'>('intro');
  const [game, setGame] = useState<GameState>(() => startLesson(loadPrefs()));
  const begin = () => { setGame(startLesson(loadPrefs())); setStage('play'); };
  const next = () => {
    const after = nextLesson(game);
    if (after) return setGame(after);
    storePrefs({ tutorial: true });
    play('coin');
    setStage('end');
  };
  return (
    <div class="practice" role="dialog" aria-modal="true" aria-label="Partie d’entraînement">
      {stage === 'intro' && <Intro onStart={begin} onClose={onClose} />}
      {stage === 'play' && <Round game={game} onGame={setGame} onNext={next} onClose={onClose} say={say} />}
      {stage === 'end' && <Ending cash={game.players[0].cash} onAgain={begin} onClose={onClose} say={say} />}
    </div>
  );
}

function Intro({ onStart, onClose }: { onStart: () => void; onClose: () => void }) {
  return (
    <main class="screen lesson-card">
      <button type="button" class="link skip" onClick={onClose}>Fermer</button>
      <div class="lesson-face"><Face id="cocktail" size={170} mood="smug" /></div>
      <h1 class="title">{INTRO.title}</h1>
      <p class="lead">Le but : finir avec le plus d’argent.</p>
      <p class="lead">{INTRO.text}</p>
      <footer class="dock"><Button big tone="yolk" onPress={onStart}>C’est parti</Button></footer>
    </main>
  );
}

function Round({ game, onGame, onNext, onClose, say }: Props & { game: GameState; onGame: (game: GameState) => void; onNext: () => void }) {
  const [refusals, setRefusals] = useState(0);
  const [nudge, setNudge] = useState<string | null>(null);
  const { id } = game.players[0];
  const view = useMemo(() => viewFor(game, id, 0), [game, id]);
  const lesson = LESSONS[game.round - 1];
  const picked = view.plan?.length ?? 0;
  const beat = game.phase === 'manage' ? lesson.beats[picked] : undefined;

  const plan = (choice: unknown) => {
    const actions = (Array.isArray(choice) ? choice : []) as Action[];
    const wrong = strayed(game.round, actions);
    if (wrong >= 0) { setNudge(lesson.beats[wrong].nudge); setRefusals((n) => n + 1); return; }
    try { onGame(setPlan(game, id, actions.length ? actions : null)); setNudge(null); } catch (error) {
      if (!(error instanceof GameError)) throw error;
      setNudge(error.message); setRefusals((n) => n + 1);
    }
  };
  const send = (message: ToHost) => {
    if (message.t === 'plan') plan(message.plan);
    if (message.t === 'skip') onNext();
  };
  const step = view.steps[view.step];
  const text = nudge ?? beat?.text ?? (game.phase === 'manage' ? lesson.ready : step?.k === 'market' ? lesson.market : (step?.k === 'trick' && lesson.trick) || OTHER_STEP);
  const table: Table = { view, deadline: null, refusals, isHost: true, code: '', send, openRules: () => undefined, say };
  return (
    <TableContext.Provider value={table}>
      <aside class={`coach ${nudge ? 'nudge' : ''}`}>
        <div class="coach-top"><b>{game.round}/{LESSONS.length} · {lesson.title}</b><button type="button" class="link" onClick={onClose}>Quitter</button></div>
        <div class="coach-say" key={text}><Face id="cocktail" size={58} mood={nudge ? 'panic' : 'smug'} /><p aria-live="polite">{text}</p></div>
      </aside>
      <div class="stage" data-focus={beat?.focus ?? 'none'}>
        {game.phase === 'manage' ? <Manage key={game.round} /> : <Reveal />}
        {game.phase === 'manage' && !beat && <div class="coach-go"><Button big tone="yolk" onPress={onNext}>Voir ce qui se passe</Button></div>}
      </div>
    </TableContext.Provider>
  );
}

function Ending({ cash, onAgain, onClose, say }: Props & { cash: number; onAgain: () => void }) {
  const share = async () => { const message = await shareLink({ text: 'Deux minutes pour apprendre à jouer avant ce soir :', url: lessonLink(), fallback: lessonLink() }); if (message) say(message); };
  return (
    <main class="screen lesson-card done">
      <h1 class="title">Tu sais jouer !</h1>
      <p class="lead">{euros(cash)} en trois manches. Avec de vrais voisins, ce sera moins facile. Tu découvriras aussi :</p>
      <ul class="extras">{EXTRAS.map((x) => <li key={x.title}><Emo>{x.icon}</Emo><span><b>{x.title}</b>{x.text}</span></li>)}</ul>
      <footer class="dock">
        <Button big tone="yolk" onPress={onClose}>Jouer pour de vrai</Button>
        <div class="links"><button type="button" class="link" onClick={() => void share()}>Envoyer ce tutoriel</button><button type="button" class="link" onClick={onAgain}>Recommencer</button></div>
      </footer>
    </main>
  );
}
