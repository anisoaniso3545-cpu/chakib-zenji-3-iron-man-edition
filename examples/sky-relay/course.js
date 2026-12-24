// All dimensions are in metres. Fly down the negative Z axis, starting at (0, 0, 0).
export const course = {
  suit: 0,      // Index in src/suits.js
  speed: 36,    // Forward travel in metres per second
  radius: 5,    // Opening of each gate
  gates: [
    // [right, up, distance from start] in increasing distance order
    [0, 0, 45],
    [8, 3, 92],
    [12, 0, 142],
    [1, -6, 193],
    [-10, -5, 245],
    [-9, 4, 295],
    [2, 6, 346],
    [9, 0, 396]
  ]
}
