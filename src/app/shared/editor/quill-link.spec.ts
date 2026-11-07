// LF46: what the Link box accepts as a web address.
import { toWebAddress } from './quill-link';

describe('LF46 toWebAddress', () => {
  it('keeps full web addresses', () => {
    expect(toWebAddress('https://elevityhub.com/policy')).toBe('https://elevityhub.com/policy');
    expect(toWebAddress('  http://abc.co.in  ')).toBe('http://abc.co.in');
  });

  it('adds https:// to a plain domain', () => {
    expect(toWebAddress('google.com')).toBe('https://google.com');
    expect(toWebAddress('www.abc.com/x?y=1')).toBe('https://www.abc.com/x?y=1');
  });

  it('refuses anything that is not a web address', () => {
    for (const v of ['', '   ', 'here', 'click here', '/courses/x', '//evil.test', 'abc@x.com', 'javascript:alert(1)', 'mailto:a@b.com', 'https://localhost']) {
      expect(toWebAddress(v)).toBeNull();
    }
  });
});
