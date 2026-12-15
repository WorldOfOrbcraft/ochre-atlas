import { useEffect, useMemo, useState } from 'react'
import { createScanSearch } from '@dajiaohuang/orbcraft/content'
import { t, tr, useLang } from '../i18n'
import { navigate } from '../nav'
import { A } from '../shell'
import { loadIndex } from '../content/data'
import type { AtlasIndex } from '../content/types'
import { typeLabel } from '../content/labels'
import { PLACEMENT_BASIS_LIST } from '../content/placement'
import type { Basis } from '../content/types'

export default function SearchPage({ query }: { query: string }) {
  const l = useLang()
  const [index, setIndex] = useState<AtlasIndex | null>(null)
  const [q, setQ] = useState(query)
  // How a novel's place was put on real Mars (stated / derived / assumed): narrows the results, or lists every place
  // of that basis when the box is empty.
  const [basis, setBasis] = useState<Basis | null>(null)
  useEffect(() => { loadIndex().then(setIndex) }, [])
  useEffect(() => { document.title = `${t('搜索', 'Search', l)} · ${t('赭色图集', 'Ochre Atlas', l)}` }, [l])
  const search = useMemo(() => index && createScanSearch(index.entries.map(e => ({
    ref: e.id, kind: e.type,
    fields: { name: [e.name.en, e.name.zh ?? ''], aliases: e.aliases ?? [], summary: [e.summary.en, e.summary.zh ?? ''] },
  })), { weights: { name: 5, aliases: 3, summary: 1 }, labelFields: ['name'] }), [index])
  const byId = useMemo(() => new Map(index?.entries.map(e => [e.id, e]) ?? []), [index])
  const hits = useMemo(() => {
    if (!search || !index) return []
    if (!q.trim()) return basis ? index.entries.filter(e => e.basis === basis).map(e => ({ ref: e.id })) : []
    const found = search.search(q.trim(), { limit: basis ? 400 : 60 })
    return basis ? found.filter(h => byId.get(h.ref)?.basis === basis).slice(0, 60) : found
  }, [search, index, byId, q, basis])
  const counts = useMemo(() => new Map(PLACEMENT_BASIS_LIST.map(b => [b.id, index?.entries.filter(e => e.basis === b.id).length ?? 0])), [index])
  return (
    <main className="page search">
      <h1>{t('搜索', 'Search', l)}</h1>
      <input type="search" value={q} autoFocus placeholder={t('地名、人物、生物……（中英文皆可）', 'Places, people, creatures… (English or Chinese)', l)}
        onChange={e => { setQ(e.target.value); navigate(`/search?q=${encodeURIComponent(e.target.value)}`, true) }} aria-label={t('搜索', 'Search', l)} />
      <div className="basis-filter" role="group" aria-label={t('按定位依据筛选', 'Filter by placement basis', l)}>
        <span>{t('小说地点的定位依据：', 'Places from the novels, placed by:', l)}</span>
        {PLACEMENT_BASIS_LIST.map(b => <button key={b.id} type="button" data-basis={b.id} aria-pressed={basis === b.id}
          onClick={() => setBasis(basis === b.id ? null : b.id as Basis)}>{tr(b.label, l)} <small>{counts.get(b.id)}</small></button>)}
      </div>
      {(q.trim() || basis) && <p className="lede">{t(`${hits.length} 条结果`, `${hits.length} results`, l)}</p>}
      <ul className="cards">
        {hits.map(h => { const e = byId.get(h.ref)!; return (
          <li key={h.ref}><A href={`/entries/${encodeURIComponent(h.ref)}`}><b>{tr(e.name, l)}</b><i>{typeLabel(e.type, l)}</i><span>{tr(e.summary, l)}</span></A></li>
        ) })}
      </ul>
    </main>
  )
}
