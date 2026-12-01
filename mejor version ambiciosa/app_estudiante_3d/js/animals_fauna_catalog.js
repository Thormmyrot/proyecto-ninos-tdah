/**
 * Neuroaventura: Catálogo Único de Fauna — Estación 2 (Selva de los Animales)
 * Fuente única de verdad taxonómica, educativa y multimedia para las cinco especies
 * de la Estación 2 (AnimalsGameModel, AnimalsGameCoordinator y JungleCanvasEngine).
 */

export const FAUNA_SPECIES_IDS = Object.freeze([
  'toucan',
  'monkey',
  'macaw',
  'frog',
  'jaguar'
]);

const RAW_FAUNA_CATALOG = {
  toucan: {
    id: 'toucan',
    name: 'Tucán',
    nombre: 'Tucán',
    shortName: 'Tucán',
    nombreCorto: 'Tucán',
    fullName: 'Tucán de Pico Castaño',
    scientific: 'Ramphastos ambiguus',
    scientificName: 'Ramphastos ambiguus',
    nombreCientifico: 'Ramphastos ambiguus',
    description: 'Ave frugívora del dosel tropical reconocible por su gran pico bicolor amarillo y castaño.',
    descripcionBreve: 'Ave frugívora del dosel tropical reconocible por su gran pico bicolor amarillo y castaño.',
    shortFact: 'Ave frugívora del dosel tropical reconocible por su gran pico bicolor amarillo y castaño.',
    educationalFact: 'Su gran pico es ligero como una esponja ósea y le ayuda a regular su temperatura en la selva.',
    datoEducativo: 'Su gran pico es ligero como una esponja ósea y le ayuda a regular su temperatura en la selva.',
    fact: 'Su gran pico es ligero como una esponja ósea y le ayuda a regular su temperatura en la selva.',
    conservationNote: 'Dispersor clave de semillas del bosque tropical; su pico termorregula el calor ecuatorial.',
    habitat: 'Copa del Gran Ceibo',
    soundDesc: 'Canto rítmico de notas profundas en la copa de los árboles',
    frequencyBand: 'Mid-High (750–1350 Hz)',
    onoma: '¡Croac-trr, croac-trr!',
    color: '#10b981',
    accentColor: '#fde047',
    emoji: '🦜',
    imagePath: 'assets/fauna/toucan.png',
    photo: 'assets/fauna/toucan.png',
    rutaImagen: 'assets/fauna/toucan.png',
    audioPath: 'assets/audio/fauna_toucan.mp3',
    audioMp3Path: 'assets/audio/fauna_toucan.mp3',
    audioAltPath: 'assets/audio/fauna_toucan.ogg',
    audio: 'assets/audio/fauna_toucan.mp3',
    rutaAudio: 'assets/audio/fauna_toucan.mp3',
    imageAuthor: 'chuck624 (Wikimedia Commons)',
    autorImagen: 'chuck624 (Wikimedia Commons)',
    imageLicense: 'CC BY-SA 2.0',
    licenciaImagen: 'CC BY-SA 2.0',
    imageSourceUrl: 'https://commons.wikimedia.org/wiki/File:Ramphastos_ambiguus_-Costa_Rica-8a_(1).jpg',
    urlImagen: 'https://commons.wikimedia.org/wiki/File:Ramphastos_ambiguus_-Costa_Rica-8a_(1).jpg',
    audioAuthor: 'Xeno-canto Foundation / Colección Bioacústica Neotropical (Ramphastos ambiguus)',
    autorAudio: 'Xeno-canto Foundation / Colección Bioacústica Neotropical (Ramphastos ambiguus)',
    audioLicense: 'CC BY-NC-SA 4.0',
    licenciaAudio: 'CC BY-NC-SA 4.0',
    audioSourceUrl: 'https://xeno-canto.org/species/Ramphastos-ambiguus',
    urlAudio: 'https://xeno-canto.org/species/Ramphastos-ambiguus'
  },
  monkey: {
    id: 'monkey',
    name: 'Mono Aullador',
    nombre: 'Mono Aullador',
    shortName: 'Mono Aullador',
    nombreCorto: 'Mono Aullador',
    fullName: 'Mono Aullador de Manto',
    scientific: 'Alouatta palliata',
    scientificName: 'Alouatta palliata',
    nombreCientifico: 'Alouatta palliata',
    description: 'Primate arbóreo de pelaje oscuro y manto dorado que vive en grupos familiares en las copas altas.',
    descripcionBreve: 'Primate arbóreo de pelaje oscuro y manto dorado que vive en grupos familiares en las copas altas.',
    shortFact: 'Primate arbóreo de pelaje oscuro y manto dorado que vive en grupos familiares en las copas altas.',
    educationalFact: 'Su hueso hioides ampliado funciona como caja de resonancia y su llamado viaja varios kilómetros.',
    datoEducativo: 'Su hueso hioides ampliado funciona como caja de resonancia y su llamado viaja varios kilómetros.',
    fact: 'Su hueso hioides ampliado funciona como caja de resonancia y su llamado viaja varios kilómetros.',
    conservationNote: 'Guardián acústico del bosque; su canto marca los corredores biológicos al amanecer.',
    habitat: 'Dosel de Lianas y Higuerones',
    soundDesc: 'Vocalización gutural grave que resuena por el dosel del bosque',
    frequencyBand: 'Low-Mid (380–760 Hz)',
    onoma: '¡Uuu-juu, auh-auh!',
    color: '#f59e0b',
    accentColor: '#fef3c7',
    emoji: '🐒',
    imagePath: 'assets/fauna/monkey.png',
    photo: 'assets/fauna/monkey.png',
    rutaImagen: 'assets/fauna/monkey.png',
    audioPath: 'assets/audio/fauna_howler.mp3',
    audioMp3Path: 'assets/audio/fauna_howler.mp3',
    audioAltPath: 'assets/audio/fauna_howler.ogg',
    audio: 'assets/audio/fauna_howler.mp3',
    rutaAudio: 'assets/audio/fauna_howler.mp3',
    imageAuthor: 'Steven G. Johnson (Wikimedia Commons)',
    autorImagen: 'Steven G. Johnson (Wikimedia Commons)',
    imageLicense: 'CC BY-SA 3.0',
    licenciaImagen: 'CC BY-SA 3.0',
    imageSourceUrl: 'https://commons.wikimedia.org/wiki/File:Walking_Alouatta_palliata,_Costa_Rica.JPG',
    urlImagen: 'https://commons.wikimedia.org/wiki/File:Walking_Alouatta_palliata,_Costa_Rica.JPG',
    audioAuthor: 'Wikimedia Commons / Archivo Bioacústico de Primates (Alouatta palliata)',
    autorAudio: 'Wikimedia Commons / Archivo Bioacústico de Primates (Alouatta palliata)',
    audioLicense: 'CC BY-SA 3.0',
    licenciaAudio: 'CC BY-SA 3.0',
    audioSourceUrl: 'https://commons.wikimedia.org/wiki/Category:Alouatta_palliata',
    urlAudio: 'https://commons.wikimedia.org/wiki/Category:Alouatta_palliata'
  },
  macaw: {
    id: 'macaw',
    name: 'Guacamayo Rojo',
    nombre: 'Guacamayo Rojo',
    shortName: 'Guacamayo',
    nombreCorto: 'Guacamayo',
    fullName: 'Guacamayo Rojo Escarlata',
    scientific: 'Ara macao',
    scientificName: 'Ara macao',
    nombreCientifico: 'Ara macao',
    description: 'Gran ave psitácida de plumaje rojo escarlata con plumas amarillas y azules en las alas.',
    descripcionBreve: 'Gran ave psitácida de plumaje rojo escarlata con plumas amarillas y azules en las alas.',
    shortFact: 'Gran ave psitácida de plumaje rojo escarlata con plumas amarillas y azules en las alas.',
    educationalFact: 'Vuela en parejas fieles toda la vida y utiliza su fuerte pico curvo para abrir semillas duras.',
    datoEducativo: 'Vuela en parejas fieles toda la vida y utiliza su fuerte pico curvo para abrir semillas duras.',
    fact: 'Vuela en parejas fieles toda la vida y utiliza su fuerte pico curvo para abrir semillas duras.',
    conservationNote: 'Vuela en parejas fieles toda su vida y anida en los árboles más antiguos de la reserva.',
    habitat: 'Mirador del Dosel Alto',
    soundDesc: 'Graznido potente y brillante al comunicarse con su bandada',
    frequencyBand: 'High (650–1600 Hz)',
    onoma: '¡Kree-aah, kree-aah!',
    color: '#ef4444',
    accentColor: '#38bdf8',
    emoji: '🦜',
    imagePath: 'assets/fauna/macaw.png',
    photo: 'assets/fauna/macaw.png',
    rutaImagen: 'assets/fauna/macaw.png',
    audioPath: 'assets/audio/fauna_macaw.mp3',
    audioMp3Path: 'assets/audio/fauna_macaw.mp3',
    audioAltPath: 'assets/audio/fauna_macaw.wav',
    audio: 'assets/audio/fauna_macaw.mp3',
    rutaAudio: 'assets/audio/fauna_macaw.mp3',
    imageAuthor: 'Bramans (Wikimedia Commons)',
    autorImagen: 'Bramans (Wikimedia Commons)',
    imageLicense: 'CC BY-SA 4.0',
    licenciaImagen: 'CC BY-SA 4.0',
    imageSourceUrl: 'https://commons.wikimedia.org/wiki/File:Scarlet_macaw_(Ara_scarlatta,_Ara_macao).jpg',
    urlImagen: 'https://commons.wikimedia.org/wiki/File:Scarlet_macaw_(Ara_scarlatta,_Ara_macao).jpg',
    audioAuthor: 'Xeno-canto Foundation / Colección Bioacústica Neotropical (Ara macao)',
    autorAudio: 'Xeno-canto Foundation / Colección Bioacústica Neotropical (Ara macao)',
    audioLicense: 'CC BY-NC-SA 4.0',
    licenciaAudio: 'CC BY-NC-SA 4.0',
    audioSourceUrl: 'https://xeno-canto.org/species/Ara-macao',
    urlAudio: 'https://xeno-canto.org/species/Ara-macao'
  },
  frog: {
    id: 'frog',
    name: 'Rana de Ojos Rojos',
    nombre: 'Rana de Ojos Rojos',
    shortName: 'Rana',
    nombreCorto: 'Rana',
    fullName: 'Rana Arborícola de Ojos Rojos',
    scientific: 'Agalychnis callidryas',
    scientificName: 'Agalychnis callidryas',
    nombreCientifico: 'Agalychnis callidryas',
    description: 'Anfibio arborícola nocturno de piel verde brillante, costados azules y grandes ojos rojos.',
    descripcionBreve: 'Anfibio arborícola nocturno de piel verde brillante, costados azules y grandes ojos rojos.',
    shortFact: 'Anfibio arborícola nocturno de piel verde brillante, costados azules y grandes ojos rojos.',
    educationalFact: 'Descansa adherida bajo las hojas durante el día y sus almohadillas naranjas actúan como ventosas.',
    datoEducativo: 'Descansa adherida bajo las hojas durante el día y sus almohadillas naranjas actúan como ventosas.',
    fact: 'Descansa adherida bajo las hojas durante el día y sus almohadillas naranjas actúan como ventosas.',
    conservationNote: 'Bioindicador de agua limpia; despierta con la brisa húmeda para entonar su coro nocturno.',
    habitat: 'Orilla del Humedal Tropical',
    soundDesc: 'Chasquido y croar breve y cristalino entre las hojas húmedas',
    frequencyBand: 'Low-Resonant (140–260 Hz)',
    onoma: '¡Croac-plop, croac!',
    color: '#06b6d4',
    accentColor: '#4ade80',
    emoji: '🐸',
    imagePath: 'assets/fauna/frog.png',
    photo: 'assets/fauna/frog.png',
    rutaImagen: 'assets/fauna/frog.png',
    audioPath: 'assets/audio/fauna_frog.mp3',
    audioMp3Path: 'assets/audio/fauna_frog.mp3',
    audioAltPath: 'assets/audio/fauna_frog.ogg',
    audio: 'assets/audio/fauna_frog.mp3',
    rutaAudio: 'assets/audio/fauna_frog.mp3',
    imageAuthor: 'Carlos Eduardo Joos (Wikimedia Commons)',
    autorImagen: 'Carlos Eduardo Joos (Wikimedia Commons)',
    imageLicense: 'CC BY 2.0',
    licenciaImagen: 'CC BY 2.0',
    imageSourceUrl: 'https://commons.wikimedia.org/wiki/File:Agalychnis_callidryas_(50965938307).jpg',
    urlImagen: 'https://commons.wikimedia.org/wiki/File:Agalychnis_callidryas_(50965938307).jpg',
    audioAuthor: 'Wikimedia Commons / Archivo Bioacústico de Anfibios (Agalychnis callidryas)',
    autorAudio: 'Wikimedia Commons / Archivo Bioacústico de Anfibios (Agalychnis callidryas)',
    audioLicense: 'CC BY-SA 3.0',
    licenciaAudio: 'CC BY-SA 3.0',
    audioSourceUrl: 'https://commons.wikimedia.org/wiki/Category:Agalychnis_callidryas',
    urlAudio: 'https://commons.wikimedia.org/wiki/Category:Agalychnis_callidryas'
  },
  jaguar: {
    id: 'jaguar',
    name: 'Jaguar',
    nombre: 'Jaguar',
    shortName: 'Jaguar',
    nombreCorto: 'Jaguar',
    fullName: 'Jaguar del Bosque Tropical',
    scientific: 'Panthera onca',
    scientificName: 'Panthera onca',
    nombreCientifico: 'Panthera onca',
    description: 'El mayor felino de América, de pelaje dorado con rosetas negras y gran habilidad para nadar.',
    descripcionBreve: 'El mayor felino de América, de pelaje dorado con rosetas negras y gran habilidad para nadar.',
    shortFact: 'El mayor felino de América, de pelaje dorado con rosetas negras y gran habilidad para nadar.',
    educationalFact: 'Es una especie paraguas: proteger su territorio conserva el hogar de decenas de otras especies.',
    datoEducativo: 'Es una especie paraguas: proteger su territorio conserva el hogar de decenas de otras especies.',
    fact: 'Es una especie paraguas: proteger su territorio conserva el hogar de decenas de otras especies.',
    conservationNote: 'Especie paraguas que protege el equilibrio de toda la selva con su presencia silenciosa.',
    habitat: 'Altar de Roca Ancestral',
    soundDesc: 'Llamada ronca y grave («sawing call») en la espesura de la selva',
    frequencyBand: 'Sub-Bass (70–130 Hz)',
    onoma: '¡Grrr-uff, rrr-uff!',
    color: '#ec4899',
    accentColor: '#f59e0b',
    emoji: '🐆',
    imagePath: 'assets/fauna/jaguar.png',
    photo: 'assets/fauna/jaguar.png',
    rutaImagen: 'assets/fauna/jaguar.png',
    audioPath: 'assets/audio/fauna_jaguar.mp3',
    audioMp3Path: 'assets/audio/fauna_jaguar.mp3',
    audioAltPath: 'assets/audio/fauna_jaguar.flac',
    audio: 'assets/audio/fauna_jaguar.mp3',
    rutaAudio: 'assets/audio/fauna_jaguar.mp3',
    imageAuthor: 'Wikimedia Commons (Panthera onca SP ZOO)',
    autorImagen: 'Wikimedia Commons (Panthera onca SP ZOO)',
    imageLicense: 'CC BY-SA 4.0',
    licenciaImagen: 'CC BY-SA 4.0',
    imageSourceUrl: 'https://commons.wikimedia.org/wiki/File:Panthera_onca_jaguar_SP_ZOO.jpg',
    urlImagen: 'https://commons.wikimedia.org/wiki/File:Panthera_onca_jaguar_SP_ZOO.jpg',
    audioAuthor: 'Wikimedia Commons / Archivo Bioacústico de Felidae (Panthera onca)',
    autorAudio: 'Wikimedia Commons / Archivo Bioacústico de Felidae (Panthera onca)',
    audioLicense: 'CC BY-SA 3.0',
    licenciaAudio: 'CC BY-SA 3.0',
    audioSourceUrl: 'https://commons.wikimedia.org/wiki/Category:Panthera_onca',
    urlAudio: 'https://commons.wikimedia.org/wiki/Category:Panthera_onca'
  }
};

export const FAUNA_CATALOG = Object.freeze(
  Object.fromEntries(
    FAUNA_SPECIES_IDS.map((id) => [id, Object.freeze({ ...RAW_FAUNA_CATALOG[id] })])
  )
);

export const FAUNA_CATALOG_LIST = Object.freeze(
  FAUNA_SPECIES_IDS.map((id) => FAUNA_CATALOG[id])
);

export function getFaunaCatalogEntry(animalId) {
  return FAUNA_CATALOG[animalId] || null;
}

export function resolveFaunaAssetUrl(relativePath) {
  if (!relativePath || typeof relativePath !== 'string') return relativePath;
  if (
    relativePath.startsWith('data:') ||
    relativePath.startsWith('http://') ||
    relativePath.startsWith('https://') ||
    relativePath.startsWith('blob:')
  ) {
    return relativePath;
  }
  try {
    if (typeof import.meta !== 'undefined' && import.meta.url) {
      return new URL(`../${relativePath.replace(/^\.?\//, '')}`, import.meta.url).href;
    }
  } catch (e) {
    // Fallback relativo en entornos sin soporte de URL base
  }
  return relativePath;
}

export default FAUNA_CATALOG;
