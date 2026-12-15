<script lang="ts">
	import type { GameState } from '#lib/game.js';
	import type { Messages } from '#lib/i18n.js';
	import type { CombatFeedback, EnemyMotion } from './combat-types.js';

	// Contrato de entrada do tabuleiro: recebe estado e feedback, mas não altera as regras do jogo.
	type Props = {
		game: GameState; // Dados atuais que alimentam os valores exibidos no tabuleiro.
		t: Messages; // Textos já escolhidos no idioma atual.
		playerFeedback: CombatFeedback | null; // Texto/animação temporários da personagem.
		enemyFeedback: CombatFeedback | null; // Texto temporário do inimigo.
		enemyMotion: EnemyMotion | null; // Movimento visual atual do inimigo.
		enemyMotionId: number; // Chave usada para reiniciar a animação do inimigo.
	};

	let { game, t, playerFeedback, enemyFeedback, enemyMotion, enemyMotionId }: Props = $props();
</script>

<!-- Identifica a fase atual antes do tabuleiro de combate. -->
<div class="chapter-line">
	<!-- Agrupa o capítulo e o nome traduzido do estágio atual. -->
	<div>
		<p class="eyebrow">{t.chapterLabel} <span>•</span> {game.stageName}</p>
		<h1>{t.stageTitles[game.encounter]}</h1>
	</div>
	<div class="encounter-number">
		<!-- Converte o índice interno, que começa em zero, para número visual iniciado em um. -->
		<span>{t.stageLabel}</span>
		<strong>{String(game.encounter + 1).padStart(2, '0')} <i>/ {String(game.totalEncounters).padStart(2, '0')}</i></strong>
	</div>
</div>

<!-- Agrupa o cenário, os painéis de jogador/inimigo, a relíquia e o turno atual. -->
<section class="battle-board" aria-label={t.battlefield}>
	<!-- Camadas decorativas do cenário; a aparência é definida no CSS. -->
	<div class="atmosphere"></div> <!-- Neblina e luz de fundo do cenário. -->
	<div class="ground-glow"></div> <!-- Brilho decorativo projetado sob as figuras. -->

	<!-- Mostra vida, bloqueio e feedback animado da personagem. -->
	{#key playerFeedback?.id ?? 0}
		<!-- Estas classes traduzem o tipo de feedback em animação CSS. -->
		<aside
			class="hero-panel"
			class:hero-hit={playerFeedback?.kind === 'damage'}
			class:hero-heal={playerFeedback?.kind === 'heal'}
			class:hero-blocked={playerFeedback?.kind === 'blocked' || playerFeedback?.kind === 'block'}
		>
			{#if playerFeedback}
				<!-- Texto temporário; aria-hidden evita anunciar a animação repetidamente. -->
				<span
					class="combat-feedback hero-feedback"
					class:feedback-heal={playerFeedback.kind === 'heal'}
					class:feedback-block={playerFeedback.kind === 'block' || playerFeedback.kind === 'blocked'}
					aria-hidden="true"
				>
					{#if playerFeedback.kind === 'damage'}
						<!-- Dano reduz vitalidade e usa o sinal de menos. -->
						−{playerFeedback.amount} {t.vitality}
					{:else if playerFeedback.kind === 'heal'}
						<!-- Cura aumenta vitalidade e usa o sinal de mais. -->
						+{playerFeedback.amount} {t.vitality}
					{:else if playerFeedback.kind === 'block'}
						<!-- Bloqueio mostra o valor de defesa adicionado. -->
						+{playerFeedback.amount} {t.block}
					{:else}
						<!-- A categoria blocked não tem quantidade; informa que o golpe foi anulado. -->
						{t.damageBlocked}
					{/if}
				</span>
			{/if}
			<!-- Emblema e camadas CSS que formam a personagem. -->
			<div class="hero-avatar"><span>ᚨ</span><i></i></div>
			<p class="eyebrow">{t.traveler}</p>
			<h2>Maera</h2>
			<p class="hero-subtitle">{t.heroSubtitle}</p>
			<div class="health-label"> <!-- Rótulo e valores numéricos da vida atual/máxima. -->
				<span>{t.vitality}</span><strong>{game.playerHp}<small> / {game.playerMaxHp}</small></strong>
			</div>
			<div class="health-track"> <!-- Fundo fixo que representa a vida total. -->
				<!-- A porcentagem é calculada em Svelte; CSS apenas desenha a largura resultante. -->
				<span class="health-fill" style={`width: ${(game.playerHp / game.playerMaxHp) * 100}%`}></span>
			</div>
			{#if game.playerBlock > 0}
				<!-- Só cria o indicador quando existe bloqueio disponível. -->
				<div class="block-pill">⬡ <strong>{game.playerBlock}</strong> {t.block}</div>
			{/if}
			<div class="hero-meta"><span>✦</span> {t.heroMeta}</div>
		</aside>
	{/key}

	<!-- Reúne a intenção inimiga, sua ilustração, seus atributos e o registro da luta. -->
	<div class="combat-center">
		<!-- Informa se o inimigo vai atacar ou se defender neste turno. -->
		<div class="enemy-intent" class:guarding={game.enemyIntent.type === 'guard'}>
			<!-- Ícone, título e número acompanham o tipo de intenção salvo no estado. -->
			<span class="intent-icon">{game.enemyIntent.type === 'attack' ? '⌁' : '⬡'}</span>
			<div>
				<strong>{game.enemyIntent.type === 'attack' ? t.attackIntent : t.guardIntent}</strong>
				<span>
					{game.enemyIntent.type === 'attack'
						? `${game.enemyIntent.amount} ${t.damage}`
						: `${game.enemyIntent.amount} ${t.guard}`}
				</span>
			</div>
		</div>

		<!-- As classes de fase e movimento selecionam a silhueta e a animação no CSS. -->
		{#key enemyMotionId}
			<!-- A chave muda quando uma animação é acionada novamente, recriando o nó para reiniciá-la. -->
			<div
				class="enemy-art"
				class:enemy-watcher={game.encounter === 0}
				class:enemy-witch={game.encounter === 1}
				class:enemy-boss={game.encounter === 2}
				class:enemy-hit={enemyMotion === 'hit'}
				class:enemy-attacking={enemyMotion === 'attack'}
				class:enemy-guarding={enemyMotion === 'guard'}
				aria-label={`${t.enemyArt} ${game.enemyName}`}
			>
				<!-- Símbolo e camadas CSS que formam a aparência do inimigo. -->
				<div class="enemy-halo"></div> <!-- Círculo de luz atrás do inimigo. -->
				<div class="enemy-adornment" aria-hidden="true"></div> <!-- Galhos/chifres desenhados por pseudo-elementos CSS. -->
				<div class="enemy-cloak"></div> <!-- Silhueta principal do manto. -->
				<div class="enemy-mask">
					<!-- Olhos e marca da máscara são formas CSS, não imagens manipuladas via DOM. -->
					<span class="eye eye-left"></span><span class="eye eye-right"></span>
					<span class="mask-mark"></span>
				</div>
				<div class="enemy-shadow"></div>
				{#if game.enemyBlock > 0}
					<!-- Escudo só aparece enquanto o inimigo tiver bloqueio. -->
					<div class="enemy-shield">⬡ {game.enemyBlock}</div>
				{/if}
				{#if enemyFeedback}
					<!-- Exibe dano recebido ou mudança no escudo por cima da ilustração. -->
					<span
						class="combat-feedback enemy-feedback"
						class:feedback-heal={enemyFeedback.kind === 'heal'}
						class:feedback-block={enemyFeedback.kind === 'block' || enemyFeedback.kind === 'shield'}
						aria-hidden="true"
					>
						{#if enemyFeedback.kind === 'damage'}
							<!-- Vida perdida é mostrada como valor negativo. -->
							−{enemyFeedback.amount} {t.damage}
						{:else if enemyFeedback.kind === 'shield'}
							<!-- Escudo consumido é mostrado como redução de bloqueio. -->
							−{enemyFeedback.amount} {t.block}
						{:else}
							<!-- Bloqueio novo é mostrado como valor positivo. -->
							+{enemyFeedback.amount} {t.block}
						{/if}
					</span>
				{/if}
			</div>
		{/key}

		<!-- Barra de vida e estado de veneno do inimigo. -->
		<div class="enemy-details">
			<p class="eyebrow">{game.enemyTitle}</p>
			<h2>{game.enemyName}</h2>
			<div class="enemy-health">
				<span class="health-track"> <!-- Contém a barra proporcional à vida restante. -->
					<!-- A razão entre vida atual e máxima é convertida em porcentagem pelo template. -->
					<span class="enemy-health-fill" style={`width: ${(game.enemyHp / game.enemyMaxHp) * 100}%`}></span>
				</span>
				<strong>{game.enemyHp}<small> / {game.enemyMaxHp}</small></strong>
			</div>
			{#if game.enemyPoison > 0}
				<!-- Mostra intensidade e duração restantes somente enquanto houver veneno. -->
				<p class="poison-status">
					☠ {t.poisonedStatus} {game.enemyPoison} × {game.enemyPoisonTurns} {t.turns}
				</p>
			{/if}
		</div>
		<!-- Anuncia as duas mensagens mais recentes para tecnologias assistivas. -->
		<div class="combat-log" aria-live="polite">
			<!-- key composta diferencia mensagens iguais em posições diferentes da lista. -->
			{#each game.log.slice(0, 2) as entry, index (entry + index)}
				<p>{entry}</p>
			{/each}
		</div>
	</div>

	<!-- Painel informativo da relíquia, sem estado de combate próprio. -->
	<aside class="relic-panel">
		<p class="eyebrow">{t.relic}</p>
		<div class="relic-icon">✧</div> <!-- Símbolo decorativo da relíquia. -->
		<strong>{t.ember}</strong>
		<span>{t.emberDescription}</span>
		<div class="relic-divider"></div> <!-- Separador visual entre descrição e observação. -->
		<p class="relic-note">{t.relicNote}</p>
	</aside>

	<!-- Número do turno da partida. -->
	<!-- padStart acrescenta zero à esquerda para manter a numeração com dois dígitos. -->
	<div class="turn-indicator"><span>{t.turn}</span><strong>{String(game.turn).padStart(2, '0')}</strong></div>
</section>
