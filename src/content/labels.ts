import { t, type Lang } from '../i18n'

const TYPES: Record<string, [string, string]> = {
  city: ['城市', 'Cities'], nation: ['国度', 'Nations'], region: ['地区', 'Regions'], water: ['海与河', 'Seas & rivers'], place: ['建筑与地点', 'Buildings & sites'],
  people: ['种族与民族', 'Peoples'], person: ['人物', 'People'], creature: ['动物', 'Creatures'], plant: ['植物', 'Plants'],
  technology: ['技术', 'Technology'], concept: ['习俗与观念', 'Customs & ideas'], unit: ['度量', 'Measures'], feature: ['真实火星地名（IAU）', 'Real Mars (IAU names)'], book: ['原著', 'The novels'],
}
export const TYPE_ORDER = ['city', 'nation', 'region', 'water', 'place', 'people', 'person', 'creature', 'plant', 'technology', 'concept', 'unit', 'book', 'feature']
export const typeLabel = (type: string, l: Lang) => { const p = TYPES[type]; return p ? t(p[0], p[1], l) : type }
export const BOOK_TITLES: Record<string, [string, string]> = {
  pg62: ['火星公主', 'A Princess of Mars'], pg64: ['火星众神', 'The Gods of Mars'], pg68: ['火星军阀', 'The Warlord of Mars'],
  pg72: ['火星少女苏维娅', 'Thuvia, Maid of Mars'], pg1153: ['火星棋子', 'The Chessmen of Mars'], pg69703: ['火星主脑', 'The Master Mind of Mars'],
  pg70691: ['火星斗士', 'A Fighting Man of Mars'],
}
export const bookTitle = (id: string, l: Lang) => { const p = BOOK_TITLES[id]; return p ? t(p[0], p[1], l) : id }
export const BOOK_PG: Record<string, number> = { pg62: 62, pg64: 64, pg68: 68, pg72: 72, pg1153: 1153, pg69703: 69703, pg70691: 70691 }
