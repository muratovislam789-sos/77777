const COUNTRIES_URL = 'https://cdn.jsdelivr.net/npm/world-countries@5.1.0/countries.json';
const WIKI_BASE = 'https://ru.wikipedia.org/api/rest_v1/page/summary/';
let countriesPromise;
const summaries = new Map();

export function loadCountries() {
  if (!countriesPromise) {
    countriesPromise = fetch(COUNTRIES_URL).then(response => {
      if (!response.ok) throw new Error(`Не удалось загрузить набор стран (${response.status})`);
      return response.json();
    }).catch(error => { countriesPromise = undefined; throw error; });
  }
  return countriesPromise;
}

export function getSummary(title) {
  if (!title) return Promise.resolve(null);
  const key = String(title).trim();
  if (!summaries.has(key)) {
    const request = fetch(`${WIKI_BASE}${encodeURIComponent(key.replaceAll(' ', '_'))}`)
      .then(async response => {
        if (response.status === 404) return null;
        if (!response.ok) throw new Error(`Справка не загрузилась (${response.status})`);
        const data = await response.json();
        return { title: data.title, extract: data.extract, thumbnail: data.thumbnail, type: data.type, content_urls: data.content_urls };
      })
      .catch(error => ({ error: error.message || 'Не удалось загрузить справку' }));
    summaries.set(key, request);
  }
  return summaries.get(key);
}

export function getSummaryCacheSize() { return summaries.size; }
