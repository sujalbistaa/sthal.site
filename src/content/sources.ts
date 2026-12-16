/**
 * Every number on the site traces to an entry here.
 * Retrieved 16 December 2026 unless noted.
 */
export interface Source {
  title: string;
  publisher: string;
  date: string;
  url: string;
}

export const sources = {
  'kp-curtailment-2026': {
    title: 'NEA directs hydropower projects to cut output amid monsoon surplus and transmission constraints',
    publisher: 'The Kathmandu Post',
    date: '1 July 2026',
    url: 'https://kathmandupost.com/national/2026/07/01/nea-directs-hydropower-projects-to-cut-output-amid-monsoon-surplus-and-transmission-constraints',
  },
  'nea-annual-2026': {
    title: 'A Year in Review, Fiscal Year 2025/2026',
    publisher: 'Nepal Electricity Authority',
    date: 'August 2026',
    url: 'https://nea.org.np/uploads/shares/td_tender/A%20Year%20In%20Review%20Annual%20Report%202025_2026_compressed.pdf',
  },
  'spotlight-open-access-2026': {
    title: 'ERC furthers initiatives towards implementing open access electricity',
    publisher: 'New Spotlight',
    date: '15 September 2026',
    url: 'https://www.spotlightnepal.com/2026/09/15/erc-furthers-initiatives-towards-implementing-open-access-electricity/',
  },
  'nepali-times-open-access-2026': {
    title: 'NEA monopoly ends',
    publisher: 'Nepali Times',
    date: '22 January 2026',
    url: 'https://nepalitimes.com/nea-monopoly-ends',
  },
  'onlinekhabar-flood-2026': {
    title: 'Rasuwa flood damages hydropower plants and 220 kV substation, power supply disrupted',
    publisher: 'Onlinekhabar',
    date: '26 August 2026',
    url: 'https://english.onlinekhabar.com/rasuwa-flood-damages-hydropower-plants-and-220-kv-substation-power-supply-disrupted.html',
  },
  'usgs-gorkha-2015': {
    title: 'M 7.8, 67 km NNE of Bharatpur, Nepal',
    publisher: 'U.S. Geological Survey',
    date: '25 April 2015',
    url: 'https://earthquake.usgs.gov/earthquakes/eventpage/us20002926',
  },
  sentinel: {
    title: 'Sentinel-2 true colour image of the Trishuli valley, 21 October 2025. Contains modified Copernicus Sentinel data 2025',
    publisher: 'Copernicus Sentinel-2',
    date: '21 October 2025',
    url: 'https://registry.opendata.aws/sentinel-2-l2a-cogs/',
  },
  'sentinel-marsyangdi': {
    title: 'Sentinel-2 true colour image of the Marsyangdi valley, 26 October 2025. Contains modified Copernicus Sentinel data 2025',
    publisher: 'Copernicus Sentinel-2',
    date: '26 October 2025',
    url: 'https://registry.opendata.aws/sentinel-2-l2a-cogs/',
  },
  'onlinekhabar-thulagi-2026': {
    title: 'Thulagi glacial lake in Manang expands fourfold in seven years, raising flood risks. Ranking from a study by ICIMOD and UNDP',
    publisher: 'Onlinekhabar',
    date: '29 November 2026',
    url: 'https://english.onlinekhabar.com/thulagi-glacial-lake-manang-glof-risk.html',
  },
  'sharesansar-marsyangdi-2026': {
    title: '70-MW Madhya Marsyangdi, 50-MW Upper Marsyangdi ‘A’ resume power generation',
    publisher: 'ShareSansar',
    date: '29 September 2026',
    url: 'https://www.sharesansar.com/newsdetail/70-mw-madhya-marsyangdi-50-mw-upper-marsyangdi-a-resume-power-generation-2026-09-29',
  },
  dem: {
    title: 'Copernicus DEM GLO-30. © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018, provided under Copernicus by the European Union and ESA. All rights reserved',
    publisher: 'Copernicus DEM, 30 m',
    date: '2021 release',
    url: 'https://registry.opendata.aws/copernicus-dem/',
  },
  osm: {
    title: 'OpenStreetMap, power and waterway features',
    publisher: 'OpenStreetMap contributors (ODbL)',
    date: 'December 2026',
    url: 'https://www.openstreetmap.org/copyright',
  },
  wikidata: {
    title: 'Wikidata, hydroelectric power stations in Nepal',
    publisher: 'Wikidata (CC0)',
    date: 'December 2026',
    url: 'https://www.wikidata.org/',
  },
  wri: {
    title: 'Global Power Plant Database',
    publisher: 'World Resources Institute (CC BY 4.0)',
    date: 'June 2021',
    url: 'https://datasets.wri.org/dataset/globalpowerplantdatabase',
  },
  outline: {
    title: 'Nepal outline and provinces, 2020 official extent',
    publisher: 'nepal-geojson, Acesmndr',
    date: 'December 2026',
    url: 'https://github.com/Acesmndr/nepal-geojson',
  },
} as const satisfies Record<string, Source>;

export type SourceId = keyof typeof sources;

export interface Figure {
  value: number;
  unit: string;
  source: SourceId;
  note: string;
}

export const figures = {
  unabsorbed: {
    value: 900,
    unit: 'MW',
    source: 'kp-curtailment-2026',
    note: 'Nearly 900 MW may not be absorbed at certain times in high-flow monsoon periods, as reported from the president of the Independent Power Producers’ Association, Nepal.',
  },
  contingencyPlants: {
    value: 30,
    unit: 'plants',
    source: 'kp-curtailment-2026',
    note: 'More than 30 projects classed as in contingency, per the producers’ association.',
  },
  installed: {
    value: 4120,
    unit: 'MW',
    source: 'nea-annual-2026',
    note: 'Total installed capacity in Nepal, fiscal year 2025/26 (p. 1).',
  },
  openAccessMinimum: {
    value: 1,
    unit: 'MW',
    source: 'nepali-times-open-access-2026',
    note: 'Plants above 1 MW may sell to Nepali businesses under the Open Access Directive.',
  },
} as const satisfies Record<string, Figure>;

/**
 * Energy balance, fiscal year 2082/83 (mid-July 2025 to mid-July 2026).
 * NEA annual report 2025/26, p. 166, in GWh per Nepali month.
 * Average MW = GWh × 1,000 ÷ hours in that month.
 */
interface MonthRow {
  name: string;
  /** Everyday spelling, as listed on ne.wikipedia.org/wiki/विक्रम_सम्वत् */
  nepali: string;
  short: string;
  range: string;
  days: number;
  ipp: number;
  subsidiary: number;
  runOfRiver: number;
  storage: number;
  solar: number;
  imported: number;
  exported: number;
}

const rows: MonthRow[] = [
  { name: 'Shrawan', nepali: 'साउन', short: 'Shr', range: 'mid-Jul to mid-Aug 2025', days: 31, ipp: 1295, subsidiary: 417, runOfRiver: 234, storage: 14, solar: 3, imported: 3, exported: 534 },
  { name: 'Bhadra', nepali: 'भदौ', short: 'Bha', range: 'mid-Aug to mid-Sep 2025', days: 31, ipp: 1323, subsidiary: 401, runOfRiver: 260, storage: 4, solar: 3, imported: 1, exported: 587 },
  { name: 'Ashwin', nepali: 'असोज', short: 'Asw', range: 'mid-Sep to mid-Oct 2025', days: 31, ipp: 1254, subsidiary: 463, runOfRiver: 245, storage: 1, solar: 3, imported: 1, exported: 708 },
  { name: 'Kartik', nepali: 'कात्तिक', short: 'Kar', range: 'mid-Oct to mid-Nov 2025', days: 30, ipp: 1065, subsidiary: 393, runOfRiver: 255, storage: 1, solar: 2, imported: 0, exported: 660 },
  { name: 'Mangsir', nepali: 'मंसिर', short: 'Man', range: 'mid-Nov to mid-Dec 2025', days: 29, ipp: 877, subsidiary: 279, runOfRiver: 243, storage: 1, solar: 2, imported: 1, exported: 341 },
  { name: 'Poush', nepali: 'पुस', short: 'Pou', range: 'mid-Dec 2025 to mid-Jan 2026', days: 30, ipp: 688, subsidiary: 230, runOfRiver: 203, storage: 2, solar: 2, imported: 124, exported: 40 },
  { name: 'Magh', nepali: 'माघ', short: 'Mag', range: 'mid-Jan to mid-Feb 2026', days: 29, ipp: 527, subsidiary: 174, runOfRiver: 160, storage: 1, solar: 2, imported: 252, exported: 1 },
  { name: 'Falgun', nepali: 'फागुन', short: 'Fal', range: 'mid-Feb to mid-Mar 2026', days: 30, ipp: 501, subsidiary: 160, runOfRiver: 134, storage: 3, solar: 3, imported: 273, exported: 13 },
  { name: 'Chaitra', nepali: 'चैत', short: 'Cha', range: 'mid-Mar to mid-Apr 2026', days: 30, ipp: 571, subsidiary: 173, runOfRiver: 165, storage: 5, solar: 3, imported: 264, exported: 21 },
  { name: 'Baishakh', nepali: 'बैशाख', short: 'Bai', range: 'mid-Apr to mid-May 2026', days: 31, ipp: 770, subsidiary: 260, runOfRiver: 217, storage: 31, solar: 3, imported: 128, exported: 140 },
  { name: 'Jestha', nepali: 'जेठ', short: 'Jes', range: 'mid-May to mid-Jun 2026', days: 31, ipp: 960, subsidiary: 452, runOfRiver: 254, storage: 19, solar: 3, imported: 81, exported: 312 },
  { name: 'Ashadh', nepali: 'असार', short: 'Ash', range: 'mid-Jun to mid-Jul 2026', days: 32, ipp: 1339, subsidiary: 519, runOfRiver: 291, storage: 9, solar: 3, imported: 27, exported: 582 },
];

/** Hours in each Nepali month of that year. */
export const hours = rows.map((r) => 24 * r.days);

const averageMw = (gwh: number, days: number) => Math.round((gwh * 1000) / (24 * days));

export const monthly = rows.map((r) => ({
  name: r.name,
  nepali: r.nepali,
  short: r.short,
  range: r.range,
  generated: averageMw(r.ipp + r.subsidiary + r.runOfRiver + r.storage + r.solar, r.days),
  imported: averageMw(r.imported, r.days),
  exported: averageMw(r.exported, r.days),
}));
export type Month = (typeof monthly)[number];

/** 4120 → "4,120" */
export const num = (n: number) => n.toLocaleString('en-US');
