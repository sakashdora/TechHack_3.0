import konark from '../assets/konark.webp';
import lingaraj from '../assets/lingaraj.webp';
import whitetemple from '../assets/whitetemple.webp';
import shrine from '../assets/shrine.webp';
import team from '../assets/team.webp';
import peacock from '../assets/peacock.webp';
import river from '../assets/river.webp';
import raghurajpurPhoto from '../assets/genbridge-raghurajpur-photo.webp';
import konarkWheelPhoto from '../assets/finale-wheel-real.jpg';

/**
 * Real photographs of Odisha's heritage from Wikimedia Commons (served with CORS, so WebGL can use them).
 * Every photo names a bundled painted fallback that is shown if Commons cannot be reached (e.g. offline demo).
 * Licences require attribution (author and licence are recorded per photo below).
 */
export interface OdishaPhoto {
  file: string;
  path: string;
  alt: string;
  author: string;
  license: string;
  fallback: string;
  group: 'temples' | 'living' | 'festivals';
}

export const ODISHA_PHOTOS: OdishaPhoto[] = [
  { file: 'Stone wheel engraved in the 13th century built Konark Sun Temple in Orissa, India.jpg', path: 'b/b3/Stone_wheel_engraved_in_the_13th_century_built_Konark_Sun_Temple_in_Orissa%2C_India.jpg', alt: 'A carved stone chariot wheel of the Konark Sun Temple', author: 'Subhrajyoti07', license: 'CC BY-SA 4.0', fallback: konark, group: 'temples' },
  { file: 'KONARK SUN Temple.jpg', path: '4/49/KONARK_SUN_Temple.jpg', alt: 'The Konark Sun Temple and its lawns', author: 'Arpan Mahajan', license: 'CC BY-SA 4.0', fallback: konark, group: 'temples' },
  { file: 'Lingaraj Temple, Bhubaneswar (4) - Oct 2010.jpg', path: 'e/ea/Lingaraj_Temple%2C_Bhubaneswar_%284%29_-_Oct_2010.jpg', alt: 'The spire of the Lingaraj Temple, Bhubaneswar', author: 'Steve Browne & John Verkleir', license: 'CC BY 2.0', fallback: lingaraj, group: 'temples' },
  { file: 'Mukteswar Temple in Bhubaneswar Old Town.jpg', path: '0/0f/Mukteswar_Temple_in_Bhubaneswar_Old_Town.jpg', alt: "Mukteswar Temple in Bhubaneswar's old town", author: 'Sangram Keshari Senapati', license: 'CC BY-SA 4.0', fallback: whitetemple, group: 'temples' },
  { file: 'Jagannath Temple, Puri 04.jpg', path: '7/7b/Jagannath_Temple%2C_Puri_04.jpg', alt: 'The Jagannath Temple complex, Puri', author: 'Bernard Gagnon', license: 'CC BY-SA 3.0', fallback: whitetemple, group: 'temples' },
  { file: 'Udayagiri Caves - Rani Gumpha 01.jpg', path: '0/09/Udayagiri_Caves_-_Rani_Gumpha_01.jpg', alt: 'Rani Gumpha at the Udayagiri caves', author: 'Bernard Gagnon', license: 'CC BY-SA 3.0', fallback: shrine, group: 'temples' },
  { file: 'Shanti Stupa, Dhauli 01.jpg', path: '1/1f/Shanti_Stupa%2C_Dhauli_01.jpg', alt: 'The Shanti Stupa at Dhauli', author: 'Bernard Gagnon', license: 'CC BY-SA 3.0', fallback: whitetemple, group: 'temples' },
  { file: 'Odissi Performance DS.jpg', path: 'e/e7/Odissi_Performance_DS.jpg', alt: 'An Odissi dancer mid-performance', author: 'Augustus Binu', license: 'CC BY-SA 3.0', fallback: team, group: 'living' },
  { file: 'Gotipua performance.jpg', path: 'e/ee/Gotipua_performance.jpg', alt: 'A Gotipua dancer holding an oil lamp', author: 'Tapas Kumar Halder', license: 'CC BY-SA 4.0', fallback: team, group: 'living' },
  { file: 'Mayurbhanj Chhau.jpg', path: 'd/d3/Mayurbhanj_Chhau.jpg', alt: 'A Mayurbhanj Chhau dance performance', author: 'Ramesh Lalwani', license: 'CC BY 2.0', fallback: team, group: 'living' },
  { file: 'Dancing Figures.JPG', path: 'f/f0/Dancing_Figures.JPG', alt: 'Dancer and musician reliefs carved at Konark', author: 'Kinkiniroy2012', license: 'CC BY-SA 3.0', fallback: konark, group: 'living' },
  { file: 'Raghurajpur Artist.JPG', path: '9/9e/Raghurajpur_Artist.JPG', alt: 'A Raghurajpur artist painting a Pattachitra', author: 'Sumit Surai', license: 'CC BY-SA 4.0', fallback: peacock, group: 'living' },
  { file: 'Patta Chitra 02.jpg', path: '6/6e/Patta_Chitra_02.jpg', alt: 'A Pattachitra painting of Ganesha and Shiva', author: 'Shakti', license: 'CC BY-SA 3.0', fallback: peacock, group: 'living' },
  { file: 'SandSculptureBySudarsanPattnaik.jpg', path: 'f/f4/SandSculptureBySudarsanPattnaik.jpg', alt: 'A sand sculpture by Sudarsan Pattnaik on Puri beach', author: 'Government of Odisha', license: 'CC BY 4.0', fallback: river, group: 'festivals' },
  { file: 'Rath Yatra Puri 07-11027.jpg', path: '2/20/Rath_Yatra_Puri_07-11027.jpg', alt: "Chariots of the Rath Yatra on Puri's Grand Road", author: 'G.-U. Tolkiehn', license: 'CC BY 2.5', fallback: river, group: 'festivals' },
  { file: "Annual chariot festival 'Jagannath Yatra', Puri Odisha.jpg", path: '6/68/Annual_chariot_festival_%27Jagannath_Yatra%27%2C_Puri_Odisha.jpg', alt: 'Crowds at the Jagannath Rath Yatra, Puri', author: 'Prashant Kharote', license: 'CC BY-SA 4.0', fallback: river, group: 'festivals' },
  { file: 'Jagannath rath yatra.jpg', path: '8/81/Jagannath_rath_yatra.jpg', alt: 'A drummer at the Jagannath Rath Yatra', author: 'Sanju7668', license: 'CC BY-SA 4.0', fallback: river, group: 'festivals' },
  { file: 'Lord Jagannath temple at night.jpg', path: 'f/f3/Lord_Jagannath_temple_at_night.jpg', alt: 'The Jagannath Temple lit up at night', author: 'Kalyanpuranand', license: 'CC BY-SA 4.0', fallback: whitetemple, group: 'festivals' },
];

/** Wikimedia only serves standard thumbnail widths (e.g. 330, 500, 960, 1280). */
export function commonsThumb(photo: OdishaPhoto, width: 330 | 500 | 960 | 1280 = 960): string {
  const name = photo.path.split('/').pop();
  return `https://upload.wikimedia.org/wikipedia/commons/thumb/${photo.path}/${width}px-${name}`;
}

export function commonsPage(photo: OdishaPhoto): string {
  return `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(photo.file.replace(/ /g, '_'))}`;
}

export const photosIn = (group: OdishaPhoto['group']) => ODISHA_PHOTOS.filter((p) => p.group === group);
export const photoByFile = (prefix: string) => ODISHA_PHOTOS.find((p) => p.file.startsWith(prefix))!;

export const GENBRIDGE_PHOTO = {
  src: raghurajpurPhoto,
  photo: photoByFile('Raghurajpur Artist'),
  caption: 'Pattachitra painting in Raghurajpur, Odisha',
  width: 1200,
  height: 900,
};

export const HERITAGE_PHOTO = {
  src: konarkWheelPhoto,
  photo: photoByFile('Stone wheel engraved'),
  caption: 'Carved chariot wheel at Konark Sun Temple, Odisha',
  width: 1280,
  height: 934,
};
