import { useEffect, useState } from 'react'
import { t, tr, useLang } from '../i18n'
import { A } from '../shell'
import { loadIndex } from '../content/data'
import type { AtlasIndex } from '../content/types'
import { TYPE_ORDER, typeLabel } from '../content/labels'

export default function EntriesPage({ kind }: { kind: string | null }) {
  const l = useLang()
  const [index, setIndex] = useState<AtlasIndex | null>(null)
  useEffect(() => { loadIndex().then(setIndex) }, [])
  useEffect(() => { document.title = `${t('条目', 'Entries', l)} · ${t('赭色图集', 'Ochre Atlas', l)}` }, [l])
  if (!index) return <main className="page"><p role="status">{t('载入中…', 'Loading…', l)}</p></main>
  const groups = TYPE_ORDER.map(type => [type, index.entries.filter(e => e.type === type)] as const).filter(([type, list]) => list.length && (!kind || kind === type))
  const collator = new Intl.Collator(l === 'zh' ? 'zh-Hans' : 'en')
  return (
    <main className="page entries">
      <h1>{t('条目', 'Entries', l)}</h1>
      <p className="lede">{t(`共 ${index.entries.length} 条。小说内容（编辑性陈述，标注书名与行号）、本站示意放置与真实火星科学数据分开标注。`, `${index.entries.length} entries. What the novels state (with book and line), the site’s own placements and real-Mars science are labelled apart.`, l)}</p>
      <nav className="chips" aria-label={t('分类', 'Kinds', l)}>
        <A href="/entries" className={!kind ? 'on' : undefined}>{t('全部', 'All', l)}</A>
        {TYPE_ORDER.filter(type => index.entries.some(e => e.type === type)).map(type => <A key={type} href={`/entries?kind=${type}`} className={kind === type ? 'on' : undefined}>{typeLabel(type, l)}</A>)}
      </nav>
      {groups.map(([type, list]) => (
        <section key={type}>
          <h2>{typeLabel(type, l)} <small>{list.length}</small></h2>
          <ul className="cards">
            {[...list].sort((a, b) => collator.compare(tr(a.name, l), tr(b.name, l))).map(e => (
              <li key={e.id}><A href={`/entries/${encodeURIComponent(e.id)}`}><b>{tr(e.name, l)}</b>{l === 'zh' && e.name.zh && <i>{e.name.en}</i>}<span>{tr(e.summary, l)}</span></A></li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  )
}
