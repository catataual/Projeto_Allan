import type { Locale } from './i18n.js';
import { CARD_LIBRARY, ENCOUNTERS, STARTING_DECK } from './game-data.js';
import type { Card, CardKey, EnemyIntent, GameState } from './game-types.js';

// As regras deste arquivo consomem os dados separados e mantêm o caminho público dos tipos.
export type { Card, CardEffect, EnemyIntent, GamePhase, GameState } from './game-types.js';

// Funções internas usadas para criar a partida e aplicar seus efeitos.
// Embaralha uma cópia com Fisher–Yates para preservar o array recebido.
function shuffle<T>(items: T[]): T[] {
	const result = [...items]; // Cópia que receberá a ordem embaralhada.

	// Cada passo troca a posição atual com uma posição aleatória ainda não processada.
	for (let index = result.length - 1; index > 0; index -= 1) {
		const swapIndex = Math.floor(Math.random() * (index + 1)); // Posição aleatória ainda não processada.
		[result[index], result[swapIndex]] = [result[swapIndex], result[index]]; // Troca os itens das posições.
	}

	return result;
}

// Decide entre defesa periódica e ataque, usando o encontro para obter seus valores.
function makeEnemyIntent(turn: number, encounter: number, randomize = true): EnemyIntent {
	const stats = ENCOUNTERS[encounter]; // Limites de ataque e defesa do encontro atual.
	// O número do turno determina quando o inimigo se defende.
	if (turn % stats.guardEvery === 0) {
		return { type: 'guard', amount: stats.guardAmount }; // A intenção de defesa informa o valor que será somado ao bloqueio.
	}
	// Em partidas aleatórias, sorteia um dano dentro dos limites definidos para a fase.
	const damage = randomize // Sorteia entre os limites ou usa o mínimo no modo determinístico.
		? stats.minAttack + Math.floor(Math.random() * (stats.maxAttack - stats.minAttack + 1))
		: stats.minAttack;
	return { type: 'attack', amount: damage }; // O estado guarda a ação e o valor que a interface anunciará.
}

// Coloca a mensagem mais recente no início e limita o histórico às quatro últimas.
function addLog(state: GameState, message: string): GameState {
	// Registra a mensagem mais recente e descarta qualquer item após os quatro primeiros.
	return { ...state, log: [message, ...state.log].slice(0, 4) };
}

// Seleciona o texto correspondente ao idioma ativo.
function localized(locale: Locale, pt: string, en: string): string {
	// Retorna o texto no idioma atual sem alterar os valores de origem.
	return locale === 'pt' ? pt : en;
}

// Combina a seleção de idioma com a atualização do histórico.
function addLocalizedLog(state: GameState, pt: string, en: string): GameState {
	// Primeiro seleciona o idioma salvo no estado e depois aplica o limite de quatro mensagens.
	return addLog(state, localized(state.locale, pt, en));
}

// Uma das rotinas centrais do baralho: compra, recicla e devolve novas pilhas sem mutar o estado recebido.
function drawCards(state: GameState, count: number): GameState {
	let drawPile = [...state.drawPile]; // Cópia que receberá cartas recicladas.
	const discardPile = [...state.discardPile]; // Cópia que pode ser esvaziada ao embaralhar.
	const hand = [...state.hand]; // Cópia que recebe as cartas compradas.

	// Repete até comprar a quantidade pedida ou não haver mais cartas disponíveis.
	for (let index = 0; index < count; index += 1) {
		if (drawPile.length === 0) {
			if (discardPile.length === 0) break;
			// Esvazia o descarte, embaralha-o e volta a usá-lo como pilha de compra.
			drawPile = shuffle(discardPile.splice(0)); // Move todo o descarte, embaralhado, para a compra.
		}

		// A última carta da pilha é a próxima a ser comprada.
		const card = drawPile.pop(); // Retira a próxima carta do topo da pilha.
		if (card) hand.push(card); // Coloca a carta na mão se ainda havia uma disponível.
	}

	// Retorna o estado atualizado com as três pilhas novas.
	return { ...state, drawPile, discardPile, hand };
}

// Cria uma carta completa a partir do catálogo e do idioma da partida.
function createCard(cardKey: CardKey, id: string, locale: Locale): Card {
	const definition = CARD_LIBRARY[cardKey]; // Busca dados base e traduções da carta.
	return {
		...definition, // Copia custo, símbolo e efeito sem alterar o catálogo original.
		cardKey, // Mantém a chave para localizar a carta novamente ao trocar de idioma.
		id, // Distingue esta cópia das demais cartas do mesmo tipo.
		name: definition.name[locale], // Escolhe o nome traduzido para a partida.
		description: definition.description[locale] // Escolhe a descrição traduzida para a partida.
	};
}

// Monta estado inicial, baralho e mão; randomize=false permite uma execução determinística.
export function createRun(randomize = true, locale: Locale = 'pt'): GameState {
	// O contador garante um id diferente para cada cópia da mesma carta.
	let nextCardId = 0;
	// Expande a lista de cópias do baralho em objetos Card.
	const cards = STARTING_DECK.flatMap(([cardKey, copies]) =>
		// Cria a quantidade indicada para cada tipo de carta e gera um id novo por cópia.
		Array.from({ length: copies }, () => createCard(cardKey, `card-${nextCardId++}`, locale))
	);
	// O modo determinístico mantém a ordem cadastrada, útil para testes e depuração.
	const drawPile = randomize ? shuffle(cards) : cards; // Pilha usada para as primeiras compras.
	const firstEncounter = ENCOUNTERS[0]; // A partida sempre começa pelo primeiro encontro.
	// Inicializa vida, recursos, inimigo, idioma, fase e histórico da nova partida.
	const initialState: GameState = { // Estado completo antes de distribuir a mão inicial.
		playerHp: 66, // Vida inicial atual do jogador.
		playerMaxHp: 66,
		playerBlock: 0,
		energy: 3,
		turn: 1,
		enemyHp: firstEncounter.enemyMaxHp, // O primeiro inimigo começa com a vida máxima.
		enemyMaxHp: firstEncounter.enemyMaxHp,
		enemyBlock: 0,
		enemyPoison: 0,
		enemyPoisonTurns: 0,
		enemyName: firstEncounter.enemyName[locale],
		enemyTitle: firstEncounter.enemyTitle[locale],
		stageName: firstEncounter.stageName[locale],
		encounter: 0,
		totalEncounters: ENCOUNTERS.length,
		locale,
		enemyIntent: makeEnemyIntent(1, 0, randomize),
		phase: 'playing', // Indica que as ações de combate estão liberadas.
		drawPile, // Mantém as cartas restantes após eventual embaralhamento.
		discardPile: [], // Começa vazio; cartas usadas serão adicionadas durante a luta.
		hand: [], // Começa vazia e recebe cinco cartas logo após criar o estado.
		log: [
			localized(
				locale,
				`A névoa se move. ${firstEncounter.enemyName.pt} prepara o próximo golpe.`,
				`The mist shifts. ${firstEncounter.enemyName.en} prepares to strike.`
			)
		]
	};

	// A partida começa com cinco cartas na mão.
	return drawCards(initialState, 5);
}

// Resolve o efeito mais detalhado das cartas; o campo type faz o TypeScript selecionar os dados de cada variante.
function applyCardEffect(state: GameState, card: Card): GameState {
	// Cada case usa apenas os campos válidos para aquele efeito e devolve um novo estado com uma mensagem.
	switch (card.effect.type) {
		case 'damage': {
			// O bloqueio do inimigo absorve dano antes de reduzir a vida.
			const absorbed = Math.min(state.enemyBlock, card.effect.amount);
			// Apenas o dano que ultrapassa o bloqueio reduz os pontos de vida.
			const damage = card.effect.amount - absorbed;
			// Copia o estado e atualiza vida e bloqueio do inimigo.
			const next = {
				...state,
				enemyHp: Math.max(0, state.enemyHp - damage),
				enemyBlock: state.enemyBlock - absorbed
			};
			// O registro informa o dano que passou pelo bloqueio, não o valor bruto da carta.
			return addLocalizedLog(
				next,
				`${card.name}: ${damage} de dano a ${next.enemyName}.`,
				`${card.name}: ${damage} damage to ${next.enemyName}.`
			);
		}
		case 'block': {
			// Bloqueio é acumulado no jogador para a próxima ação inimiga.
			const next = { ...state, playerBlock: state.playerBlock + card.effect.amount };
			// O texto corresponde ao bloqueio recém-adicionado pelo efeito desta carta.
			return addLocalizedLog(
				next,
				`${card.name}: +${card.effect.amount} de bloqueio.`,
				`${card.name}: +${card.effect.amount} block.`
			);
		}
		case 'heal': {
			// Cura respeita o limite máximo de vida.
			const healed = Math.min(card.effect.amount, state.playerMaxHp - state.playerHp);
			// Soma somente a parte da cura que cabe na vida restante.
			const next = { ...state, playerHp: state.playerHp + healed };
			// Registra a cura efetiva, que pode ser menor que o valor escrito na carta.
			return addLocalizedLog(
				next,
				`${card.name}: recuperou ${healed} de vida.`,
				`${card.name}: restored ${healed} health.`
			);
		}
		case 'poison': {
			// Veneno acumula dano e mantém a maior duração entre aplicações.
			const next = {
				...state,
				enemyPoison: state.enemyPoison + card.effect.amount,
				enemyPoisonTurns: Math.max(state.enemyPoisonTurns, card.effect.turns)
			};
			// O log confirma o efeito; dano e duração foram guardados no estado acima.
			return addLocalizedLog(
				next,
				`${card.name}: ${next.enemyName} foi envenenado.`,
				`${card.name}: ${next.enemyName} is poisoned.`
			);
		}
		case 'draw': {
			// A compra reutiliza o embaralhamento da pilha de descarte quando necessário.
			const next = drawCards(state, card.effect.amount);
			// O estado retornado já contém a nova mão e as pilhas atualizadas.
			return addLocalizedLog(
				next,
				`${card.name}: comprou ${card.effect.amount} cartas.`,
				`${card.name}: drew ${card.effect.amount} cards.`
			);
		}
		case 'drain': {
			// Dreno aplica dano após bloqueio e cura sem ultrapassar a vida máxima.
			const absorbed = Math.min(state.enemyBlock, card.effect.damage);
			const damage = card.effect.damage - absorbed;
			const healed = Math.min(card.effect.heal, state.playerMaxHp - state.playerHp);
			// Aplica os dois resultados na mesma cópia do estado.
			const next = {
				...state,
				enemyHp: Math.max(0, state.enemyHp - damage),
				enemyBlock: state.enemyBlock - absorbed,
				playerHp: state.playerHp + healed
			};
			return addLocalizedLog(
				next,
				`${card.name}: ${damage} de dano e +${healed} de vida.`,
				`${card.name}: ${damage} damage and +${healed} health.`
			);
		}
	}
}

// Remove a carta da mão, aplica o efeito e atualiza o resultado da luta.
export function playCard(state: GameState, cardId: string): GameState {
	// Procura a carta na mão; cartas ausentes ou jogadas fora da fase/energia são ignoradas.
	const card = state.hand.find((item) => item.id === cardId);
	// O retorno antecipado impede custo, efeito e mensagens para uma jogada inválida.
	if (!card || state.phase !== 'playing' || card.cost > state.energy) return state;

	// Primeiro consome energia e move a carta; depois envia o novo estado ao resolvedor de efeitos.
	const readyState: GameState = {
		...state,
		energy: state.energy - card.cost,
		hand: state.hand.filter((item) => item.id !== cardId),
		discardPile: [...state.discardPile, card]
	};
	// O resolvedor recebe o estado já com custo pago e carta movida para o descarte.
	let next = applyCardEffect(readyState, card);

	// A vitória é definida depois do efeito para cobrir dano direto, veneno e dreno.
	if (next.enemyHp === 0) {
		next = { ...next, phase: 'victory' };
		next = addLocalizedLog(
			next,
			`${next.enemyName} caiu. A passagem está livre.`,
			`${next.enemyName} falls. The path is clear.`
		);
	}

	// Devolve a nova partida para quem chamou, normalmente o handler da tela de combate.
	return next;
}

// Inicia o próximo encontro após uma vitória.
export function advanceEncounter(state: GameState): GameState {
	// Calcula o índice seguinte e consulta a configuração correspondente.
	const nextEncounter = state.encounter + 1;
	const nextStats = ENCOUNTERS[nextEncounter];
	// Sem vitória ou sem encontro seguinte, mantém o estado original.
	if (state.phase !== 'victory' || !nextStats) return state;

	// Mantém baralho e idioma, restaura recursos e configura o novo inimigo.
	const next: GameState = {
		...state,
		playerHp: Math.min(state.playerMaxHp, state.playerHp + 8), // Recupera oito pontos sem ultrapassar o máximo.
		playerBlock: 0,
		energy: 3,
		turn: 1,
		enemyHp: nextStats.enemyMaxHp,
		enemyMaxHp: nextStats.enemyMaxHp,
		enemyBlock: 0,
		enemyPoison: 0,
		enemyPoisonTurns: 0,
		enemyName: nextStats.enemyName[state.locale],
		enemyTitle: nextStats.enemyTitle[state.locale],
		stageName: nextStats.stageName[state.locale],
		encounter: nextEncounter,
		enemyIntent: makeEnemyIntent(1, nextEncounter),
		phase: 'playing',
		discardPile: [...state.discardPile, ...state.hand], // Cartas da mão anterior passam para o descarte.
		hand: [], // A mão será preenchida novamente após preparar o novo encontro.
		log: [
			localized(
				state.locale,
				`Uma brasa restaura 8 de vida. ${nextStats.enemyName.pt} surge à frente.`,
				`An ember restores 8 health. ${nextStats.enemyName.en} appears ahead.`
			)
		]
	};

	// Compra a mão inicial do próximo encontro antes de devolver o estado.
	return drawCards(next, 5);
}

// Atualiza os textos da partida sem trocar as cartas ou seus identificadores.
export function setGameLocale(state: GameState, locale: Locale): GameState {
	// Evita reconstruir cartas quando o idioma selecionado já está ativo.
	if (state.locale === locale) return state;

	// Recria cada carta com o mesmo id e a tradução do novo idioma.
	const localizeCards = (cards: Card[]) =>
		// Preserva o id de cada carta e atualiza seu nome/descrição a partir do catálogo.
		cards.map((card) => createCard(card.cardKey, card.id, locale));
	// Obtém as traduções do inimigo da fase atual.
	const encounter = ENCOUNTERS[state.encounter];

	return {
		...state,
		locale,
		enemyName: encounter.enemyName[locale],
		enemyTitle: encounter.enemyTitle[locale],
		stageName: encounter.stageName[locale],
		drawPile: localizeCards(state.drawPile), // Atualiza as cartas ainda não compradas.
		discardPile: localizeCards(state.discardPile), // Atualiza as cartas já usadas.
		hand: localizeCards(state.hand), // Atualiza as cartas visíveis ao jogador.
		log: [] // Limpa frases antigas para não misturar os idiomas.
	};
}

// Transição mais complexa do turno: processa veneno, executa a intenção antiga, decide derrota e prepara a nova rodada.
export function endTurn(state: GameState): GameState {
	// Não processa ações após vitória ou derrota.
	if (state.phase !== 'playing') return state;

	// state continua representando o início do turno; next acumula as alterações sem mutar o objeto recebido.
	let next = { ...state }; // Cópia que acumula veneno, ação inimiga e preparação do próximo turno.
	if (state.enemyPoison > 0 && state.enemyPoisonTurns > 0) {
		// Aplica o dano periódico e reduz a duração restante do veneno.
		next = {
			...next,
			enemyHp: Math.max(0, next.enemyHp - state.enemyPoison),
			enemyPoisonTurns: state.enemyPoisonTurns - 1
		};
		next = addLocalizedLog(
			next,
			`${state.enemyName} sofre ${state.enemyPoison} de dano venenoso.`,
			`${state.enemyName} takes ${state.enemyPoison} poison damage.`
		);
		// Remove o dano contínuo quando a duração chega a zero.
		if (next.enemyPoisonTurns === 0) next = { ...next, enemyPoison: 0 };
		if (next.enemyHp === 0) {
			// O veneno pode encerrar a luta antes da ação inimiga.
			next = { ...next, phase: 'victory' };
			next = addLocalizedLog(
				next,
				`${state.enemyName} sucumbiu ao veneno.`,
				`${state.enemyName} succumbs to the poison.`
			);
			return next;
		}
	}

	// Executa a intenção previamente exibida: atacar ou ganhar bloqueio.
	if (state.enemyIntent.type === 'attack') {
		// Bloqueio reduz o ataque até zero; dano restante é subtraído da vida atual.
		const damage = Math.max(0, state.enemyIntent.amount - state.playerBlock);
		next = { ...next, playerHp: Math.max(0, state.playerHp - damage) };
		next = addLocalizedLog(
			next,
			`${state.enemyName} ataca: ${damage} de dano recebido.`,
			`${state.enemyName} attacks: you take ${damage} damage.`
		);
	} else {
		// A intenção de defesa aumenta o bloqueio existente do inimigo.
		next = { ...next, enemyBlock: next.enemyBlock + state.enemyIntent.amount };
		next = addLocalizedLog(
			next,
			`${state.enemyName} se protege: +${state.enemyIntent.amount} de bloqueio.`,
			`${state.enemyName} guards: +${state.enemyIntent.amount} block.`
		);
	}

	if (next.playerHp === 0) {
		// Encerra a partida e limpa o bloqueio que não será mais usado.
		return { ...next, phase: 'defeat', playerBlock: 0 };
	}

	// Prepara a rodada seguinte, recicla a mão no descarte e define a próxima intenção.
	const nextTurn = state.turn + 1;
	next = {
		...next,
		playerBlock: 0, // O bloqueio do jogador só protege contra uma ação inimiga.
		energy: 3, // Restaura a energia gasta durante o turno concluído.
		turn: nextTurn, // Avança o contador usado pela interface e pela intenção inimiga.
		enemyIntent: makeEnemyIntent(nextTurn, state.encounter),
		hand: [], // Remove a mão anterior antes de comprar a próxima.
		discardPile: [...next.discardPile, ...next.hand] // Recicla para o descarte as cartas não usadas.
	};
	// Compra cinco cartas para a nova mão e conclui a transição de turno.
	next = drawCards(next, 5);

	return next;
}
