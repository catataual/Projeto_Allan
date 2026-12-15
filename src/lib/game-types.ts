import type { Locale } from './i18n.js';

// Chaves válidas para as cartas; game-data.ts usa esta lista para validar o catálogo.
export type CardKey =
	| 'ashBlade'
	| 'ironStance'
	| 'breaker'
	| 'vitalDew'
	| 'poisonThorns'
	| 'emberBreath'
	| 'lifeDrain';

// Cada variante descreve os dados necessários para resolver um efeito de carta.
export type CardEffect =
	| { type: 'damage'; amount: number } // Dano direto, reduzido pelo bloqueio inimigo.
	| { type: 'block'; amount: number } // Bloqueio adicionado à defesa do jogador.
	| { type: 'heal'; amount: number } // Vida recuperada, limitada pela vida máxima.
	| { type: 'poison'; amount: number; turns: number } // Dano repetido por uma quantidade de turnos.
	| { type: 'draw'; amount: number } // Quantidade de cartas compradas.
	| { type: 'drain'; damage: number; heal: number }; // Combina dano ao inimigo e cura do jogador.

// Estrutura compartilhada entre o catálogo, a mão do jogador e o motor do jogo.
export type Card = {
	id: string; // Identificador único de cada cópia no baralho.
	cardKey: CardKey; // Chave que localiza a definição no catálogo.
	name: string; // Nome já traduzido para o idioma atual.
	cost: number; // Energia exigida para jogar a carta.
	description: string; // Texto já traduzido mostrado ao jogador.
	glyph: string; // Símbolo usado na arte da carta.
	effect: CardEffect; // Regra que o motor executa ao jogar a carta.
};

// A intenção determina a ação inimiga; a fase controla quais ações da partida são válidas.
export type EnemyIntent = { type: 'attack' | 'guard'; amount: number }; // Dano ou bloqueio anunciado.
export type GamePhase = 'playing' | 'victory' | 'defeat';

// Estado completo que o motor recebe e devolve a cada ação.
export type GameState = {
	playerHp: number; // Vida atual da personagem.
	playerMaxHp: number; // Limite máximo de vida.
	playerBlock: number; // Dano que será absorvido no próximo ataque inimigo.
	energy: number; // Recurso disponível para jogar cartas no turno.
	turn: number; // Número do turno atual, começando em 1.
	enemyHp: number; // Vida atual do inimigo.
	enemyMaxHp: number; // Limite máximo de vida do inimigo.
	enemyBlock: number; // Dano absorvido antes de atingir a vida do inimigo.
	enemyPoison: number; // Dano causado pelo veneno a cada turno.
	enemyPoisonTurns: number; // Quantos turnos de veneno ainda faltam.
	enemyName: string; // Nome do inimigo no idioma atual.
	enemyTitle: string; // Título do inimigo no idioma atual.
	stageName: string; // Nome da fase no idioma atual.
	encounter: number; // Índice do encontro atual, começando em 0.
	totalEncounters: number; // Quantidade total de encontros da jornada.
	locale: Locale; // Idioma usado para textos novos e traduções.
	enemyIntent: EnemyIntent; // Ação inimiga anunciada para o fim do turno.
	phase: GamePhase; // Indica se a luta está ativa, vencida ou perdida.
	drawPile: Card[]; // Cartas que ainda podem ser compradas.
	discardPile: Card[]; // Cartas usadas, recicladas quando a compra esvazia.
	hand: Card[]; // Cartas disponíveis para o jogador neste turno.
	log: string[]; // Mensagens recentes exibidas no campo de batalha.
};
