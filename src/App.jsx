import React, { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Link, NavLink, Outlet, Route, Routes, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { getSummary, loadCountries } from './api/data.js';
import { buildGraph, countryName, crossings, dailyIndex, gameReducer, initialGame, scoreGame, shortestPath, timedScore, timePenalty, withinCrossings } from './lib/borders.js';
import { countryArticleTitle, flagUrl, getCountryByCode, getDailyTask, localDateISO, VARIANT } from './lib/journal.js';
import { clearGame, getHistory, readGame, readMeta, saveGame, saveHistoryEntry, saveMeta } from './lib/storage.js';

const GameContext = createContext(null);
const useGame = () => useContext(GameContext);
const useData = () => useOutletContext();
const displayName = countryName;

function appGameReducer(state, action, graph) {
  // The public gameReducer contract ignores actions after the finish; the UI starts a fresh reducer state for a new round.
  if ((state.status === 'won' || state.status === 'gaveup') && action.type === 'START') return gameReducer(initialGame, action, graph);
  return gameReducer(state, action, graph);
}

function Flag({ country, large = false }) { return country?.cca2 ? <img className={`flag ${large ? 'flag-large' : ''}`} src={flagUrl(country)} alt={`Флаг: ${displayName(country)}`} loading="lazy" /> : <span className="flag-placeholder">🏳️</span>; }

function Layout() {
  const { countries, loading, error, game, dispatch, graph, history, now, setNow, meta, setMeta, recordGame, context } = useGame();
  const [seconds, setSeconds] = useState(0);
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, [setNow]);
  useEffect(() => { setSeconds(meta.startedAt ? Math.max(0, Math.floor((Date.now() - meta.startedAt) / 1000)) : 0); }, [now, meta.startedAt]);
  useEffect(() => {
    if (!['won', 'gaveup'].includes(game.status)) return;
    recordGame(game, graph, countries, meta, seconds);
  }, [game.status, recordGame, game, graph, countries, meta, seconds]);
  const value = useMemo(() => ({ countries, loading, error, game, dispatch, graph, history, seconds, meta, setMeta, recordGame, ...context }), [countries, loading, error, game, dispatch, graph, history, seconds, meta, setMeta, recordGame, context]);
  return <GameContext.Provider value={value}>
    <header className="topbar"><Link className="brand" to="/"><span className="brand-symbol">↗</span><span>ЧЕРЕЗ<br/>ГРАНИЦЫ</span></Link><nav><NavLink to="/" end>Новая игра</NavLink><NavLink to="/nearby">Рядом</NavLink><NavLink to="/history">История</NavLink><NavLink to="/farthest">Далеко</NavLink></nav><div className="nav-record">{history.length ? <><small>ЛУЧШИЙ РЕЗУЛЬТАТ</small><strong>{Math.max(...history.map(item => item.score || 0))} <i>очков</i></strong></> : <><small>ЗАДАНИЕ ДНЯ</small><strong>KAZ <i>→</i> {getDailyTask(countries || []).to?.slice(0, 3) || '…'}</strong></>}</div></header>
    {loading && <div className="global-state"><span className="loader"/> Загружаем карту границ мира…</div>}
    {error && <div className="global-error">Не удалось загрузить список стран. Проверьте интернет и обновите страницу. <small>{error}</small></div>}
    {!loading && !error && <main className="page-frame"><Outlet context={value}/></main>}
    <footer className="footer"><Link to="/" className="brand footer-brand"><span className="brand-symbol">↗</span><span>ЧЕРЕЗ<br/>ГРАНИЦЫ</span></Link><span>Мир становится ближе — граница за границей.</span><span>Данные: world-countries · Справка: Wikipedia</span></footer>
  </GameContext.Provider>;
}

function CountrySelect({ countries, value, onChange, label, placeholder }) {
  const [search, setSearch] = useState('');
  const rows = countries.filter(country => `${displayName(country)} ${country.cca3}`.toLocaleLowerCase('ru').includes(search.toLocaleLowerCase('ru')));
  return <label className="field"><span>{label}</span><input className="country-filter" value={search} onChange={e => setSearch(e.target.value)} placeholder="Введите название страны…"/><select value={value} onChange={e => onChange(e.target.value)} aria-label={label}><option value="">{placeholder}</option>{rows.map(country => <option key={country.cca3} value={country.cca3}>{displayName(country)} ({country.cca3})</option>)}</select></label>;
}

function HomePage() {
  const { countries, graph, game, dispatch, setMeta } = useData();
  const navigate = useNavigate();
  const [from, setFrom] = useState(VARIANT.start);
  const [to, setTo] = useState('');
  const [timed, setTimed] = useState(false);
  const [error, setError] = useState('');
  const [daily, setDaily] = useState(null);
  const starts = useMemo(() => countries.filter(country => country.region).map(country => country.region).filter((region, i, all) => all.indexOf(region) === i).sort(), [countries]);
  const [region, setRegion] = useState('');
  const [dailyTask, setDailyTask] = useState(null);
  useEffect(() => { if (countries.length) { const task = getDailyTask(countries); setDailyTask(task); setTo(task.to || ''); } }, [countries]);
  const choices = useMemo(() => countries.filter(country => !region || country.region === region), [countries, region]);
  const startGame = (origin = from, destination = to) => {
    setError('');
    const route = shortestPath(graph, origin, destination);
    if (origin === destination) return setError('Стартовая страна и цель должны различаться.');
    if (!route) return setError('По суше туда не добраться: между странами нет маршрута. Выберите другую цель.');
    dispatch({ type: 'START', from: origin, to: destination });
    const nextMeta = { timed, startedAt: Date.now() }; setMeta(nextMeta); saveMeta(nextMeta);
    navigate('/play');
  };
  const selectDaily = () => { if (!dailyTask) return; setFrom(VARIANT.start); setTo(dailyTask.to); setDaily(dailyTask); };
  return <div className="home-grid"><section className="hero-copy"><div className="kicker"><span className="kicker-dot"/> ИГРА-МАРШРУТ ПО СУХОПУТНЫМ ГРАНИЦАМ</div><h1>Мир ближе,<br/>чем кажется<span>.</span></h1><p className="hero-lead">Соедини две страны, переходя только через общие сухопутные границы. Сможешь найти короткий путь?</p><div className="route-card"><div className="route-card-title"><span>НОВОЕ ПУТЕШЕСТВИЕ</span><span className="variant-tag">ВАРИАНТ №1</span></div><div className="select-row"><CountrySelect countries={choices} value={from} onChange={setFrom} label="СТАРТ" placeholder="Выбери страну"/><span className="route-arrow">→</span><CountrySelect countries={choices} value={to} onChange={setTo} label="ФИНИШ" placeholder="Выбери страну"/></div><label className="region-filter"><span>ЧАСТЬ СВЕТА</span><select value={region} onChange={e => { setRegion(e.target.value); if (to && !countries.some(country => country.cca3 === to && country.region === e.target.value)) setTo(''); }}><option value="">Все части света</option>{starts.map(item => <option key={item}>{item}</option>)}</select></label><label className="toggle-line"><input type="checkbox" checked={timed} onChange={e => setTimed(e.target.checked)}/><span className="toggle-ui"/><span><b>Режим на время</b><small>−50 очков за каждые 10 секунд</small></span><span className="timer-glyph">◷</span></label>{error && <div className="notice error-notice">{error}</div>}<button className="primary-button" onClick={() => startGame()} disabled={!to}>Начать маршрут <span>↗</span></button><div className="setup-foot"><span>БЕЗ ПЕРЕЛЁТОВ</span><span>Только сухопутные границы</span><span>·</span><span>250 стран</span></div></div>
    <div className="daily-row"><div className="daily-icon">✳</div><div><small>ЗАДАНИЕ ДНЯ · {localDateISO()}</small><p>{dailyTask ? <><b>{displayName(getCountryByCode(countries, 'KAZ'))}</b> → <b>{displayName(dailyTask.country)}</b> <span>· {dailyTask.path?.length - 1} границ</span></> : 'Готовим маршрут…'}</p></div><button onClick={selectDaily}>Играть →</button></div>
    {game.status === 'playing' && <div className="resume-note">У тебя есть незавершённый маршрут. <Link to="/play">Продолжить игру →</Link></div>}</section>
    <aside className="hero-art"><div className="map-card"><div className="map-top"><span>СУХОПУТНЫЙ МАРШРУТ</span><span>01 / 03</span></div><svg viewBox="0 0 500 390" className="world-illustration" role="img" aria-label="Схематичная карта пути между странами"><path d="M63 107 102 75l43 10 22 35-18 21-39-3-28 21-35-19zM138 172l42 12 28 42-13 62-29 39-16-62-25-48zM207 99l38-30 62 12 15 24 46-12 47 29-14 35-53 5-18 35-39 9-24 49-39-19-11-46-38-29zM320 214l31-11 23 24-9 64-31 28-22-48zM407 271l46 11 16 17-42 13-38-20z" fill="#d8e1d8" stroke="#becbbb" strokeWidth="1.4"/><path d="M112 127 C175 102 205 120 248 149 S324 173 369 137" fill="none" stroke="#e17a5c" strokeWidth="3" strokeDasharray="4 6"/><circle cx="112" cy="127" r="8" fill="#e17a5c"/><circle cx="369" cy="137" r="8" fill="#344b40"/><circle cx="112" cy="127" r="15" fill="none" stroke="#e17a5c" opacity=".32"/><circle cx="369" cy="137" r="15" fill="none" stroke="#344b40" opacity=".28"/><text x="94" y="105">KAZ</text><text x="369" y="112">FRA</text><circle cx="252" cy="148" r="4" fill="#fff" stroke="#e17a5c" strokeWidth="2"/><circle cx="312" cy="168" r="4" fill="#fff" stroke="#e17a5c" strokeWidth="2"/></svg><div className="map-bottom"><span>КАЗАХСТАН <i>→</i> ФРАНЦИЯ</span><strong>4 границы</strong></div><div className="art-stamp">✳</div></div><div className="art-note"><span>ГЕОГРАФИЯ<br/>В ДВИЖЕНИИ</span><span className="art-note-symbol">↗</span></div><div className="circle-decoration"/></aside></div>;
}

function RouteMap({ path, countries }) {
  const points = path.map((code, i) => { const country = getCountryByCode(countries, code); const coords = country?.latlng || [0, 0]; return { x: 20 + (coords[1] + 180), y: 20 + (90 - coords[0]) * .85, code, country, i }; });
  if (points.length < 2) return null;
  return <div className="route-map"><span className="eyebrow">ВАШ МАРШРУТ НА КАРТЕ</span><svg viewBox="0 0 400 190" role="img" aria-label="Маршрут на схематичной карте мира"><path d="M28 74 77 45l39 14 24 32-31 22-36-14-30 13zM107 119l49 6 15 35-23 22-25-24zM168 76l48-31 73 12 36 31-16 36-44 4-18 27-48-18-10-36zM279 133l36-12 19 25-29 30-24-12z" fill="#e6e9df"/><polyline points={points.map(point => `${point.x},${point.y}`).join(' ')} fill="none" stroke="#e0795d" strokeWidth="3" strokeDasharray="5 5"/>{points.map(point => <g key={`${point.code}-${point.i}`}><circle cx={point.x} cy={point.y} r="5" fill={point.i === 0 || point.i === points.length - 1 ? '#334a40' : '#e0795d'}/><text x={point.x + 8} y={point.y - 7}>{point.code}</text></g>)}</svg></div>;
}

function PlayPage() {
  const { countries, graph, game, dispatch, seconds, meta, setMeta } = useData();
  const navigate = useNavigate(); const [showHint, setShowHint] = useState(false);
  const currentCode = game.path.at(-1); const current = getCountryByCode(countries, currentCode); const goal = getCountryByCode(countries, game.to);
  const neighbors = (graph.get(currentCode) || []).map(code => getCountryByCode(countries, code)).filter(Boolean).sort((a, b) => displayName(a).localeCompare(displayName(b), 'ru'));
  const optimalPath = game.from && game.to ? shortestPath(graph, game.from, game.to) : null;
  const hintCode = showHint && optimalPath ? optimalPath[game.path.length] : null;
  const moves = Math.max(0, game.path.length - 1); const finalScore = meta.timed ? timedScore({ finished: game.status === 'won', steps: moves, optimal: (optimalPath?.length || 1) - 1, hints: game.hints, seconds }) : scoreGame({ finished: game.status === 'won', steps: moves, optimal: (optimalPath?.length || 1) - 1, hints: game.hints });
  if (game.status === 'idle') return <div className="empty-state"><span>✳</span><h1>Сначала выбери маршрут</h1><Link className="primary-button inline-button" to="/">К новой игре →</Link></div>;
  const newGame = () => { const next = { timed: false, startedAt: null }; setMeta(next); saveMeta(next); navigate('/'); };
  const revealHint = () => { dispatch({ type: 'HINT' }); setShowHint(true); };
  return <div className="play-layout"><section className="play-main"><div className="breadcrumbs"><Link to="/">← Все маршруты</Link><span>·</span><span>{meta.timed ? 'РЕЖИМ НА ВРЕМЯ' : 'СВОБОДНАЯ ИГРА'}</span></div><div className="journey-head"><div><span className="eyebrow">ТВОЁ ПУТЕШЕСТВИЕ</span><h1>{displayName(getCountryByCode(countries, game.from))}<span className="heading-arrow">→</span>{displayName(goal)}</h1></div><div className="moves-box"><small>ХОДЫ</small><strong>{moves}</strong></div></div><div className="route-progress">{game.path.map((code, i) => <div className={`route-stop ${i === game.path.length - 1 ? 'current' : ''} ${code === game.to ? 'goal' : ''}`} key={`${code}-${i}`}><Flag country={getCountryByCode(countries, code)}/><span>{code}</span>{i < game.path.length - 1 && <i className="route-connector"/>}</div>)}{game.status === 'playing' && <div className="route-stop upcoming"><span className="question-mark">?</span><span>ТВОЙ ХОД</span></div>}</div>{meta.timed && <div className="timer-banner"><span>◷ РЕЖИМ НА ВРЕМЯ</span><strong>{String(Math.floor(seconds / 60)).padStart(2, '0')}:{String(seconds % 60).padStart(2, '0')}</strong><small>−{timePenalty(seconds)} очков</small></div>}
      {game.status === 'playing' ? <><div className="current-country"><div className="country-hero"><Flag country={current} large/><div><small>ТЫ СЕЙЧАС В</small><h2>{displayName(current)}</h2><span>{current?.region || 'Страна маршрута'}</span></div><Link to={`/country/${currentCode}`}>О стране ↗</Link></div></div><div className="neighbor-heading"><div><span className="eyebrow">КУДА МОЖНО ДАЛЬШЕ?</span><h2>Страны-соседи <span>{neighbors.length}</span></h2></div><p>Выбирай только те страны,<br/>с которыми есть общая граница.</p></div><div className="neighbor-grid">{neighbors.map(country => <button key={country.cca3} className="neighbor-card" onClick={() => dispatch({ type: 'MOVE', to: country.cca3 })}><Flag country={country}/><span><strong>{displayName(country)}</strong><small>{country.cca3}</small></span><i>→</i></button>)}</div><div className="game-controls"><button onClick={() => dispatch({ type: 'UNDO' })} disabled={game.path.length <= 1}>↶ Отменить ход</button><button onClick={revealHint}>✳ Подсказка <small>(−100)</small></button><button className="give-up" onClick={() => dispatch({ type: 'GIVE_UP' })}>Сдаться</button></div>{showHint && hintCode && <div className="hint-box">Подсказка: оптимальный следующий шаг — <strong>{displayName(getCountryByCode(countries, hintCode))}</strong>. Учтено подсказок: {game.hints}.</div>}</> : <div className={`result-panel ${game.status === 'won' ? 'result-win' : ''}`}><div className="result-symbol">{game.status === 'won' ? '✳' : '↗'}</div><span className="eyebrow">{game.status === 'won' ? 'МАРШРУТ ЗАВЕРШЁН' : 'ИГРА ОСТАНОВЛЕНА'}</span><h2>{game.status === 'won' ? 'Границы покорены!' : 'В следующий раз получится.'}</h2><div className="result-score"><strong>{finalScore}</strong><span>ОЧКОВ</span></div><p>Твой маршрут: {game.path.join(' → ')}</p><p>Кратчайший путь: {optimalPath?.join(' → ') || 'Нет сухопутного пути'}</p><div className="result-actions"><button className="primary-button" onClick={newGame}>Сыграть ещё <span>↗</span></button><button className="secondary-button" onClick={async () => { const text = `${game.from} → ${game.to}: ${moves} из ${(optimalPath?.length || 1) - 1}, ${finalScore} очков`; try { await navigator.clipboard.writeText(text); } catch { /* clipboard requires secure context */ } }}>Поделиться результатом</button></div></div>}</section><aside className="play-aside"><div className="aside-card"><span className="eyebrow">ЦЕЛЬ МАРШРУТА</span><div className="goal-country"><Flag country={goal} large/><strong>{displayName(goal)}</strong><small>{goal?.cca3}</small></div><div className="goal-divider"/><div className="goal-stat"><span>Кратчайший путь</span><strong>{optimalPath ? `${optimalPath.length - 1} ${plural(optimalPath.length - 1, 'граница', 'границы', 'границ')}` : 'недоступен'}</strong></div><div className="goal-stat"><span>Твои подсказки</span><strong>{game.hints}</strong></div><div className="goal-stat"><span>Статус</span><strong>{game.status === 'playing' ? 'В пути' : game.status === 'won' ? 'Финиш' : 'Сдался'}</strong></div></div>{game.path.length > 1 && <RouteMap path={game.path} countries={countries}/>}<div className="aside-tip"><span>✳</span><p>Кратчайший путь использует BFS — поиск в ширину. Он проверяет соседей слой за слоем.</p></div></aside></div>;
}

function plural(n, one, few, many) { const n10 = n % 10, n100 = n % 100; if (n10 === 1 && n100 !== 11) return one; if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return few; return many; }

function NearbyPage() {
  const { countries, graph } = useData(); const [range, setRange] = useState(1); const [start, setStart] = useState(VARIANT.start);
  const codes = withinCrossings(graph, start, range); const rows = codes.map(code => getCountryByCode(countries, code)).filter(Boolean);
  return <section className="content-page"><div className="page-intro"><span className="eyebrow">ЛИЧНЫЙ ВАРИАНТ №1 · KAZ</span><h1>Исследуй <span>соседей</span></h1><p>Посмотри, в какие страны можно попасть по суше за несколько переходов.</p></div><div className="range-card"><label><span>СТАРТОВАЯ СТРАНА</span><select value={start} onChange={e => setStart(e.target.value)}>{countries.map(country => <option key={country.cca3} value={country.cca3}>{displayName(country)}</option>)}</select></label><label className="range-input"><span>НЕ БОЛЬШЕ ГРАНИЦ: <b>{range}</b></span><input type="range" min="1" max="6" value={range} onChange={e => setRange(Number(e.target.value))}/><span className="range-labels"><small>1 граница</small><small>6 границ</small></span></label></div><div className="list-heading"><h2>{rows.length} {plural(rows.length, 'страна', 'страны', 'стран')} в пределах {range} {plural(range, 'границы', 'границ', 'границ')}</h2><span>ПО АЛФАВИТУ КОДОВ</span></div><div className="country-grid">{rows.map(country => <Link className="country-card" to={`/country/${country.cca3}`} key={country.cca3}><Flag country={country}/><span><strong>{displayName(country)}</strong><small>{country.cca3} · {country.region}</small></span><i>↗</i></Link>)}</div>{!rows.length && <div className="empty-state">Сухопутных соседей не найдено.</div>}</section>;
}

function HistoryPage() {
  const { countries, history } = useData(); const best = Math.max(0, ...history.map(row => row.score || 0));
  return <section className="content-page"><div className="page-intro"><span className="eyebrow">ТВОИ ПУТЕШЕСТВИЯ</span><h1>История <span>игр</span></h1><p>Последние 20 маршрутов хранятся только в этом браузере.</p></div><div className="history-summary"><div><small>СЫГРАНО ИГР</small><strong>{history.length}</strong></div><div><small>ЛУЧШИЙ РЕЗУЛЬТАТ</small><strong>{best}<i> очков</i></strong></div></div>{history.length ? <div className="history-list">{history.map((row, index) => <article className="history-row" key={row.id || `${row.date}-${index}`}><div className="history-date"><small>{new Date(row.date).toLocaleDateString('ru-RU', { day: '2-digit', month: 'short' })}</small><b>{row.status === 'won' ? 'ФИНИШ' : 'СДАЛСЯ'}</b></div><div className="history-route"><Link to={`/country/${row.from}`}>{row.from}</Link><span>→</span><Link to={`/country/${row.to}`}>{row.to}</Link></div><div className="history-steps">{row.steps} ходов <small>· оптимум {row.optimal}</small></div><strong className="history-score">{row.score} <small>очков</small></strong></article>)}</div> : <div className="empty-state"><span>↗</span><h2>Пока нет сыгранных маршрутов</h2><Link className="primary-button inline-button" to="/">Начать первое путешествие →</Link></div>}</section>;
}

function CountryPage() {
  const { code } = useParams(); const { countries, graph } = useData(); const country = getCountryByCode(countries, code?.toUpperCase());
  const [summary, setSummary] = useState(undefined); const [loading, setLoading] = useState(false);
  useEffect(() => { let active = true; if (!country) return () => { active = false; }; setLoading(true); setSummary(undefined); getSummary(countryArticleTitle(country)).then(result => { if (active) setSummary(result); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, [country]);
  if (!country) return <NotFound />;
  const neighbors = (graph.get(country.cca3) || []).map(code => getCountryByCode(countries, code)).filter(Boolean).sort((a, b) => displayName(a).localeCompare(displayName(b), 'ru'));
  const summaryUrl = summary?.content_urls?.desktop?.page;
  return <section className="content-page country-page"><Link to="/" className="back-link">← На главную</Link><div className="country-title-row"><Flag country={country} large/><div><span className="eyebrow">{country.region} · {country.subregion}</span><h1>{displayName(country)}</h1><p>{country.name?.official}</p></div><span className="country-code">{country.cca3}</span></div><div className="country-facts"><div><small>СТОЛИЦА{country.capital?.length > 1 ? 'Ы' : ''}</small><strong>{country.capital?.join(', ') || 'Нет столицы'}</strong></div><div><small>ПЛОЩАДЬ</small><strong>{country.area?.toLocaleString('ru-RU') || '—'} км²</strong></div><div><small>ВЫХОД К МОРЮ</small><strong>{country.landlocked ? 'Нет' : 'Есть'}</strong></div><div><small>СОСЕДНИЕ СТРАНЫ</small><strong>{neighbors.length}</strong></div></div><div className="country-columns"><section><span className="eyebrow">СУХОПУТНЫЕ СОСЕДИ</span><div className="country-grid neighbor-country-list">{neighbors.map(item => <Link className="country-card" to={`/country/${item.cca3}`} key={item.cca3}><Flag country={item}/><span><strong>{displayName(item)}</strong><small>{item.cca3}</small></span><i>↗</i></Link>)}</div>{!neighbors.length && <p className="muted">У этой страны нет сухопутных границ.</p>}</section><section className="wiki-card"><span className="eyebrow">СПРАВКА ИЗ WIKIPEDIA</span>{loading && <p className="muted">Загружаем короткую справку…</p>}{summary?.error && <p>{summary.error}</p>}{summary === null && <p>Статья с таким названием не найдена. <a href={`https://ru.wikipedia.org/w/index.php?search=${encodeURIComponent(countryArticleTitle(country))}`} target="_blank" rel="noreferrer">Найти в Википедии ↗</a></p>}{summary?.type === 'disambiguation' && <p>Википедия вернула страницу неоднозначности: <a href={summaryUrl} target="_blank" rel="noreferrer">{summary.title} ↗</a></p>}{summary?.extract && summary.type !== 'disambiguation' && <><h2>{summary.title}</h2><p>{summary.extract}</p>{summaryUrl && <a href={summaryUrl} target="_blank" rel="noreferrer">Читать статью ↗</a>}{summary.thumbnail?.source && <img className="wiki-thumb" src={summary.thumbnail.source} alt="" loading="lazy"/>}</>}</section></div></section>;
}

function FarthestPage() {
  const { graph, countries } = useData(); const [pair, setPair] = useState(null); const [busy, setBusy] = useState(false); const [workerError, setWorkerError] = useState('');
  useEffect(() => { if (!graph.size) return; setBusy(true); setWorkerError(''); const worker = new Worker(new URL('./workers/farthestWorker.js', import.meta.url), { type: 'module' }); worker.onmessage = event => { setPair(event.data); setBusy(false); worker.terminate(); }; worker.onerror = () => { setWorkerError('Не удалось запустить Web Worker.'); setBusy(false); worker.terminate(); }; worker.postMessage({ entries: [...graph.entries()] }); return () => worker.terminate(); }, [graph]);
  const first = pair && getCountryByCode(countries, pair.from); const second = pair && getCountryByCode(countries, pair.to); const path = pair && shortestPath(graph, pair.from, pair.to);
  return <section className="content-page"><div className="page-intro"><span className="eyebrow">ПРОДВИНУТЫЙ РЕЖИМ</span><h1>Дальше <span>всех</span></h1><p>Web Worker ищет самую удалённую связанную пару стран и не блокирует страницу.</p></div>{busy && <div className="empty-state"><span className="loader"/><h2>Ищем самую длинную сухопутную цепочку…</h2></div>}{workerError && <div className="notice error-notice">{workerError}</div>}{pair && pair.distance >= 0 && <div className="farthest-card"><span className="eyebrow">САМАЯ ДЛИННАЯ ЦЕПОЧКА · {pair.distance} {plural(pair.distance, 'ГРАНИЦА', 'ГРАНИЦЫ', 'ГРАНИЦ')}</span><div className="farthest-countries"><Link to={`/country/${first?.cca3}`}><Flag country={first} large/><strong>{displayName(first)}</strong><small>{first?.cca3}</small></Link><span>↔</span><Link to={`/country/${second?.cca3}`}><Flag country={second} large/><strong>{displayName(second)}</strong><small>{second?.cca3}</small></Link></div><div className="farthest-path">{path?.join(' → ')}</div></div>}</section>;
}

function NotFound() { return <div className="empty-state"><span>404</span><h1>Такой страны не нашли</h1><Link className="primary-button inline-button" to="/">Вернуться к игре →</Link></div>; }

export default function App() {
  const [countries, setCountries] = useState([]); const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  const graph = useMemo(() => buildGraph(countries), [countries]);
  const [game, dispatch] = useReducer((state, action) => appGameReducer(state, action, graph), undefined, () => readGame() || initialGame);
  const [history, setHistory] = useState(getHistory); const [now, setNow] = useState(Date.now()); const [meta, setMetaState] = useState(readMeta); const recorded = useRef(game.status === 'won' || game.status === 'gaveup');
  useEffect(() => { let active = true; loadCountries().then(rows => { if (active) { setCountries(rows); setLoading(false); } }).catch(e => { if (active) { setError(e.message || 'Ошибка загрузки'); setLoading(false); } }); return () => { active = false; }; }, []);
  useEffect(() => { if (game.status === 'idle') clearGame(); else saveGame(game); }, [game]);
  const setMeta = value => { setMetaState(value); saveMeta(value); };
  const recordGame = (finishedGame, currentGraph, allCountries, currentMeta, seconds) => {
    if (finishedGame.status === 'playing') { recorded.current = false; return; }
    if (!['won', 'gaveup'].includes(finishedGame.status) || recorded.current) return;
    recorded.current = true;
    const steps = Math.max(0, finishedGame.path.length - 1); const optimal = (crossings(currentGraph, finishedGame.from, finishedGame.to) ?? steps);
    const score = currentMeta.timed ? timedScore({ finished: finishedGame.status === 'won', steps, optimal, hints: finishedGame.hints, seconds }) : scoreGame({ finished: finishedGame.status === 'won', steps, optimal, hints: finishedGame.hints });
    const entry = { id: `${Date.now()}-${finishedGame.from}-${finishedGame.to}`, date: new Date().toISOString(), from: finishedGame.from, to: finishedGame.to, path: finishedGame.path, steps, optimal, hints: finishedGame.hints, score, seconds, timed: currentMeta.timed, status: finishedGame.status };
    setHistory(saveHistoryEntry(entry));
  };
  const context = { now, setNow };
  return <GameContext.Provider value={{ countries, loading, error, game, dispatch, graph, history, now, setNow, meta, setMeta, recordGame, context }}><Routes><Route element={<Layout/>}><Route index element={<HomePage/>}/><Route path="play" element={<PlayPage/>}/><Route path="nearby" element={<NearbyPage/>}/><Route path="history" element={<HistoryPage/>}/><Route path="country/:code" element={<CountryPage/>}/><Route path="farthest" element={<FarthestPage/>}/><Route path="*" element={<NotFound/>}/></Route></Routes></GameContext.Provider>;
}
