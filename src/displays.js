// Finds the screen that touches each side of the current one.
function neighbours(list, current) {
  const b = current.bounds, out = {};
  const overlap = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0);
  for (const d of list) {
    if (d.id === current.id) continue;
    const o = d.bounds, vertical = overlap(o.y, o.y + o.height, b.y, b.y + b.height), across = overlap(o.x, o.x + o.width, b.x, b.x + b.width);
    if (vertical > 60 && Math.abs(o.x - b.x - b.width) <= 4) out.right = d.id;
    else if (vertical > 60 && Math.abs(o.x + o.width - b.x) <= 4) out.left = d.id;
    else if (across > 60 && Math.abs(o.y + o.height - b.y) <= 4) out.up = d.id;
    else if (across > 60 && Math.abs(o.y - b.y - b.height) <= 4) out.down = d.id;
  }
  return out;
}
module.exports = { neighbours };

// From windows listed front to back, finds stretches of top edge that nothing in front covers.
function openSpots(windows, area, room) {
  const out = [];
  windows.forEach((w, i) => {
    if (!w.seat || w.y > area.height - 60 || w.y < -40) return;
    const y = Math.max(w.y, room);                       // tight against the top: sit a little lower, over the title bar
    let free = [[Math.max(w.x, 0) + 10, Math.min(w.x + w.width, area.width) - 10]];
    for (const o of windows.slice(0, i)) {
      if (o.y > y || o.y + o.height < y) continue;
      free = free.flatMap(([a, b]) => [[a, Math.min(b, o.x)], [Math.max(a, o.x + o.width), b]].filter(([c, d]) => d > c));
    }
    free = free.filter(([a, b]) => b - a >= room * 2);
    if (free.length) out.push({ id: w.id, x: w.x, y: w.y, w: w.width, free });
  });
  return out;
}
module.exports.openSpots = openSpots;
