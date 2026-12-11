import { lazy, Suspense, type ReactNode } from 'react'
import { setLang, t, useLang } from './i18n'
import { linkClick, useLocation } from './nav'

const MapPage = lazy(() => import('./map/MapPage'))
const EntriesPage = lazy(() => import('./pages/EntriesPage'))
const EntryPage = lazy(() => import('./pages/EntryPage'))
const SearchPage = lazy(() => import('./pages/SearchPage'))
const AboutPage = lazy(() => import('./pages/AboutPage'))

export function A({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return <a href={href} onClick={linkClick} className={className}>{children}</a>
}

function route(path: string): ReactNode {
  const url = new URL(path, location.origin)
  const p = url.pathname.replace(/\/+$/, '') || '/'
  if (p === '/') return <MapPage focus={url.searchParams.get('focus')} />
  if (p === '/entries') return <EntriesPage kind={url.searchParams.get('kind')} />
  if (p.startsWith('/entries/')) return <EntryPage id={decodeURIComponent(p.slice(9))} />
  if (p === '/search') return <SearchPage query={url.searchParams.get('q') ?? ''} />
  if (p === '/about') return <AboutPage />
  return <NotFound />
}

function NotFound() {
  const l = useLang()
  return <main className="page"><h1>{t('找不到这一页', 'Page not found', l)}</h1><p><A href="/">{t('回到地图', 'Back to the map', l)}</A></p></main>
}

export function Shell() {
  const l = useLang()
  const path = useLocation()
  const here = new URL(path, location.origin).pathname
  const nav: [string, string, string][] = [['/', '地图', 'Map'], ['/entries', '条目', 'Entries'], ['/search', '搜索', 'Search'], ['/about', '来源与许可', 'Sources & licence']]
  return (
    <div className={here === '/' ? 'app app-map' : 'app'}>
      <header className="bar">
        <A href="/" className="brand"><span className="brand-mark" aria-hidden="true" />{t('赭色图集', 'Ochre Atlas', l)}<small>{t('伯勒斯火星小说（1912–1930）非官方图集', 'unofficial atlas of Burroughs’s Mars novels, 1912–1930', l)}</small></A>
        <nav>
          {nav.map(([href, zh, en]) => <A key={href} href={href} className={(href === '/' ? here === '/' : here.startsWith(href)) ? 'on' : undefined}>{t(zh, en, l)}</A>)}
          <button type="button" className="lang" onClick={() => setLang(l === 'zh' ? 'en' : 'zh')} aria-label={t('Switch to English', '切换到中文', l)}>{l === 'zh' ? 'EN' : '中'}</button>
        </nav>
      </header>
      <Suspense fallback={<div className="loading" role="status">{t('载入中…', 'Loading…', l)}</div>}>{route(path)}</Suspense>
      {here !== '/' && <Footer />}
    </div>
  )
}

export function Footer() {
  const l = useLang()
  return (
    <footer className="foot">
      {l === 'zh'
        ? <p>非官方、非商业的爱好者图集，与 Edgar Rice Burroughs, Inc. 及任何影视、出版方无关联，亦未获其认可。只取材于已进入美国公有领域的 1912–1930 年发表的七部小说；条目均为本站用自己的话写成。“Barsoom”“John Carter”“Edgar Rice Burroughs”等为 Edgar Rice Burroughs, Inc. 的商标，本站仅作描述性提及。火星地形与地名为 NASA/USGS/IAU 公有领域科学数据。<A href="/about">来源与许可</A></p>
        : <p>An unofficial, non-commercial fan atlas, not affiliated with or endorsed by Edgar Rice Burroughs, Inc. or any publisher or studio. It draws only on the seven novels first published 1912–1930, which are in the US public domain; entries are written in the site’s own words. “Barsoom”, “John Carter” and “Edgar Rice Burroughs” are trademarks of Edgar Rice Burroughs, Inc., mentioned here descriptively only. Martian topography and names are public-domain NASA/USGS/IAU data. <A href="/about">Sources & licence</A></p>}
    </footer>
  )
}
