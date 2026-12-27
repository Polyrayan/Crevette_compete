import '@fontsource/shrikhand/latin-400.css';
import '@fontsource/shrikhand/latin-ext-400.css';
import '@fontsource-variable/bricolage-grotesque/wdth.css';
import './styles/base.css';
import './styles/screens.css';
import { render } from 'preact';
import './styles/tv.css';
import { App } from './ui/app';
import { Rescue } from './ui/rescue';
import { isTvUrl, Tv } from './ui/tv';
import './ui/typography';

// Une seule page, deux usages : le téléphone d'un joueur, ou la télé du salon.
const root = document.getElementById('app')!;
const tv = isTvUrl();
window.addEventListener('hashchange', () => { if (isTvUrl() !== tv) location.reload(); });
render(<Rescue>{tv ? <Tv /> : <App />}</Rescue>, root);
