<script lang="ts">
	import '../styles/base.css';
	import { page } from '$app/state';
	import { createRun, setGameLocale } from '#lib/game.js';
	import { APP_STATE, type AppState } from '#lib/app-state.svelte.js';
	import favicon from '#lib/assets/favicon.svg';
	import { messages, type Locale } from '#lib/i18n.js';
	import {
		setMusicMuted,
		setMusicVolume,
		startCombatMusic,
		startMenuMusic,
		stopCombatMusic,
		stopMenuMusic
	} from '#lib/sounds.js';
	import { setContext } from 'svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props(); // Página filha que o roteador renderiza dentro deste layout.
	const appState = $state<AppState>({ locale: 'pt', game: createRun(false) }); // Fonte reativa única do idioma e da partida.
	const t = $derived(messages[appState.locale]); // Dicionário de textos correspondente ao idioma escolhido.
	const isGameRoute = $derived(page.url.pathname.startsWith('/jogar')); // Marca as rotas pertencentes ao combate.
	const isMenuRoute = $derived( // Menu e página informativa compartilham a música do menu.
		page.url.pathname === '/' || page.url.pathname.startsWith('/sobre')
	);
	const shouldPlayCombatMusic = $derived(isGameRoute && appState.game.phase === 'playing'); // Combate toca apenas durante uma luta ativa.
	// A música só começa após a primeira interação do navegador.
	let musicUnlocked = $state(false); // Libera áudio após interação, conforme as regras de autoplay do navegador.
	let musicVolume = $state(30); // Percentual mostrado pelo controle deslizante.
	let musicMuted = $state(false); // Estado visual e funcional do botão de silêncio.

	setContext(APP_STATE, appState);

	// Mantém a trilha alinhada à rota e ao estado da partida.
	$effect(() => {
		// Inicia a trilha do menu somente depois do desbloqueio e na rota adequada.
		if (musicUnlocked && isMenuRoute) startMenuMusic();
		else stopMenuMusic();

		// A trilha de combate depende simultaneamente da rota e da fase ativa do jogo.
		if (musicUnlocked && shouldPlayCombatMusic) startCombatMusic();
		else stopCombatMusic();
	});

	function unlockMusic() {
		musicUnlocked = true; // Marca que houve gesto do usuário para permitir reprodução.
		if (isMenuRoute) startMenuMusic();
		else if (shouldPlayCombatMusic) startCombatMusic();
	}

	function toggleMusicMute() {
		// Se já estiver mutado ou no volume zero, restaura o áudio.
		if (musicMuted || musicVolume === 0) {
			musicMuted = false;
			if (musicVolume === 0) {
				musicVolume = 30; // Atualiza o controle para refletir o volume restaurado.
				setMusicVolume(0.3); // O módulo de áudio recebe volume entre zero e um.
			}
		} else {
			musicMuted = true; // Caso contrário, silencia as trilhas.
		}
		setMusicMuted(musicMuted); // Mantém o estado visual e os players de áudio sincronizados.
	}

	// Converte o valor percentual do controle para o intervalo de áudio.
	function changeMusicVolume(value: string) {
		musicVolume = Number(value); // Converte o valor textual do input para percentual numérico.
		setMusicVolume(musicVolume / 100); // Converte o percentual da interface para o intervalo 0..1 do áudio.
		if (musicVolume > 0 && musicMuted) {
			musicMuted = false;
			setMusicMuted(false); // Aumentar o volume também remove o silêncio ativo.
		}
	}

	function toggleLanguage(locale: Locale) {
		appState.locale = locale; // Atualiza os textos de todas as telas reativas.
		appState.game = setGameLocale(appState.game, locale); // Traduz também cartas, inimigo e mensagens da partida.
	}

	function restartRun() {
		appState.game = createRun(true, appState.locale); // Cria um baralho embaralhado no idioma atualmente selecionado.
	}
</script>

<svelte:window onpointerdown={unlockMusic} onkeydown={unlockMusic} />

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>{t.title} — {t.darkFantasy.toLowerCase()}</title>
	<meta name="description" content={t.pageDescription} />
</svelte:head>

<div class="game-shell" lang={appState.locale === 'en' ? 'en' : 'pt-BR'}>
	<!-- Cabeçalho persistente: marca do jogo, estado da jornada, idioma, áudio e navegação. -->
	<header class="topbar">
		<a class="brand" href="/" aria-label={t.backToMenu}>
			<span class="brand-mark">V</span>
			<span>
				{#if appState.locale === 'en'}
					ASHEN <i>VEIL</i>
				{:else}
					VÉU <i>DE</i> CINZAS
				{/if}
			</span>
		</a>
		<div class="run-label"><span class="live-dot"></span> {isGameRoute ? t.forgottenTrail : t.originalAdventure}</div>
		<nav class="top-actions" aria-label={t.language}>
			<div class="language-switch" role="group" aria-label={t.language}>
				<button
					class:active-language={appState.locale === 'pt'}
					aria-label={t.portuguese}
					aria-pressed={appState.locale === 'pt'}
					onclick={() => toggleLanguage('pt')}>PT</button
				>
				<button
					class:active-language={appState.locale === 'en'}
					aria-label={t.english}
					aria-pressed={appState.locale === 'en'}
					onclick={() => toggleLanguage('en')}>EN</button
				>
			</div>
			<div class="music-control" role="group" aria-label={t.musicSettings}>
				<button
					class="music-toggle"
					type="button"
					aria-label={musicMuted || musicVolume === 0 ? t.unmuteMusic : t.muteMusic}
					aria-pressed={musicMuted || musicVolume === 0}
					onclick={toggleMusicMute}
				>
					<span aria-hidden="true">{musicMuted || musicVolume === 0 ? '🔇' : '🔊'}</span>
				</button>
				<input
					class="music-volume"
					type="range"
					min="0"
					max="100"
					step="5"
					value={musicVolume}
					aria-label={t.musicVolume}
					oninput={(event) => changeMusicVolume(event.currentTarget.value)}
				/>
			</div>
			{#if page.url.pathname.startsWith('/sobre')}
				<a class="restart-link" href="/">{t.backToMenu} <span>←</span></a>
			{:else if isGameRoute}
				<a class="restart-link" href="/">{t.menu} <span>⌂</span></a>
				<button class="restart-link" onclick={restartRun}>{t.newJourney} <span>↻</span></button>
			{/if}
		</nav>
	</header>

	{@render children()}

	<!-- Rodapé compartilhado por todas as rotas. -->
	<footer><span>{t.title.toUpperCase()}</span><span>{t.prototype} <i>•</i> {t.originalWork}</span></footer>
</div>
