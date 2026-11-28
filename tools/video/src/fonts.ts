import {loadFont} from '@remotion/fonts';
import {cancelRender, continueRender, delayRender, staticFile} from 'remotion';

/** The site's two typefaces (SIL Open Font License), from site/fonts. Rendering waits for both. */
export const DISPLAY = 'Bricolage Grotesque';
export const BODY = 'IBM Plex Sans';

const handle = delayRender('Loading fonts');
export const fontsReady = Promise.all([
  loadFont({family: DISPLAY, url: staticFile('fonts/bricolage-grotesque.woff2'), weight: '700'}),
  loadFont({family: BODY, url: staticFile('fonts/ibm-plex-sans.woff2'), weight: '400 600'}),
])
  .then(() => continueRender(handle))
  .catch((err) => cancelRender(err));
