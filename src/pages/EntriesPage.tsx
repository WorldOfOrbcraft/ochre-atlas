import { useEffect, useState } from 'react'
import { t, tr, useLang } from '../i18n'
import { loadIndex } from '../content/data'
import type { AtlasIndex } from '../content/types'
import { TYPE_ORDER, typeLabel } from '../content/labels'
import { StateMessage } from '@dajiaohuang/orbcraft/react/ui'
import { Chips, EntryCard } from '@dajiaohuang/orbcraft/react/shell'

export default function EntriesPage({ kind }: { kind: string | null }) {
  const l = useLang()
  const [index, setIndex] = useState<AtlasIndex | null>(null)
  useEffect(() => { loadIndex().then(setIndex) }, [])
  useEffect(() => { document.title = `${t('条目', 'Entries', l)} · ${t('赭色图集', 'Ochre Atlas', l)}` }, [l])
  if (!index) return <div className="page"><StateMessage kind="loading" language={l} /></div>
  const groups = TYPE_ORDER.map(type => [type, index.entries.filter(e => e.type === type)] as const).filter(([type, list]) => list.length && (!kind || kind === type))
  const collator = new Intl.Collator(l === 'zh' ? 'zh-Hans' : 'en')
  return (
    <div className="page entries">
      <h1>{t('条目', 'Entries', l)}</h1>
      <p className="lede">{t(`共 ${index.entries.length} 条。小说内容（编辑性陈述，标注书名与行号）、本站示意放置与真实火星科学数据分开标注。`, `${index.entries.length} entries. What the novels state (with book and line), the site’s own placements and real-Mars science are labelled apart.`, l)}</p>
      <nav aria-label={t('分类', 'Kinds', l)}>
        <Chips className="chips" items={[{ id: 'all', label: t('全部', 'All', l), href: '/entries', selected: !kind },
          ...TYPE_ORDER.filter(type => index.entries.some(e => e.type === type)).map(type => ({ id: type, label: typeLabel(type, l), href: `/entries?kind=${type}`, selected: kind === type }))]} />
      </nav>
      {groups.map(([type, list]) => (
        <section key={type}>
          <h2>{typeLabel(type, l)} <small>{list.length}</small></h2>
          <ul className="cards">
            {[...list].sort((a, b) => collator.compare(tr(a.name, l), tr(b.name, l))).map(e => (
              <EntryCard key={e.id} as="li" headingLevel={3} href={`/entries/${encodeURIComponent(e.id)}`} title={tr(e.name, l)} eyebrow={l === 'zh' && e.name.zh ? <span lang="en">{e.name.en}</span> : undefined} summary={tr(e.summary, l)} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
