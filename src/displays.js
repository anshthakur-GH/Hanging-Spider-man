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
