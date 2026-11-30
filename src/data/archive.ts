// Vocaloid Archive content. Every fact below was cross-checked against the sources listed in `src`
// (checked 2026-11-30). Where sources disagreed on an exact day, only the year is shown.
// Character artwork is NOT bundled — see ASSETS.md and the Piapro Character License.

export interface Source {
  label: string;
  url: string;
}

const S = {
  piapro: { label: 'Piapro — Hatsune Miku and Piapro Characters', url: 'https://piapro.net/intl/en_character.html' },
  crypton: { label: 'Crypton Future Media (Wikipedia)', url: 'https://en.wikipedia.org/wiki/Crypton_Future_Media' },
  miku: { label: 'Hatsune Miku (Wikipedia)', url: 'https://en.wikipedia.org/wiki/Hatsune_Miku' },
  luka: { label: 'Megurine Luka (Wikipedia)', url: 'https://en.wikipedia.org/wiki/Megurine_Luka' },
  rinlen: { label: 'Kagamine Rin/Len (Wikipedia)', url: 'https://en.wikipedia.org/wiki/Kagamine_Rin/Len' },
  giving: { label: "Miku no Hi Kanshasai 39's Giving Day (Otapedia)", url: 'https://otakumode.com/otapedia/vocaloid/hatsune_miku/miku_no_hi_kanshasai' },
  mikunopolis: { label: 'Mikunopolis in Los Angeles (Otapedia)', url: 'https://otakumode.com/otapedia/vocaloid/hatsune_miku/mikunopolis' },
  letterman: { label: 'Late Show with David Letterman and Hatsune Miku (Otapedia)', url: 'https://otakumode.com/otapedia/vocaloid/hatsune_miku/david_letterman' },
  diva: { label: 'Hatsune Miku: Project DIVA (Wikipedia)', url: 'https://en.wikipedia.org/wiki/Project_DIVA' },
  ryo: { label: 'ryo (supercell) — Otapedia', url: 'https://otakumode.com/otapedia/vocaloid/hatsune_miku/ryo' },
  supercell: { label: 'supercell (band) — Wikipedia', url: 'https://www.wikipedia.com/wiki/Supercell_(band)' },
  wowaka: { label: 'wowaka (Wikipedia)', url: 'https://www.wikipedia.com/wiki/Wowaka' },
  livetune: { label: 'livetune (Wikipedia)', url: 'https://en.wikipedia.org/wiki/Livetune' },
  cosmo: { label: 'The Disappearance of Hatsune Miku (Otapedia)', url: 'https://otakumode.com/otapedia/vocaloid/hatsune_miku/the_end_of_hatsune_miku' },
  list: { label: 'List of Vocaloid products (Wikipedia)', url: 'https://www.wikipedia.com/wiki/List_of_Vocaloid_products' },
} satisfies Record<string, Source>;

export interface Character {
  id: string;
  name: string;
  jp: string;
  code: string;
  released: string;
  voice: string;
  maker: string;
  facts: string[];
  src: Source[];
}

export const CHARACTERS: Character[] = [
  {
    id: 'miku',
    name: 'Hatsune Miku',
    jp: '初音ミク',
    code: 'CV01',
    released: '31 August 2007',
    voice: 'Saki Fujita (藤田咲)',
    maker: 'Crypton Future Media',
    facts: [
      'First of Crypton’s Character Vocal Series; released for the VOCALOID2 engine developed by Yamaha.',
      'Official profile: age 16, height 158 cm, weight 42 kg, theme colour blue-green. Character art by KEI.',
      'The name combines 初 (first), 音 (sound) and 未来 (future) — “the first sound from the future”.',
      '“Miku’s Day” is 9 March, because 3 and 9 can be read “mi” and “ku”.',
      'Later versions: Append (2010), V3 (2013), V4X (2016), NT (2020) and V6 (2026).',
    ],
    src: [S.piapro, S.miku],
  },
  {
    id: 'rinlen',
    name: 'Kagamine Rin & Len',
    jp: '鏡音リン・レン',
    code: 'CV02',
    released: '27 December 2007',
    voice: 'Asami Shimoda (下田麻美)',
    maker: 'Crypton Future Media',
    facts: [
      'Second Character Vocal Series release, sold as one package with a female (Rin) and a male (Len) voice.',
      'Official profiles list Rin as 14 years old and Len as 14 years old; Act2 followed in July 2008 and Append in December 2010.',
    ],
    src: [S.piapro, S.rinlen, S.crypton],
  },
  {
    id: 'luka',
    name: 'Megurine Luka',
    jp: '巡音ルカ',
    code: 'CV03',
    released: '30 January 2009',
    voice: 'Yū Asakawa (浅川悠)',
    maker: 'Crypton Future Media',
    facts: ['Third Character Vocal Series release and the first Crypton voice to ship with both Japanese and English voicebanks.'],
    src: [S.luka, S.crypton],
  },
  {
    id: 'meiko',
    name: 'MEIKO',
    jp: 'MEIKO',
    code: '—',
    released: '5 November 2004',
    voice: 'Meiko Haigō (拝郷メイコ)',
    maker: 'Crypton Future Media',
    facts: ['Crypton’s first VOCALOID product, released years before Miku.'],
    src: [S.crypton, S.list],
  },
  {
    id: 'kaito',
    name: 'KAITO',
    jp: 'KAITO',
    code: '—',
    released: '17 February 2006',
    voice: 'Naoto Fūga (風雅なおと)',
    maker: 'Crypton Future Media',
    facts: ['Crypton’s first male VOCALOID. Initial sales were modest and recovered later.'],
    src: [S.crypton],
  },
  {
    id: 'gumi',
    name: 'Megpoid (GUMI)',
    jp: 'Megpoid',
    code: '—',
    released: 'June 2009',
    voice: 'Megumi Nakajima (中島愛)',
    maker: 'Internet Co., Ltd.',
    facts: ['A popular non-Crypton VOCALOID from Internet Co., Ltd., listed here for context — only Crypton characters are covered in depth.'],
    src: [S.list],
  },
];

export interface Producer {
  id: string;
  name: string;
  jp?: string;
  bio: string;
  works: Array<{ title: string; year: string }>;
  src: Source[];
}

export const PRODUCERS: Producer[] = [
  {
    id: 'ryo',
    name: 'ryo (supercell)',
    bio: 'Posted “Melt” to Nico Nico Douga in December 2007 using Miku’s voice; the song launched his career and the group supercell. In 2008 he followed it with several more Miku songs. Often cited as influential in the early VOCALOID boom.',
    works: [
      { title: 'Melt', year: '2007' },
      { title: 'World Is Mine', year: '2008' },
      { title: 'Black★Rock Shooter', year: '2008' },
      { title: 'supercell (debut album)', year: '2009' },
    ],
    src: [S.ryo, S.supercell],
  },
  {
    id: 'cosmo',
    name: 'cosMo@Bousou-P',
    bio: 'Composer known for the “Disappearance” series; “The Disappearance of Hatsune Miku” was released on 8 April 2008 and became his breakout work. A full-length album followed from EXIT TUNES on 4 August 2010.',
    works: [
      { title: 'The Disappearance of Hatsune Miku', year: '2008' },
      { title: 'The Disappearance of Hatsune Miku (album)', year: '2010' },
    ],
    src: [S.cosmo],
  },
  {
    id: 'livetune',
    name: 'livetune (kz)',
    bio: 'Producer project led by kz, formed with Kajuki-P. Best known for “Tell Your World”, first heard in 2011 as audio for a Google Chrome commercial featuring Miku, with the full song and EP released in 2012.',
    works: [
      { title: 'Packaged', year: '2008' },
      { title: 'Re:MIKUS (remix album)', year: '2009' },
      { title: 'Tell Your World', year: '2011–2012' },
    ],
    src: [S.livetune],
  },
  {
    id: 'wowaka',
    name: 'wowaka',
    jp: 'ヲワカ',
    bio: 'Japanese musician (4 November 1987 – 5 April 2019) who made VOCALOID music as Genjitsutōhi-P and later fronted the band Hitorie. His songs remain staples of rhythm games and concerts.',
    works: [
      { title: 'World 0123456789', year: '2010' },
      { title: 'Unhappy Refrain', year: '2011' },
    ],
    src: [S.wowaka],
  },
];

export interface Album {
  id: string;
  title: string;
  artist: string;
  year: string;
  note: string;
  src: Source[];
}

export const ALBUMS: Album[] = [
  { id: 'supercell', title: 'supercell', artist: 'supercell', year: '2009', note: 'Debut album, rooted in ryo’s Miku-era songs.', src: [S.supercell] },
  { id: 'remikus', title: 'Re:MIKUS', artist: 'livetune', year: '2009', note: 'Remix album released in March 2009, mainly produced by kz under the name RE:NDZ.', src: [S.livetune] },
  { id: 'cosmo', title: 'The Disappearance of Hatsune Miku', artist: 'cosMo@Bousou-P', year: '2010', note: 'Released by EXIT TUNES on 4 August 2010; collects the “Disappearance” series.', src: [S.cosmo] },
  { id: 'giving', title: "Miku no Hi Kanshasai 39's Giving Day", artist: 'Hatsune Miku', year: '2010', note: 'Live recording of the first solo concert, released on Blu-ray, DVD, CD and UMD on 1 September 2010.', src: [S.giving] },
];

export interface Event {
  year: string;
  title: string;
  text: string;
  src: Source[];
}

export const TIMELINE: Event[] = [
  { year: '2004', title: 'MEIKO released', text: 'Crypton releases MEIKO on 5 November 2004.', src: [S.crypton] },
  { year: '2006', title: 'KAITO released', text: 'Crypton releases KAITO on 17 February 2006.', src: [S.crypton] },
  { year: '2007', title: 'Hatsune Miku released', text: 'Crypton launches “VOCALOID2 Hatsune Miku” on 31 August 2007. In December ryo uploads “Melt”.', src: [S.crypton, S.miku, S.ryo] },
  { year: '2007', title: 'Kagamine Rin & Len', text: 'The second Character Vocal Series package arrives on 27 December 2007.', src: [S.crypton, S.rinlen] },
  { year: '2008', title: 'Songs that defined an era', text: '“The Disappearance of Hatsune Miku” (April) and “World Is Mine” (May) are published on Nico Nico Douga.', src: [S.cosmo, S.supercell] },
  { year: '2009', title: 'Megurine Luka & Project DIVA', text: 'Luka is released on 30 January. Sega’s Project DIVA arrives on PSP on 2 July 2009.', src: [S.luka, S.diva] },
  { year: '2010', title: "39's Giving Day", text: 'Miku’s first solo concert, held at Zepp Tokyo on 9 March 2010 (Miku’s Day). Miku Append follows on 30 April.', src: [S.giving, S.list] },
  { year: '2011', title: 'Mikunopolis', text: 'Miku’s first US concert at the Nokia Theatre in Los Angeles on 2 July 2011.', src: [S.mikunopolis] },
  { year: '2013', title: 'Magical Mirai begins', text: 'The annual Magical Mirai event starts in Japan, and Miku V3 arrives.', src: [S.miku] },
  { year: '2014', title: 'Miku Expo & Letterman', text: 'Miku Expo reaches Los Angeles and New York; on 8 October Miku makes her US network TV debut on the Late Show with David Letterman.', src: [S.letterman] },
  { year: '2016', title: 'V4X', text: 'Hatsune Miku V4X is released on 31 August 2016.', src: [S.miku, S.piapro] },
  { year: '2019', title: 'Moving to Piapro Studio', text: 'On 31 August 2019 Crypton announces it will stop releasing new products on the VOCALOID engine in favour of its own Piapro Studio.', src: [S.crypton] },
  { year: '2020', title: 'Miku NT', text: 'Hatsune Miku NT (New Type) is released for Piapro Studio NT.', src: [S.miku, S.piapro] },
  { year: '2026', title: 'Miku V6', text: 'Wikipedia lists Hatsune Miku V6 with a stable release on 14 April 2026.', src: [S.miku] },
];

export const ARCHIVE_NOTE =
  'Entries cite the sources above and were last checked on 2026-11-30. “Hatsune Miku” and the Piapro Characters are properties of Crypton Future Media; MIKU OS is an unofficial fan project and bundles none of their artwork. Always consult the Piapro Character License before sharing derivative work.';
