// The frame of every page: the library's shell (orbcraft 0.27 `./react/shell`: skip link, header, Suspense, footer)
// and router, with the site's own brand, words and notice.
import { lazy, type ReactNode } from 'react'
import { LanguageToggle, Link, SiteShell, usePath, useSearchParams, type LanguageOption, type NavItem } from '@dajiaohuang/orbcraft/react/shell'
import { StateMessage } from '@dajiaohuang/orbcraft/react/ui'
import { setLang, t, useLang, type Lang } from './i18n'

const MapPage = lazy(() => import('./map/MapPage'))
const EntriesPage = lazy(() => import('./pages/EntriesPage'))
const EntryPage = lazy(() => import('./pages/EntryPage'))
const SearchPage = lazy(() => import('./pages/SearchPage'))
const AboutPage = lazy(() => import('./pages/AboutPage'))

/** An in-site link (the library's router: a plain click navigates without a reload). */
export function A({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return <Link to={href} className={className}>{children}</Link>
}

function route(p: string, params: URLSearchParams): ReactNode {
  if (p === '/') return <MapPage focus={params.get('focus')} />
  if (p === '/entries') return <EntriesPage kind={params.get('kind')} />
  if (p.startsWith('/entries/')) return <EntryPage id={decodeURIComponent(p.slice(9))} />
  if (p === '/search') return <SearchPage query={params.get('q') ?? ''} />
  if (p === '/about') return <AboutPage />
  return <NotFound />
}

function NotFound() {
  const l = useLang()
  return <div className="page"><h1>{t('找不到这一页', 'Page not found', l)}</h1><p><A href="/">{t('回到地图', 'Back to the map', l)}</A></p></div>
}

const LANGUAGES: readonly LanguageOption<Lang>[] = [{ id: 'zh', label: '中', lang: 'zh-Hans' }, { id: 'en', label: 'EN', lang: 'en' }]
const NAV: [string, string, string][] = [['/', '地图', 'Map'], ['/entries', '条目', 'Entries'], ['/search', '搜索', 'Search'], ['/about', '来源与许可', 'Sources & licence']]

export function Shell() {
  const l = useLang()
  const here = usePath().replace(/\/+$/, '') || '/'
  const params = useSearchParams()
  const nav: NavItem[] = NAV.map(([to, zh, en]) => ({ to, label: t(zh, en, l), match: to === '/' ? 'exact' : 'prefix' }))
  return (
    <SiteShell
      className="app" layout={here === '/' ? 'map' : 'page'}
      brand={<><span className="brand-mark" aria-hidden="true" />{t('赭色图集', 'Ochre Atlas', l)}<small>{t('伯勒斯火星小说（1912–1930）非官方图集', 'unofficial atlas of Burroughs’s Mars novels, 1912–1930', l)}</small></>}
      nav={nav}
      language={<LanguageToggle className="lang" languages={LANGUAGES} value={l} onChange={setLang} labels={{ switchTo: next => next.id === 'en' ? 'Switch to English' : '切换到中文' }} />}
      notice={here !== '/' ? <Notice /> : undefined}
      fallback={<StateMessage kind="loading" language={l} className="loading" />}
      labels={{ skip: t('跳到正文', 'Skip to content', l), navigation: t('主导航', 'Main', l), loading: t('载入中…', 'Loading…', l) }}>
      {route(here, params)}
    </SiteShell>
  )
}

/** The site's notice: rights, trademarks and sources, its own words. */
function Notice() {
  const l = useLang()
  return l === 'zh'
    ? <p>非官方、非商业的爱好者图集，与 Edgar Rice Burroughs, Inc. 及任何影视、出版方无关联，亦未获其认可。只取材于已进入美国公有领域的 1912–1930 年发表的七部小说；条目均为本站用自己的话写成。“Barsoom”“John Carter”“Edgar Rice Burroughs”等为 Edgar Rice Burroughs, Inc. 的商标，本站仅作描述性提及。火星地形与地名为 NASA/USGS/IAU 公有领域科学数据。<A href="/about">来源与许可</A></p>
    : <p>An unofficial, non-commercial fan atlas, not affiliated with or endorsed by Edgar Rice Burroughs, Inc. or any publisher or studio. It draws only on the seven novels first published 1912–1930, which are in the US public domain; entries are written in the site’s own words. “Barsoom”, “John Carter” and “Edgar Rice Burroughs” are trademarks of Edgar Rice Burroughs, Inc., mentioned here descriptively only. Martian topography and names are public-domain NASA/USGS/IAU data. <A href="/about">Sources & licence</A></p>
}
