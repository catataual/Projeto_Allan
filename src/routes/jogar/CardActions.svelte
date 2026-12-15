<script lang="ts">
	import type { CardEffect, GameState } from '#lib/game.js';
	import type { Messages } from '#lib/i18n.js';

	// Cada chave aponta para uma tradução de categoria já definida em i18n.ts.
	type CardCategoryKey =
		| 'attackCard'
		| 'techniqueCard'
		| 'ritualCard'
		| 'poisonCard'
		| 'strategyCard';

	type Props = {
		game: GameState; // Estado lido para exibir cartas, energia e resultado.
		t: Messages; // Textos da interface no idioma atual.
		onPlayCard: (cardId: string) => void; // Envia o id escolhido à rota de combate.
		onEndTurn: () => void; // Solicita que a rota resolva o turno.
		onAdvanceEncounter: () => void; // Solicita a abertura do próximo encontro.
		onRestartRun: () => void; // Solicita a criação de uma nova partida.
	};

	// Relaciona cada efeito à categoria visual sem uma cadeia de condicionais.
	const categoryByEffect: Record<CardEffect['type'], CardCategoryKey> = {
		damage: 'attackCard',
		drain: 'attackCard',
		block: 'techniqueCard',
		heal: 'ritualCard',
		poison: 'poisonCard',
		draw: 'strategyCard'
	};

	// Callbacks devolvem as ações ao componente da rota que controla o estado da partida.
	let { game, t, onPlayCard, onEndTurn, onAdvanceEncounter, onRestartRun }: Props = $props(); // Recebe dados e callbacks do componente pai.

	// Parte simples de apresentação: a regex localiza {marcadores} no rótulo e troca cada um pelo valor informado.
	function format(text: string, values: Record<string, string | number>): string {
		// Localiza cada marcador entre chaves, como {name}, e substitui pelo valor recebido.
		return text.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ''));
	}
</script>

<!-- Cabeçalho das pilhas e quantidade de cartas disponíveis na mão. -->
<section class="action-area" aria-label={t.playerHand}>
	<!-- Mostra as pilhas de compra/descarte e o tamanho atual da mão. -->
	<div class="hand-heading">
		<!-- Quantidade de cartas que ainda podem ser compradas. -->
		<div class="pile-count"><span class="pile-icon">▤</span><span>{t.drawPile} <strong>{game.drawPile.length}</strong></span></div>
		<!-- Quantidade atual de cartas na mão, ao centro do cabeçalho. -->
		<div class="hand-title"><span class="eyebrow">{t.hand}</span><span class="hand-count">{game.hand.length} {t.cards}</span></div>
		<!-- Quantidade de cartas já usadas, alinhada ao lado oposto da compra. -->
		<div class="pile-count discard-count"><span>{t.discardPile} <strong>{game.discardPile.length}</strong></span><span class="pile-icon">▤</span></div>
	</div>

	<!-- Cada carta é uma linha de dados do estado; o id mantém a identidade entre atualizações. -->
	<div class="cards-row">
		{#each game.hand as card (card.id)}
			<!-- Cada botão representa uma carta; id estável mantém a instância correspondente no Svelte. -->
			<button
				class="card"
				class:unaffordable={game.energy < card.cost}
				disabled={game.energy < card.cost || game.phase !== 'playing'}
				onclick={() => onPlayCard(card.id)}
				aria-label={format(t.cardAria, {
					name: card.name,
					cost: card.cost,
					description: card.description
				})}
			>
				<!-- Custo e símbolo resumem o custo e o tipo visual da carta. -->
				<span class="card-cost">{card.cost}</span>
				<!-- A categoria do efeito seleciona a paleta visual correspondente. -->
				<span
					class="card-art"
					class:art-attack={card.effect.type === 'damage' || card.effect.type === 'drain'}
					class:art-guard={card.effect.type === 'block'}
					class:art-heal={card.effect.type === 'heal'}
					class:art-poison={card.effect.type === 'poison'}
					class:art-draw={card.effect.type === 'draw'}
				>
					<span>{card.glyph}</span>
				</span>
				<!-- Nome, regra e categoria formam o conteúdo textual da carta. -->
				<strong class="card-name">{card.name}</strong>
				<span class="card-rule"></span> <!-- Linha decorativa que separa nome e descrição. -->
				<span class="card-description">{card.description}</span>
				<!-- Converte o tipo interno do efeito em rótulo traduzido para a interface. -->
				<span class="card-type">{t[categoryByEffect[card.effect.type]]}</span>
			</button>
		{/each}
	</div>

	<!-- Energia disponível e controles que dependem da fase atual. -->
	<div class="controls-row">
		<!-- O valor atual é comparado com o limite de três energias por turno. -->
		<div class="energy-display">
			<!-- Símbolo, valor atual, limite fixo e rótulo formam o indicador de energia. -->
			<span class="energy-gem">✦</span>
			<span class="energy-value">{game.energy}</span>
			<span class="energy-divider">/</span>
			<span class="energy-max">3</span>
			<span class="energy-label">{t.energy}</span>
		</div>
		{#if game.phase === 'playing'}
			<!-- Durante a luta, o botão pede à rota que resolva o turno. -->
			<button class="end-turn" onclick={onEndTurn}>{t.endTurn} <span>→</span></button>
		{:else}
			<!-- Após a luta, mostra vitória/derrota e oferece a próxima ação possível. -->
			<div class="result-banner" class:victory={game.phase === 'victory'}>
				<!-- Decide entre fim da jornada, fim de fase ou derrota pelo estado atual. -->
				<strong>
					{game.phase === 'victory'
						? game.encounter === game.totalEncounters - 1
							? t.journeyComplete
							: t.stageComplete
						: t.journeyOver}
				</strong>
				{#if game.phase === 'victory' && game.encounter < game.totalEncounters - 1}
					<!-- Só há botão de próxima fase se venceu e ainda resta um encontro. -->
					<button onclick={onAdvanceEncounter}>{t.nextStage} <span>→</span></button>
				{:else}
					<!-- Derrota ou vitória final oferece a opção de reiniciar. -->
					<button onclick={onRestartRun}>{t.playAgain} <span>↻</span></button>
				{/if}
			</div>
		{/if}
		<div class="deck-hint">{t.cardHint}</div> <!-- Lembrete textual sob os controles. -->
	</div>
</section>
