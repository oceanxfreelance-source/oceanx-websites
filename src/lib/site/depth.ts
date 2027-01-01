/** "5–18 m" becomes [5, 18]; "18 m" becomes [0, 18]. */
export function depthRange(text: string): [number, number] | null {
  const numbers = (text.match(/\d+(\.\d+)?/g) ?? []).map(Number);
  if (!numbers.length) return null;
  const range: [number, number] = numbers.length > 1 ? [Math.min(numbers[0], numbers[1]), Math.max(numbers[0], numbers[1])] : [0, numbers[0]];
  return range[1] > 0 ? range : null;
}
