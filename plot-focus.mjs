// Display the selected block's plots first. Keep the choice while sliders move.
export function setupPlotFocus(container) {
  const label = document.createElement('label');
  label.className = 'more-plots';
  const toggle = document.createElement('input');
  toggle.type = 'checkbox';
  const caption = document.createElement('span');
  label.append(toggle,caption);
  container.before(label);
  let previous;
  function refresh(key) {
    if (key !== previous) toggle.checked = false;
    previous = key;
    const plots = Array.from(container.children);
    const count = plots.filter(el=>el.dataset.active==='true').length;
    const limit = count || 2;
    label.hidden = plots.length <= limit;
    caption.textContent = 'Показать все графики (' + plots.length + ')';
    plots.forEach((el,i)=>{el.hidden = !toggle.checked && i >= limit});
  }
  toggle.addEventListener('change',()=>refresh(previous));
  return refresh;
}
