import { describe, expect, it } from 'vitest';
import { statementShown } from './confirmation';

const statement =
  "I confirm the information and documents I've provided are accurate and mine to share.";

describe('statementShown', () => {
  it('finds the statement inside a longer message, whatever the punctuation or case', () => {
    expect(
      statementShown(
        statement,
        `Almost done. Please read this and reply "I agree":\n\n*${statement.toUpperCase()}*\nhttps://gharmish.com/en/terms`,
      ),
    ).toBe(true);
  });

  it('ignores Arabic diacritics', () => {
    expect(statementShown('أُقرّ بأن المعلومات صحيحة', 'من فضلك: أقر بأن المعلومات صحيحة')).toBe(
      true,
    );
  });

  it('refuses a paraphrase or a different message', () => {
    expect(statementShown(statement, 'Do you confirm everything is accurate?')).toBe(false);
    expect(statementShown(statement, '')).toBe(false);
    expect(statementShown('', 'anything')).toBe(false);
  });
});
