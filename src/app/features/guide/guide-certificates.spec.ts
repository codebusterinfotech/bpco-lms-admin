// SW56: the guide of a workspace without certificates never names them, and no link is left hanging.
import { GUIDE_CONTENT } from './guide-content';
import { GUIDE_FIXES, GUIDE_HOME_FIXES } from './guide-fixes';
import { GUIDE_TERMS } from './guide-glossary';
import { GUIDE_NEWS } from './guide-news';
import { GUIDE_RECIPES } from './guide-recipes';
import { GUIDE_TOPICS } from './guide-topics';
import { GUIDE_OFF_PHRASES, forCertificates } from './guide-certificates';

const ALL = { topics: GUIDE_TOPICS, content: GUIDE_CONTENT, fixes: GUIDE_FIXES, home: GUIDE_HOME_FIXES, terms: GUIDE_TERMS, news: GUIDE_NEWS, recipes: GUIDE_RECIPES };

describe('guide without certificates (SW56)', () => {
  it('GCR-F01 SW56: on = the same guide, untouched', () => {
    expect(forCertificates(ALL, true)).toBe(ALL);
  });

  it('GCR-F02 SW56: off = no certificate words anywhere, and only the certificate parts are gone', () => {
    const off = forCertificates(ALL, false);
    expect(JSON.stringify(off).match(/.{60}(certificat|signator).{40}/gi)).toBeNull();
    expect(off.topics.length).toBe(ALL.topics.length - 1);
    expect(Object.keys(off.content).length).toBe(Object.keys(ALL.content).length - 1);
    expect(off.fixes.length).toBe(ALL.fixes.length - 2);
    expect(off.terms.length).toBe(ALL.terms.length - 1);
    expect(off.recipes.length).toBe(ALL.recipes.length - 1);
    expect(off.home.length).toBe(ALL.home.length - 1);
    expect(off.recipes.some((r) => r.next && !off.recipes.some((x) => x.id === r.next))).toBe(false);
  });

  it('GCR-F03 SW56: every phrase that is taken out is still in the guide', () => {
    const text = JSON.stringify(Object.entries(ALL.content).filter(([id]) => id !== 'certificates'));
    for (const [phrase] of GUIDE_OFF_PHRASES) expect(text.includes(JSON.stringify(phrase).slice(1, -1)), phrase).toBe(true);
  });
});
