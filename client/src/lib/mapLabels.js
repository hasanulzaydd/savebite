const ENGLISH_FIRST_NAME_FIELDS = [
  'coalesce',
  ['get', 'name:en'],
  ['get', 'name_en'],
  ['get', 'name:latin'],
  ['get', 'name:nonlatin'],
  ['get', 'name'],
  '',
]

export function applyEnglishLabels(map) {
  for (const layer of map.getStyle().layers) {
    const textField = layer.layout?.['text-field']
    if (layer.type === 'symbol' && textField && JSON.stringify(textField).includes('name:nonlatin')) {
      map.setLayoutProperty(layer.id, 'text-field', ENGLISH_FIRST_NAME_FIELDS)
    }
  }
}
