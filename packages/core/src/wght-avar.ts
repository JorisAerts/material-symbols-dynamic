export type AvarSegment = readonly [from: number, to: number];

/** The font's avar mapping for wght (normalized in, normalized out); identical in all three styles. */
export const WGHT_AVAR: readonly AvarSegment[] = [
  [-1, -1],
  [-0.66668701171875, -0.76922607421875],
  [-0.33331298828125, -0.3846435546875],
  [0, 0],
  [0.33331298828125, 0.2391357421875],
  [0.66668701171875, 0.56524658203125],
  [1, 1],
];
