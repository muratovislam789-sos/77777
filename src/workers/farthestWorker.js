self.onmessage = event => {
  const { entries } = event.data;
  const graph = new Map(entries);
  const codes = [...graph.keys()].sort();
  let best = { from: null, to: null, distance: -1 };
  for (let i = 0; i < codes.length; i += 1) {
    const from = codes[i];
    const distances = new Map([[from, 0]]);
    const queue = [from];
    for (let head = 0; head < queue.length; head += 1) {
      const current = queue[head];
      for (const neighbor of graph.get(current) || []) if (!distances.has(neighbor)) { distances.set(neighbor, distances.get(current) + 1); queue.push(neighbor); }
    }
    for (const [to, distance] of distances) {
      if (to <= from) continue;
      if (distance > best.distance || (distance === best.distance && `${from}-${to}` < `${best.from}-${best.to}`)) best = { from, to, distance };
    }
  }
  self.postMessage(best);
};
