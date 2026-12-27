// Dernier filet : si un écran plante, le téléphone se recharge et retrouve sa place tout seul.
import { Component, type ComponentChildren } from 'preact';
import { Button } from './kit';
import { clearHost, clearSeat } from './storage';

const KEY = 'crevettes.secours';
const CALM_MS = 30_000; // deux pannes rapprochées : recharger ne suffit pas, on laisse la main

const lastCrash = (): number => { try { return Number(sessionStorage.getItem(KEY)) || 0; } catch { return Date.now(); } };
const noteCrash = (): void => { try { sessionStorage.setItem(KEY, String(Date.now())); } catch { /* sans mémoire, pas de rechargement automatique */ } };

export class Rescue extends Component<{ children: ComponentChildren }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError(): { broken: boolean } { return { broken: true }; }
  componentDidCatch(error: unknown): void {
    console.error('Écran en panne', error);
    const again = Date.now() - lastCrash() < CALM_MS;
    noteCrash();
    if (!again) location.reload();
  }
  render() {
    if (!this.state.broken) return this.props.children;
    const restart = () => { clearSeat(); clearHost(); location.replace(location.pathname); };
    return (
      <main class="screen loading">
        <h1 class="title">Une vague a tout renversé</h1>
        <p class="lead">Ta place et ton argent sont gardés. Touche le bouton pour revenir à table.</p>
        <Button big tone="yolk" onPress={() => location.reload()}>Revenir à table</Button>
        <button type="button" class="link" onClick={restart}>Repartir de l’accueil</button>
      </main>
    );
  }
}
