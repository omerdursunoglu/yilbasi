export const categories = ['İsim', 'Şehir', 'Hayvan', 'Bitki', 'Eşya'];
export const rank = (card: number) => (card % 10) + 1;
export const ten = (a: number, b: number) => rank(a) + rank(b) === 10;
export const matches = (a: number, b: number) =>
  Math.floor(a / 10) === Math.floor(b / 10) || rank(a) === rank(b) || ten(a, b);
