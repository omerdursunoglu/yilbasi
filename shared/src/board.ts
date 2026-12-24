export const categories = ['İsim', 'Şehir', 'Hayvan', 'Bitki', 'Eşya'];
export const rank = (card: number) => (card % 10) + 1;
export const cardColors = ['Kırmızı', 'Yeşil', 'Mavi', 'Sarı'] as const;
export const cardName = (n: number) =>
  rank(n) === 10 ? 'Serbest 10' : cardColors[Math.floor(n / 10)] + ' ' + rank(n);
export const matches = (a: number, b: number) =>
  Math.floor(a / 10) === Math.floor(b / 10) || rank(a) === rank(b) || rank(a) === 10 || rank(b) === 10;
