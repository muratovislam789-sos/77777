import { buildGraph, countryName, dailyIndex, shortestPath } from './borders.js';

export const VARIANT = Object.freeze({ number: 1, start: 'KAZ', task: 'Страница «Рядом»: страны в пределах 1–6 сухопутных границ' });

export function getCountryByCode(countries, code) { return countries.find(country => country.cca3 === code); }
export function countryLabel(country) { return country ? countryName(country) : 'Неизвестная страна'; }
export function flagUrl(country) { return country?.cca2 ? `https://flagcdn.com/w80/${country.cca2.toLowerCase()}.png` : ''; }
export function countryArticleTitle(country) { return country?.translations?.rus?.common || country?.name?.common || country?.cca3; }

export function getDailyTask(countries, dateISO = localDateISO()) {
  const graph = buildGraph(countries);
  // Enumerate the full connected component, then sort codes before applying the shared daily index.
  const seen = new Set([VARIANT.start]);
  const queue = [VARIANT.start];
  for (let head = 0; head < queue.length; head += 1) {
    for (const neighbor of graph.get(queue[head]) || []) if (!seen.has(neighbor)) { seen.add(neighbor); queue.push(neighbor); }
  }
  const codes = [...seen].filter(code => code !== VARIANT.start).sort();
  const index = dailyIndex(dateISO, codes.length);
  return { from: VARIANT.start, to: codes[index], index, total: codes.length, country: getCountryByCode(countries, codes[index]), path: shortestPath(graph, VARIANT.start, codes[index]) };
}

export function localDateISO(date = new Date()) {
  const pad = n => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
