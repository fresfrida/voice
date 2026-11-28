export interface VoiceChip {
  key: string;
  label: string;
}

export interface VoiceGroupRow {
  label: string;
  chips: VoiceChip[];
}

export interface VoicePicker {
  el: HTMLElement;
  /** `busyKey`: the chip whose voice is being switched to (shows a spinner), or null. */
  set(selectedKey: string, disabled: boolean, busyKey: string | null): void;
}

/**
 * Single-select chips in labelled rows: one radiogroup, roving tabindex, arrow keys move and
 * select (as native radios do), each chip at least 44 px tall.
 */
/** How long the pointer rests on a chip before it counts as intent (hover prefetch). */
const HOVER_INTENT_MS = 200;

export function createVoicePicker(
  label: string,
  rows: VoiceGroupRow[],
  onSelect: (key: string) => void,
  onIntent: (key: string) => void,
): VoicePicker {
  const el = document.createElement("div");
  el.className = "voice-picker";
  const heading = document.createElement("p");
  heading.className = "field__label";
  heading.id = "voice-picker-label";
  heading.textContent = label;
  const group = document.createElement("div");
  group.className = "voice-picker__group";
  group.setAttribute("role", "radiogroup");
  group.setAttribute("aria-labelledby", heading.id);

  const chips: HTMLButtonElement[] = [];
  for (const row of rows) {
    const rowEl = document.createElement("div");
    rowEl.className = "voice-picker__row";
    rowEl.setAttribute("role", "group");
    rowEl.setAttribute("aria-label", row.label);
    const rowLabel = document.createElement("span");
    rowLabel.className = "voice-picker__row-label";
    rowLabel.textContent = row.label;
    rowLabel.setAttribute("aria-hidden", "true");
    const chipsEl = document.createElement("div");
    chipsEl.className = "voice-picker__chips";
    for (const chip of row.chips) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "chip";
      button.setAttribute("role", "radio");
      button.dataset.key = chip.key;
      button.textContent = chip.label;
      button.addEventListener("click", () => onSelect(chip.key));
      // Intent: pointer resting 200 ms, or keyboard focus. Leaving earlier cancels it.
      let hover: ReturnType<typeof setTimeout> | undefined;
      button.addEventListener("pointerenter", () => {
        hover = setTimeout(() => onIntent(chip.key), HOVER_INTENT_MS);
      });
      button.addEventListener("pointerleave", () => clearTimeout(hover));
      button.addEventListener("focus", () => onIntent(chip.key));
      chips.push(button);
      chipsEl.append(button);
    }
    rowEl.append(rowLabel, chipsEl);
    group.append(rowEl);
  }

  group.addEventListener("keydown", (event) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const index = chips.indexOf(document.activeElement as HTMLButtonElement);
    const next = chips[(index + step + chips.length) % chips.length];
    next.focus();
    onSelect(next.dataset.key!);
  });

  el.append(heading, group);
  return {
    el,
    set(selectedKey, disabled, busyKey) {
      for (const chip of chips) {
        const selected = chip.dataset.key === selectedKey;
        chip.setAttribute("aria-checked", String(selected));
        chip.setAttribute("aria-busy", String(chip.dataset.key === busyKey));
        chip.tabIndex = selected ? 0 : -1;
        chip.disabled = disabled;
      }
    },
  };
}
