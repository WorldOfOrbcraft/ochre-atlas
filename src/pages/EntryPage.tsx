import { useEffect, useState } from 'react'
import { t, tr, useLang, type Lang } from '../i18n'
import { A } from '../shell'
import { Breadcrumbs } from '@dajiaohuang/orbcraft/react/shell'
import { loadEntry } from '../content/data'
import type { EntryFile, Fact } from '../content/types'
import { BOOK_PG, bookTitle, typeLabel } from '../content/labels'
import { BASIS_GLYPHS, PLACEMENT_REGISTRY } from '../content/placement'
import { PlacementBadge } from '@dajiaohuang/orbcraft/react/model'
import { Badge, StateMessage } from '@dajiaohuang/orbcraft/react/ui'

const natureLabel = (f: Fact, l: Lang) => f.nature === 'scientific' ? t('科学数据', 'Scientific', l) : f.nature === 'illustrative' ? t('示意', 'Illustrative', l) : t('原著陈述', 'Stated in the novel', l)

export default function EntryPage({ id }: { id: string }) {
  const l = useLang()
  const [file, setFile] = useState<EntryFile | null | undefined>(undefined)
  useEffect(() => { setFile(undefined); loadEntry(id).then(setFile) }, [id])
  const meta = file?.meta
  const entry = file?.entry
  useEffect(() => { if (meta) document.title = `${tr(meta.name, l)} · ${t('赭色图集', 'Ochre Atlas', l)}` }, [meta, l])
  if (file === undefined) return <div className="page"><StateMessage kind="loading" language={l} /></div>
  if (!meta || !entry) return <div className="page"><h1>{t('没有这个条目', 'No such entry', l)}</h1><p><A href="/entries">{t('全部条目', 'All entries', l)}</A></p></div>
  const name = (rid: string) => file.names[rid]
  const p = entry?.placement
  return (
    <article className="page entry">
      <Breadcrumbs className="crumbs" label={t('路径', 'Breadcrumb', l)} items={[{ label: t('条目', 'Entries', l), href: '/entries' }, { label: typeLabel(meta.type, l), href: `/entries?kind=${meta.type}` }]} />
      <h1>{tr(meta.name, l)}{l === 'zh' && meta.name.zh && <small lang="en">{meta.name.en}</small>}</h1>
      <p className="lede">{tr(meta.summary, l)}</p>
      {meta.point && <p><A href={`/?focus=${encodeURIComponent(id)}`} className="button">{t('在地图上查看', 'Show on the map', l)}</A></p>}
      <>
        {tr(entry.body, l).split(/\n\n+/).map((para, k) => <p key={k}>{para}</p>)}
        {p && (
          <section className="box ill">
            <h2>{t('位置（本站示意）', 'Position (illustrative)', l)}</h2>
            <p><PlacementBadge basis={p.basis} language={l} registry={PLACEMENT_REGISTRY} glyphs={BASIS_GLYPHS} /></p>
            <dl>
              {p.barsoom && <><dt>{t('巴尔苏姆坐标', 'Barsoomian', l)}</dt><dd>{Math.abs(p.barsoom.lat)}°{p.barsoom.lat >= 0 ? 'N' : 'S'}, {Math.abs(p.barsoom.lonHorz)} {t('卡拉德', 'karads', l)} {p.barsoom.lonHorz >= 0 ? t('霍尔兹以东', 'east of Horz', l) : t('霍尔兹以西', 'west of Horz', l)}</dd></>}
              <dt>{t('真实火星（IAU）', 'Real Mars (IAU)', l)}</dt><dd>{Math.abs(p.iau[1])}°{p.iau[1] >= 0 ? 'N' : 'S'}, {Math.abs(p.iau[0])}°{p.iau[0] >= 0 ? 'E' : 'W'}</dd>
            </dl>
            <p>{tr(p.derivation, l)}</p>
          </section>
        )}
        {entry.facts.length > 0 && (
          <section className="facts">
            <h2>{t('依据', 'Evidence', l)}</h2>
            <ol>
              {entry.facts.map((f, k) => (
                <li key={k} className={f.nature}>
                  <Badge className="tag" tone={f.nature === 'illustrative' ? 'illustrative' : undefined}>{natureLabel(f, l)}</Badge> {tr(f.text, l)}
                  {f.nature === 'editorial' && f.source in BOOK_PG && (
                    <cite> — <a href={`https://www.gutenberg.org/ebooks/${BOOK_PG[f.source]}`} rel="noopener">{bookTitle(f.source, l)}</a>{f.line ? t(`，古登堡纯文本第 ${f.line} 行`, `, Project Gutenberg text line ${f.line}`, l) : ''}{f.quote && <q lang="en">{f.quote}</q>}</cite>
                  )}
                  {f.nature === 'scientific' && <cite> — <A href="/about">{t('IAU 行星命名词典', 'IAU Gazetteer of Planetary Nomenclature', l)}</A></cite>}
                </li>
              ))}
            </ol>
          </section>
        )}
        {entry.related.length > 0 && (
          <section>
            <h2>{t('相关条目', 'Related', l)}</h2>
            <ul className="related">{entry.related.map(r => { const n = name(r); return n ? <li key={r}><A href={`/entries/${encodeURIComponent(r)}`}>{tr(n, l)}</A></li> : null })}</ul>
          </section>
        )}
        {meta.books.length > 0 && meta.type !== 'book' && <p className="books">{t('见于：', 'Appears in: ', l)}{meta.books.map((b, k) => <span key={b}>{k ? t('、', ', ', l) : ''}<A href={`/entries/${b}`}>{bookTitle(b, l)}</A></span>)}</p>}
      </>
    </article>
  )
}
