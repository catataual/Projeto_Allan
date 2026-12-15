import type { Locale } from './i18n.js';
import type { CardEffect, CardKey } from './game-types.js';

// Cada texto guarda uma versão em português e outra em inglês para seleção pelo idioma da partida.
type LocalizedText = Record<Locale, string>;
// Descreve os campos estáticos de uma carta; o estado do jogo cria cópias com id e texto selecionado.
type CardDefinition = {
	name: LocalizedText; // Nome em português e inglês.
	cost: number; // Energia gasta para jogar a carta.
	description: LocalizedText; // Texto da regra em cada idioma.
	glyph: string; // Símbolo visual mostrado na carta.
	effect: CardEffect; // Dados lidos pelo resolvedor do jogo.
};

// Catálogo usado por createCard; cada chave corresponde a um CardKey e cada objeto define uma carta.
export const CARD_LIBRARY = {
	// Ataque simples: custa uma energia e causa dano direto ao inimigo.
	ashBlade: {
		name: { pt: 'Lâmina de Cinza', en: 'Ashen Blade' },
		cost: 1,
		description: { pt: 'Cause 7 de dano.', en: 'Deal 7 damage.' },
		glyph: '⚔',
		effect: { type: 'damage', amount: 7 }
	},
	// Defesa simples: transforma uma energia em bloqueio para o próximo ataque inimigo.
	ironStance: {
		name: { pt: 'Postura de Ferro', en: 'Iron Stance' },
		cost: 1,
		description: { pt: 'Ganhe 6 de bloqueio.', en: 'Gain 6 block.' },
		glyph: '⬡',
		effect: { type: 'block', amount: 6 }
	},
	// Ataque mais forte: custa duas energias e causa mais dano que a Lâmina de Cinza.
	breaker: {
		name: { pt: 'Ruptura', en: 'Rend' },
		cost: 2,
		description: { pt: 'Cause 14 de dano.', en: 'Deal 14 damage.' },
		glyph: '✦',
		effect: { type: 'damage', amount: 14 }
	},
	// Cura: recupera vida até o limite máximo definido no estado da partida.
	vitalDew: {
		name: { pt: 'Orvalho Vital', en: 'Vital Dew' },
		cost: 1,
		description: { pt: 'Recupere 5 de vida.', en: 'Restore 5 health.' },
		glyph: '✧',
		effect: { type: 'heal', amount: 5 }
	},
	// Efeito contínuo: acumula dano de veneno e define por quantos turnos ele permanece.
	poisonThorns: {
		name: { pt: 'Espinhos Venenosos', en: 'Poison Thorns' },
		cost: 1,
		description: { pt: 'Envenene: 3 de dano por 3 turnos.', en: 'Poison: 3 damage for 3 turns.' },
		glyph: '☠',
		effect: { type: 'poison', amount: 3, turns: 3 }
	},
	// Compra: pede ao motor duas cartas da pilha de compra.
	emberBreath: {
		name: { pt: 'Fôlego da Brasa', en: 'Ember Breath' },
		cost: 1,
		description: { pt: 'Compre 2 cartas.', en: 'Draw 2 cards.' },
		glyph: '⟳',
		effect: { type: 'draw', amount: 2 }
	},
	// Efeito combinado: aplica dano ao inimigo e recupera vida do jogador na mesma jogada.
	lifeDrain: {
		name: { pt: 'Dreno Vital', en: 'Life Drain' },
		cost: 2,
		description: { pt: 'Cause 8 de dano e recupere 4 de vida.', en: 'Deal 8 damage and restore 4 health.' },
		glyph: '♧',
		effect: { type: 'drain', damage: 8, heal: 4 }
	}
} satisfies Record<CardKey, CardDefinition>;

// Cada par contém a chave da carta e o número de cópias que createRun coloca no baralho.
export const STARTING_DECK: [CardKey, number][] = [
	['ashBlade', 5],
	['ironStance', 4],
	['breaker', 2],
	['vitalDew', 1],
	['poisonThorns', 1],
	['emberBreath', 1],
	['lifeDrain', 1]
];

// Configuração de cada encontro: textos, vida, faixa aleatória de ataque e regra de defesa periódica.
export const ENCOUNTERS = [
	// Primeiro inimigo; defende-se a cada terceiro turno.
	{
		stageName: { pt: 'AS TERRAS AFUNDADAS', en: 'THE SUNKEN LANDS' },
		enemyName: { pt: 'O Vigia Oco', en: 'The Hollow Watcher' },
		enemyTitle: { pt: 'GUARDIÃO DA PASSAGEM', en: 'GATEKEEPER' },
		enemyMaxHp: 52,
		minAttack: 9,
		maxAttack: 11,
		guardAmount: 6,
		guardEvery: 3
	},
	// Segundo inimigo; tem mais vida e dano que o primeiro.
	{
		stageName: { pt: 'O BREJO DOS SUSSURROS', en: 'THE WHISPERING MARSH' },
		enemyName: { pt: 'A Bruxa do Brejo', en: 'The Marsh Witch' },
		enemyTitle: { pt: 'TECELÃ DE RAÍZES', en: 'ROOT WEAVER' },
		enemyMaxHp: 64,
		minAttack: 10,
		maxAttack: 13,
		guardAmount: 7,
		guardEvery: 3
	},
	// Encontro final; tem os maiores valores e defende-se a cada quarto turno.
	{
		stageName: { pt: 'O ALTAR DAS CINZAS', en: 'THE ALTAR OF ASH' },
		enemyName: { pt: 'O Cervo de Cinzas', en: 'The Ashen Stag' },
		enemyTitle: { pt: 'SENHOR DO ALTAR', en: 'LORD OF THE ALTAR' },
		enemyMaxHp: 78,
		minAttack: 12,
		maxAttack: 15,
		guardAmount: 9,
		guardEvery: 4
	}
] as const;
