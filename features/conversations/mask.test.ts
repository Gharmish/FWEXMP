import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/db', () => ({ db: {} }));
vi.mock('@/lib/log', () => ({ reportError: vi.fn() }));

import { maskValueInText } from './mask';

describe('maskValueInText', () => {
  const iban = 'SA0380000000608010167519';

  it('masks a value typed with spaces, keeping the last four', () => {
    expect(maskValueInText('my iban is SA03 8000 0000 6080 1016 7519 thanks', iban)).toBe(
      'my iban is …7519 thanks',
    );
  });

  it('masks lower case and dashes', () => {
    expect(maskValueInText('sa03-8000-0000-6080-1016-7519', iban)).toBe('…7519');
  });

  it('masks digits typed on an Arabic keyboard', () => {
    expect(maskValueInText('رقم الهوية ١٢٣٤٥٦٧٨٩٠', '1234567890')).toBe('رقم الهوية …7890');
  });

  it('masks every occurrence', () => {
    expect(maskValueInText('1234567890 and again 1234567890', '1234567890')).toBe(
      '…7890 and again …7890',
    );
  });

  it('leaves other numbers and short values alone', () => {
    expect(maskValueInText('call me on 0501234567', '1234567890')).toBe('call me on 0501234567');
    expect(maskValueInText('room 1234', '1234')).toBe('room 1234');
  });
});
