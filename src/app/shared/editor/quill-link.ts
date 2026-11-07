// src/app/shared/editor/quill-link.ts
/**
 * LF46: one Link box for every Quill editor (course Full description, text lesson).
 *
 * Quill's own Link button fills the box with the selected words ("here"), and Save then makes a
 * link to the address "here", a broken page for learners. Here the box opens empty (or with the
 * selection when that already is a web address), shows "https://example.com" as the hint, adds
 * https:// to a plain domain, and refuses anything else with a short message. The API drops any
 * link that still is not a full http(s) address (tiptap-sanitizer.service.ts).
 */
import type Quill from 'quill';

export const LINK_PLACEHOLDER = 'https://example.com';
export const LINK_ERROR = 'Enter a web address, like https://example.com';

/** "google.com" -> "https://google.com"; full http(s) addresses kept; anything else -> null. */
export function toWebAddress(input: string | null | undefined): string | null {
  const t = (input ?? '').trim();
  if (!t || /\s/.test(t)) return null;
  let url: string;
  if (/^https?:\/\//i.test(t)) url = t;
  else if (/^[\w-]+(\.[\w-]+)+(:\d+)?([/?#].*)?$/.test(t)) url = `https://${t}`;
  else return null;
  try {
    const u = new URL(url);
    return /^https?:$/.test(u.protocol) && u.hostname.includes('.') ? url : null;
  } catch {
    return null;
  }
}

/** The parts of Quill's snow tooltip this file uses (not in Quill's public types). */
interface LinkTooltip {
  root: HTMLElement;
  textbox: HTMLInputElement;
  edit(mode?: string, preview?: string | null): void;
  save(): void;
}

/** Call from (onEditorCreated). Replaces the toolbar's Link button behaviour and checks the address on Save. */
export function installLinkBox(quill: Quill): void {
  const tooltip = (quill as unknown as { theme?: { tooltip?: LinkTooltip } }).theme?.tooltip;
  if (!tooltip?.textbox) return;
  const textbox = tooltip.textbox;
  // Snow shows data-link as the box's grey hint (its default is Quill's own demo site).
  textbox.setAttribute('data-link', LINK_PLACEHOLDER);

  const error = document.createElement('div');
  error.className = 'eh-link-error';
  error.setAttribute('role', 'alert');
  error.style.cssText = 'color:#dc2626;font-size:12px;margin-top:4px;white-space:normal;';
  error.hidden = true;
  tooltip.root.appendChild(error);
  const clearError = () => {
    error.hidden = true;
    error.textContent = '';
  };
  textbox.addEventListener('input', clearError);

  // Enter and the Save link both call tooltip.save(): check the address first.
  const save = tooltip.save.bind(tooltip);
  tooltip.save = () => {
    if (tooltip.root.getAttribute('data-mode') === 'link') {
      const url = toWebAddress(textbox.value);
      if (!url) {
        error.textContent = LINK_ERROR;
        error.hidden = false;
        textbox.focus();
        return;
      }
      textbox.value = url;
    }
    clearError();
    save();
  };
  const edit = tooltip.edit.bind(tooltip);
  tooltip.edit = (mode = 'link', preview = null) => {
    clearError();
    edit(mode, preview);
  };

  const toolbar = quill.getModule('toolbar') as { addHandler(name: string, fn: (value: unknown) => void): void } | undefined;
  toolbar?.addHandler('link', (value: unknown) => {
    if (!value) {
      quill.format('link', false, 'user');
      return;
    }
    const range = quill.getSelection();
    if (!range || range.length === 0) return;
    // Prefill only when the selected words already are a web address; never the words themselves.
    tooltip.edit('link', toWebAddress(quill.getText(range.index, range.length)) ?? '');
  });
}
