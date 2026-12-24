// Stable identifiers shared by the UI, Worker, and legacy API. Never infer a
// scientific category from legacy post text: uncategorized means unknown.
export const COMMUNITY_CATEGORIES = [
  ['ilmu-falak','Ilmu Falak','Falaq science'],
  ['hisab-rukyat','Hisab dan Rukyat','Calculation and observation'],
  ['astronomi-islam','Astronomi Islam','Islamic astronomy'],
  ['astrofisika','Astrofisika dan Tata Surya','Astrophysics and solar system'],
  ['kalender-hijriah','Kalender Hijriah','Hijri calendar'],
  ['arah-kiblat','Arah Kiblat','Qibla direction'],
  ['waktu-salat','Waktu Salat','Prayer times'],
  ['observasi-langit','Observasi Langit','Sky observation'],
  ['sejarah-kitab','Sejarah dan Kitab Falak','History and Falaq literature'],
  ['pendidikan','Pendidikan dan Penelitian','Education and research'],
];
export const validCommunityCategory = value => COMMUNITY_CATEGORIES.some(([id]) => id === value);
