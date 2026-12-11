import { useEffect, useMemo, useState } from 'react'
import { createScanSearch } from '@dajiaohuang/orbcraft/content'
import { t, tr, useLang } from '../i18n'
import { navigate } from '../nav'
import { A } from '../shell'
import { loadIndex } from '../content/data'
import type { AtlasIndex } from '../content/types'
import { typeLabel } from '../content/labels'

export default function SearchPage({ query }: { query: string }) {
  const l = useLang()
  const [index, setIndex] = useState<AtlasIndex | null>(null)
  const [q, setQ] = useState(query)
  useEffect(() => { loadIndex().then(setIndex) }, [])
  useEffect(() => { document.title = `${t('搜索', 'Search', l)} · ${t('赭色图集', 'Ochre Atlas', l)}` }, [l])
  const search = useMemo(() => index && createScanSearch(index.entries.map(e => ({
    ref: e.id, kind: e.type,
    fields: { name: [e.name.en, e.name.zh ?? ''], aliases: e.aliases ?? [], summary: [e.summary.en, e.summary.zh ?? ''] },
  })), { weights: { name: 5, aliases: 3, summary: 1 }, labelFields: ['name'] }), [index])
  const hits = useMemo(() => (search && q.trim() ? search.search(q.trim(), { limit: 60 }) : []), [search, q])
  const byId = useMemo(() => new Map(index?.entries.map(e => [e.id, e]) ?? []), [index])
  return (
    <main className="page search">
      <h1>{t('搜索', 'Search', l)}</h1>
      <input type="search" value={q} autoFocus placeholder={t('地名、人物、生物……（中英文皆可）', 'Places, people, creatures… (English or Chinese)', l)}
        onChange={e => { setQ(e.target.value); navigate(`/search?q=${encodeURIComponent(e.target.value)}`, true) }} aria-label={t('搜索', 'Search', l)} />
      {q.trim() && <p className="lede">{t(`${hits.length} 条结果`, `${hits.length} results`, l)}</p>}
      <ul className="cards">
        {hits.map(h => { const e = byId.get(h.ref)!; return (
          <li key={h.ref}><A href={`/entries/${encodeURIComponent(h.ref)}`}><b>{tr(e.name, l)}</b><i>{typeLabel(e.type, l)}</i><span>{tr(e.summary, l)}</span></A></li>
        ) })}
      </ul>
    </main>
  )
}
