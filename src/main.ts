import { loadLanguage } from './app/core/language';

// The app loads after its language, because many texts are read as soon as their file loads.
loadLanguage()
  .then(() => import('./app/start'))
  .then(({ start }) => start())
  .catch((err) => console.error(err));
