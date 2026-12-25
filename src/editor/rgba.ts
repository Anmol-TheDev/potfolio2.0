// Reads any CSS colour, the way the browser does. Only for the browser: colour.ts also runs in a build
const pen = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
const known = new Map<string, number[]>();
/** Any CSS colour as [red, green, blue, opacity] */
export function rgba(colour: string): number[] {
  let result = known.get(colour);
  if (!result) {
    pen.clearRect(0, 0, 1, 1);
    pen.fillStyle = "#000";
    pen.fillStyle = colour;
    pen.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = pen.getImageData(0, 0, 1, 1).data;
    known.set(colour, (result = [r, g, b, a / 255]));
  }
  return result;
}
