import brand from '../../brand.json';

/** App identity. Change the display name in brand.json (used by app.config.ts too). */
export const APP_NAME: string = brand.displayName;

/** Public privacy policy page (served from the GitHub Pages site; see public/privacy.html). */
export const PRIVACY_POLICY_URL: string = brand.privacyPolicyUrl;
