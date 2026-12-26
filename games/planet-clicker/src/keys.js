// The one rule for which key presses the game's shortcuts and the cheat leave alone.
export function ignored(e) {
  // AltGr types characters such as $ on some layouts, and Windows reports it as Ctrl+Alt.
  const modified = (e.ctrlKey || e.metaKey || e.altKey) && !e.getModifierState('AltGraph');
  return e.repeat || modified
    || !!e.target.closest?.('input, textarea, select, [contenteditable]')
    || !!document.querySelector('dialog[open]');
}
