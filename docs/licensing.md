# Licensing record (step 0)

Checked 2026-12-11. Conclusion: **public repository allowed.** The site uses only novels first published in the US
before 1931, which are in the US public domain by term, regardless of renewal. It uses public-domain NASA/USGS data
and no images, logos, typefaces or designs from any publisher, film, comic or game. The site's name avoids the
trademarks of Edgar Rice Burroughs, Inc.

**Rename (2026-12-11).** The repository was originally called `barsoom-atlas`; because BARSOOM is a mark the company has
filed (see §2), it was renamed to `ochre-atlas` (GitHub `WorldOfOrbcraft/ochre-atlas`) and every reference to the old name
in the repository and in the generated content pack was replaced. The word "Barsoom" still appears inside entry text only
as the novels' own name for Mars, quoted or paraphrased from the public-domain books; it is not used as a repository,
site or deployment name.

## 1. Copyright: which novels

Rule. Cornell University Library, *Copyright Term and the Public Domain in the United States*
(<https://guides.library.cornell.edu/copyright/publicdomain>, chart "current as of 1 January 2026", read 2026-12-11),
"Works Registered or First Published in the U.S.":

> Before 1931 · None · "None. In the public domain due to copyright expiration"
>
> 1931 through 1963 · "Published with notice and the copyright was renewed" · "95 years after publication date"

So everything first published in the US in 1930 or earlier is in the public domain. Later works need a renewal check,
volume by volume.

| # | Novel | First US publication | Status | Text used | Used |
|---|---|---|---|---|---|
| 1 | A Princess of Mars | 1912 serial, *The All-Story* ("Under the Moons of Mars"); book 1917 | PD (before 1931) | Project Gutenberg #62 | yes |
| 2 | The Gods of Mars | 1913 serial, *The All-Story*; book 1918 | PD | PG #64 | yes |
| 3 | The Warlord of Mars | 1913–14 serial, *The All-Story*; book 1919 | PD | PG #68 | yes |
| 4 | Thuvia, Maid of Mars | 1916 serial, *All-Story Weekly*; book 1920 | PD | PG #72 | yes |
| 5 | The Chessmen of Mars | 1922 serial, *Argosy All-Story Weekly*; book 1922 | PD | PG #1153 | yes |
| 6 | The Master Mind of Mars | 1927, *Amazing Stories Annual*; book 1928 | PD | PG #69703 | yes |
| 7 | A Fighting Man of Mars | 1930 serial, *The Blue Book Magazine* (April–September); book 1931 | serial PD since 2026-01-01; the 1931 book edition enters the PD on 2027-01-01 (1931 + 95 years, per the Cornell chart) | PG #70691 (PG marks it public domain in the USA) | yes, facts only (see note) |
| 8 | Swords of Mars | 1934–35 serial | renewal not checked | — | **no** |
| 9 | Synthetic Men of Mars | 1939 serial | renewal not checked | — | **no** |
| 10 | Llana of Gathol | 1941 serials | renewal not checked | — | **no** |
| 11 | John Carter of Mars (incl. Skeleton Men of Jupiter) | 1941/1943 serials, collected 1964 | renewal not checked; contains a story not by Burroughs | — | **no** |

Note on 7: the story first appeared as the 1930 magazine serial, which is in the public domain. The Project Gutenberg
text may follow the 1931 book edition. Wikipedia's article on the novel states that the copyright was not renewed,
which would also put the book in the public domain, but this site does not rely on that. It takes only facts of the
story (places, distances, names) and paraphrases them, and it quotes no more than a short phrase per fact. Facts are
not protected by copyright in any case.

Sources read for the table: Project Gutenberg's book pages (www.gutenberg.org/ebooks/N, "Copyright Status: Public domain
in the USA." for all seven texts, rechecked 2026-12-11); Wikisource, *The Chessmen of Mars*
("published before January 1, 1931"); Wikipedia, *A Fighting Man of Mars*.

How the site complies:
- Facts are extracted with the book, the Project Gutenberg line number and a verbatim quote of at most 25 words.
  Every quote (591 of them) is matched by script to its line.
- Entries are written in the site's own words (bilingual), and a quotation inside an entry is at most six words.
- Films, comics, games, later novels and illustrations are not used. Later works' designs (for example the look of
  Martians in adaptations) are left out.

## 2. Trademarks

Edgar Rice Burroughs, Inc. holds or has filed marks including BARSOOM (filings for toys in 1992 and films in 2012,
USPTO TSDR, for example serial 85306488), JOHN CARTER, JOHN CARTER OF MARS, TARZAN and EDGAR RICE
BURROUGHS. The company's site lists Barsoom and John Carter among its trademarks, and the company has used trademark
law against uses of public-domain stories (*ERB, Inc. v. Dynamite*, Comics Beat 2012). I found no
published fan-content policy, and none that forbids AI-assisted fan works. (Searched 2026-12-11; edgarriceburroughs.com
and tarzan.com/licensing.)

How the site complies:
- The site's name is neutral: "Ochre Atlas · 赭色图集". No mark appears in the title, logo, favicon or meta title.
  The marks appear only in running text, to describe the novels (nominative use).
- Every page carries a notice: unofficial, non-commercial, not affiliated with or endorsed by Edgar Rice Burroughs,
  Inc.; the marks belong to that company.
- No merchandise, advertising or donations, and no logos or trade dress.
- Deployment (owner's decision): use a neutral project or domain name, not `barsoom`.

## 3. Scientific data

- **MOLA MEGDR** (Mars Global Surveyor, Mars Orbiter Laser Altimeter, gridded topography, MEGT90N000CB, 4 px/°),
  NASA Planetary Data System, Geosciences Node,
  <https://pds-geosciences.wustl.edu/missions/mgs/megdr.html>. This is a work of the US government (NASA), so it is
  public domain in the US. Cited as Smith, D. E., et al., MGS MOLA MEGDR, MGS-M-MOLA-5-MEGDR-L3-V1.0 (2003). The site
  ships a derived display copy (0.5°, 20 m steps); the source is unchanged.
- **Gazetteer of Planetary Nomenclature** (IAU WGPSN, USGS Astrogeology), Mars centre points,
  <https://planetarynames.wr.usgs.gov/>. Its metadata states `<useconst>Public domain.</useconst>`.
- **Mars radius**: IAU WGCCRE 2015 report (Archinal et al. 2018, doi:10.1007/s10569-017-9805-5), mean radius
  3,389.50 km. The MOLA heights are relative to the areoid, whose mean equatorial radius is 3,396 km (MEGDR label).

## 4. The site's own work

The site's text, translations and placements (content/, src/, scripts/) are licensed CC BY 4.0 for content and MIT
for code. Placements and realm outlines are labelled illustrative everywhere they appear.

## Source access rule (robots.txt)

Every web source was checked against its robots.txt on 2026-12-11. Sources that refuse AI agents (ClaudeBot,
claude-user, `Content-Signal: ai-train=no` and similar) are not used, and nothing was fetched from them by any
workaround. Excluded on that basis: gutendex.com and techdirt.com (`ai-train=no`, ClaudeBot disallowed), Standard
Ebooks (claude-user disallowed on text pages), and Justia Trademarks (robots.txt sits behind a bot challenge and
cannot be checked). No cached file or site content was derived from them. The remaining sources (Project Gutenberg,
PDS Geosciences Node, USGS Gazetteer, Cornell Library, Wikisource, Wikipedia, USPTO, Comics Beat, the rights
holder's own site) do not refuse AI agents.
