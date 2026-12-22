import items from './items.json';
import motion from './motion.json';
import { sampleMotion } from './motion';

type Item = { key: string; name: string; description: string };
const frames: Record<string, number[]> = motion.frames;
const frameURL = (key: string, frame: number) =>
  `./collectibles/${key}_spin/${key}_${String(frame).padStart(2, '0')}.png`;

export function createInventory(onOpen: () => void) {
  const dock = document.querySelector<HTMLElement>('.inventory')!;
  const footer = document.querySelector<HTMLElement>('footer')!;
  const drawer = document.querySelector<HTMLElement>('#inventory-details')!;
  const closeButton = document.querySelector<HTMLButtonElement>('#inventory-close')!;
  const preview = document.querySelector<HTMLElement>('#item-preview')!;
  const image = document.querySelector<HTMLImageElement>('#item-image')!;
  const name = document.querySelector<HTMLElement>('#item-name')!;
  const description = document.querySelector<HTMLElement>('#item-description')!;
  const detailCount = document.querySelector<HTMLElement>('#item-count')!;
  const counts = new Map<string, number>();
  const buttons = new Map<string, HTMLButtonElement>();
  const badges = new Map<string, HTMLElement>();
  const loaded = new Set<string>();
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let selected: Item | null = null;
  let frame = 0;
  let animation: number | undefined;
  let lastTick = -1, pauseUntil = 0;
  let progress = 0, target = 0, slideTime = performance.now(), slideOffset = 0;
  let drag: { id: number; x: number; frame: number } | null = null;

  function paint(source = selected ? frames[selected.key][frame] : 0) {
    if (!selected) return;
    const url = frameURL(selected.key, source);
    if (image.getAttribute('src') !== url) image.src = url;
    preview.setAttribute('aria-valuenow', String(frame));
    preview.setAttribute('aria-valuetext', `Frame ${frame + 1} of ${frames[selected.key].length}`);
  }

  function sample(now: number) {
    const key = selected?.key ?? (!drawer.hidden ? drawer.dataset.item : undefined);
    if (!key) return;
    lastTick = Math.floor(now / 100);
    const pose = sampleMotion(key, lastTick / 10);
    image.style.transform = key === 'lumen'
      ? `translateY(${pose.bob}px) rotate(${pose.angle}deg) scale(${300 / 425})`
      : 'none';
    if (selected) {
      frame = frames[key].indexOf(pose.frame);
      paint(pose.frame);
    } else {
      const url = frameURL(key, pose.frame);
      if (image.getAttribute('src') !== url) image.src = url;
    }
  }

  function slide(now: number) {
    const step = Math.max(0, now - slideTime) / 280;
    slideTime = now;
    progress = reducedMotion.matches ? target
      : target ? Math.min(1, progress + step) : Math.max(0, progress - step);
    if (drawer.hidden) return;
    const top = drawer.getBoundingClientRect().top - slideOffset;
    const eased = progress * progress * (3 - 2 * progress);
    slideOffset = (1 - eased) * Math.max(0, window.innerHeight - top + 1);
    drawer.style.setProperty('--drawer-y', `${slideOffset}px`);
    if (progress === 0 && target === 0) {
      drawer.hidden = true;
      delete drawer.dataset.item;
    }
  }

  function animate(now: number) {
    animation = undefined;
    slide(now);
    if ((selected || (!drawer.hidden && drawer.dataset.item)) && !drag && !reducedMotion.matches && now >= pauseUntil
      && Math.floor(now / 100) !== lastTick) sample(now);
    schedule();
  }

  function schedule() {
    if (animation !== undefined) cancelAnimationFrame(animation);
    animation = undefined;
    if (document.hidden) return;
    if (progress !== target || (selected && !drag && !reducedMotion.matches)) {
      animation = requestAnimationFrame(animate);
    }
  }

  function pause() {
    pauseUntil = performance.now() + 600;
    lastTick = -1;
    schedule();
  }

  function endDrag() {
    const pointer = drag?.id;
    drag = null;
    if (pointer !== undefined && preview.hasPointerCapture(pointer)) preview.releasePointerCapture(pointer);
    preview.classList.remove('dragging');
  }

  function close(restoreFocus = true) {
    if (!selected) return;
    const button = buttons.get(selected.key)!;
    const now = performance.now();
    slide(now);
    selected = null;
    endDrag();
    target = 0;
    drawer.inert = true;
    slide(now);
    schedule();
    button.setAttribute('aria-expanded', 'false');
    if (restoreFocus) button.focus({ preventScroll: true });
  }

  function open(item: Item) {
    if (selected?.key === item.key) { close(); return; }
    const now = performance.now();
    slide(now);
    endDrag();
    if (selected) buttons.get(selected.key)!.setAttribute('aria-expanded', 'false');
    selected = item;
    pauseUntil = 0;
    name.textContent = item.name;
    description.textContent = item.description;
    detailCount.textContent = String(counts.get(item.key) ?? 0);
    preview.setAttribute('aria-label', `Rotate ${item.name}`);
    preview.setAttribute('aria-valuemax', String(frames[item.key].length - 1));
    drawer.dataset.item = item.key;
    sample(now);
    drawer.hidden = false;
    drawer.inert = false;
    target = 1;
    slide(now);
    buttons.get(item.key)!.setAttribute('aria-expanded', 'true');
    onOpen();
    closeButton.focus({ preventScroll: true });
    // Only the selected item's spin is requested, and only after it is opened.
    if (!loaded.has(item.key)) {
      loaded.add(item.key);
      for (const source of frames[item.key]) {
        const asset = new Image();
        asset.src = frameURL(item.key, source);
      }
    }
    schedule();
  }

  for (const item of items as Item[]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'resource';
    button.setAttribute('aria-controls', drawer.id);
    button.setAttribute('aria-expanded', 'false');
    const icon = document.createElement('img');
    icon.src = item.key === 'root' ? './root_icon.png' : frameURL(item.key, item.key === 'acorn' ? 9 : 0);
    icon.alt = '';
    icon.width = icon.height = 72;
    icon.draggable = false;
    const badge = document.createElement('b');
    badge.textContent = '0';
    if (item.key === 'lumen') badge.id = 'lumen-count';
    const label = document.createElement('small');
    label.textContent = item.name;
    button.append(icon, badge, label);
    button.setAttribute('aria-label', `${item.name}, Count 0`);
    button.addEventListener('click', () => open(item));
    dock.append(button);
    buttons.set(item.key, button);
    badges.set(item.key, badge);
    counts.set(item.key, 0);
  }

  closeButton.addEventListener('click', () => close());
  document.addEventListener('keydown', event => {
    if (selected && event.key === 'Escape') {
      event.preventDefault();
      close();
    }
  });
  preview.addEventListener('keydown', event => {
    if (!selected) return;
    const length = frames[selected.key].length;
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    frame = event.key === 'Home' ? 0 : event.key === 'End' ? length - 1
      : (frame + (event.key === 'ArrowLeft' ? -1 : 1) + length) % length;
    paint();
    pause();
  });
  preview.addEventListener('pointerdown', event => {
    if (!selected || event.button !== 0 || drag) return;
    event.preventDefault();
    drag = { id: event.pointerId, x: event.clientX, frame };
    schedule();
    preview.setPointerCapture(event.pointerId);
    preview.focus({ preventScroll: true });
    preview.classList.add('dragging');
  });
  preview.addEventListener('pointermove', event => {
    if (!drag || !selected || event.pointerId !== drag.id) return;
    const length = frames[selected.key].length;
    frame = ((drag.frame + Math.round((event.clientX - drag.x) / 8)) % length + length) % length;
    paint();
  });
  const release = (event: PointerEvent) => {
    if (event.pointerId !== drag?.id) return;
    endDrag();
    pause();
  };
  preview.addEventListener('pointerup', release);
  preview.addEventListener('pointercancel', release);
  preview.addEventListener('lostpointercapture', release);
  document.addEventListener('visibilitychange', () => {
    const now = performance.now();
    slide(now);
    if (!document.hidden && !drag && now >= pauseUntil && !reducedMotion.matches) sample(now);
    schedule();
  });
  reducedMotion.addEventListener('change', () => {
    const now = performance.now();
    slide(now);
    if (!reducedMotion.matches && !drag && now >= pauseUntil) sample(now);
    schedule();
  });
  new ResizeObserver(() => {
    footer.style.setProperty('--dock-height', `${footer.getBoundingClientRect().height}px`);
    slide(performance.now());
  }).observe(footer);
  window.addEventListener('resize', () => slide(performance.now()));

  return {
    get isOpen() { return selected !== null; },
    close,
    setCounts(values: Record<string, number>) {
      for (const item of items as Item[]) {
        if (values[item.key] === undefined) continue;
        const value = values[item.key];
        counts.set(item.key, value);
        badges.get(item.key)!.textContent = String(value);
        buttons.get(item.key)!.setAttribute('aria-label', `${item.name}, Count ${value}`);
        if (selected?.key === item.key) detailCount.textContent = String(value);
      }
    },
  };
}
