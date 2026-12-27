export const GAME_FONT = 'VT323, "DejaVu Sans", sans-serif';

export async function loadGameFont(): Promise<void> {
  if (!document.fonts) return;
  try {
    await document.fonts.load('16px VT323', 'Một Kiếm · Băng Vương');
  } catch {
    // The system fallback keeps the game usable if the font fails to load.
  }
}
