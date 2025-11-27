const math = require('mathjs');

function triangulate(vectors) {
  if (vectors.length !== 2) return null;

  const [v1, v2] = vectors;
  const p1 = math.matrix([v1.x, v1.y, v1.z]);
  const p2 = math.matrix([v2.x, v2.y, v2.z]);

  const d1 = math.subtract(p1, math.matrix([v1.origin.x, v1.origin.y, v1.origin.z]));
  const d2 = math.subtract(p2, math.matrix([v2.origin.x, v2.origin.y, v2.origin.z]));

  const o1 = math.matrix([v1.origin.x, v1.origin.y, v1.origin.z]);
  const o2 = math.matrix([v2.origin.x, v2.origin.y, v2.origin.z]);

  const A = math.subtract(d1, d2);
  const b = math.subtract(o2, o1);

  const denom = math.dot(A, A);
  if (denom === 0) return null;

  const t = math.dot(A, b) / denom;

  const point1 = math.add(o1, math.multiply(d1, t));
  const point2 = math.add(o2, math.multiply(d2, t));

  const midpoint = math.divide(math.add(point1, point2), 2);
  return midpoint;
}

module.exports = { triangulate };
