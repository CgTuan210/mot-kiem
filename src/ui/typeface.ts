export const GAME_FONT = '"Chakra Petch", "DejaVu Sans", sans-serif';

export async function loadGameFont(): Promise<void> {
  if (!document.fonts) return;
  try {
    await Promise.all([
      document.fonts.load('500 16px "Chakra Petch"', 'Một Kiếm · Băng Vương'),
      document.fonts.load('700 16px "Chakra Petch"', 'Một Kiếm · Băng Vương'),
    ]);
  } catch {
    // The system fallback keeps the game usable if the font fails to load.
  }
}
