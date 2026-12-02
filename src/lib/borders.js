export function buildGraph(countries) {
  const known = new Set((countries || []).map(country => country?.cca3).filter(code => typeof code === 'string' && code));
  const graph = new Map([...known].map(code => [code, new Set()]));
  for (const country of countries || []) {
    const code = country?.cca3;
    if (!known.has(code)) continue;
    for (const neighbor of Array.isArray(country.borders) ? country.borders : []) {
      if (!known.has(neighbor) || neighbor === code) continue;
      graph.get(code).add(neighbor);
      graph.get(neighbor).add(code);
    }
  }
  return new Map([...graph].map(([code, neighbors]) => [code, [...neighbors].sort()]));
}

export function shortestPath(graph, from, to) {
  if (!(graph instanceof Map) || !graph.has(from) || !graph.has(to)) return null;
  if (from === to) return [from];
  const queue = [from];
  const previous = new Map([[from, null]]);
  for (let head = 0; head < queue.length; head += 1) {
    const current = queue[head];
    for (const neighbor of [...(graph.get(current) || [])].sort()) {
      if (previous.has(neighbor)) continue;
      previous.set(neighbor, current);
      if (neighbor === to) {
        const path = [to];
        let cursor = current;
        while (cursor !== null) { path.push(cursor); cursor = previous.get(cursor); }
        return path.reverse();
      }
      queue.push(neighbor);
    }
  }
  return null;
}

export function crossings(graph, from, to) {
  const path = shortestPath(graph, from, to);
  return path ? path.length - 1 : null;
}

export function withinCrossings(graph, from, k) {
  if (!(graph instanceof Map) || !graph.has(from) || !Number.isFinite(k) || k < 1) return [];
  const distance = new Map([[from, 0]]);
  const queue = [from];
  for (let head = 0; head < queue.length; head += 1) {
    const current = queue[head];
    if (distance.get(current) >= k) continue;
    for (const neighbor of graph.get(current) || []) {
      if (!distance.has(neighbor)) { distance.set(neighbor, distance.get(current) + 1); queue.push(neighbor); }
    }
  }
  return [...distance.keys()].filter(code => code !== from).sort();
}

export function doublyLandlocked(countries) {
  const graph = buildGraph(countries);
  const byCode = new Map((countries || []).map(country => [country?.cca3, country]));
  return [...byCode.values()]
    .filter(country => country?.landlocked === true)
    .filter(country => {
      const neighbors = graph.get(country.cca3) || [];
      return neighbors.length > 0 && neighbors.every(code => byCode.get(code)?.landlocked === true);
    })
    .map(country => country.cca3)
    .sort();
}

export function countryName(country) {
  return country?.translations?.rus?.common || country?.name?.common || country?.cca3;
}

export function dailyIndex(dateISO, n) {
  if (!Number.isFinite(n) || n < 1) return -1;
  return [...String(dateISO ?? '')].reduce((total, char) => total + char.charCodeAt(0), 0) % n;
}

export function scoreGame({ finished, steps, optimal, hints } = {}) {
  if (!finished) return 0;
  return Math.max(100, 1000 - 150 * (steps - optimal) - 100 * hints);
}

export function timePenalty(seconds) {
  return Math.max(0, Math.floor((Number(seconds) || 0) / 10)) * 50;
}

export function timedScore({ finished, steps, optimal, hints, seconds } = {}) {
  if (!finished) return 0;
  return Math.max(100, scoreGame({ finished, steps, optimal, hints }) - timePenalty(seconds));
}

export const initialGame = Object.freeze({ from: null, to: null, path: [], hints: 0, status: 'idle' });

export function gameReducer(state = initialGame, action = {}, graph = new Map()) {
  if (state.status === 'won' || state.status === 'gaveup') return state;
  switch (action.type) {
    case 'START': {
      const { from, to } = action;
      if (!from || !to || from === to || !graph.has(from) || !graph.has(to)) return state;
      return { from, to, path: [from], hints: 0, status: 'playing' };
    }
    case 'MOVE': {
      if (state.status !== 'playing' || !state.path.length) return state;
      const current = state.path[state.path.length - 1];
      if (!(graph.get(current) || []).includes(action.to)) return state;
      const path = [...state.path, action.to];
      return { ...state, path, status: action.to === state.to ? 'won' : 'playing' };
    }
    case 'UNDO':
      if (state.status !== 'playing' || state.path.length <= 1) return state;
      return { ...state, path: state.path.slice(0, -1) };
    case 'HINT':
      if (state.status !== 'playing') return state;
      return { ...state, hints: state.hints + 1 };
    case 'GIVE_UP':
      if (state.status !== 'playing') return state;
      return { ...state, status: 'gaveup' };
    default:
      return state;
  }
}
