# Writing brief: bilingual entries (Haiku writers)

Source of truth: D:\repo\barsoom-atlas\content\entities.json — an array of entities, each with id, type, name, names,
books and facts. Every fact has: text (a paraphrase), book (pg62 …), line, and a verbatim quote from the
public-domain novel. Book ids: pg62 A Princess of Mars (1912); pg64 The Gods of Mars (1913); pg68 The Warlord of Mars
(1913–14); pg72 Thuvia, Maid of Mars (1916); pg1153 The Chessmen of Mars (1922); pg69703 The Master Mind of Mars
(1927); pg70691 A Fighting Man of Mars (1930).

Write ONLY from those facts. Do not add anything you remember about these novels, films, comics or games. If the facts
are thin, write a short entry. Never copy a quote into the body: write in your own words (a phrase of up to six
words in quotation marks is allowed, at most once per entry). No modern film/comic names, no trademark slogans.

Output: ONE JSON file (path in your task), an array with one object per assigned id, in this shape:
{
  "id": "helium",
  "name": { "en": "Helium", "zh": "赫利厄姆" },
  "summary": { "en": "≤ 35 words", "zh": "≤ 60 字" },
  "body": { "en": "paragraphs separated by \n\n", "zh": "同样分段" },
  "facts_zh": ["one Chinese sentence per fact, same order and count as the entity's facts"],
  "related": ["other entity ids from entities.json that this entry mentions"]
}
Length: entities with 1–2 facts: body 1 paragraph (40–90 words). 3–6 facts: 2 paragraphs. 7+ facts: 3–4 paragraphs.
Chinese: natural, plain modern Chinese (简体), not a word-for-word translation. First mention of a Barsoomian name in
the zh body: 中文译名（English）. Use these fixed renderings; for other names transliterate plainly and consistently:
Barsoom 巴尔苏姆 · Helium 赫利厄姆 · Lesser Helium 小赫利厄姆 · Zodanga 佐丹加 · Thark 萨克 · Warhoon 沃洪 · Korad 科拉德 ·
John Carter 约翰·卡特 · Dejah Thoris 德加·索丽丝 · Tars Tarkas 塔斯·塔卡斯 · Tardos Mors 塔多斯·莫尔斯 · Mors Kajak 莫尔斯·卡亚克 ·
Carthoris 卡索里斯 · Thuvia 苏维娅 · Kantos Kan 坎托斯·坎 · Sola 索拉 · Woola 伍拉 · Ptarth 普塔斯 · Gathol 加索尔 · Kaol 卡奥尔 ·
Okar 奥卡 · Kadabra 卡达布拉 · Dusar 杜萨尔 · Horz 霍尔兹 · Aaanthor 阿安索尔 · Lothar 洛萨尔 · Torquas 托尔夸斯 · Hastor 哈斯托尔 ·
Manator 马纳托尔 · Bantoom 班图姆 · Toonol 图诺尔 · Phundahl 芬达尔 · Duhor 杜霍尔 · Amhor 安霍尔 · Jahar 贾哈尔 · Tjanath 特亚纳斯 ·
Xanator 赞纳托尔 · U-Gor 乌戈尔 · Valley Dor 多尔谷 · Lost Sea of Korus 科鲁斯失落之海 · River Iss 伊斯河 · Omean 奥米安海 ·
Otz 奥茨 · Holy Therns 圣瑟恩人 · First Born 长子族 · Issus 伊苏斯 · Matai Shang 马泰·尚 · Xodar 克索达 · Ras Thavas 拉斯·萨瓦斯 ·
Tan Hadron 坦·哈德隆 · Gahan 加汉 · Tara 塔拉 · Jetan 杰坦棋 · kaldane 卡尔丹人 · rykor 赖科尔 · jeddak 杰达克（皇帝）·
jed 杰德（王）· dwar 德瓦尔 · padwar 帕德瓦尔 · panthan 潘桑（雇佣兵）· haad 哈德 · karad 卡拉德 · zode 佐德 · sofad 索法德 ·
thoat 索特 · banth 班斯 · calot 卡洛特 · zitidar 齐蒂达尔 · apt 阿普特 · sith 西斯 · orluk 奥卢克 · sorak 索拉克 ·
Thuria 苏里亚（近卫星）· Cluros 克鲁罗斯（远卫星）· Jasoom 贾苏姆（地球）· dead sea bottoms 死海床 · atmosphere plant 大气工厂 ·
flier 飞行器 · radium 镭.
Validate the JSON (it must parse; facts_zh count must equal the entity's facts count) before finishing.
Reply with only the file path and the number of entries.
