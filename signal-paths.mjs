// The first endpoint is the source, the second is the destination.
export function signalPaths(root) {
  let hover = null;
  let focus = null;
  function paint() {
    const preview = [hover,focus].find(node=>node && root.contains(node));
    const selected = root.querySelector('[data-block][aria-pressed=true]');
    const id = (preview || selected)?.dataset.block;
    const guided = root.querySelector('.is-stage') && !preview;
    for (const path of root.querySelectorAll('path[data-for]')) {
      const [from,to] = path.dataset.for.split(' ');
      const state = !id || guided ? '' : to===id ? 'in' : from===id ? 'out' : 'dim';
      if (state) path.dataset.signal = state;
      else path.removeAttribute('data-signal');
    }
  }
  for(const type of ['pointerover','pointerout','focusin','focusout']) {
    root.addEventListener(type,event=>{
      const node = event.target.closest('[data-block]');
      if (node && !node.querySelector("title")) {
        const title = document.createElementNS("http://www.w3.org/2000/svg","title");
        title.textContent = node.getAttribute("aria-label");
        node.prepend(title);
      }
      if (!node || node.contains(event.relatedTarget)) return;
      if (type.startsWith('pointer')) {
        if (event.pointerType==='touch') return;
        hover = type==='pointerover' ? node : null;
      } else focus = type==='focusin' && node.matches(':focus-visible') ? node : null;
      paint();
    });
  }
  return paint;
}
