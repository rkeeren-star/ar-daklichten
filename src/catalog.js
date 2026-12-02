// Productcatalogus, gebaseerd op het assortiment van glas123.nl (december 2026).
// Maten in centimeters (gatmaat / dagmaat: breedte x diepte).
// Dit is voorlopige data voor het prototype: de echte prijzen en maten komen later
// uit een export of API van de webshop.

export const PROFILE_COLORS = {
  antraciet: { label: 'Antraciet (RAL 7016)', hex: 0x383e42 },
  zwart: { label: 'Zwart (RAL 9005)', hex: 0x0e0e10 },
  wit: { label: 'Wit (RAL 9010)', hex: 0xf1ece1 },
};

export const WOODS = {
  douglas: { label: 'Douglas', base: '#c98d5a', grain: '#9c6236' },
  grenen: { label: 'Grenen', base: '#e2c48f', grain: '#b8925a' },
  mahonie: { label: 'Mahonie', base: '#8a4a33', grain: '#5e2c1d' },
};

export const GLASS = {
  helder: { label: 'Helder' },
  zonwerend: { label: 'Zonwerend' },
  mat: { label: 'Mat / satijn' },
};

export const PRODUCTS = [
  {
    id: 'platdakraam',
    name: 'Platdakraam DeLuxe',
    tagline: 'Strak vlak glas met zwart geëmailleerde rand',
    url: 'https://www.glas123.nl/platdakraam-op-maat/',
    shape: 'flat',
    pitch: 0,
    custom: { minW: 25, maxW: 280, minD: 25, maxD: 150 },
    sizes: [[60, 60], [80, 80], [100, 100], [100, 150], [150, 150], [200, 120], [280, 150]],
    defaultSize: [100, 100],
    glass: ['helder', 'zonwerend'],
    profiles: null, // vaste zwarte rand
    woods: null,
  },
  {
    id: 'daklicht-douglas',
    name: 'Daklicht Douglas',
    tagline: 'Lessenaarsvorm, houten kozijn met aluminium profielen',
    url: 'https://www.glas123.nl/douglas-daklicht/',
    shape: 'lessenaar',
    pitch: 5,
    custom: null,
    sizes: [[76.2, 75], [76.2, 100], [76.2, 125], [76.2, 150], [125, 75], [125, 100], [175, 75], [175, 100], [225, 75], [225, 100]],
    defaultSize: [125, 100],
    glass: ['helder', 'zonwerend', 'mat'],
    profiles: ['antraciet', 'zwart', 'wit'],
    woods: ['douglas'],
  },
  {
    id: 'lessenaarsdak',
    name: 'Lessenaarsdak op maat',
    tagline: 'Lichtstraat met één hellend glasvlak',
    url: 'https://www.glas123.nl/lessenaarsdak-op-maat/',
    shape: 'lessenaar',
    pitch: 10,
    custom: { minW: 60, maxW: 600, minD: 60, maxD: 250 },
    sizes: [[100, 100], [200, 100], [300, 120], [400, 150]],
    defaultSize: [200, 100],
    glass: ['helder', 'zonwerend', 'mat'],
    profiles: ['antraciet', 'zwart', 'wit'],
    woods: ['douglas', 'grenen', 'mahonie'],
  },
  {
    id: 'zadeldak',
    name: 'Zadeldak op maat',
    tagline: 'Lichtstraat met nok in het midden',
    url: 'https://www.glas123.nl/zadeldak-op-maat/',
    shape: 'zadel',
    pitch: 10,
    custom: { minW: 80, maxW: 600, minD: 60, maxD: 250 },
    sizes: [[150, 100], [250, 100], [300, 150], [400, 150], [500, 200]],
    defaultSize: [300, 150],
    glass: ['helder', 'zonwerend', 'mat'],
    profiles: ['antraciet', 'zwart', 'wit'],
    woods: ['douglas', 'grenen', 'mahonie'],
  },
  {
    id: 'schilddak',
    name: 'Schilddak',
    tagline: 'Lichtstraat met vier hellende vlakken',
    url: 'https://www.glas123.nl/douglas-schilddak-ongeisoleerd/',
    shape: 'schild',
    pitch: 15,
    custom: { minW: 80, maxW: 500, minD: 80, maxD: 250 },
    sizes: [[100, 100], [150, 100], [200, 150], [300, 150], [400, 200]],
    defaultSize: [200, 150],
    glass: ['helder', 'zonwerend', 'mat'],
    profiles: ['antraciet', 'zwart', 'wit'],
    woods: ['douglas', 'grenen'],
  },
];
