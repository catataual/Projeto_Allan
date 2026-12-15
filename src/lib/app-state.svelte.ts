import type { GameState } from './game.js';
import type { Locale } from './i18n.js';

// Chave tipada que o layout usa para fornecer o mesmo estado reativo a todas as rotas.
export const APP_STATE = Symbol('app-state');

// Compartilhado pelas rotas para manter idioma e partida sincronizados.
export interface AppState {
	locale: Locale; // Idioma ativo usado pelos textos e pela partida.
	game: GameState; // Estado completo que o motor atualiza durante a jornada.
}
