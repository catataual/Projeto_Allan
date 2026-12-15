<script lang="ts">
	import { getContext, onDestroy } from 'svelte';
	import { APP_STATE, type AppState } from '#lib/app-state.svelte.js';
	import {
		advanceEncounter,
		createRun,
		endTurn,
		playCard,
		type Card,
		type GamePhase,
		type GameState
	} from '#lib/game.js';
	import { messages } from '#lib/i18n.js';
	import {
		playGameSound,
		playPhaseMusic,
		startCombatMusic,
		stopCombatMusic,
		type GameSound
	} from '#lib/sounds.js';
	import BattleBoard from './BattleBoard.svelte';
	import CardActions from './CardActions.svelte';
	import type {
		CombatFeedback,
		CombatSnapshot,
		EnemyMotion,
		FeedbackKind,
		FeedbackTarget
	} from './combat-types.js';

	// A rota lê o estado compartilhado e seleciona os textos do idioma ativo.
	const appState = getContext<AppState>(APP_STATE); // Obtém o estado fornecido pelo layout da aplicação.
	const t = $derived(messages[appState.locale]); // Recalcula os textos quando o idioma muda.
	const game = $derived(appState.game); // Mantém a tela sincronizada com a partida compartilhada.
	type CardSoundKey = Exclude<Card['cardKey'], 'vitalDew' | 'emberBreath'>;

	// Cartas sem som próprio usam esta tabela; cura e compra são tratadas separadamente abaixo.
	const cardSounds: Record<CardSoundKey, GameSound> = { // Cada chave liga um tipo de carta ao som apropriado.
		ashBlade: 'blade',
		ironStance: 'shield',
		breaker: 'punch',
		poisonThorns: 'smoke',
		lifeDrain: 'punch'
	};

	// Ao mudar de fase, seleciona a ação de música correspondente.
	const musicByPhase: Record<GamePhase, () => void> = { // O estado da luta escolhe qual rotina de música executar.
		playing: startCombatMusic,
		victory: () => {
			stopCombatMusic();
			playPhaseMusic();
		},
		defeat: stopCombatMusic
	};

	// Estado reativo apresentado pelos componentes, agrupado por alvo e movimento.
	let feedback = $state<Record<FeedbackTarget, CombatFeedback | null>>({
		player: null,
		enemy: null
	});
	// motion escolhe a classe CSS; id permite repetir a mesma animação em ações seguidas.
	let enemyAnimation = $state<{ motion: EnemyMotion | null; id: number }>({
		motion: null,
		id: 0
	});

	// Timers encerram feedbacks antigos; contadores geram chaves novas para reiniciar animações.
	const feedbackTimers: Partial<Record<FeedbackTarget, ReturnType<typeof setTimeout>>> = {}; // Guarda um timer para cada alvo.
	let enemyMotionTimer: ReturnType<typeof setTimeout> | undefined; // Guarda o timer que encerra o movimento do inimigo.
	let feedbackId = 0; // Identificador único usado pelo bloco #key do feedback.
	let animationId = 0; // Identificador que reinicia o bloco #key do inimigo.
	let previousState: CombatSnapshot | null = null; // Snapshot vazio até o primeiro efeito reativo.

	// Guarda só os campos necessários para comparar a rodada anterior com a atual.
	function snapshot(state: GameState): CombatSnapshot {
		// Copia valores simples e a intenção para que a comparação não dependa de campos irrelevantes.
		return {
			playerHp: state.playerHp,
			playerBlock: state.playerBlock,
			enemyHp: state.enemyHp,
			enemyBlock: state.enemyBlock,
			turn: state.turn,
			encounter: state.encounter,
			phase: state.phase,
			enemyIntent: state.enemyIntent
		};
	}

	// Exibe um feedback por 900 ms e substitui o timer anterior daquele alvo.
	function showFeedback(target: FeedbackTarget, kind: FeedbackKind, amount = 0): void {
		// O id muda para que o componente reinicie a animação do feedback.
		feedback[target] = { id: ++feedbackId, amount, kind };
		const timer = feedbackTimers[target]; // Recupera o timer que pertence ao alvo atual.
		// Evita deixar dois timers disputando qual feedback deve desaparecer.
		if (timer) clearTimeout(timer); // Cancela a remoção anterior antes de iniciar outro prazo.

		// Ao vencer o prazo, remove o texto e libera a referência ao timer.
		feedbackTimers[target] = setTimeout(() => {
			feedback[target] = null;
			delete feedbackTimers[target];
		}, 900);
	}

	// Troca o movimento do inimigo e reinicia a animação visual após 550 ms.
	function animateEnemy(motion: EnemyMotion): void {
		// Incrementar o id faz o bloco #key do Svelte recriar o elemento animado.
		enemyAnimation = { motion, id: ++animationId };
		// Cancela a animação anterior para que o novo movimento tenha seu próprio prazo.
		if (enemyMotionTimer) clearTimeout(enemyMotionTimer);

		enemyMotionTimer = setTimeout(() => {
			enemyAnimation.motion = null; // Remove a classe visual quando a animação termina.
			enemyMotionTimer = undefined; // Indica que não há timer ativo para cancelar.
		}, 550);
	}

	// Encaminha a nova fase para a ação de música definida na tabela acima.
	function syncMusic(current: GamePhase, previous: GamePhase): void {
		if (current !== previous) musicByPhase[current](); // Não reinicia a música se a fase não mudou.
	}

	// Reconhece uma reinicialização para não exibir feedback como se fosse uma ação de combate.
	function isFreshRun(current: GameState, previous: CombatSnapshot): boolean {
		return (
			current.encounter === 0 &&
			current.turn === 1 &&
			current.playerHp === current.playerMaxHp &&
			current.enemyHp === current.enemyMaxHp &&
			(previous.encounter !== 0 || previous.turn !== 1 || previous.phase !== 'playing')
		);
	}

	// Converte a intenção inimiga anterior em animação e feedback de bloqueio, se aplicável.
	function updateTurnFeedback(
		current: GameState,
		previous: CombatSnapshot,
		turnResolved: boolean
	): void {
		if (!turnResolved) return; // Só anima ações inimigas quando a rodada realmente foi resolvida.

		animateEnemy(previous.enemyIntent.type); // Reproduz a intenção anunciada antes da atualização do turno.
		if (previous.enemyIntent.type === 'attack') {
			const damage = Math.max(0, previous.enemyIntent.amount - previous.playerBlock); // Calcula o ataque após o bloqueio existente.
			if (damage === 0 && previous.playerBlock > 0) showFeedback('player', 'blocked'); // Mostra "bloqueado" se a defesa anulou o golpe.
			return; // Ataques não aumentam o bloqueio inimigo, então não seguem para a lógica abaixo.
		}

		const gainedBlock = current.enemyBlock - previous.enemyBlock; // Mede apenas o bloqueio obtido nesta ação.
		if (gainedBlock > 0) showFeedback('enemy', 'block', gainedBlock); // Exibe o valor quando a defesa foi aplicada.
	}

	// Compara vida e bloqueio; as diferenças determinam o texto e a animação exibidos.
	function updateHealthFeedback(
		current: GameState,
		previous: CombatSnapshot,
		isNewRun: boolean,
		encounterChanged: boolean,
		turnResolved: boolean
	): void {
		if (isNewRun) return; // A partida nova não deve parecer uma cura ou um golpe recém-aplicado.

		if (encounterChanged) {
			// Entre fases só mostramos a cura de transição, não diferenças de combate.
			if (current.playerHp > previous.playerHp) {
				showFeedback('player', 'heal', current.playerHp - previous.playerHp);
			}
			return;
		}

		// A variação de vida escolhe dano ou cura; sem variação, pode ter aumentado o bloqueio.
		if (current.playerHp < previous.playerHp) { // Vida menor significa dano recebido.
			showFeedback('player', 'damage', previous.playerHp - current.playerHp);
		} else if (current.playerHp > previous.playerHp) { // Vida maior significa cura recebida.
			showFeedback('player', 'heal', current.playerHp - previous.playerHp);
		} else if (!turnResolved && current.playerBlock > previous.playerBlock) { // Sem dano/cura, detecta bloqueio de carta.
			showFeedback('player', 'block', current.playerBlock - previous.playerBlock);
		}

		// Dano inimigo tem prioridade sobre redução do escudo para não duplicar o feedback.
		if (current.enemyHp < previous.enemyHp) { // Diminuição de vida é mais importante que a mudança simultânea de escudo.
			showFeedback('enemy', 'damage', previous.enemyHp - current.enemyHp);
			if (!turnResolved) animateEnemy('hit'); // Uma carta atingiu o inimigo fora da resolução do turno.
		} else if (current.enemyBlock < previous.enemyBlock) { // Sem dano à vida, detecta escudo consumido.
			showFeedback('enemy', 'shield', previous.enemyBlock - current.enemyBlock);
			if (!turnResolved) animateEnemy('hit'); // O impacto visual acompanha a redução do escudo.
		}
	}

	// Observa o estado compartilhado e compara snapshots; é a parte reativa que coordena música, feedback e animações.
	$effect(() => {
		// O jogo atual é reativo; o snapshot anterior é a referência para detectar diferenças.
		const current = game; // Captura o estado reativo desta execução do efeito.
		const previous = previousState; // Captura o último snapshot salvo para comparação.
		if (!previous) {
			// Na primeira execução não há ação anterior para comparar.
			previousState = snapshot(current);
			return;
		}

		// Música muda somente quando a fase difere da execução anterior.
		syncMusic(current.phase, previous.phase);
		// Encontro novo não conta como turno resolvido do inimigo anterior.
		const encounterChanged = current.encounter !== previous.encounter; // Detecta a passagem para outro inimigo.
		// Turno resolvido é identificado por avanço de turno ou derrota durante um ataque.
		const turnResolved =
			!encounterChanged &&
			(current.turn > previous.turn ||
				(current.phase === 'defeat' && previous.phase === 'playing'));
		// Reinícios restauram os valores iniciais e não devem parecer cura/dano de combate.
		const newRun = isFreshRun(current, previous); // Distingue reinício de alterações normais na luta.

		// Cada função compara uma parte do estado e publica somente os feedbacks correspondentes.
		updateTurnFeedback(current, previous, turnResolved);
		updateHealthFeedback(current, previous, newRun, encounterChanged, turnResolved);
		// Salva a situação final para que a próxima mudança tenha uma referência correta.
		previousState = snapshot(current);
	});

	// Cancela timers pendentes ao sair da rota e encerra a música de combate.
	onDestroy(() => {
		// Limpa os dois possíveis feedbacks e o movimento do inimigo antes do unmount.
		for (const timer of Object.values(feedbackTimers)) {
			if (timer) clearTimeout(timer); // Impede callbacks de atualizarem componentes já removidos.
		}
		if (enemyMotionTimer) clearTimeout(enemyMotionTimer); // Cancela também o timer da animação inimiga.
		stopCombatMusic(); // Para áudio da rota ao desmontar a página.
	});

	// Reinicia a partida compartilhada e retoma a trilha do combate.
	function restartRun(): void {
		appState.game = createRun(true, appState.locale); // Substitui a partida e usa o idioma selecionado na aplicação.
		startCombatMusic(); // Reinicia a trilha para a nova luta.
	}

	// Escolhe o som da carta com base no efeito que realmente aconteceu.
	function playCardSound(card: Card, current: GameState, next: GameState): void {
		// Cura e compra só tocam som se a ação realmente alterou a partida.
		if (card.cardKey === 'vitalDew') {
			if (next.playerHp > current.playerHp) playGameSound('heal'); // Evita som se a vida já estava no máximo.
		} else if (card.cardKey === 'emberBreath') {
			if (next.hand.length > current.hand.length - 1) playGameSound('draw'); // A carta jogada saiu da mão; compara as cartas compradas.
		} else {
			// Para as demais cartas, o mapa seleciona o efeito sonoro correspondente.
			playGameSound(cardSounds[card.cardKey]);
		}

		// O dreno toca o som de cura ligeiramente depois do impacto.
		if (card.cardKey === 'lifeDrain' && next.playerHp > current.playerHp) {
			setTimeout(() => playGameSound('heal'), 180); // Atrasa a cura para separá-la do som do dano.
		}
	}

	// Valida a jogada pelo motor; só toca sons e atualiza o estado se a carta foi aceita.
	function handlePlayCard(cardId: string): void {
		// Guarda o estado original para comparar o resultado e escolher os efeitos sonoros.
		const current = appState.game; // Guarda a referência anterior para validar o resultado.
		// A carta precisa ainda estar na mão, por exemplo, se um clique antigo for processado.
		const card = current.hand.find((item) => item.id === cardId);
		if (!card) return; // Ignora um clique com id que já não pertence à mão atual.

		// O motor devolve o mesmo objeto se a carta não puder ser jogada.
		const next = playCard(current, cardId); // O motor valida fase, energia e aplica o efeito.
		if (next === current) return; // O motor retorna a mesma referência quando rejeita a jogada.

		// Efeitos sonoros e trilha são sincronizados antes de publicar o novo estado.
		playCardSound(card, current, next);
		if (next.phase === 'playing') startCombatMusic(); // Mantém a música de combate se a luta continua.
		appState.game = next; // Publica o estado aceito para os componentes reativos.
	}

	// Resolve o turno, toca os sons das ações confirmadas e publica o novo estado.
	function handleEndTurn(): void {
		// Mantém o estado anterior para identificar as ações que realmente foram resolvidas.
		const current = appState.game; // Conserva a intenção antiga antes de resolver o turno.
		const next = endTurn(current); // Calcula veneno, ação inimiga e preparação da próxima rodada.
		const enemyActionResolved = next.turn > current.turn || next.phase === 'defeat'; // Distingue turno concluído de ação bloqueada.

		// Ataque inimigo e compra de mão têm sons separados.
		if (enemyActionResolved && current.enemyIntent.type === 'attack') playGameSound('punch'); // Som apenas se um ataque foi resolvido.
		if (next.turn > current.turn) playGameSound('draw'); // Compra acontece quando a rodada seguinte começou.
		if (next.phase === 'playing') startCombatMusic(); // Mantém a trilha enquanto a luta permanece ativa.
		appState.game = next; // Atualiza a interface com o resultado calculado.
	}

	// Avança para a próxima fase após vitória e reproduz a cura, se ela ocorreu.
	function handleAdvanceEncounter(): void {
		// A função do motor valida a vitória e constrói o estado do próximo encontro.
		const current = appState.game; // Guarda vida atual para detectar a cura da transição.
		const next = advanceEncounter(current); // Pede ao motor para validar e preparar o encontro seguinte.

		// A brasa só toca o som de cura quando a vida de fato aumentou.
		if (next.playerHp > current.playerHp) playGameSound('heal'); // Toca cura somente se a vida realmente aumentou.
		if (next.phase === 'playing') startCombatMusic(); // Retoma a música se o próximo encontro foi iniciado.
		appState.game = next; // Publica o novo encontro para a tela.
	}
</script>

<main>
	<!-- O tabuleiro recebe estado e animações; a área de ações recebe o mesmo jogo e callbacks. -->
	<BattleBoard
		{game}
		{t}
		playerFeedback={feedback.player}
		enemyFeedback={feedback.enemy}
		enemyMotion={enemyAnimation.motion}
		enemyMotionId={enemyAnimation.id}
	/>
	<!-- Encaminha os cliques de cartas e controles à lógica desta rota. -->
	<CardActions
		{game}
		{t}
		onPlayCard={handlePlayCard}
		onEndTurn={handleEndTurn}
		onAdvanceEncounter={handleAdvanceEncounter}
		onRestartRun={restartRun}
	/>
</main>
