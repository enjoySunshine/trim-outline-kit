const flatten = require('../../utils/flatten')

const vec2 = require('../../maths/vec2')

const measureEpsilon = require('../../measurements/measureEpsilon')

const geom2 = require('../../geometries/geom2')
const geom3 = require('../../geometries/geom3')
const path2 = require('../../geometries/path2')

const snapPolygons = require('./snapPolygons')
const mergePolygons = require('./mergePolygons')
const insertTjunctions = require('./insertTjunctions')
const triangulatePolygons = require('./triangulatePolygons')

const d0 = [0, 0]
const d1 = [0, 0]
const x = [0, 0, 0]

/*
 * Determine if the given point is redundant, i.e. the segments before and after
 * continue in the same direction, so the point does not create a corner.
 */
const isRedundantPoint = (epsilon, prevpoint, point, nextpoint) => {
  vec2.subtract(d0, point, prevpoint)
  vec2.subtract(d1, nextpoint, point)
  vec2.cross(x, d0, d1)
  const deviation = Math.abs(x[2])
  const tolerance = epsilon * (vec2.length(d0) + vec2.length(d1))
  // the segments must head in the same direction (no corners, no spikes)
  return deviation <= tolerance && vec2.dot(d0, d1) > 0
}

/*
 * Remove the redundant points from the given list of points (closed loop).
 */
const simplifyClosedPoints = (epsilon, points) => {
  const result = points.slice()
  let changed = true
  while (changed && result.length > 3) {
    changed = false
    for (let i = result.length - 1; i >= 0; i--) {
      const prevpoint = result[(i + result.length - 1) % result.length]
      const nextpoint = result[(i + 1) % result.length]
      if (isRedundantPoint(epsilon, prevpoint, result[i], nextpoint)) {
        result.splice(i, 1)
        changed = true
      }
    }
  }
  return result
}

/*
 * Remove the redundant points from the given list of points (open path).
 * NOTE: the first and the last points are always kept.
 */
const simplifyOpenPoints = (epsilon, points) => {
  if (points.length < 3) return points.slice()
  const result = [points[0]]
  for (let i = 1; i < points.length - 1; i++) {
    const prevpoint = result[result.length - 1]
    if (!isRedundantPoint(epsilon, prevpoint, points[i], points[i + 1])) {
      result.push(points[i])
    }
  }
  result.push(points[points.length - 1])
  return result
}

/*
 */
const generalizePath2 = (options, geometry) => {
  const defaults = {
    simplify: false
  }
  const { simplify } = Object.assign({}, defaults, options)

  if (!simplify) return geometry

  const epsilon = measureEpsilon(geometry)
  const points = path2.toPoints(geometry)

  // simplify the points, removing points which do not create a corner
  const simplified = geometry.isClosed ? simplifyClosedPoints(epsilon, points) : simplifyOpenPoints(epsilon, points)

  return path2.fromPoints({ closed: geometry.isClosed }, simplified)
}

/*
 */
const generalizeGeom2 = (options, geometry) => {
  const defaults = {
    simplify: false
  }
  const { simplify } = Object.assign({}, defaults, options)

  if (!simplify) return geometry

  const epsilon = measureEpsilon(geometry)
  const outlines = geom2.toOutlines(geometry)

  // simplify the outlines, removing points which do not create a corner
  const sides = []
  outlines.forEach((outline) => {
    const points = simplifyClosedPoints(epsilon, outline)
    for (let i = 0; i < points.length; i++) {
      const nextpoint = points[(i + 1) % points.length]
      sides.push([vec2.clone(points[i]), vec2.clone(nextpoint)])
    }
  })

  return geom2.create(sides)
}

/*
 */
const generalizeGeom3 = (options, geometry) => {
  const defaults = {
    snap: false,
    simplify: false,
    triangulate: false
  }
  const { snap, simplify, triangulate } = Object.assign({}, defaults, options)

  const epsilon = measureEpsilon(geometry)
  let polygons = geom3.toPolygons(geometry)

  // snap the given geometry if requested
  if (snap) {
    polygons = snapPolygons(epsilon, polygons)
  }

  // simplify the polygons if requested
  if (simplify) {
    polygons = mergePolygons(epsilon, polygons)
  }

  // triangulate the polygons if requested
  if (triangulate) {
    polygons = insertTjunctions(polygons)
    polygons = triangulatePolygons(epsilon, polygons)
  }

  // FIXME replace with geom3.cloneShallow() when available
  const clone = Object.assign({}, geometry)
  clone.polygons = polygons

  return clone
}

/**
 * Apply various modifications in proper order to produce a generalized geometry.
 * @param {Object} options - options for modifications
 * @param {Boolean} [options.snap=false] the geometries should be snapped to epsilons
 * @param {Boolean} [options.simplify=false] the geometries should be simplified
 * @param {Boolean} [options.triangulate=false] the geometries should be triangulated
 * @param {...Object} geometries - the geometries to generalize
 * @return {Object|Array} the modified geometry, or a list of modified geometries
 * @alias module:modeling/modifiers.generalize
 */
const generalize = (options, ...geometries) => {
  geometries = flatten(geometries)
  if (geometries.length === 0) throw new Error('wrong number of arguments')

  const results = geometries.map((geometry) => {
    if (path2.isA(geometry)) return generalizePath2(options, geometry)
    if (geom2.isA(geometry)) return generalizeGeom2(options, geometry)
    if (geom3.isA(geometry)) return generalizeGeom3(options, geometry)
    throw new Error('invalid geometry')
  })
  return results.length === 1 ? results[0] : results
}

module.exports = generalize
