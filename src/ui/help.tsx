// The help: one popover for the whole app, opened from any element with a `data-help` attribute.
//
// On a desktop it opens when the pointer rests on the element or a field inside it has the focus,
// and closes when they leave. On a phone, where nothing hovers, a tap opens it: on a column
// header, on a value of a leg, or on the ⓘ that `HelpIcon` puts next to a label; a tap anywhere
// else closes it. `help()` and `helpText()` produce the attributes.

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { HELP, type HelpKey } from '../model/help';
import { HOVER, useMediaQuery } from './useMediaQuery';

export interface HelpAttrs {
  'data-help': string;
  'data-help-title'?: string;
}

/** The attributes that attach one of the static help texts to an element. */
export const help = (key: HelpKey): HelpAttrs => helpText(HELP[key].text, HELP[key].title);

/** The attributes that attach a text of your own, for instance one about the value shown. */
export const helpText = (text: string, title?: string): HelpAttrs => ({
  'data-help': text,
  'data-help-title': title,
});

/**
 * The ⓘ next to a label: the thing to tap on a phone, and a sign that there is help. A span and
 * not a button, because a click on a label activates its first button or input, and that has to
 * stay the field. Keyboard users get the help when the field has the focus.
 */
export function HelpIcon() {
  return (
    <span className="help-icon" aria-hidden="true">
      <svg viewBox="0 0 16 16" width="14" height="14">
        <circle cx="8" cy="8" r="6.6" fill="none" stroke="currentColor" strokeWidth="1.3" />
        <path d="M8 7.2v4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="8" cy="4.9" r="0.9" fill="currentColor" />
      </svg>
    </span>
  );
}

/** A labelled form field with help: the label text and the ⓘ on one line, the control below. */
export function Field({
  label,
  help: key,
  className,
  children,
}: {
  label: ReactNode;
  help?: HelpKey;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={className} {...(key ? help(key) : {})}>
      <span className="field-label">
        {label}
        {key && <HelpIcon />}
      </span>
      {children}
    </label>
  );
}

/** Why the popover is open: a resting pointer, a focused field, or a tap. The first two close by themselves. */
type Mode = 'hover' | 'focus' | 'pinned';
interface Shown {
  target: HTMLElement;
  title?: string;
  text: string;
  mode: Mode;
}

const HOVER_DELAY = 250;
const INTERACTIVE = 'input, select, textarea, button, a, summary';

const targetOf = (node: EventTarget | null): HTMLElement | null =>
  node instanceof Element ? node.closest<HTMLElement>('[data-help]') : null;

/** Renders the popover and listens to the whole document for the elements that open it. Mount once. */
export function HelpLayer() {
  const hover = useMediaQuery(HOVER);
  const [shown, setShown] = useState<Shown | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  // The handlers below read the current state from here, so that they are registered once per mode.
  const current = useRef(shown);
  useLayoutEffect(() => {
    current.current = shown;
  }, [shown]);

  useEffect(() => {
    let timer = 0;
    // The pointer type of the last press, so that a tap on a laptop with a touch screen counts as a tap.
    let lastPointer = 'mouse';
    const show = (target: HTMLElement, mode: Mode) =>
      setShown({ target, title: target.dataset.helpTitle, text: target.dataset.help ?? '', mode });
    // Closes the popover; given a mode, only one that is open for that reason.
    const hide = (mode?: Mode) =>
      setShown((s) => (s && (mode === undefined || s.mode === mode) ? null : s));
    const inPopover = (node: EventTarget | null) =>
      node instanceof Node && ref.current?.contains(node);

    const onPointerOver = (e: PointerEvent) => {
      if (!hover || e.pointerType === 'touch' || inPopover(e.target)) return;
      window.clearTimeout(timer);
      const target = targetOf(e.target);
      if (!target) return hide('hover');
      if (current.current?.target === target) return;
      // Hover replaces a tip of any mode; a field that keeps the focus gets its tip back on the way out.
      timer = window.setTimeout(() => show(target, 'hover'), HOVER_DELAY);
    };
    const onPointerOut = (e: PointerEvent) => {
      // Left the window.
      if (e.relatedTarget === null) {
        window.clearTimeout(timer);
        hide('hover');
      }
    };
    const onFocusIn = (e: FocusEvent) => {
      if (!hover) return;
      const target = targetOf(e.target);
      if (target) {
        window.clearTimeout(timer);
        show(target, 'focus');
      }
    };
    const onFocusOut = (e: FocusEvent) => {
      if (current.current?.mode === 'focus' && current.current.target === targetOf(e.target))
        hide('focus');
    };
    const onPointerDown = (e: PointerEvent) => {
      lastPointer = e.pointerType;
      const s = current.current;
      if (s?.mode === 'pinned' && !inPopover(e.target) && !s.target.contains(e.target as Node))
        hide();
    };
    const onClick = (e: MouseEvent) => {
      if (inPopover(e.target)) return hide();
      const target = targetOf(e.target);
      if (!target || !(e.target instanceof Element)) return;
      const onIcon = e.target.closest('.help-icon') !== null;
      // With a mouse, only the ⓘ opens on a click: the hover does the rest and a click on a label
      // focuses its field. A tap opens on anything that is not a control, the ⓘ included.
      const tap = !hover || lastPointer === 'touch';
      const onControl = e.target.closest(INTERACTIVE) !== null && !onIcon;
      if (!onIcon && !(tap && target.tagName !== 'LABEL' && !onControl)) return;
      window.clearTimeout(timer);
      const s = current.current;
      if (s?.mode === 'pinned' && s.target === target) hide();
      else show(target, 'pinned');
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') hide();
    };
    const onScroll = () => hide();

    document.addEventListener('pointerover', onPointerOver);
    document.addEventListener('pointerout', onPointerOut);
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onScroll);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('pointerover', onPointerOver);
      document.removeEventListener('pointerout', onPointerOut);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('click', onClick);
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onScroll);
    };
  }, [hover]);

  // The text of a leg value changes while its field is edited: follow the attribute. Close when
  // the element goes away, e.g. when its row is deleted.
  const target = shown?.target;
  useEffect(() => {
    if (!target) return;
    const observer = new MutationObserver(() => {
      if (!target.isConnected) return setShown(null);
      setShown((s) =>
        s && s.target === target
          ? { ...s, title: target.dataset.helpTitle, text: target.dataset.help ?? '' }
          : s,
      );
    });
    observer.observe(target, {
      attributes: true,
      attributeFilter: ['data-help', 'data-help-title'],
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [target]);

  // Place the popover under the element, centred, or above it when there is no room below, and
  // put it into the top layer so that it also shows over a modal dialog.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !shown) return;
    if ('showPopover' in el && !el.matches(':popover-open')) el.showPopover();
    const r = shown.target.getBoundingClientRect();
    const margin = 8;
    const gap = 8;
    const width = el.offsetWidth;
    const height = el.offsetHeight;
    const centre = r.left + r.width / 2;
    const left = Math.max(margin, Math.min(centre - width / 2, window.innerWidth - width - margin));
    const below =
      r.bottom + gap + height <= window.innerHeight - margin || r.top - gap - height < margin;
    const top = below ? r.bottom + gap : r.top - gap - height;
    el.style.left = `${Math.round(left)}px`;
    el.style.top = `${Math.round(top)}px`;
    el.style.setProperty('--arrow-x', `${Math.round(centre - left)}px`);
    el.dataset.place = below ? 'below' : 'above';
  }, [shown]);

  if (!shown) return null;
  return (
    <div ref={ref} className={`help-pop ${shown.mode}`} role="tooltip" popover="manual">
      {shown.title && <b>{shown.title}</b>}
      {shown.text.split('\n\n').map((p, i) => (
        <p key={i}>{p}</p>
      ))}
    </div>
  );
}
