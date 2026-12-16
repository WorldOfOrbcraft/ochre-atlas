import { useEffect } from 'react'
import { t, useLang } from '../i18n'
import { BOOK_PG, BOOK_TITLES } from '../content/labels'
import { Badge } from '@dajiaohuang/orbcraft/react/ui'

const REPO = 'https://github.com/WorldOfOrbcraft/ochre-atlas'

export default function AboutPage() {
  const l = useLang()
  useEffect(() => { document.title = `${t('来源与许可', 'Sources & licence', l)} · ${t('赭色图集', 'Ochre Atlas', l)}` }, [l])
  const zh = l === 'zh'
  return (
    <div className="page about">
      <h1>{t('来源与许可', 'Sources & licence', l)}</h1>
      <section className="box">
        <h2>{t('三类内容，分开标注', 'Three kinds of content, kept apart', l)}</h2>
        <ul>
          <li><Badge className="tag sci">{t('科学数据', 'Scientific', l)}</Badge> {zh ? '真实火星：MOLA 高程、IAU 正式地名、火星平均半径 3389.5 千米。坐标为 IAU 行星中心坐标，东经为正。' : 'The real Mars: MOLA elevation, IAU-approved names, mean radius 3,389.5 km. Coordinates are IAU planetocentric, east-positive.'}</li>
          <li><Badge className="tag edi">{t('原著陈述', 'Stated in the novels', l)}</Badge> {zh ? '小说中写明的事实。每条都注明书名与古登堡纯文本行号，并附原文短引（引文已逐条与原文比对）。' : 'What the novels say. Each fact names its book and the line of the Project Gutenberg text, with a short quotation checked against that line.'}</li>
          <li><Badge className="tag ill" tone="illustrative">{t('示意', 'Illustrative', l)}</Badge> {zh ? '本站的推定：把小说中的地点放到真实火星上的位置、国度轮廓、运河走向。这些不是原著内容，也不是科学数据。' : 'The site’s own reconstruction: where the novels’ places sit on the real Mars, realm outlines and canal courses. These are neither in the novels nor science.'}</li>
        </ul>
      </section>

      <figure className="share">
        <video controls loop muted playsInline preload="none" poster="/share/mars-share.png" width={480} height={480} aria-label={t('火星转台视频', 'Turntable of the real Mars', l)}>
          <source src="/share/mars-turntable.webm" type="video/webm" />
          <source src="/share/mars-turntable.mp4" type="video/mp4" />
        </video>
        <figcaption>{zh
          ? '真实火星一周：由 MOLA 高程网格渲染（科学数据，只有行星本身，没有小说的地点、国度和运河）。起伏垂直夸大 8 倍，颜色按海拔取自地图同一色带；球体边缘的蓝色光晕是渲染器的边缘光，不表示火星大气。'
          : 'The real Mars turning once, rendered from the MOLA elevation grid (scientific data: the planet only, none of the novels’ places, realms or canals). Relief is exaggerated 8 times vertically and coloured by elevation with the map’s own ramp; the blue glow at the limb is the renderer’s rim light, not a claim about the Martian atmosphere.'} <a href="/share/manifest.json">manifest</a></figcaption>
      </figure>

      <h2>{t('小说如何放到真实火星上', 'How the novels are placed on the real Mars', l)}</h2>
      {zh ? <>
        <p>小说以「卡拉德」（1 卡拉德 = 1 度 = 100 哈德）计量，经度从古城霍尔兹的经线起算，赤道与两极就是真实的赤道与两极。原著直接给出的坐标只有少数几处：杜萨尔（北纬 15°、霍尔兹以东 20 卡拉德）、阿安索尔（南纬 50°、霍尔兹以东 40 卡拉德）、加索尔国境（赤道至北纬 10°、霍尔兹以西 10–20 卡拉德）、南极的多尔谷。</p>
        <p>其余地点由脚本按原著中的距离与方位（共 48 条，各注行号）做加权最小二乘推算；原著彼此有矛盾，剩余偏差逐条公开在条目里。最后只有一个数把小说坐标系与真实火星连起来：霍尔兹经线的 IAU 经度。本站选它使原著描述的地形与 MOLA 吻合（山城加索尔落在高处，沉降的卡奥尔与图诺尔沼泽落在低处），结果是东经 −94°。这一选择纯属示意。</p>
      </> : <>
        <p>The novels measure in karads (1 karad = 1 degree = 100 haads), with longitude counted from the meridian of the ancient city of Horz; their equator and poles are the real ones. Only a few positions are stated outright: Dusar (15°N, 20 karads east of Horz), Aaanthor (50°S, 40 east), the country of Gathol (from the equator to 10°N, 10–20 karads west of Horz) and the Valley Dor at the south pole.</p>
        <p>The rest are placed by a script that fits the novels’ distances and bearings (48 statements, each with its line) by weighted least squares; the novels contradict each other in places, and what is left over is shown on each entry. One number then ties the novels’ frame to the real planet: the IAU longitude of the meridian of Horz. The site picks it so the terrain the novels describe matches MOLA (mountain-top Gathol high, sunken Kaol and the Toonolian Marshes low): −94°E. The choice is illustrative.</p>
      </>}

      <h2>{t('许可', 'Licence', l)}</h2>
      {zh ? <>
        <p>本站只取材于 1931 年以前首次在美国发表、因此已进入美国公有领域的七部小说（见下表）。1931 年及以后发表的续作（如 1934 年起连载的《火星之剑》等）未逐卷核实续展状态，本站不使用。也不使用任何影视、漫画、游戏的设计，不托管任何官方图片、标志或字体。</p>
        <p>「Barsoom」「John Carter」「Edgar Rice Burroughs」等为 Edgar Rice Burroughs, Inc. 的注册商标或商标。本站是非官方、非商业的爱好者作品，与该公司无关联、未获其认可；站名不使用这些商标，仅在描述原著时提及。</p>
        <p>本站文字与示意放置以 CC BY 4.0 发布；MOLA 数据（NASA）与 IAU 地名（USGS）为公有领域。完整核对记录见仓库中的 <a href={`${REPO}/blob/main/docs/licensing.md`}>docs/licensing.md</a>。</p>
      </> : <>
        <p>The atlas draws only on the seven novels first published in the US before 1931, which are therefore in the US public domain (table below). Later sequels (from Swords of Mars, serialised 1934–35) are not used: their renewal status has not been checked volume by volume. Nothing is taken from films, comics or games, and no official image, logo or typeface is hosted.</p>
        <p>“Barsoom”, “John Carter” and “Edgar Rice Burroughs” are trademarks or registered trademarks of Edgar Rice Burroughs, Inc. This is an unofficial, non-commercial fan work, not affiliated with or endorsed by that company; the site’s name uses none of these marks, which appear only to describe the novels.</p>
        <p>Site text and placements are CC BY 4.0; MOLA data (NASA) and IAU names (USGS) are public domain. The full record is in <a href={`${REPO}/blob/main/docs/licensing.md`}>docs/licensing.md</a>.</p>
      </>}
      <table>
        <thead><tr><th>{t('作品', 'Novel', l)}</th><th>{t('首次发表', 'First published', l)}</th><th>{t('文本', 'Text', l)}</th></tr></thead>
        <tbody>
          {Object.entries(BOOK_TITLES).map(([id, [zhT, en]]) => (
            <tr key={id}><td>{zh ? `${zhT}（${en}）` : en}</td><td>{({ pg62: '1912', pg64: '1913', pg68: '1913–14', pg72: '1916', pg1153: '1922', pg69703: '1927', pg70691: '1930' } as Record<string, string>)[id]}</td><td><a href={`https://www.gutenberg.org/ebooks/${BOOK_PG[id]}`}>Project Gutenberg #{BOOK_PG[id]}</a></td></tr>
          ))}
        </tbody>
      </table>

      <h2>{t('科学数据来源', 'Scientific sources', l)}</h2>
      <ul>
        <li>{t('地形：', 'Topography: ', l)}<a href="https://pds-geosciences.wustl.edu/missions/mgs/megdr.html">MGS MOLA MEGDR</a> (Smith et al., NASA PDS, MEGT90N000CB, 4 px/°){t('。本站显示副本为 0.5° 网格、20 米步长；原始数据未改动。', '. The site shows a 0.5° grid rounded to 20 m; the source is unchanged.', l)}</li>
        <li>{t('地名：', 'Names: ', l)}<a href="https://planetarynames.wr.usgs.gov/">Gazetteer of Planetary Nomenclature</a> (IAU WGPSN / USGS){t('，选取 118 个大型地物及以人名命名的撞击坑（包括伯勒斯撞击坑）。中文译名为本站意译。', '; 118 large features and craters named for people (Burroughs crater among them). Chinese renderings are the site’s.', l)}</li>
        <li>{t('半径：', 'Radius: ', l)}Archinal et al. 2018, IAU WGCCRE 2015 {t('报告，火星平均半径 3389.50 千米。', 'report: Mars mean radius 3,389.50 km.', l)}</li>
        <li>{t('地图引擎：', 'Map engine: ', l)}<a href="https://github.com/WorldOfOrbcraft/orbcraft">Orbcraft</a> 0.26.0 (MIT).</li>
        <li>{t('整个图集的数据包（orbcraft.content/v1）：', 'The whole atlas as a data pack (orbcraft.content/v1): ', l)}<a href="/data/ochre-atlas.pack.json">ochre-atlas.pack.json</a></li>
      </ul>
      <figure style={{ margin: '2rem 0' }}>
        <a href="/relief/impact-crater.png" aria-label={zh ? '查看原尺寸地貌图' : 'View full-size relief'}>
          <img loading="lazy" width="960" height="720" style={{ width: '100%', height: 'auto' }}
            src="/relief/impact-crater.png" alt={zh ? '沿坑缘向下追踪阶梯状内壁，直到坑底。中央隆起和环形坑缘彼此分离。' : 'Trace the rim down the stepped inner wall to the floor. The central rise is separate from the rim.'} />
        </a>
        <figcaption>
          <strong>{zh ? '撞击坑地貌 · 原创示意' : 'Crater cross-section in relief · Original illustration'}</strong>
          <p>{zh ? '沿坑缘向下追踪阶梯状内壁，直到坑底。中央隆起和环形坑缘彼此分离。 此模型不对应地图上的具体地点。' : 'Trace the rim down the stepped inner wall to the floor. The central rise is separate from the rim. This model represents no specific mapped location.'}</p>
          <a href="/relief/impact-crater-light.glb" download>{zh ? '下载轻量三维模型' : 'Download lightweight 3D model'} (GLB)</a>
        </figcaption>
      </figure>
    </div>
  )
}
