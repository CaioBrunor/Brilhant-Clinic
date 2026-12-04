import { settingsContent } from '../content/settings.js'

/** O nome da categoria do procedimento ("Odontologia"); categoria desconhecida não aparece como código. */
export const categoryLabel = (category) => settingsContent.services.categories[category] ?? settingsContent.services.unknownCategory
