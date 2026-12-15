import type { GameState } from '#lib/game.js';

// Estados que a interface transforma em mensagens e classes de animação.
export type FeedbackKind = 'damage' | 'heal' | 'block' | 'blocked' | 'shield';
export type EnemyMotion = 'hit' | 'attack' | 'guard';
export type CombatFeedback = {
	id: number; // Reinicia o bloco #key para repetir a animação.
	amount: number; // Quantidade mostrada no texto flutuante.
	kind: FeedbackKind; // Distingue dano, cura, bloqueio e escudo.
};
export type FeedbackTarget = 'player' | 'enemy';

// Recorte do estado salvo entre atualizações para detectar o que mudou na rodada.
export type CombatSnapshot = Pick<
	GameState,
	| 'playerHp'
	| 'playerBlock'
	| 'enemyHp'
	| 'enemyBlock'
	| 'turn'
	| 'encounter'
	| 'phase'
	| 'enemyIntent'
>;
