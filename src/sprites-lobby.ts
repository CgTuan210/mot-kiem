import { PixelBuf } from './pixel-buf';

export function drawPortalRunes(): PixelBuf {
  const b = new PixelBuf(96, 116);
  // Left & right carved pillar rune strips (tintable per biome)
  for (const x of [20, 74]) {
    b.rect(x, 51, 2, 7, '#e6fcf5');
    b.px(x - 1, 54, '#e6fcf5');
    b.px(x + 2, 54, '#e6fcf5');
    b.rect(x, 63, 2, 9, '#e6fcf5');
    b.px(x + 2, 66, '#e6fcf5');
    b.px(x - 1, 69, '#e6fcf5');
    b.rect(x, 78, 2, 8, '#e6fcf5');
    b.px(x - 1, 82, '#e6fcf5');
    b.px(x + 2, 80, '#e6fcf5');
    b.rect(x, 91, 2, 5, '#e6fcf5');
  }
  // Lintel keystone seal
  b.rect(45, 31, 6, 6, '#ffffff');
  b.rect(46, 32, 4, 4, '#243c4a');
  b.rect(47, 33, 2, 2, '#e6fcf5');
  b.px(37, 34, '#e6fcf5');
  b.px(58, 34, '#e6fcf5');
  return b;
}

export function drawLobbyStation(id: 'forge' | 'skills' | 'codex' | 'portal', striking = false): PixelBuf {
  if (id === 'portal') {
    const b = new PixelBuf(96, 116);
    const ink = '#0b0e18';
    // Ground contact shadow
    b.ellipse(48, 111, 41, 4, '#080b14');

    // Stepped stone threshold base
    b.gradRect(7, 106, 82, 6, '#232938', '#3c4559', '#556178');
    b.rect(10, 106, 76, 1, '#8492a6');
    b.gradRect(12, 101, 72, 5, '#283042', '#465066', '#626f87');
    b.rect(14, 101, 68, 1, '#94a2b8');

    // Two carved stone pillars framing a completely transparent hollow center (x=28..67, y=42..101)
    for (const [x, litSide] of [[14, 14], [68, 68]] as const) {
      b.gradRect(x, 42, 14, 59, '#252c3b', '#3f495e', '#5a6780');
      // Inner bevel facing the doorway
      b.rect(x === 14 ? x + 12 : x, 42, 2, 59, '#1b202e');
      // Sun/moon highlight edge on top-left
      b.rect(litSide, 42, 2, 59, '#7a879e');
      // Carved stone plinth & capital bands
      b.gradRect(x - 2, 95, 18, 6, '#222836', '#4a5469', '#6e7b94');
      b.rect(x - 2, 95, 18, 1, '#9aa8bd');
      b.gradRect(x - 2, 41, 18, 6, '#242b3b', '#4d586e', '#76849e');
      b.rect(x - 2, 41, 18, 1, '#a9b6cc');
      // Decorative stone rings mid-pillar
      b.rect(x - 1, 72, 16, 2, '#222938');
      b.rect(x - 1, 74, 16, 1, '#7c89a1');
      // Subtle moss tufts at pillar base
      b.rect(x + 1, 98, 4, 3, '#335940');
      b.rect(x + 3, 97, 3, 2, '#4d8058');
      b.rect(x + 8, 99, 4, 2, '#2d4d38');
    }

    // Main horizontal stone lintel beam + carved brackets
    b.gradRect(10, 30, 76, 12, '#232938', '#424c63', '#606d87');
    b.rect(10, 39, 76, 3, '#171c29');
    b.rect(12, 30, 72, 2, '#8b99b0');
    // Keystone medallion center
    b.gradRect(42, 28, 12, 13, '#2b3242', '#525f78', '#7d8ca6');
    b.rect(43, 29, 10, 1, '#b8c4d9');

    // Lower upturned curved Eastern roof eaves
    b.gradRect(4, 24, 88, 7, '#1b2633', '#2d4152', '#3f5b6e');
    b.tri(4, 24, 16, 24, 1, 18, '#2d4152');
    b.tri(92, 24, 80, 24, 95, 18, '#2d4152');
    b.line(1, 18, 15, 24, '#7ba3ab', 1);
    b.line(95, 18, 81, 24, '#7ba3ab', 1);
    for (let tx = 8; tx < 88; tx += 6) {
      b.rect(tx, 29, 3, 2, '#131b26');
      b.rect(tx + 1, 25, 1, 4, '#5a7e8f');
    }

    // Upper stepped roof ridge & upturned corner finials
    b.gradRect(15, 16, 66, 8, '#1a2530', '#2b3f50', '#446375');
    b.tri(15, 16, 28, 16, 10, 10, '#365063');
    b.tri(81, 16, 68, 16, 86, 10, '#365063');
    b.line(10, 10, 27, 16, '#8fb8bd', 1);
    b.line(86, 10, 69, 16, '#8fb8bd', 1);
    // Ridge beam + central stone ornament
    b.rect(19, 13, 58, 3, '#3c4c5e');
    b.rect(19, 13, 58, 1, '#9ab5bf');
    b.tri(42, 13, 54, 13, 48, 5, '#596d82');
    b.rect(47, 7, 2, 5, '#a8c2cc');

    b.rimLight('#b8d6db', 0.2);
    b.outline(ink);
    return b;
  }

  const b = new PixelBuf(96, 108);
  const ink = '#101422';
  b.ellipse(48, 100, 37, 4, '#101422');

  if (id === 'codex') {
    b.tri(18, 94, 40, 41, 75, 94, ink);
    b.tri(35, 93, 42, 39, 70, 50, '#556177');
    b.tri(35, 93, 70, 50, 76, 93, '#343d56');
    b.tri(41, 88, 45, 48, 63, 53, '#68758b');
    b.rect(24, 91, 57, 6, '#3f5664');
    for (let y = 61; y < 85; y += 6) {
      b.line(49, y, 63, y - 3, '#a6c1cf');
      b.px(46, y, '#a6c1cf');
    }
    b.line(36, 84, 43, 52, '#95baac');
    b.line(32, 91, 37, 78, '#5e9380', 2);
  } else {
    const forge = id === 'forge';
    const cloth = forge ? '#875041' : '#387670';
    const light = forge ? '#d48155' : '#87c3a5';
    const dark = forge ? '#4c333e' : '#264552';
    b.tri(27, 96, 37, 52, 66, 95, ink);
    b.tri(32, 95, 48, 45, 66, 95, cloth);
    b.rect(37, 92, 25, 6, ink);
    b.rect(41, 94, 8, 4, '#514e56');
    b.rect(54, 94, 9, 4, '#514e56');
    b.gradRect(37, 54, 24, 21, dark, cloth, light);
    b.ellipse(48, 44, 13, 15, ink);
    b.ellipse(47, 45, 10, 12, '#ac7562');
    b.ellipse(44, 42, 7, 8, '#eeb68a');
    b.rect(41, 44, 3, 2, '#342832');
    b.rect(50, 44, 3, 2, '#342832');
    b.tri(37, 39, 47, forge ? 28 : 24, 60, 40, forge ? '#554455' : '#b5a87b');
    b.rect(34, 39, 26, 3, forge ? '#665566' : '#dac69d');
    b.rect(42, 50, 11, 2, forge ? '#5d4941' : '#d5d8c1');
    b.line(31, 74, 65, 73, '#d1aa73', 2);
    b.line(44, 79, 38, 90, light);
    b.line(54, 78, 57, 89, dark);
    if (forge) {
      b.tri(59, 78, 90, 77, 73, 87, '#8196a0');
      b.rect(61, 79, 22, 4, '#52606c');
      b.rect(65, 84, 13, 12, '#573a40');
      b.line(55, 57, 65, striking ? 68 : 59, light, 4);
      b.line(62, striking ? 69 : 61, 77, striking ? 74 : 44, '#b18663', 3);
      if (striking) {
        b.line(74, 76, 81, 73, '#c0c7c4', 6);
        b.px(84, 68, '#f9bf78');
        b.px(87, 72, '#dc7948');
      } else {
        b.line(73, 41, 81, 44, '#c0c7c4', 6);
      }
    } else {
      b.line(69, 41, 69, 96, '#775a54', 3);
      b.line(68, 46, 68, 91, '#baa17b');
      b.tri(66, 44, 69, 36, 74, 44, '#b3ddcb');
      b.line(59, 61, 68, 66, light, 4);
    }
  }

  b.rimLight('#d8e3d0', 0.24);
  return b;
}
