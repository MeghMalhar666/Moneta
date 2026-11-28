import { describe, it, expect } from 'vitest';
import { escapeLike } from './escapeLike';

describe('escapeLike', () => {
  it('escapes backslash, percent, and underscore', () => {
    expect(escapeLike('100% pure_water\\test')).toBe('100\\% pure\\_water\\\\test');
  });

  it('leaves plain words unchanged', () => {
    expect(escapeLike('blue tablet')).toBe('blue tablet');
    expect(escapeLike('')).toBe('');
  });
});
