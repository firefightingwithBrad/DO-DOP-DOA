import fs from 'node:fs';
import path from 'node:path';

import brand from '../brand.json';
import appConfig from '../app.config';

const root = path.join(__dirname, '..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');

describe('store release setup', () => {
  it('ships a privacy policy and support page with the web build', () => {
    for (const page of ['public/privacy.html', 'public/support.html']) {
      const html = read(page);
      expect(html).toContain('First In Exam Prep');
      expect(html).not.toMatch(/colorado|cbfpd/i);
      expect(html).toMatch(/mailto:[^"@]+@[^"]+\.[a-z]+"/);
      expect(html).not.toContain('CONTACT_EMAIL');
    }
    expect(read('public/privacy.html')).toMatch(/does not collect/i);
    expect(brand.privacyPolicyUrl).toMatch(/^https:\/\/.+\/privacy\.html$/);
  });

  it('declares iOS privacy and export-compliance settings', () => {
    const ios = appConfig.ios!;
    expect(ios.infoPlist?.ITSAppUsesNonExemptEncryption).toBe(false);
    expect(ios.privacyManifests?.NSPrivacyAccessedAPITypes?.map((t) => t.NSPrivacyAccessedAPIType)).toEqual(
      expect.arrayContaining(['NSPrivacyAccessedAPICategoryUserDefaults', 'NSPrivacyAccessedAPICategoryFileTimestamp']),
    );
  });

  it('keeps unused Android permissions out of the store build', () => {
    expect(appConfig.android?.blockedPermissions).toEqual(
      expect.arrayContaining(['android.permission.RECORD_AUDIO', 'android.permission.WRITE_EXTERNAL_STORAGE']),
    );
  });
});
