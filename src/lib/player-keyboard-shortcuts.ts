export const PLAYER_SHORTCUT_PREFERENCE_KEY = 'player-keyboard-shortcuts-v1';

export interface PlayerShortcutBinding {
  key: string;
}

export type PlayerShortcutCommandId =
  'seekBackward' | 'seekForward' | 'volumeUp' | 'volumeDown';

export type PlayerShortcutPreferences = Record<
  PlayerShortcutCommandId,
  PlayerShortcutBinding | null
>;

export const PLAYER_SHORTCUT_COMMANDS = [
  {
    id: 'seekBackward',
    label: 'Voltar na reprodução',
    description: 'Avança a reprodução para trás.',
  },
  {
    id: 'seekForward',
    label: 'Avançar na reprodução',
    description: 'Avança a reprodução para frente.',
  },
  {
    id: 'volumeUp',
    label: 'Aumentar o volume',
    description: 'Aumenta o volume do player.',
  },
  {
    id: 'volumeDown',
    label: 'Diminuir o volume',
    description: 'Diminui o volume do player.',
  },
] as const satisfies ReadonlyArray<{
  id: PlayerShortcutCommandId;
  label: string;
  description: string;
}>;

export const DEFAULT_PLAYER_SHORTCUT_PREFERENCES = {
  seekBackward: { key: 'ArrowLeft' },
  seekForward: { key: 'ArrowRight' },
  volumeUp: { key: 'ArrowUp' },
  volumeDown: { key: 'ArrowDown' },
} as const satisfies PlayerShortcutPreferences;

const SUPPORTED_KEYS = new Set([
  ...'abcdefghijklmnopqrstuvwxyz0123456789',
  ' ',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
]);
const RESERVED_KEYS = new Set([' ', 'c', 'f', 'i', 'j', 'k', 'l', 'm']);

function normalizeKey(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const key = value === 'Space' ? ' ' : value;
  if (SUPPORTED_KEYS.has(key)) return key;
  const normalized = key.toLowerCase();
  return SUPPORTED_KEYS.has(normalized) ? normalized : null;
}

function readBinding(value: unknown): PlayerShortcutBinding | null | undefined {
  if (value === null) return null;
  if (typeof value !== 'object' || Array.isArray(value)) return undefined;
  const key = normalizeKey((value as Record<string, unknown>).key);
  return key && !RESERVED_KEYS.has(key) ? { key } : undefined;
}

function findCollision(
  binding: PlayerShortcutBinding,
  assigned: Partial<PlayerShortcutPreferences>,
): boolean {
  return Object.values(assigned).some(
    (existing) => existing?.key === binding.key,
  );
}

export function normalizePlayerShortcutPreferences(
  value: unknown,
): PlayerShortcutPreferences {
  const stored =
    typeof value === 'object' && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  const normalized: Partial<PlayerShortcutPreferences> = {};

  for (const { id } of PLAYER_SHORTCUT_COMMANDS) {
    const parsed = readBinding(stored[id]);
    let binding =
      parsed === undefined ? DEFAULT_PLAYER_SHORTCUT_PREFERENCES[id] : parsed;
    if (binding && findCollision(binding, normalized)) {
      const defaultBinding = DEFAULT_PLAYER_SHORTCUT_PREFERENCES[id];
      binding = findCollision(defaultBinding, normalized)
        ? null
        : defaultBinding;
    }
    normalized[id] = binding;
  }
  return normalized as PlayerShortcutPreferences;
}

export function createPlayerShortcutBinding(
  event: globalThis.KeyboardEvent,
): PlayerShortcutBinding | null {
  if (
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    event.shiftKey ||
    event.isComposing ||
    event.getModifierState('AltGraph')
  )
    return null;
  const key = normalizeKey(event.key);
  return key && !RESERVED_KEYS.has(key) ? { key } : null;
}

export function findPlayerShortcutCollision(
  binding: PlayerShortcutBinding,
  preferences: PlayerShortcutPreferences,
  excludedCommand: PlayerShortcutCommandId,
): PlayerShortcutCommandId | null {
  return (
    PLAYER_SHORTCUT_COMMANDS.find(({ id }) => {
      const existing = preferences[id];
      return id !== excludedCommand && existing?.key === binding.key;
    })?.id ?? null
  );
}

export function formatPlayerShortcutBinding(
  binding: PlayerShortcutBinding | null,
): string {
  if (!binding) return 'Desativado';
  if (binding.key === ' ') return 'Espaço';
  if (binding.key === 'ArrowLeft') return '←';
  if (binding.key === 'ArrowRight') return '→';
  if (binding.key === 'ArrowUp') return '↑';
  if (binding.key === 'ArrowDown') return '↓';
  return binding.key.toUpperCase();
}

export function toVidstackPlayerKeyShortcuts(
  preferences: PlayerShortcutPreferences,
) {
  const key = (id: PlayerShortcutCommandId, fallback: string) =>
    preferences[id] === null ? '' : (preferences[id]?.key ?? fallback);
  return {
    togglePaused: 'k Space',
    toggleMuted: 'm',
    toggleFullscreen: 'f',
    togglePictureInPicture: 'i',
    toggleCaptions: 'c',
    seekBackward: [key('seekBackward', 'ArrowLeft'), 'j', 'J'],
    seekForward: [key('seekForward', 'ArrowRight'), 'l', 'L'],
    volumeUp: key('volumeUp', 'ArrowUp'),
    volumeDown: key('volumeDown', 'ArrowDown'),
    speedUp: '>',
    slowDown: '<',
  };
}
