/** No letters that look like each other: these get read off one screen and typed into another. */
const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789';

/** Something like "kq4m-7hrw-2xup". */
export function makePassword(): string {
  const pick = () => {
    // Throw away the few that would make some letters likelier than others.
    const most = 256 - (256 % LETTERS.length);
    let n = most;
    while (n >= most) [n] = crypto.getRandomValues(new Uint8Array(1));
    return LETTERS[n % LETTERS.length];
  };
  return Array.from({ length: 3 }, () => Array.from({ length: 4 }, pick).join('')).join('-');
}
