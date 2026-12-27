import { PixelBuf } from './pixel-buf';

export function drawLobbyStation(id: 'forge' | 'skills' | 'codex' | 'portal', striking = false): PixelBuf {
  const b = new PixelBuf(96, 108);
  const ink = '#101422';
  b.ellipse(48, 100, 37, 4, '#101422');

  if (id === 'portal') {
    b.ellipse(48, 47, 35, 36, '#28354b');
    b.rect(13, 47, 71, 48, '#28354b');
    b.ellipse(48, 49, 26, 29, '#224961');
    b.rect(22, 49, 53, 43, '#224961');
    b.ellipse(48, 53, 20, 26, '#438199');
    b.rect(28, 53, 41, 37, '#438199');
    b.ellipse(49, 59, 14, 26, '#75bdc5');
    b.rect(41, 62, 16, 29, '#75bdc5');
    for (let k = 0; k < 9; k++) {
      const a = Math.PI + k * Math.PI / 8;
      const x = 48 + Math.cos(a) * 31;
      const y = 47 + Math.sin(a) * 31;
      b.line(x, y, x - Math.cos(a) * 7, y - Math.sin(a) * 7, '#a59271', 2);
    }
    for (const x of [15, 76]) {
      b.gradRect(x, 48, 6, 42, '#323950', '#77736b', '#414c57');
      b.rect(x - 2, 68, 11, 3, '#aa967b');
    }
    b.rect(8, 91, 80, 8, '#303a4c');
    b.rect(12, 92, 72, 2, '#8b8681');
    b.line(49, 40, 44, 74, '#c7eee0', 2);
    b.line(57, 50, 53, 81, '#a3ded8');
  } else if (id === 'codex') {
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
