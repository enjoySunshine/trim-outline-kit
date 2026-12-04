const m = require("../packages/modeling")

const simplify = (geometry) => m.modifiers.generalize({ simplify: true }, geometry)

const outline = (name, points) => {
  const out = simplify(m.geometries.geom2.fromPoints(points))
  console.log(name, m.measurements.measureArea(out), m.geometries.geom2.toPoints(out).length)
}

const walk = (name, points) => {
  const out = simplify(m.geometries.path2.fromPoints({}, points))
  const pts = m.geometries.path2.toPoints(out)
  let length = 0
  for (let i = 1; i < pts.length; i++) {
    length += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
  }
  console.log(name, length, pts.length)
}

outline("方片", [[0, 0], [2, 0], [2, 2], [0, 2]])
outline("底点", [[0, 0], [1, 0], [2, 0], [2, 2], [0, 2]])
outline("双边", [[0, 0], [2, 0], [2, 1], [2, 2], [1, 2], [0, 2]])
outline("凹口", [[0, 0], [1, 0.3], [2, 0], [2, 2], [0, 2]])
outline("折板", [[0, 0], [1.5, 0], [3, 0], [3, 1], [1, 1], [1, 2], [0, 2]])
walk("走线", [[0, 0], [1, 0], [2, 0], [2, 2]])
walk("弯线", [[0, 0], [1, 1], [2, 0]])
