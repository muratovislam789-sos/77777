import { buildGraph, shortestPath } from '../src/lib/borders.js';
import { getDailyTask } from '../src/lib/journal.js';

const response = await fetch('https://cdn.jsdelivr.net/npm/world-countries@5.1.0/countries.json');
if (!response.ok) throw new Error(`Countries download failed: ${response.status}`);
const countries = await response.json();
const byCode = new Map(countries.map(country => [country.cca3, country]));
const asymmetric = [];
for (const country of countries) for (const border of country.borders || []) {
  const other = byCode.get(border);
  if (other && !(other.borders || []).includes(country.cca3)) asymmetric.push(`${country.cca3}-${border}`);
}
const multipleCapitals = countries.filter(country => Array.isArray(country.capital) && country.capital.length > 1)
  .map(country => `${country.cca3}: ${country.capital.join(', ')}`);
const task = getDailyTask(countries, '2026-12-02');
console.log(`Набор стран: ${countries.length}`);
console.log(`Несимметричные границы: ${asymmetric.join(', ') || 'нет'}`);
console.log(`Несколько столиц: ${multipleCapitals.join('; ') || 'нет'}`);
console.log(`Задание 2026-12-02: ${task.path?.join(' → ')} (${task.path?.length - 1} переходов)`);
for (const code of task.path || []) {
  const country = byCode.get(code);
  const title = country?.translations?.rus?.common || country?.name?.common;
  const url = `https://ru.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replaceAll(' ', '_'))}`;
  try {
    const wikiResponse = await fetch(url, { headers: { 'User-Agent': 'CherezGranitsyStudentProject/1.0 (educational)' } });
    if (!wikiResponse.ok) { console.log(`${code} ${title} → HTTP ${wikiResponse.status}`); continue; }
    const summary = await wikiResponse.json();
    console.log(`${code} ${title} → ${summary.title} (${summary.type})`);
  } catch (error) { console.log(`${code} ${title} → ошибка: ${error.message}`); }
}
