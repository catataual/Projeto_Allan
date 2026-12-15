export type GameSound = 'blade' | 'punch' | 'smoke' | 'heal' | 'shield' | 'draw';
type MusicTrack = 'menu' | 'combat' | 'phase';

// Caminhos dos efeitos e das trilhas disponíveis.
const SOUND_FILES: Record<GameSound, string> = {
	blade: '/audio/blade.mp3',
	punch: '/audio/punch.mp3',
	smoke: '/audio/smoke.mp3',
	heal: '/audio/heal.mp3',
	shield: '/audio/shield.mp3',
	draw: '/audio/draw-cards.mp3'
};

const MUSIC_FILES: Record<MusicTrack, string> = {
	menu: '/audio/menu.mp3',
	combat: '/audio/fight.mp3',
	phase: '/audio/phase.mp3'
};

// Reutiliza os players para evitar recriar áudio a cada ação.
const players = new Map<GameSound, HTMLAudioElement>(); // Guarda um elemento de áudio para cada efeito sonoro.
const musicPlayers = new Map<MusicTrack, HTMLAudioElement>(); // Guarda os players persistentes das trilhas.
let musicVolume = 0.3; // Volume inicial da música no intervalo aceito pelo navegador: 0 a 1.
let musicMuted = false; // Preferência global de silêncio aplicada às trilhas.

function playAudio(player: HTMLAudioElement, label: string): void {
	// play() retorna uma Promise; o erro é registrado para expor bloqueios do navegador sem falhar a ação do jogo.
	void player.play().catch((error: unknown) => {
		console.error(`Unable to play ${label}.`, error);
	});
}

function getMusicPlayer(track: MusicTrack): HTMLAudioElement | undefined {
	// Audio só existe no navegador; a guarda evita acesso durante renderização no servidor.
	if (typeof Audio === 'undefined') return undefined;

	let player = musicPlayers.get(track); // Reutiliza a trilha se já foi criada em uma chamada anterior.
	if (!player) {
		player = new Audio(MUSIC_FILES[track]); // Cria o elemento usando o caminho definido na tabela.
		player.preload = 'auto'; // Permite que o navegador prepare o arquivo antes de iniciar a reprodução.
		player.loop = track !== 'phase'; // Menu e combate repetem; a vinheta de fase toca uma vez.
		player.volume = musicVolume; // Aplica o volume global atual ao novo player.
		player.muted = musicMuted; // Aplica o estado de silêncio atual ao novo player.
		musicPlayers.set(track, player); // Guarda a instância para reutilizá-la depois.
	}

	return player;
}

function startMusic(track: Exclude<MusicTrack, 'phase'>): void {
	const player = getMusicPlayer(track);
	if (player?.paused) playAudio(player, `${track} music`); // Evita reiniciar uma trilha que já está tocando.
}

function stopMusic(track: Exclude<MusicTrack, 'phase'>): void {
	const player = musicPlayers.get(track);
	if (!player) return;

	player.pause(); // Interrompe a trilha atual.
	player.currentTime = 0; // Prepara o início para a próxima vez que ela for tocada.
}

export function playGameSound(sound: GameSound): void {
	// Mantém a função segura quando chamada fora do navegador.
	if (typeof Audio === 'undefined') return;

	let player = players.get(sound); // Reutiliza o player específico deste efeito, se já existir.
	if (!player) {
		player = new Audio(SOUND_FILES[sound]); // Cria o áudio a partir do catálogo tipado.
		player.preload = 'auto'; // Solicita o carregamento antecipado do efeito.
		player.volume = 0.55; // Efeitos usam um volume fixo, separado do controle de música.
		players.set(sound, player); // Armazena o player para as próximas execuções.
	}

	player.currentTime = 0; // Reinicia o efeito para permitir tocá-lo novamente sem esperar o fim anterior.
	playAudio(player, `the "${sound}" game sound`);
}

export function startCombatMusic(): void {
	startMusic('combat');
}

export function stopCombatMusic(): void {
	stopMusic('combat');
}

export function startMenuMusic(): void {
	startMusic('menu');
}

export function stopMenuMusic(): void {
	stopMusic('menu');
}

export function playPhaseMusic(): void {
	// A vinheta não começa quando a música está mutada ou sem volume audível.
	if (musicMuted || musicVolume === 0) return;

	const player = getMusicPlayer('phase');
	if (!player) return;
	player.currentTime = 0; // Cada mudança de fase começa a vinheta do início.
	playAudio(player, 'phase music');
}

export function setMusicVolume(volume: number): void {
	// Rejeita NaN e infinito para não propagar valores inválidos aos players de áudio.
	if (!Number.isFinite(volume)) throw new RangeError('Music volume must be a finite number.');

	musicVolume = Math.max(0, Math.min(1, volume)); // Limita o valor ao intervalo permitido pelo HTMLAudioElement.
	for (const player of musicPlayers.values()) player.volume = musicVolume; // Atualiza trilhas já criadas.
}

export function setMusicMuted(muted: boolean): void {
	musicMuted = muted; // Salva a preferência para novos players.
	for (const player of musicPlayers.values()) player.muted = muted; // Atualiza também as trilhas que já existem.
}
