import { term } from './terms';

describe('term', () => {
  it('keeps what somebody typed, also when it looks like a property of an object', () => {
    expect(term('Free WiFi')).toBe('Free WiFi');
    expect(term('Rooftop telescope')).toBe('Rooftop telescope');
    expect(term('constructor')).toBe('constructor');
  });
});
