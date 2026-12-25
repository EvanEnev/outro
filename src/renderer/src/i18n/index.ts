import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import ru from './locales/ru.json'
import en from './locales/en.json'

void i18n.use(initReactI18next).init({
  resources: { 'ru-RU': { translation: ru }, 'en-US': { translation: en } },
  lng: 'ru-RU',
  fallbackLng: 'en-US',
  interpolation: { escapeValue: false }
})

export default i18n
