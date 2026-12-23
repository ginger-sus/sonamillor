export const paisatges = [
  {
    id: 'benidorm',
    nom: 'Benidorm',
    comarca: 'la Marina Baixa',
    descripcio: {
      va: 'Els gratacels s’alineen vora la platja.',
      es: 'Los rascacielos se alinean junto a la playa.',
      en: 'High-rises line up along the beach.'
    },
    font: 'https://www.comunitatvalenciana.com/va/alacant-alicante/benidorm/platges/platja-de-llevant'
  },
  {
    id: 'penyiscola',
    nom: 'Peníscola',
    comarca: 'el Baix Maestrat',
    descripcio: {
      va: 'El nucli antic emmurallat mira a la mar des del penyal.',
      es: 'El casco antiguo amurallado mira al mar desde el peñón.',
      en: 'The walled old town overlooks the sea from its rocky headland.'
    },
    font: 'https://www.comunitatvalenciana.com/va/castello-castellon/peniscola-peniscola/monuments/conjunt-historicoartistic-de-la-ciutat'
  },
  {
    id: 'morella',
    nom: 'Morella',
    comarca: 'els Ports',
    descripcio: {
      va: 'Teulades de terracota dins de la muralla, als peus del castell.',
      es: 'Tejados de terracota dentro de la muralla, al pie del castillo.',
      en: 'Terracotta rooftops within the town walls, beneath the castle.'
    },
    font: 'https://www.comunitatvalenciana.com/es/castello-castellon/morella/monumentos/castillo-y-murallas-2'
  },
  {
    id: 'calp',
    nom: 'Calp',
    comarca: 'la Marina Alta',
    descripcio: {
      va: 'El penyal d’Ifac s’alça vora la mar.',
      es: 'El peñón de Ifac se alza junto al mar.',
      en: 'The rock of Ifac rises by the sea.'
    },
    font: 'https://parquesnaturales.gva.es/documents/80305041/83047533/CATALOGOPRIMARIA/be29d7fc-4e73-44c6-9c4e-60fd8061f1e1'
  }
];

export function triaPaisatge() {
  const key = 'sonamillor-ultima-vista';
  let last;
  try { last = sessionStorage.getItem(key); } catch { /* La portada també funciona sense emmagatzematge. */ }
  const available = paisatges.filter(item => item.id !== last);
  const scene = available[Math.floor(Math.random() * available.length)];
  try { sessionStorage.setItem(key, scene.id); } catch { /* La tria no requerix persistència. */ }
  return scene;
}
