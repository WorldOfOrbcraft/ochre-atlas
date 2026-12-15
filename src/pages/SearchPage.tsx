import { useEffect, useMemo, useState } from 'react'
import { createScanSearch } from '@dajiaohuang/orbcraft/content'
import { facetCounts, facetFilter, searchFacetsOfItems, type FacetSelection } from '@dajiaohuang/orbcraft/content/search-facets'
import { FacetFilter } from '@dajiaohuang/orbcraft/react/content'
import { t, tr, useLang } from '../i18n'
import { navigate } from '@dajiaohuang/orbcraft/react/shell'
import { loadIndex } from '../content/data'
import type { AtlasIndex } from '../content/types'
import { typeLabel } from '../content/labels'
import { PLACEMENT_REGISTRY } from '../content/placement'
import { EntryCard } from '@dajiaohuang/orbcraft/react/shell'

// The filters over the site's own index (orbcraft 0.26 `searchFacetsOfItems`, `facetFilter`, `FacetFilter`): how a novel's place
// was put on real Mars (`placement`: stated / derived / assumed, in the words of the map legend) and which layer an entry is
// of (`layer`: the novels' places, as against the scientific IAU names), so the two kinds of statement can be listed apart.
const LAYER_WORDS: Record<string, { en: string; zh: string }> = {
  authored: { en: 'From the novels (placed by this site)', zh: '小说设定（本站示意放置）' },
  science: { en: 'Scientific: IAU names of Mars', zh: '科学数据：火星 IAU 地名' },
}

export default function SearchPage({ query }: { query: string }) {
  const l = useLang()
  const [index, setIndex] = useState<AtlasIndex | null>(null)
  const [q, setQ] = useState(query)
  const [selection, setSelection] = useState<FacetSelection>({})
  useEffect(() => { loadIndex().then(setIndex) }, [])
  useEffect(() => { document.title = `${t('搜索', 'Search', l)} · ${t('赭色图集', 'Ochre Atlas', l)}` }, [l])
  const search = useMemo(() => index && createScanSearch(index.entries.map(e => ({
    ref: e.id, kind: e.type,
    fields: { name: [e.name.en, e.name.zh ?? ''], aliases: e.aliases ?? [], summary: [e.summary.en, e.summary.zh ?? ''] },
  })), { weights: { name: 5, aliases: 3, summary: 1 }, labelFields: ['name'] }), [index])
  const byId = useMemo(() => new Map(index?.entries.map(e => [e.id, e]) ?? []), [index])
  const facets = useMemo(() => index && searchFacetsOfItems(index.entries, e => e.id, { placement: e => e.basis, layer: e => e.layer }), [index])
  const refs = useMemo(() => index?.entries.map(e => e.id) ?? [], [index])
  const where = useMemo(() => facets ? facetFilter(facets, refs, selection) : undefined, [facets, refs, selection])
  const picked = Object.values(selection).some(values => values?.length)
  const hits = useMemo(() => {
    if (!search || !index) return []
    // An empty box lists every entry the filters let through.
    if (!q.trim()) return where ? index.entries.filter((_, position) => where(position)).map(e => ({ ref: e.id })) : []
    return search.search(q.trim(), { limit: 60, where })
  }, [search, index, q, where])
  // The counts beside the choices follow the query's hits (all entries while the box is empty).
  const counts = useMemo(() => facets ? facetCounts(facets, q.trim() ? search?.search(q.trim(), { limit: Infinity }).map(h => h.ref) : undefined) : undefined, [facets, search, q])
  return (
    <div className="page search">
      <h1>{t('搜索', 'Search', l)}</h1>
      <input type="search" value={q} autoFocus placeholder={t('地名、人物、生物……（中英文皆可）', 'Places, people, creatures… (English or Chinese)', l)}
        onChange={e => { setQ(e.target.value); navigate(`/search?q=${encodeURIComponent(e.target.value)}`, { replace: true }) }} aria-label={t('搜索', 'Search', l)} />
      {facets && <FacetFilter className="basis-filter" facets={facets} selection={selection} onChange={setSelection} language={l} registry={PLACEMENT_REGISTRY} counts={counts}
        headings={{ placement: t('小说地点的定位依据', 'Places from the novels, placed by', l), layer: t('图层', 'Layer', l) }}
        labels={{ layer: (value, language) => LAYER_WORDS[value]?.[language] }} />}
      {(q.trim() || picked) && <p className="lede">{t(`${hits.length} 条结果`, `${hits.length} results`, l)}</p>}
      <ul className="cards">
        {hits.map(h => { const e = byId.get(h.ref)!; return (
          <EntryCard key={h.ref} as="li" headingLevel={2} href={`/entries/${encodeURIComponent(h.ref)}`} title={tr(e.name, l)} eyebrow={typeLabel(e.type, l)} summary={tr(e.summary, l)} />
        ) })}
      </ul>
    </div>
  )
}
