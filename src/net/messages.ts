import type { BoardView, View } from '../engine/types';

/** Messages d'un joueur vers l'hôte. Les valeurs viennent du réseau : le moteur les vérifie toutes. */
export type ToHost =
  | { t: 'join'; name?: unknown; avatar?: unknown; token?: unknown }
  | { t: 'avatar'; avatar: unknown } | { t: 'water'; quality: unknown } | { t: 'plan'; plan: unknown } | { t: 'vote'; option: unknown }
  | { t: 'decree'; choice: unknown } | { t: 'aid'; onTime: boolean } | { t: 'investigate'; caseId: unknown }
  | { t: 'ready' } | { t: 'leave' } | { t: 'announce'; species: unknown }
  /** Une télé s'installe : elle regarde, sans prendre de place. */
  | { t: 'watch' }
  // Réservés à l'hôte
  | { t: 'settings'; rounds?: unknown; pace?: unknown } | { t: 'skip'; step: string } | { t: 'kick'; id: string }
  | { t: 'start' } | { t: 'pause' } | { t: 'resume' } | { t: 'replay' } | { t: 'bot' };

export type FromHost =
  | { t: 'welcome'; token: string } | { t: 'view'; view: View } | { t: 'board'; view: BoardView } | { t: 'error'; message: string } | { t: 'note'; message: string } | { t: 'refused'; message: string }
  | { t: 'replaced' } | { t: 'kicked' } | { t: 'closed' };
