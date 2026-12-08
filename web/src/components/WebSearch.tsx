import { useEffect, useRef, useState, type FormEvent } from 'react';
import { IconSearch } from '../icons';

const ENGINES = [
  { id: 'google', label: 'Google', color: '#4285f4', url: 'https://www.google.com/search?q=' },
  { id: 'baidu', label: '百度', color: '#2932e1', url: 'https://www.baidu.com/s?wd=' },
  { id: 'bing', label: 'Bing', color: '#00a4ef', url: 'https://www.bing.com/search?q=' },
] as const;

type EngineId = (typeof ENGINES)[number]['id'];

const STORAGE_KEY = 'navhub-search-engine';

function initialEngine(): EngineId {
  const stored = localStorage.getItem(STORAGE_KEY);
  return ENGINES.some((engine) => engine.id === stored) ? (stored as EngineId) : 'baidu';
}

export function WebSearch() {
  const [engineId, setEngineId] = useState<EngineId>(initialEngine);
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, engineId);
  }, [engineId]);

  const engine = ENGINES.find((item) => item.id === engineId) ?? ENGINES[1];

  function submit(event: FormEvent) {
    event.preventDefault();
    const keyword = query.trim();
    if (!keyword) {
      inputRef.current?.focus();
      return;
    }
    window.open(`${engine.url}${encodeURIComponent(keyword)}`, '_blank', 'noopener,noreferrer');
  }

  return (
    <form className="web-search-form" onSubmit={submit} role="search">
      <div className="web-search-main">
        <IconSearch size={19} className="web-search-icon" />
        <input
          ref={inputRef}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={`用 ${engine.label} 搜索网页，按 Enter 打开`}
          aria-label={`用 ${engine.label} 搜索网页`}
          enterKeyHint="search"
          autoComplete="off"
        />
        <button type="submit" className="web-search-submit">
          搜索
        </button>
      </div>

      <div className="engine-switch" role="group" aria-label="选择搜索引擎">
        {ENGINES.map((item) => (
          <button
            type="button"
            key={item.id}
            className={`engine-btn ${engineId === item.id ? 'is-active' : ''}`}
            onClick={() => setEngineId(item.id)}
            aria-pressed={engineId === item.id}
            title={`用 ${item.label} 搜索`}
          >
            <span className="engine-dot" style={{ background: item.color }} />
            {item.label}
          </button>
        ))}
      </div>
    </form>
  );
}
