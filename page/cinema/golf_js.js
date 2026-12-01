/* @ts-self-types="./golf_js.d.ts" */

/**
 * Where a box is placed against a point along one axis.
 * @enum {0 | 1 | 2}
 */
export const Align = Object.freeze({
    Min: 0, "0": "Min",
    Centre: 1, "1": "Centre",
    Max: 2, "2": "Max",
});

/**
 * A line through a point along a direction.
 */
export class Axis {
    static __wrap(ptr) {
        const obj = Object.create(Axis.prototype);
        obj.__wbg_ptr = ptr;
        AxisFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        AxisFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_axis_free(ptr, 0);
    }
    /**
     * @returns {Axis}
     */
    static get X() {
        const ret = wasm.axis___constant_X();
        return Axis.__wrap(ret);
    }
    /**
     * @returns {Axis}
     */
    static get Y() {
        const ret = wasm.axis___constant_Y();
        return Axis.__wrap(ret);
    }
    /**
     * @returns {Axis}
     */
    static get Z() {
        const ret = wasm.axis___constant_Z();
        return Axis.__wrap(ret);
    }
    /**
     * The angle between the two axes' lines in degrees, from 0 (parallel either way) to 90.
     * @param {Axis} other
     * @returns {number}
     */
    angle_to(other) {
        _assertClass(other, Axis);
        const ret = wasm.axis_angle_to(this.__wbg_ptr, other.__wbg_ptr);
        return ret;
    }
    /**
     * The point of the axis nearest the point: the same for any origin along the axis.
     * @param {Float64Array} p
     * @returns {Float64Array}
     */
    closest_point(p) {
        const ptr0 = passArrayF64ToWasm0(p, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.axis_closest_point(this.__wbg_ptr, ptr0, len0);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v2 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v2;
    }
    /**
     * @returns {Float64Array}
     */
    direction() {
        const ret = wasm.axis_direction(this.__wbg_ptr);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * @param {Location} location
     * @returns {Axis}
     */
    moved(location) {
        _assertClass(location, Location);
        const ret = wasm.axis_moved(this.__wbg_ptr, location.__wbg_ptr);
        return Axis.__wrap(ret);
    }
    /**
     * @param {Float64Array} origin
     * @param {Float64Array} direction
     */
    constructor(origin, direction) {
        const ptr0 = passArrayF64ToWasm0(origin, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ptr1 = passArrayF64ToWasm0(direction, wasm.__wbindgen_malloc);
        const len1 = WASM_VECTOR_LEN;
        const ret = wasm.axis_new(ptr0, len0, ptr1, len1);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        this.__wbg_ptr = ret[0];
        AxisFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * @returns {Float64Array}
     */
    origin() {
        const ret = wasm.axis_origin(this.__wbg_ptr);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * How far the point is along the axis from its origin.
     * @param {Float64Array} p
     * @returns {number}
     */
    position_of(p) {
        const ptr0 = passArrayF64ToWasm0(p, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.axis_position_of(this.__wbg_ptr, ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0];
    }
}
if (Symbol.dispose) Axis.prototype[Symbol.dispose] = Axis.prototype.free;

export class Body {
    static __wrap(ptr) {
        const obj = Object.create(Body.prototype);
        obj.__wbg_ptr = ptr;
        BodyFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        BodyFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_body_free(ptr, 0);
    }
    /**
     * @param {Part} part
     * @returns {Float64Array | undefined}
     */
    colour(part) {
        _assertClass(part, Part);
        const ret = wasm.body_colour(this.__wbg_ptr, part.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        let v1;
        if (ret[0] !== 0) {
            v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
            wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        }
        return v1;
    }
    /**
     * r" Whether the two are the same, however they were found.
     * @param {Body} other
     * @returns {boolean}
     */
    equals(other) {
        _assertClass(other, Body);
        const ret = wasm.body_equals(this.__wbg_ptr, other.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {string}
     */
    id() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.body_id(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * Turns this body into sheets in its part, one for each shell, or for each set of a shell's
     * faces that join, and returns them.
     * @param {Part} part
     * @returns {Sheet[]}
     */
    into_sheet(part) {
        _assertClass(part, Part);
        const ret = wasm.body_into_sheet(this.__wbg_ptr, part.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * Moves this body in its part and returns its revised handle.
     * @param {Part} part
     * @param {Location} location
     * @returns {Body}
     */
    move_by(part, location) {
        _assertClass(part, Part);
        _assertClass(location, Location);
        const ret = wasm.body_move_by(this.__wbg_ptr, part.__wbg_ptr, location.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Body.__wrap(ret[0]);
    }
}
if (Symbol.dispose) Body.prototype[Symbol.dispose] = Body.prototype.free;

/**
 * The box round a part or face, along the axes.
 */
export class BoundingBox {
    static __wrap(ptr) {
        const obj = Object.create(BoundingBox.prototype);
        obj.__wbg_ptr = ptr;
        BoundingBoxFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        BoundingBoxFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_boundingbox_free(ptr, 0);
    }
    /**
     * @returns {Float64Array}
     */
    centre() {
        const ret = wasm.boundingbox_centre(this.__wbg_ptr);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * @returns {Float64Array}
     */
    max() {
        const ret = wasm.boundingbox_max(this.__wbg_ptr);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * @returns {Float64Array}
     */
    min() {
        const ret = wasm.boundingbox_min(this.__wbg_ptr);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * @returns {Float64Array}
     */
    size() {
        const ret = wasm.boundingbox_size(this.__wbg_ptr);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
}
if (Symbol.dispose) BoundingBox.prototype[Symbol.dispose] = BoundingBox.prototype.free;

/**
 * Curves in a plane joined end to end into one open chain, which bounds no area: a profile the
 * open builders sweep into a sheet.
 */
export class Chain {
    static __wrap(ptr) {
        const obj = Object.create(Chain.prototype);
        obj.__wbg_ptr = ptr;
        ChainFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        ChainFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_chain_free(ptr, 0);
    }
    /**
     * The curves from the chain's start to its end.
     * @returns {SketchCurveList}
     */
    curves() {
        const ret = wasm.chain_curves(this.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return SketchCurveList.__wrap(ret[0]);
    }
    /**
     * The sheet the chain sweeps carried `distance` along the plane's normal.
     * @param {number} distance
     * @returns {Part}
     */
    extrude_open(distance) {
        const ret = wasm.chain_extrude_open(this.__wbg_ptr, distance);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Part.__wrap(ret[0]);
    }
    /**
     * The chain the curves make, joined end to end. Curves that close a loop or make more than
     * one chain are refused.
     * @param {SketchCurveList} curves
     * @returns {Chain}
     */
    static from_curves(curves) {
        _assertClass(curves, SketchCurveList);
        const ret = wasm.chain_from_curves(curves.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Chain.__wrap(ret[0]);
    }
    /**
     * @param {Location} location
     * @returns {Chain}
     */
    moved(location) {
        _assertClass(location, Location);
        const ret = wasm.chain_moved(this.__wbg_ptr, location.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Chain.__wrap(ret[0]);
    }
    /**
     * The same chain, on another plane.
     * @param {Plane} plane
     * @returns {Chain}
     */
    placed_on(plane) {
        _assertClass(plane, Plane);
        const ret = wasm.chain_placed_on(this.__wbg_ptr, plane.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Chain.__wrap(ret[0]);
    }
    /**
     * @returns {Plane}
     */
    plane() {
        const ret = wasm.chain_plane(this.__wbg_ptr);
        return Plane.__wrap(ret);
    }
    /**
     * The straight lines through the points in order.
     * @param {Float64Array} points
     * @returns {Chain}
     */
    static polyline(points) {
        const ptr0 = passArrayF64ToWasm0(points, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.chain_polyline(ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Chain.__wrap(ret[0]);
    }
    /**
     * The sheet the chain sweeps turned about the axis by `angle` degrees.
     * @param {Axis} axis
     * @param {number | null} [angle]
     * @returns {Part}
     */
    revolve_open(axis, angle) {
        _assertClass(axis, Axis);
        const ret = wasm.chain_revolve_open(this.__wbg_ptr, axis.__wbg_ptr, !isLikeNone(angle), isLikeNone(angle) ? 0 : angle);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Part.__wrap(ret[0]);
    }
    /**
     * Turned about the plane's origin by `angle` degrees.
     * @param {number} angle
     * @returns {Chain}
     */
    rotated(angle) {
        const ret = wasm.chain_rotated(this.__wbg_ptr, angle);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Chain.__wrap(ret[0]);
    }
    /**
     * The sheet the chain sweeps carried along the path, by a Frenet frame where `frenet`, and
     * otherwise by one that turns as little as it can.
     * @param {Path} path
     * @param {boolean | null} [frenet]
     * @returns {Part}
     */
    sweep_open(path, frenet) {
        _assertClass(path, Path);
        const ret = wasm.chain_sweep_open(this.__wbg_ptr, path.__wbg_ptr, isLikeNone(frenet) ? 0xFFFFFF : frenet ? 1 : 0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Part.__wrap(ret[0]);
    }
    /**
     * @param {number} x
     * @param {number} y
     * @returns {Chain}
     */
    translated(x, y) {
        const ret = wasm.chain_translated(this.__wbg_ptr, x, y);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Chain.__wrap(ret[0]);
    }
}
if (Symbol.dispose) Chain.prototype[Symbol.dispose] = Chain.prototype.free;

/**
 * r" A list of the class, filled by `push`, which leaves each value usable.
 */
export class ChainList {
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        ChainListFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_chainlist_free(ptr, 0);
    }
    /**
     * @param {number} index
     * @returns {Chain | undefined}
     */
    get(index) {
        const ret = wasm.chainlist_get(this.__wbg_ptr, index);
        return ret === 0 ? undefined : Chain.__wrap(ret);
    }
    /**
     * @returns {number}
     */
    get length() {
        const ret = wasm.chainlist_length(this.__wbg_ptr);
        return ret >>> 0;
    }
    constructor() {
        const ret = wasm.chainlist_new();
        this.__wbg_ptr = ret;
        ChainListFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * r" Adds a copy of `item`, which stays usable.
     * @param {Chain} item
     */
    push(item) {
        _assertClass(item, Chain);
        wasm.chainlist_push(this.__wbg_ptr, item.__wbg_ptr);
    }
    /**
     * @returns {Chain[]}
     */
    to_array() {
        const ret = wasm.chainlist_to_array(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
}
if (Symbol.dispose) ChainList.prototype[Symbol.dispose] = ChainList.prototype.free;

/**
 * What two parts enclose together, as `Part.overlap` finds it.
 */
export class Clash {
    static __wrap(ptr) {
        const obj = Object.create(Clash.prototype);
        obj.__wbg_ptr = ptr;
        ClashFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        ClashFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_clash_free(ptr, 0);
    }
    /**
     * Why the exact intersection was not used, for the mesh method.
     * @returns {string | undefined}
     */
    fallback() {
        const ret = wasm.clash_fallback(this.__wbg_ptr);
        let v1;
        if (ret[0] !== 0) {
            v1 = getStringFromWasm0(ret[0], ret[1]);
            wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        }
        return v1;
    }
    /**
     * `"exact"` where the kernel's intersection made the regions, `"mesh"` where the meshes' did.
     * @returns {string}
     */
    method() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.clash_method(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * Each solid the parts enclose together, largest first. For the mesh method, each region's
     * `sources()` gives the face of either part each of its faces lies on.
     * @returns {DiffRegion[]}
     */
    regions() {
        const ret = wasm.clash_regions(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * Zero for exact intersections; otherwise each triangle's area times its source face's mesh
     * deviation, which is zero for flat faces.
     * @returns {number}
     */
    uncertainty() {
        const ret = wasm.clash_uncertainty(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number}
     */
    volume() {
        const ret = wasm.clash_volume(this.__wbg_ptr);
        return ret;
    }
}
if (Symbol.dispose) Clash.prototype[Symbol.dispose] = Clash.prototype.free;

/**
 * Which way a face bends against its outward normal.
 * @enum {0 | 1 | 2 | 3 | 4}
 */
export const Curvature = Object.freeze({
    Flat: 0, "0": "Flat",
    /**
     * Away from the normal, as a boss or ball does.
     */
    Convex: 1, "1": "Convex",
    /**
     * Towards the normal, as a bore or an inside fillet does.
     */
    Concave: 2, "2": "Concave",
    Saddle: 3, "3": "Saddle",
    /**
     * One of the others at some points and another at others.
     */
    Varies: 4, "4": "Varies",
});

/**
 * @enum {0 | 1 | 2 | 3 | 4 | 5 | 6}
 */
export const CurveKind = Object.freeze({
    Line: 0, "0": "Line",
    Circle: 1, "1": "Circle",
    Ellipse: 2, "2": "Ellipse",
    Nurbs: 3, "3": "Nurbs",
    /**
     * A helix, of one radius or tapered.
     */
    Helix: 4, "4": "Helix",
    Polyline: 5, "5": "Polyline",
    Other: 6, "6": "Other",
});

/**
 * Where two parts differ and what they share, each as its solids, largest first.
 */
export class Diff {
    static __wrap(ptr) {
        const obj = Object.create(Diff.prototype);
        obj.__wbg_ptr = ptr;
        DiffFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        DiffFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_diff_free(ptr, 0);
    }
    /**
     * Inside the second part and outside the first.
     * @returns {DiffRegion[]}
     */
    added() {
        const ret = wasm.diff_added(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * The chord the regions were meshed at.
     * @returns {number}
     */
    chord() {
        const ret = wasm.diff_chord(this.__wbg_ptr);
        return ret;
    }
    /**
     * Inside both. With `removed` it makes up the first part, so the removed and added regions
     * can be drawn on it.
     * @returns {DiffRegion[]}
     */
    common() {
        const ret = wasm.diff_common(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * For the mesh Booleans, how far either part's mesh may be from its faces.
     * @returns {number | undefined}
     */
    deviation() {
        const ret = wasm.diff_deviation(this.__wbg_ptr);
        return ret[0] === 0 ? undefined : ret[1];
    }
    /**
     * @returns {string | undefined}
     */
    face_matching_fallback() {
        const ret = wasm.diff_face_matching_fallback(this.__wbg_ptr);
        let v1;
        if (ret[0] !== 0) {
            v1 = getStringFromWasm0(ret[0], ret[1]);
            wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        }
        return v1;
    }
    /**
     * Why the exact Booleans were not used, where `method="auto"` fell back to the meshes.
     * @returns {string | undefined}
     */
    fallback() {
        const ret = wasm.diff_fallback(this.__wbg_ptr);
        let v1;
        if (ret[0] !== 0) {
            v1 = getStringFromWasm0(ret[0], ret[1]);
            wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        }
        return v1;
    }
    /**
     * How many removed or added regions of the mesh Booleans no deeper than `deviation()` were
     * left out.
     * @returns {number}
     */
    ignored() {
        const ret = wasm.diff_ignored(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Whether no region is in one part only, and none was left out as too shallow.
     * @returns {boolean}
     */
    is_same() {
        const ret = wasm.diff_is_same(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * `"exact"` where the kernel's Booleans made the regions, `"mesh"` where Booleans of the
     * parts' meshes did.
     * @returns {string}
     */
    method() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.diff_method(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * Inside the first part and outside the second.
     * @returns {DiffRegion[]}
     */
    removed() {
        const ret = wasm.diff_removed(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * How the difference was computed, each kind of region's count and total volume, then each
     * region's summary, at most twenty of each kind.
     * @returns {string}
     */
    summary() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.diff_summary(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * The volumes of the added, removed and common regions in mm³, and added minus removed.
     * @returns {DiffTotals}
     */
    totals() {
        const ret = wasm.diff_totals(this.__wbg_ptr);
        return DiffTotals.__wrap(ret);
    }
}
if (Symbol.dispose) Diff.prototype[Symbol.dispose] = Diff.prototype.free;

/**
 * One solid of a difference: a closed mesh in the parts' coordinates, with its measurements.
 * Each call of `points` or `triangles` gives a new list.
 */
export class DiffRegion {
    static __wrap(ptr) {
        const obj = Object.create(DiffRegion.prototype);
        obj.__wbg_ptr = ptr;
        DiffRegionFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        DiffRegionFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_diffregion_free(ptr, 0);
    }
    /**
     * @returns {BoundingBox}
     */
    bounding_box() {
        const ret = wasm.diffregion_bounding_box(this.__wbg_ptr);
        return BoundingBox.__wrap(ret);
    }
    /**
     * @returns {Float64Array}
     */
    centre() {
        const ret = wasm.diffregion_centre(this.__wbg_ptr);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * For a removed or added region of the mesh Booleans, the furthest the corners, side
     * midpoints and centres of its triangles are from the other part's mesh.
     * @returns {number | undefined}
     */
    depth() {
        const ret = wasm.diffregion_depth(this.__wbg_ptr);
        return ret[0] === 0 ? undefined : ret[1];
    }
    /**
     * The region as a part: the exact solid where the exact Booleans made it, otherwise a part
     * of mesh faces.
     * @returns {Part}
     */
    part() {
        const ret = wasm.diffregion_part(this.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Part.__wrap(ret[0]);
    }
    /**
     * In JavaScript, one flat array of x, y and z.
     * @returns {Float64Array}
     */
    points() {
        const ret = wasm.diffregion_points(this.__wbg_ptr);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * Each mesh-region face with its source faces, grouping faces of both parts on one surface.
     * Empty for an exact region.
     * @returns {RegionFace[]}
     */
    sources() {
        const ret = wasm.diffregion_sources(this.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * The region's volume, depth, centre and box, in one line.
     * @returns {string}
     */
    summary() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.diffregion_summary(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * Three point indices each, anticlockwise from outside; in JavaScript, one flat array.
     * @returns {Uint32Array}
     */
    triangles() {
        const ret = wasm.diffregion_triangles(this.__wbg_ptr);
        var v1 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {number}
     */
    volume() {
        const ret = wasm.diffregion_volume(this.__wbg_ptr);
        return ret;
    }
}
if (Symbol.dispose) DiffRegion.prototype[Symbol.dispose] = DiffRegion.prototype.free;

/**
 * The volumes of a difference's regions in mm³.
 */
export class DiffTotals {
    static __wrap(ptr) {
        const obj = Object.create(DiffTotals.prototype);
        obj.__wbg_ptr = ptr;
        DiffTotalsFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        DiffTotalsFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_difftotals_free(ptr, 0);
    }
    /**
     * @returns {number}
     */
    added() {
        const ret = wasm.difftotals_added(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number}
     */
    common() {
        const ret = wasm.difftotals_common(this.__wbg_ptr);
        return ret;
    }
    /**
     * Added minus removed.
     * @returns {number}
     */
    net() {
        const ret = wasm.difftotals_net(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number}
     */
    removed() {
        const ret = wasm.difftotals_removed(this.__wbg_ptr);
        return ret;
    }
}
if (Symbol.dispose) DiffTotals.prototype[Symbol.dispose] = DiffTotals.prototype.free;

/**
 * The nearest points of two parts or faces, the faces they are on, and the distance between
 * them, measured on the faces.
 */
export class Distance {
    static __wrap(ptr) {
        const obj = Object.create(Distance.prototype);
        obj.__wbg_ptr = ptr;
        DistanceFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        DistanceFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_distance_free(ptr, 0);
    }
    /**
     * @returns {number}
     */
    distance() {
        const ret = wasm.distance_distance(this.__wbg_ptr);
        return ret;
    }
    /**
     * The ids of the faces the points are on, in the same order.
     * @returns {string[]}
     */
    faces() {
        const ret = wasm.distance_faces(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * The point on the first part or face, then the one on the second.
     * @returns {Float64Array}
     */
    points() {
        const ret = wasm.distance_points(this.__wbg_ptr);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
}
if (Symbol.dispose) Distance.prototype[Symbol.dispose] = Distance.prototype.free;

/**
 * An edge of a part. Two edges are equal when they are the same entity of the same part.
 */
export class Edge {
    static __wrap(ptr) {
        const obj = Object.create(Edge.prototype);
        obj.__wbg_ptr = ptr;
        EdgeFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        EdgeFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_edge_free(ptr, 0);
    }
    /**
     * The axis of a circle or arc, through its centre, about which the edge runs anticlockwise;
     * none otherwise.
     * @param {Part} part
     * @returns {Axis | undefined}
     */
    axis(part) {
        _assertClass(part, Part);
        const ret = wasm.edge_axis(this.__wbg_ptr, part.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0] === 0 ? undefined : Axis.__wrap(ret[0]);
    }
    /**
     * The point half way along the edge, on the curve: for a circle or arc, not its centre,
     * which is `axis().origin()`.
     * @param {Part} part
     * @returns {Float64Array}
     */
    centre(part) {
        _assertClass(part, Part);
        const ret = wasm.edge_centre(this.__wbg_ptr, part.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * The start and end; in JavaScript, one flat array of six.
     * @param {Part} part
     * @returns {Float64Array}
     */
    ends(part) {
        _assertClass(part, Part);
        const ret = wasm.edge_ends(this.__wbg_ptr, part.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * r" Whether the two are the same, however they were found.
     * @param {Edge} other
     * @returns {boolean}
     */
    equals(other) {
        _assertClass(other, Edge);
        const ret = wasm.edge_equals(this.__wbg_ptr, other.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @param {Part} part
     * @returns {FaceList}
     */
    faces(part) {
        _assertClass(part, Part);
        const ret = wasm.edge_faces(this.__wbg_ptr, part.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return FaceList.__wrap(ret[0]);
    }
    /**
     * @returns {string}
     */
    id() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.edge_id(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * Whether one face uses the edge once, as along the edge of a sheet; a seam is not.
     * @param {Part} part
     * @returns {boolean}
     */
    is_boundary(part) {
        _assertClass(part, Part);
        const ret = wasm.edge_is_boundary(this.__wbg_ptr, part.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0] !== 0;
    }
    /**
     * Whether the two edges are circles or arcs about one axis, within their tolerances.
     * @param {Part} part
     * @param {Edge} other
     * @param {Part} [other_part]
     * @returns {boolean}
     */
    is_coaxial(part, other, other_part) {
        _assertClass(part, Part);
        _assertClass(other, Edge);
        const ret = wasm.edge_is_coaxial(this.__wbg_ptr, part.__wbg_ptr, other.__wbg_ptr, other_part);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0] !== 0;
    }
    /**
     * Whether no face uses the edge, as for an edge of a wire.
     * @param {Part} part
     * @returns {boolean}
     */
    is_free(part) {
        _assertClass(part, Part);
        const ret = wasm.edge_is_free(this.__wbg_ptr, part.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0] !== 0;
    }
    /**
     * @param {Part} part
     * @returns {CurveKind}
     */
    kind(part) {
        _assertClass(part, Part);
        const ret = wasm.edge_kind(this.__wbg_ptr, part.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0];
    }
    /**
     * @param {Part} part
     * @returns {number}
     */
    length(part) {
        _assertClass(part, Part);
        const ret = wasm.edge_length(this.__wbg_ptr, part.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0];
    }
    /**
     * The point `t` of the way along the edge, from 0 at its start to 1 at its end.
     * @param {Part} part
     * @param {number} t
     * @returns {Float64Array}
     */
    point_at(part, t) {
        _assertClass(part, Part);
        const ret = wasm.edge_point_at(this.__wbg_ptr, part.__wbg_ptr, t);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * The radius of a circle or arc; none otherwise.
     * @param {Part} part
     * @returns {number | undefined}
     */
    radius(part) {
        _assertClass(part, Part);
        const ret = wasm.edge_radius(this.__wbg_ptr, part.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        return ret[0] === 0 ? undefined : ret[1];
    }
    /**
     * @param {Part} part
     * @param {number} t
     * @returns {Float64Array}
     */
    tangent_at(part, t) {
        _assertClass(part, Part);
        const ret = wasm.edge_tangent_at(this.__wbg_ptr, part.__wbg_ptr, t);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * @returns {string}
     */
    toString() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.edge_toString(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * @param {Part} part
     * @returns {VertexList}
     */
    vertices(part) {
        _assertClass(part, Part);
        const ret = wasm.edge_vertices(this.__wbg_ptr, part.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return VertexList.__wrap(ret[0]);
    }
}
if (Symbol.dispose) Edge.prototype[Symbol.dispose] = Edge.prototype.free;

/**
 * r" A selection of edges, with selectors that each give a new selection.
 */
export class EdgeList {
    static __wrap(ptr) {
        const obj = Object.create(EdgeList.prototype);
        obj.__wbg_ptr = ptr;
        EdgeListFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        EdgeListFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_edgelist_free(ptr, 0);
    }
    /**
     * These shapes that are not among those of `other`, in order.
     * @param {EdgeList} other
     * @returns {EdgeList}
     */
    difference(other) {
        _assertClass(other, EdgeList);
        const ret = wasm.edgelist_difference(this.__wbg_ptr, other.__wbg_ptr);
        return EdgeList.__wrap(ret);
    }
    /**
     * r" Whether the two are the same, however they were found.
     * @param {EdgeList} other
     * @returns {boolean}
     */
    equals(other) {
        _assertClass(other, EdgeList);
        const ret = wasm.edgelist_equals(this.__wbg_ptr, other.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * The shapes the filter matches, in order. In Python the filter may be a function
     * given each shape, which matches where it returns a true value.
     * @param {Part} part
     * @param {Filter} filter
     * @returns {EdgeList}
     */
    filter_by(part, filter) {
        _assertClass(part, Part);
        _assertClass(filter, Filter);
        const ret = wasm.edgelist_filter_by(this.__wbg_ptr, part.__wbg_ptr, filter.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return EdgeList.__wrap(ret[0]);
    }
    /**
     * The shapes placed from `min` to `max` along the axis, both included, sorted along it.
     * @param {Part} part
     * @param {Axis} axis
     * @param {number} min
     * @param {number} max
     * @returns {EdgeList}
     */
    filter_by_position(part, axis, min, max) {
        _assertClass(part, Part);
        _assertClass(axis, Axis);
        const ret = wasm.edgelist_filter_by_position(this.__wbg_ptr, part.__wbg_ptr, axis.__wbg_ptr, min, max);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return EdgeList.__wrap(ret[0]);
    }
    /**
     * The shapes the filter does not match, in order. In Python the filter may be a
     * function given each shape, which matches where it returns a true value.
     * @param {Part} part
     * @param {Filter} filter
     * @returns {EdgeList}
     */
    filter_out(part, filter) {
        _assertClass(part, Part);
        _assertClass(filter, Filter);
        const ret = wasm.edgelist_filter_out(this.__wbg_ptr, part.__wbg_ptr, filter.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return EdgeList.__wrap(ret[0]);
    }
    /**
     * @param {number} index
     * @returns {Edge | undefined}
     */
    get(index) {
        const ret = wasm.edgelist_get(this.__wbg_ptr, index);
        return ret === 0 ? undefined : Edge.__wrap(ret);
    }
    /**
     * Groups at the same place along the axis, in order along it.
     * @param {Part} part
     * @param {Axis} axis
     * @returns {EdgeList[]}
     */
    group_along(part, axis) {
        _assertClass(part, Part);
        _assertClass(axis, Axis);
        const ret = wasm.edgelist_group_along(this.__wbg_ptr, part.__wbg_ptr, axis.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * Groups of equal measure, in order.
     * @param {Part} part
     * @param {SortBy} by
     * @returns {EdgeList[]}
     */
    group_by(part, by) {
        _assertClass(part, Part);
        _assertClass(by, SortBy);
        const ret = wasm.edgelist_group_by(this.__wbg_ptr, part.__wbg_ptr, by.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * The ones furthest along the axis.
     * @param {Part} part
     * @param {Axis} axis
     * @returns {EdgeList}
     */
    highest(part, axis) {
        _assertClass(part, Part);
        _assertClass(axis, Axis);
        const ret = wasm.edgelist_highest(this.__wbg_ptr, part.__wbg_ptr, axis.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return EdgeList.__wrap(ret[0]);
    }
    /**
     * @returns {string[]}
     */
    ids() {
        const ret = wasm.edgelist_ids(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {number}
     */
    get length() {
        const ret = wasm.edgelist_length(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * The ones least far along the axis.
     * @param {Part} part
     * @param {Axis} axis
     * @returns {EdgeList}
     */
    lowest(part, axis) {
        _assertClass(part, Part);
        _assertClass(axis, Axis);
        const ret = wasm.edgelist_lowest(this.__wbg_ptr, part.__wbg_ptr, axis.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return EdgeList.__wrap(ret[0]);
    }
    constructor() {
        const ret = wasm.edgelist_new();
        this.__wbg_ptr = ret;
        EdgeListFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * @param {Part} part
     * @param {CurveKind} kind
     * @returns {EdgeList}
     */
    of_kind(part, kind) {
        _assertClass(part, Part);
        const ret = wasm.edgelist_of_kind(this.__wbg_ptr, part.__wbg_ptr, kind);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return EdgeList.__wrap(ret[0]);
    }
    /**
     * r" The straight edges along the axis either way.
     * @param {Part} part
     * @param {Axis} axis
     * @returns {EdgeList}
     */
    parallel_to(part, axis) {
        _assertClass(part, Part);
        _assertClass(axis, Axis);
        const ret = wasm.edgelist_parallel_to(this.__wbg_ptr, part.__wbg_ptr, axis.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return EdgeList.__wrap(ret[0]);
    }
    /**
     * r" The edges that lie in a plane parallel to the plane.
     * @param {Part} part
     * @param {Plane} plane
     * @returns {EdgeList}
     */
    parallel_to_plane(part, plane) {
        _assertClass(part, Part);
        _assertClass(plane, Plane);
        const ret = wasm.edgelist_parallel_to_plane(this.__wbg_ptr, part.__wbg_ptr, plane.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return EdgeList.__wrap(ret[0]);
    }
    /**
     * r" Adds a copy of `item`, which stays usable.
     * @param {Edge} item
     */
    push(item) {
        _assertClass(item, Edge);
        wasm.edgelist_push(this.__wbg_ptr, item.__wbg_ptr);
    }
    /**
     * @returns {EdgeList}
     */
    reversed() {
        const ret = wasm.edgelist_reversed(this.__wbg_ptr);
        return EdgeList.__wrap(ret);
    }
    /**
     * Sorted by how far each one's centre is along the axis.
     * @param {Part} part
     * @param {Axis} axis
     * @returns {EdgeList}
     */
    sort_along(part, axis) {
        _assertClass(part, Part);
        _assertClass(axis, Axis);
        const ret = wasm.edgelist_sort_along(this.__wbg_ptr, part.__wbg_ptr, axis.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return EdgeList.__wrap(ret[0]);
    }
    /**
     * @param {Part} part
     * @param {SortBy} by
     * @returns {EdgeList}
     */
    sort_by(part, by) {
        _assertClass(part, Part);
        _assertClass(by, SortBy);
        const ret = wasm.edgelist_sort_by(this.__wbg_ptr, part.__wbg_ptr, by.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return EdgeList.__wrap(ret[0]);
    }
    /**
     * @returns {Edge[]}
     */
    to_array() {
        const ret = wasm.edgelist_to_array(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * These shapes, then those of `other` that are not among them, in order.
     * @param {EdgeList} other
     * @returns {EdgeList}
     */
    union(other) {
        _assertClass(other, EdgeList);
        const ret = wasm.edgelist_union(this.__wbg_ptr, other.__wbg_ptr);
        return EdgeList.__wrap(ret);
    }
}
if (Symbol.dispose) EdgeList.prototype[Symbol.dispose] = EdgeList.prototype.free;

/**
 * What a spline does at one of its ends.
 */
export class EndCondition {
    static __wrap(ptr) {
        const obj = Object.create(EndCondition.prototype);
        obj.__wbg_ptr = ptr;
        EndConditionFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        EndConditionFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_endcondition_free(ptr, 0);
    }
    /**
     * The derivative of the polynomial through the points nearest the end, one more than the
     * degree, at their parameters.
     * @returns {EndCondition}
     */
    static get ESTIMATED() {
        const ret = wasm.endcondition___constant_ESTIMATED();
        return EndCondition.__wrap(ret);
    }
    /**
     * @returns {EndCondition}
     */
    static get FREE() {
        const ret = wasm.endcondition___constant_FREE();
        return EndCondition.__wrap(ret);
    }
    /**
     * This derivative, with respect to the parameters.
     * @param {Float64Array} derivative
     * @returns {EndCondition}
     */
    static derivative(derivative) {
        const ptr0 = passArrayF64ToWasm0(derivative, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.endcondition_derivative(ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return EndCondition.__wrap(ret[0]);
    }
}
if (Symbol.dispose) EndCondition.prototype[Symbol.dispose] = EndCondition.prototype.free;

/**
 * A face of a part. Two faces are equal when they are the same entity of the same part.
 */
export class Face {
    static __wrap(ptr) {
        const obj = Object.create(Face.prototype);
        obj.__wbg_ptr = ptr;
        FaceFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        FaceFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_face_free(ptr, 0);
    }
    /**
     * How far round its axis, in degrees, a face of a cylinder, cone, sphere, torus or surface
     * of revolution turns; none otherwise.
     * @param {Part} part
     * @returns {number | undefined}
     */
    angular_range(part) {
        _assertClass(part, Part);
        const ret = wasm.face_angular_range(this.__wbg_ptr, part.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        return ret[0] === 0 ? undefined : ret[1];
    }
    /**
     * @param {Part} part
     * @returns {number}
     */
    area(part) {
        _assertClass(part, Part);
        const ret = wasm.face_area(this.__wbg_ptr, part.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0];
    }
    /**
     * The axis of a cylinder, cone, torus or surface of revolution, its origin where the centre of
     * the face's bounding box is nearest; none otherwise.
     * @param {Part} part
     * @returns {Axis | undefined}
     */
    axis(part) {
        _assertClass(part, Part);
        const ret = wasm.face_axis(this.__wbg_ptr, part.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0] === 0 ? undefined : Axis.__wrap(ret[0]);
    }
    /**
     * @param {Part} part
     * @returns {BoundingBox}
     */
    bounding_box(part) {
        _assertClass(part, Part);
        const ret = wasm.face_bounding_box(this.__wbg_ptr, part.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return BoundingBox.__wrap(ret[0]);
    }
    /**
     * @param {Part} part
     * @returns {Float64Array}
     */
    centre(part) {
        _assertClass(part, Part);
        const ret = wasm.face_centre(this.__wbg_ptr, part.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * The point of the face nearest `p`: on its edges where the nearest point of its surface is
     * outside it.
     * @param {Part} part
     * @param {Float64Array} p
     * @returns {Float64Array}
     */
    closest_point(part, p) {
        _assertClass(part, Part);
        const ptr0 = passArrayF64ToWasm0(p, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.face_closest_point(this.__wbg_ptr, part.__wbg_ptr, ptr0, len0);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v2 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v2;
    }
    /**
     * @param {Part} part
     * @returns {Float64Array | undefined}
     */
    colour(part) {
        _assertClass(part, Part);
        const ret = wasm.face_colour(this.__wbg_ptr, part.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        let v1;
        if (ret[0] !== 0) {
            v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
            wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        }
        return v1;
    }
    /**
     * Which way the face bends against its outward normal; none for a mesh face or a surface
     * with no second derivatives.
     * @param {Part} part
     * @returns {Curvature | undefined}
     */
    curvature(part) {
        _assertClass(part, Part);
        const ret = wasm.face_curvature(this.__wbg_ptr, part.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0] === 5 ? undefined : ret[0];
    }
    /**
     * The nearest points of this face and another, of this part or another, measured on the
     * faces.
     * @param {Part} part
     * @param {Face} other
     * @param {Part} [other_part]
     * @returns {Distance}
     */
    distance_to(part, other, other_part) {
        _assertClass(part, Part);
        _assertClass(other, Face);
        const ret = wasm.face_distance_to(this.__wbg_ptr, part.__wbg_ptr, other.__wbg_ptr, other_part);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Distance.__wrap(ret[0]);
    }
    /**
     * @param {Part} part
     * @returns {EdgeList}
     */
    edges(part) {
        _assertClass(part, Part);
        const ret = wasm.face_edges(this.__wbg_ptr, part.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return EdgeList.__wrap(ret[0]);
    }
    /**
     * r" Whether the two are the same, however they were found.
     * @param {Face} other
     * @returns {boolean}
     */
    equals(other) {
        _assertClass(other, Face);
        const ret = wasm.face_equals(this.__wbg_ptr, other.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * The lowest and highest positions of the face's points along the axis, from its origin.
     * @param {Part} part
     * @param {Axis} axis
     * @returns {Float64Array}
     */
    extent_along(part, axis) {
        _assertClass(part, Part);
        _assertClass(axis, Axis);
        const ret = wasm.face_extent_along(this.__wbg_ptr, part.__wbg_ptr, axis.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * @returns {string}
     */
    id() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.face_id(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * Whether the two faces turn about one axis, within their tolerances over the box round
     * both; a sphere turns about every axis through its centre.
     * @param {Part} part
     * @param {Face} other
     * @param {Part} [other_part]
     * @returns {boolean}
     */
    is_coaxial(part, other, other_part) {
        _assertClass(part, Part);
        _assertClass(other, Face);
        const ret = wasm.face_is_coaxial(this.__wbg_ptr, part.__wbg_ptr, other.__wbg_ptr, other_part);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0] !== 0;
    }
    /**
     * @param {Part} part
     * @returns {SurfaceKind}
     */
    kind(part) {
        _assertClass(part, Part);
        const ret = wasm.face_kind(this.__wbg_ptr, part.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0];
    }
    /**
     * The normal at the face's centre, pointing out of the part.
     * @param {Part} part
     * @returns {Float64Array}
     */
    normal(part) {
        _assertClass(part, Part);
        const ret = wasm.face_normal(this.__wbg_ptr, part.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * The normal at the point of the face nearest `p`.
     * @param {Part} part
     * @param {Float64Array} p
     * @returns {Float64Array}
     */
    normal_at(part, p) {
        _assertClass(part, Part);
        const ptr0 = passArrayF64ToWasm0(p, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.face_normal_at(this.__wbg_ptr, part.__wbg_ptr, ptr0, len0);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v2 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v2;
    }
    /**
     * The face's plane, for a flat face.
     * @param {Part} part
     * @returns {Plane}
     */
    plane(part) {
        _assertClass(part, Part);
        const ret = wasm.face_plane(this.__wbg_ptr, part.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Plane.__wrap(ret[0]);
    }
    /**
     * The radius of a cylinder or sphere; none otherwise.
     * @param {Part} part
     * @returns {number | undefined}
     */
    radius(part) {
        _assertClass(part, Part);
        const ret = wasm.face_radius(this.__wbg_ptr, part.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        return ret[0] === 0 ? undefined : ret[1];
    }
    /**
     * @returns {string}
     */
    toString() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.face_toString(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * @param {Part} part
     * @returns {VertexList}
     */
    vertices(part) {
        _assertClass(part, Part);
        const ret = wasm.face_vertices(this.__wbg_ptr, part.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return VertexList.__wrap(ret[0]);
    }
}
if (Symbol.dispose) Face.prototype[Symbol.dispose] = Face.prototype.free;

/**
 * How a face of one part is in another, as `match_faces` finds it.
 * @enum {0 | 1 | 2 | 3 | 4 | 5 | 6 | 7}
 */
export const FaceChange = Object.freeze({
    /**
     * One face each side, on one surface, facing the same way, with the same edges, and a point
     * inside the first inside the second.
     */
    Identical: 0, "0": "Identical",
    /**
     * One face each side, on one surface, facing the same way, that are not `Identical`.
     */
    Reshaped: 1, "1": "Reshaped",
    /**
     * One face each side, on one surface, facing opposite ways.
     */
    Flipped: 2, "2": "Flipped",
    /**
     * One face of the first part on the surface of several of the second.
     */
    Split: 3, "3": "Split",
    /**
     * Several faces of the first part on the surface of one of the second.
     */
    Merged: 4, "4": "Merged",
    /**
     * Several faces each side on surfaces they share.
     */
    Regrouped: 5, "5": "Regrouped",
    /**
     * A face of the second part on no surface of the first.
     */
    Added: 6, "6": "Added",
    /**
     * A face of the first part on no surface of the second.
     */
    Removed: 7, "7": "Removed",
});

/**
 * r" A selection of faces, with selectors that each give a new selection.
 */
export class FaceList {
    static __wrap(ptr) {
        const obj = Object.create(FaceList.prototype);
        obj.__wbg_ptr = ptr;
        FaceListFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        FaceListFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_facelist_free(ptr, 0);
    }
    /**
     * These shapes that are not among those of `other`, in order.
     * @param {FaceList} other
     * @returns {FaceList}
     */
    difference(other) {
        _assertClass(other, FaceList);
        const ret = wasm.facelist_difference(this.__wbg_ptr, other.__wbg_ptr);
        return FaceList.__wrap(ret);
    }
    /**
     * r" Whether the two are the same, however they were found.
     * @param {FaceList} other
     * @returns {boolean}
     */
    equals(other) {
        _assertClass(other, FaceList);
        const ret = wasm.facelist_equals(this.__wbg_ptr, other.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * The shapes the filter matches, in order. In Python the filter may be a function
     * given each shape, which matches where it returns a true value.
     * @param {Part} part
     * @param {Filter} filter
     * @returns {FaceList}
     */
    filter_by(part, filter) {
        _assertClass(part, Part);
        _assertClass(filter, Filter);
        const ret = wasm.facelist_filter_by(this.__wbg_ptr, part.__wbg_ptr, filter.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return FaceList.__wrap(ret[0]);
    }
    /**
     * The shapes placed from `min` to `max` along the axis, both included, sorted along it.
     * @param {Part} part
     * @param {Axis} axis
     * @param {number} min
     * @param {number} max
     * @returns {FaceList}
     */
    filter_by_position(part, axis, min, max) {
        _assertClass(part, Part);
        _assertClass(axis, Axis);
        const ret = wasm.facelist_filter_by_position(this.__wbg_ptr, part.__wbg_ptr, axis.__wbg_ptr, min, max);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return FaceList.__wrap(ret[0]);
    }
    /**
     * The shapes the filter does not match, in order. In Python the filter may be a
     * function given each shape, which matches where it returns a true value.
     * @param {Part} part
     * @param {Filter} filter
     * @returns {FaceList}
     */
    filter_out(part, filter) {
        _assertClass(part, Part);
        _assertClass(filter, Filter);
        const ret = wasm.facelist_filter_out(this.__wbg_ptr, part.__wbg_ptr, filter.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return FaceList.__wrap(ret[0]);
    }
    /**
     * @param {number} index
     * @returns {Face | undefined}
     */
    get(index) {
        const ret = wasm.facelist_get(this.__wbg_ptr, index);
        return ret === 0 ? undefined : Face.__wrap(ret);
    }
    /**
     * Groups at the same place along the axis, in order along it.
     * @param {Part} part
     * @param {Axis} axis
     * @returns {FaceList[]}
     */
    group_along(part, axis) {
        _assertClass(part, Part);
        _assertClass(axis, Axis);
        const ret = wasm.facelist_group_along(this.__wbg_ptr, part.__wbg_ptr, axis.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * Groups of equal measure, in order.
     * @param {Part} part
     * @param {SortBy} by
     * @returns {FaceList[]}
     */
    group_by(part, by) {
        _assertClass(part, Part);
        _assertClass(by, SortBy);
        const ret = wasm.facelist_group_by(this.__wbg_ptr, part.__wbg_ptr, by.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * The ones furthest along the axis.
     * @param {Part} part
     * @param {Axis} axis
     * @returns {FaceList}
     */
    highest(part, axis) {
        _assertClass(part, Part);
        _assertClass(axis, Axis);
        const ret = wasm.facelist_highest(this.__wbg_ptr, part.__wbg_ptr, axis.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return FaceList.__wrap(ret[0]);
    }
    /**
     * @returns {string[]}
     */
    ids() {
        const ret = wasm.facelist_ids(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {number}
     */
    get length() {
        const ret = wasm.facelist_length(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * The ones least far along the axis.
     * @param {Part} part
     * @param {Axis} axis
     * @returns {FaceList}
     */
    lowest(part, axis) {
        _assertClass(part, Part);
        _assertClass(axis, Axis);
        const ret = wasm.facelist_lowest(this.__wbg_ptr, part.__wbg_ptr, axis.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return FaceList.__wrap(ret[0]);
    }
    constructor() {
        const ret = wasm.facelist_new();
        this.__wbg_ptr = ret;
        FaceListFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * @param {Part} part
     * @param {SurfaceKind} kind
     * @returns {FaceList}
     */
    of_kind(part, kind) {
        _assertClass(part, Part);
        const ret = wasm.facelist_of_kind(this.__wbg_ptr, part.__wbg_ptr, kind);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return FaceList.__wrap(ret[0]);
    }
    /**
     * r" The flat faces whose normal is along the axis either way.
     * @param {Part} part
     * @param {Axis} axis
     * @returns {FaceList}
     */
    parallel_to(part, axis) {
        _assertClass(part, Part);
        _assertClass(axis, Axis);
        const ret = wasm.facelist_parallel_to(this.__wbg_ptr, part.__wbg_ptr, axis.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return FaceList.__wrap(ret[0]);
    }
    /**
     * r" The flat faces parallel to the plane.
     * @param {Part} part
     * @param {Plane} plane
     * @returns {FaceList}
     */
    parallel_to_plane(part, plane) {
        _assertClass(part, Part);
        _assertClass(plane, Plane);
        const ret = wasm.facelist_parallel_to_plane(this.__wbg_ptr, part.__wbg_ptr, plane.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return FaceList.__wrap(ret[0]);
    }
    /**
     * r" Adds a copy of `item`, which stays usable.
     * @param {Face} item
     */
    push(item) {
        _assertClass(item, Face);
        wasm.facelist_push(this.__wbg_ptr, item.__wbg_ptr);
    }
    /**
     * @returns {FaceList}
     */
    reversed() {
        const ret = wasm.facelist_reversed(this.__wbg_ptr);
        return FaceList.__wrap(ret);
    }
    /**
     * Sorted by how far each one's centre is along the axis.
     * @param {Part} part
     * @param {Axis} axis
     * @returns {FaceList}
     */
    sort_along(part, axis) {
        _assertClass(part, Part);
        _assertClass(axis, Axis);
        const ret = wasm.facelist_sort_along(this.__wbg_ptr, part.__wbg_ptr, axis.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return FaceList.__wrap(ret[0]);
    }
    /**
     * @param {Part} part
     * @param {SortBy} by
     * @returns {FaceList}
     */
    sort_by(part, by) {
        _assertClass(part, Part);
        _assertClass(by, SortBy);
        const ret = wasm.facelist_sort_by(this.__wbg_ptr, part.__wbg_ptr, by.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return FaceList.__wrap(ret[0]);
    }
    /**
     * @returns {Face[]}
     */
    to_array() {
        const ret = wasm.facelist_to_array(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * These shapes, then those of `other` that are not among them, in order.
     * @param {FaceList} other
     * @returns {FaceList}
     */
    union(other) {
        _assertClass(other, FaceList);
        const ret = wasm.facelist_union(this.__wbg_ptr, other.__wbg_ptr);
        return FaceList.__wrap(ret);
    }
}
if (Symbol.dispose) FaceList.prototype[Symbol.dispose] = FaceList.prototype.free;

/**
 * Faces of two parts that are the same, or a face of one alone, and how it changed.
 */
export class FaceMatch {
    static __wrap(ptr) {
        const obj = Object.create(FaceMatch.prototype);
        obj.__wbg_ptr = ptr;
        FaceMatchFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        FaceMatchFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_facematch_free(ptr, 0);
    }
    /**
     * @returns {FaceChange}
     */
    change() {
        const ret = wasm.facematch_change(this.__wbg_ptr);
        return ret;
    }
    /**
     * The ids of the faces of the first part, the one `match_faces` was called on, for 0, or of
     * the second for 1, each in key order.
     * @param {number} part
     * @returns {string[]}
     */
    faces(part) {
        const ret = wasm.facematch_faces(this.__wbg_ptr, part);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
}
if (Symbol.dispose) FaceMatch.prototype[Symbol.dispose] = FaceMatch.prototype.free;

export class FeatureDiagnostic {
    static __wrap(ptr) {
        const obj = Object.create(FeatureDiagnostic.prototype);
        obj.__wbg_ptr = ptr;
        FeatureDiagnosticFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        FeatureDiagnosticFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_featurediagnostic_free(ptr, 0);
    }
    /**
     * @returns {string}
     */
    entity() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.featurediagnostic_entity(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * @returns {string}
     */
    message() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.featurediagnostic_message(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * @returns {FeatureStage}
     */
    stage() {
        const ret = wasm.featurediagnostic_stage(this.__wbg_ptr);
        return ret;
    }
}
if (Symbol.dispose) FeatureDiagnostic.prototype[Symbol.dispose] = FeatureDiagnostic.prototype.free;

export class FeatureFaces {
    static __wrap(ptr) {
        const obj = Object.create(FeatureFaces.prototype);
        obj.__wbg_ptr = ptr;
        FeatureFacesFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        FeatureFacesFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_featurefaces_free(ptr, 0);
    }
    /**
     * @returns {string[]}
     */
    faces() {
        const ret = wasm.featurefaces_faces(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
}
if (Symbol.dispose) FeatureFaces.prototype[Symbol.dispose] = FeatureFaces.prototype.free;

/**
 * @enum {0 | 1 | 2}
 */
export const FeatureStage = Object.freeze({
    Hints: 0, "0": "Hints",
    Groups: 1, "1": "Groups",
    Approaches: 2, "2": "Approaches",
});

/**
 * Holes and thin walls found in one part.
 */
export class Features {
    static __wrap(ptr) {
        const obj = Object.create(Features.prototype);
        obj.__wbg_ptr = ptr;
        FeaturesFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        FeaturesFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_features_free(ptr, 0);
    }
    /**
     * @param {Part} part
     * @returns {boolean}
     */
    belongs_to(part) {
        _assertClass(part, Part);
        const ret = wasm.features_belongs_to(this.__wbg_ptr, part.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {HoleList}
     */
    holes() {
        const ret = wasm.features_holes(this.__wbg_ptr);
        return HoleList.__wrap(ret);
    }
    /**
     * @returns {FeatureFaces[]}
     */
    occluded() {
        const ret = wasm.features_occluded(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Pocket[]}
     */
    pockets() {
        const ret = wasm.features_pockets(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {FeatureDiagnostic[]}
     */
    preparation_skipped() {
        const ret = wasm.features_preparation_skipped(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {SharpCorner[]}
     */
    sharp_corners() {
        const ret = wasm.features_sharp_corners(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {string[]}
     */
    skipped() {
        const ret = wasm.features_skipped(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {ThinWallList}
     */
    thin_walls() {
        const ret = wasm.features_thin_walls(this.__wbg_ptr);
        return ThinWallList.__wrap(ret);
    }
    /**
     * @returns {Thread[]}
     */
    threads() {
        const ret = wasm.features_threads(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
}
if (Symbol.dispose) Features.prototype[Symbol.dispose] = Features.prototype.free;

/**
 * The cross section of `Part.fillet_between`: an arc of the ball, or the straight line between
 * its two contacts.
 * @enum {0 | 1}
 */
export const FilletSection = Object.freeze({
    Circle: 0, "0": "Circle",
    Flat: 1, "1": "Flat",
});

/**
 * Which side of a face the ball of `Part.fillet_between` is on: `Front` is the side the face's
 * outward normal points to.
 * @enum {0 | 1}
 */
export const FilletSide = Object.freeze({
    Front: 0, "0": "Front",
    Back: 1, "1": "Back",
});

/**
 * What a selection keeps.
 */
export class Filter {
    static __wrap(ptr) {
        const obj = Object.create(Filter.prototype);
        obj.__wbg_ptr = ptr;
        FilterFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        FilterFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_filter_free(ptr, 0);
    }
    /**
     * @param {CurveKind} kind
     * @returns {Filter}
     */
    static curve(kind) {
        const ret = wasm.filter_curve(kind);
        return Filter.__wrap(ret);
    }
    /**
     * Flat faces whose normal, and straight edges whose direction, is along the axis either way.
     * @param {Axis} axis
     * @returns {Filter}
     */
    static parallel(axis) {
        _assertClass(axis, Axis);
        const ret = wasm.filter_parallel(axis.__wbg_ptr);
        return Filter.__wrap(ret);
    }
    /**
     * Flat faces parallel to the plane, and edges that lie in a plane parallel to it.
     * @param {Plane} plane
     * @returns {Filter}
     */
    static parallel_to_plane(plane) {
        _assertClass(plane, Plane);
        const ret = wasm.filter_parallel_to_plane(plane.__wbg_ptr);
        return Filter.__wrap(ret);
    }
    /**
     * @param {SurfaceKind} kind
     * @returns {Filter}
     */
    static surface(kind) {
        const ret = wasm.filter_surface(kind);
        return Filter.__wrap(ret);
    }
}
if (Symbol.dispose) Filter.prototype[Symbol.dispose] = Filter.prototype.free;

/**
 * Parts and groups of parts under one name: an assembly in a STEP file.
 */
export class Group {
    static __wrap(ptr) {
        const obj = Object.create(Group.prototype);
        obj.__wbg_ptr = ptr;
        GroupFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        GroupFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_group_free(ptr, 0);
    }
    /**
     * An independent fork of the part at this position.
     * @param {number} index
     * @returns {Part}
     */
    fork_part(index) {
        const ret = wasm.group_fork_part(this.__wbg_ptr, index);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Part.__wrap(ret[0]);
    }
    /**
     * Returns independently editable forks of the direct parts in order.
     * @returns {Part[]}
     */
    fork_parts() {
        const ret = wasm.group_fork_parts(this.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Group[]}
     */
    groups() {
        const ret = wasm.group_groups(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {string}
     */
    name() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.group_name(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * @param {string} name
     */
    constructor(name) {
        const ptr0 = passStringToWasm0(name, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.group_new(ptr0, len0);
        this.__wbg_ptr = ret;
        GroupFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * @returns {number}
     */
    num_parts() {
        const ret = wasm.group_num_parts(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * The group with the other group added as its last member.
     * @param {Group} group
     * @returns {Group}
     */
    with_group(group) {
        _assertClass(group, Group);
        const ret = wasm.group_with_group(this.__wbg_ptr, group.__wbg_ptr);
        return Group.__wrap(ret);
    }
    /**
     * The group with the part added as its last member.
     * @param {Part} part
     * @returns {Group}
     */
    with_part(part) {
        _assertClass(part, Part);
        const ret = wasm.group_with_part(this.__wbg_ptr, part.__wbg_ptr);
        return Group.__wrap(ret);
    }
}
if (Symbol.dispose) Group.prototype[Symbol.dispose] = Group.prototype.free;

/**
 * A hole found in a part.
 */
export class Hole {
    static __wrap(ptr) {
        const obj = Object.create(Hole.prototype);
        obj.__wbg_ptr = ptr;
        HoleFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        HoleFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_hole_free(ptr, 0);
    }
    /**
     * @returns {Axis}
     */
    axis() {
        const ret = wasm.hole_axis(this.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Axis.__wrap(ret[0]);
    }
    /**
     * @param {Part} part
     * @returns {boolean}
     */
    belongs_to(part) {
        _assertClass(part, Part);
        const ret = wasm.hole_belongs_to(this.__wbg_ptr, part.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {number}
     */
    depth() {
        const ret = wasm.hole_depth(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number}
     */
    diameter() {
        const ret = wasm.hole_diameter(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {Float64Array}
     */
    entry() {
        const ret = wasm.hole_entry(this.__wbg_ptr);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * @returns {boolean}
     */
    entry_occluded() {
        const ret = wasm.hole_entry_occluded(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {boolean}
     */
    exit_occluded() {
        const ret = wasm.hole_exit_occluded(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {FaceList}
     */
    faces() {
        const ret = wasm.hole_faces(this.__wbg_ptr);
        return FaceList.__wrap(ret);
    }
    /**
     * @returns {string}
     */
    kind() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.hole_kind(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * @returns {HoleStep[]}
     */
    steps() {
        const ret = wasm.hole_steps(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
}
if (Symbol.dispose) Hole.prototype[Symbol.dispose] = Hole.prototype.free;

/**
 * r" A list of the class, filled by `push`, which leaves each value usable.
 */
export class HoleList {
    static __wrap(ptr) {
        const obj = Object.create(HoleList.prototype);
        obj.__wbg_ptr = ptr;
        HoleListFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        HoleListFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_holelist_free(ptr, 0);
    }
    /**
     * @param {number} index
     * @returns {Hole | undefined}
     */
    get(index) {
        const ret = wasm.holelist_get(this.__wbg_ptr, index);
        return ret === 0 ? undefined : Hole.__wrap(ret);
    }
    /**
     * @returns {number}
     */
    get length() {
        const ret = wasm.holelist_length(this.__wbg_ptr);
        return ret >>> 0;
    }
    constructor() {
        const ret = wasm.holelist_new();
        this.__wbg_ptr = ret;
        HoleListFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * r" Adds a copy of `item`, which stays usable.
     * @param {Hole} item
     */
    push(item) {
        _assertClass(item, Hole);
        wasm.holelist_push(this.__wbg_ptr, item.__wbg_ptr);
    }
    /**
     * @returns {Hole[]}
     */
    to_array() {
        const ret = wasm.holelist_to_array(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
}
if (Symbol.dispose) HoleList.prototype[Symbol.dispose] = HoleList.prototype.free;

/**
 * One section of a hole, in order from its entry.
 */
export class HoleStep {
    static __wrap(ptr) {
        const obj = Object.create(HoleStep.prototype);
        obj.__wbg_ptr = ptr;
        HoleStepFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        HoleStepFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_holestep_free(ptr, 0);
    }
    /**
     * @param {Part} part
     * @returns {boolean}
     */
    belongs_to(part) {
        _assertClass(part, Part);
        const ret = wasm.holestep_belongs_to(this.__wbg_ptr, part.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {number | undefined}
     */
    depth() {
        const ret = wasm.holestep_depth(this.__wbg_ptr);
        return ret[0] === 0 ? undefined : ret[1];
    }
    /**
     * @returns {FaceList}
     */
    faces() {
        const ret = wasm.holestep_faces(this.__wbg_ptr);
        return FaceList.__wrap(ret);
    }
    /**
     * @returns {number | undefined}
     */
    half_angle() {
        const ret = wasm.holestep_half_angle(this.__wbg_ptr);
        return ret[0] === 0 ? undefined : ret[1];
    }
    /**
     * @returns {string}
     */
    kind() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.holestep_kind(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * @returns {number}
     */
    length() {
        const ret = wasm.holestep_length(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number | undefined}
     */
    max_radius() {
        const ret = wasm.holestep_max_radius(this.__wbg_ptr);
        return ret[0] === 0 ? undefined : ret[1];
    }
    /**
     * @returns {number | undefined}
     */
    min_radius() {
        const ret = wasm.holestep_min_radius(this.__wbg_ptr);
        return ret[0] === 0 ? undefined : ret[1];
    }
    /**
     * @returns {number}
     */
    start() {
        const ret = wasm.holestep_start(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number | undefined}
     */
    tip_angle() {
        const ret = wasm.holestep_tip_angle(this.__wbg_ptr);
        return ret[0] === 0 ? undefined : ret[1];
    }
}
if (Symbol.dispose) HoleStep.prototype[Symbol.dispose] = HoleStep.prototype.free;

/**
 * What `imprint` made, as entities of the imprinted part.
 */
export class Imprinted {
    static __wrap(ptr) {
        const obj = Object.create(Imprinted.prototype);
        obj.__wbg_ptr = ptr;
        ImprintedFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        ImprintedFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_imprinted_free(ptr, 0);
    }
    /**
     * The edges along the other part's faces and edges.
     * @returns {EdgeList}
     */
    edges() {
        const ret = wasm.imprinted_edges(this.__wbg_ptr);
        return EdgeList.__wrap(ret);
    }
    /**
     * The pieces of each face cut.
     * @returns {FaceList}
     */
    faces() {
        const ret = wasm.imprinted_faces(this.__wbg_ptr);
        return FaceList.__wrap(ret);
    }
}
if (Symbol.dispose) Imprinted.prototype[Symbol.dispose] = Imprinted.prototype.free;

export class Inspection {
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        InspectionFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_inspection_free(ptr, 0);
    }
    /**
     * @param {Part} part
     * @param {Location} placement
     * @returns {number}
     */
    add_part(part, placement) {
        _assertClass(part, Part);
        _assertClass(placement, Location);
        const ret = wasm.inspection_add_part(this.__wbg_ptr, part.__wbg_ptr, placement.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @param {Axis} axis
     * @param {number | null} [occurrence]
     * @returns {number}
     */
    axis(axis, occurrence) {
        _assertClass(axis, Axis);
        const ret = wasm.inspection_axis(this.__wbg_ptr, axis.__wbg_ptr, !isLikeNone(occurrence), isLikeNone(occurrence) ? 0 : occurrence);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0] >>> 0;
    }
    clear_pairs() {
        wasm.inspection_clear_pairs(this.__wbg_ptr);
    }
    /**
     * @param {number} occurrence
     * @param {string} entity
     * @param {number} u
     * @returns {number}
     */
    edge_point(occurrence, entity, u) {
        const ptr0 = passStringToWasm0(entity, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.inspection_edge_point(this.__wbg_ptr, occurrence, ptr0, len0, u);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0] >>> 0;
    }
    /**
     * @param {number} occurrence
     * @param {string} entity
     * @returns {number}
     */
    entity(occurrence, entity) {
        const ptr0 = passStringToWasm0(entity, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.inspection_entity(this.__wbg_ptr, occurrence, ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0] >>> 0;
    }
    /**
     * @param {number} occurrence
     * @param {string} entity
     * @param {Float64Array} uv
     * @returns {number}
     */
    face_point(occurrence, entity, uv) {
        const ptr0 = passStringToWasm0(entity, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ptr1 = passArrayF64ToWasm0(uv, wasm.__wbindgen_malloc);
        const len1 = WASM_VECTOR_LEN;
        const ret = wasm.inspection_face_point(this.__wbg_ptr, occurrence, ptr0, len0, ptr1, len1);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0] >>> 0;
    }
    /**
     * @param {number} search
     * @param {number} integration
     */
    limits(search, integration) {
        const ret = wasm.inspection_limits(this.__wbg_ptr, search, integration);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * @param {boolean} enabled
     */
    maximum(enabled) {
        wasm.inspection_maximum(this.__wbg_ptr, enabled);
    }
    constructor() {
        const ret = wasm.inspection_new();
        this.__wbg_ptr = ret;
        InspectionFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * @param {number} first
     * @param {number} second
     */
    pair(first, second) {
        const ret = wasm.inspection_pair(this.__wbg_ptr, first, second);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * @param {number} occurrence
     * @returns {number}
     */
    part(occurrence) {
        const ret = wasm.inspection_part(this.__wbg_ptr, occurrence);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0] >>> 0;
    }
    /**
     * @param {Path} path
     * @param {number | null} [occurrence]
     * @returns {number}
     */
    path(path, occurrence) {
        _assertClass(path, Path);
        const ret = wasm.inspection_path(this.__wbg_ptr, path.__wbg_ptr, !isLikeNone(occurrence), isLikeNone(occurrence) ? 0 : occurrence);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0] >>> 0;
    }
    /**
     * @param {Plane} plane
     * @param {number | null} [occurrence]
     * @returns {number}
     */
    plane(plane, occurrence) {
        _assertClass(plane, Plane);
        const ret = wasm.inspection_plane(this.__wbg_ptr, plane.__wbg_ptr, !isLikeNone(occurrence), isLikeNone(occurrence) ? 0 : occurrence);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0] >>> 0;
    }
    /**
     * @param {Float64Array} point
     * @param {number | null} [occurrence]
     * @returns {number}
     */
    point(point, occurrence) {
        const ptr0 = passArrayF64ToWasm0(point, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.inspection_point(this.__wbg_ptr, ptr0, len0, !isLikeNone(occurrence), isLikeNone(occurrence) ? 0 : occurrence);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0] >>> 0;
    }
    /**
     * Increments left out keep their current values.
     * @param {number} significant_figures
     * @param {number | null} [length_increment]
     * @param {number | null} [area_increment]
     * @param {number | null} [volume_increment]
     * @param {number | null} [angle_increment]
     */
    precision(significant_figures, length_increment, area_increment, volume_increment, angle_increment) {
        wasm.inspection_precision(this.__wbg_ptr, significant_figures, !isLikeNone(length_increment), isLikeNone(length_increment) ? 0 : length_increment, !isLikeNone(area_increment), isLikeNone(area_increment) ? 0 : area_increment, !isLikeNone(volume_increment), isLikeNone(volume_increment) ? 0 : volume_increment, !isLikeNone(angle_increment), isLikeNone(angle_increment) ? 0 : angle_increment);
    }
    /**
     * @param {boolean} enabled
     * @param {boolean | null} [integrals]
     */
    properties(enabled, integrals) {
        wasm.inspection_properties(this.__wbg_ptr, enabled, isLikeNone(integrals) ? 0xFFFFFF : integrals ? 1 : 0);
    }
    /**
     * @param {number} distance_tolerance
     * @param {number} angular_tolerance
     */
    relations(distance_tolerance, angular_tolerance) {
        wasm.inspection_relations(this.__wbg_ptr, distance_tolerance, angular_tolerance);
    }
    /**
     * @returns {InspectionReport}
     */
    run() {
        const ret = wasm.inspection_run(this.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return InspectionReport.__wrap(ret[0]);
    }
    /**
     * @param {number} occurrence
     */
    trust_solid(occurrence) {
        const ret = wasm.inspection_trust_solid(this.__wbg_ptr, occurrence);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
}
if (Symbol.dispose) Inspection.prototype[Symbol.dispose] = Inspection.prototype.free;

export class InspectionDiagnostic {
    static __wrap(ptr) {
        const obj = Object.create(InspectionDiagnostic.prototype);
        obj.__wbg_ptr = ptr;
        InspectionDiagnosticFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        InspectionDiagnosticFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_inspectiondiagnostic_free(ptr, 0);
    }
    /**
     * @returns {InspectionDiagnosticKind}
     */
    kind() {
        const ret = wasm.inspectiondiagnostic_kind(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {string}
     */
    message() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.inspectiondiagnostic_message(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * @returns {number | undefined}
     */
    selection() {
        const ret = wasm.inspectiondiagnostic_selection(this.__wbg_ptr);
        return ret === Number.MAX_SAFE_INTEGER ? undefined : ret;
    }
}
if (Symbol.dispose) InspectionDiagnostic.prototype[Symbol.dispose] = InspectionDiagnostic.prototype.free;

/**
 * @enum {0 | 1 | 2 | 3 | 4 | 5 | 6 | 7}
 */
export const InspectionDiagnosticKind = Object.freeze({
    MissingOccurrence: 0, "0": "MissingOccurrence",
    MissingEntity: 1, "1": "MissingEntity",
    InvalidParameter: 2, "2": "InvalidParameter",
    Domain: 3, "3": "Domain",
    IntegrationLimit: 4, "4": "IntegrationLimit",
    SearchLimit: 5, "5": "SearchLimit",
    Empty: 6, "6": "Empty",
    UncheckedSolid: 7, "7": "UncheckedSolid",
});

/**
 * @enum {0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20 | 21 | 22 | 23 | 24 | 25 | 26 | 27 | 28 | 29 | 30 | 31 | 32 | 33 | 34}
 */
export const InspectionField = Object.freeze({
    Length: 0, "0": "Length",
    Area: 1, "1": "Area",
    Volume: 2, "2": "Volume",
    SignedVolume: 3, "3": "SignedVolume",
    CentreX: 4, "4": "CentreX",
    CentreY: 5, "5": "CentreY",
    CentreZ: 6, "6": "CentreZ",
    Radius: 7, "7": "Radius",
    Diameter: 8, "8": "Diameter",
    MajorRadius: 9, "9": "MajorRadius",
    MinorRadius: 10, "10": "MinorRadius",
    IncludedAngle: 11, "11": "IncludedAngle",
    MinimumRadius: 12, "12": "MinimumRadius",
    MaximumRadius: 13, "13": "MaximumRadius",
    ExtentX: 14, "14": "ExtentX",
    ExtentY: 15, "15": "ExtentY",
    ExtentZ: 16, "16": "ExtentZ",
    AxialSpan: 17, "17": "AxialSpan",
    AngularCoverage: 18, "18": "AngularCoverage",
    Inward: 19, "19": "Inward",
    MinimumDistance: 20, "20": "MinimumDistance",
    MaximumDistance: 21, "21": "MaximumDistance",
    PlaneSeparation: 22, "22": "PlaneSeparation",
    AxisSeparation: 23, "23": "AxisSeparation",
    CentreDistance: 24, "24": "CentreDistance",
    AxialOffset: 25, "25": "AxialOffset",
    RadiusDifference: 26, "26": "RadiusDifference",
    Angle: 27, "27": "Angle",
    DeltaX: 28, "28": "DeltaX",
    DeltaY: 29, "29": "DeltaY",
    DeltaZ: 30, "30": "DeltaZ",
    VertexCount: 31, "31": "VertexCount",
    EdgeCount: 32, "32": "EdgeCount",
    FaceCount: 33, "33": "FaceCount",
    ShellCount: 34, "34": "ShellCount",
});

export class InspectionItem {
    static __wrap(ptr) {
        const obj = Object.create(InspectionItem.prototype);
        obj.__wbg_ptr = ptr;
        InspectionItemFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        InspectionItemFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_inspectionitem_free(ptr, 0);
    }
    /**
     * @returns {Curvature | undefined}
     */
    curvature() {
        const ret = wasm.inspectionitem_curvature(this.__wbg_ptr);
        return ret === 5 ? undefined : ret;
    }
    /**
     * @returns {Float64Array | undefined}
     */
    direction() {
        const ret = wasm.inspectionitem_direction(this.__wbg_ptr);
        let v1;
        if (ret[0] !== 0) {
            v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
            wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        }
        return v1;
    }
    /**
     * @returns {Float64Array}
     */
    endpoints() {
        const ret = wasm.inspectionitem_endpoints(this.__wbg_ptr);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * @returns {InspectionShapeKind | undefined}
     */
    kind() {
        const ret = wasm.inspectionitem_kind(this.__wbg_ptr);
        return ret === 21 ? undefined : ret;
    }
    /**
     * @returns {InspectionMeasurement[]}
     */
    measurements() {
        const ret = wasm.inspectionitem_measurements(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Float64Array | undefined}
     */
    position() {
        const ret = wasm.inspectionitem_position(this.__wbg_ptr);
        let v1;
        if (ret[0] !== 0) {
            v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
            wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        }
        return v1;
    }
    /**
     * @returns {number}
     */
    selection() {
        const ret = wasm.inspectionitem_selection(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number | undefined}
     */
    tolerance() {
        const ret = wasm.inspectionitem_tolerance(this.__wbg_ptr);
        return ret[0] === 0 ? undefined : ret[1];
    }
}
if (Symbol.dispose) InspectionItem.prototype[Symbol.dispose] = InspectionItem.prototype.free;

export class InspectionMeasurement {
    static __wrap(ptr) {
        const obj = Object.create(InspectionMeasurement.prototype);
        obj.__wbg_ptr = ptr;
        InspectionMeasurementFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        InspectionMeasurementFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_inspectionmeasurement_free(ptr, 0);
    }
    /**
     * @returns {number | undefined}
     */
    estimated_error() {
        const ret = wasm.inspectionmeasurement_estimated_error(this.__wbg_ptr);
        return ret[0] === 0 ? undefined : ret[1];
    }
    /**
     * @returns {InspectionField}
     */
    field() {
        const ret = wasm.inspectionmeasurement_field(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {Float64Array}
     */
    sources() {
        const ret = wasm.inspectionmeasurement_sources(this.__wbg_ptr);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * @returns {InspectionStatus}
     */
    status() {
        const ret = wasm.inspectionmeasurement_status(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {string}
     */
    unit() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.inspectionmeasurement_unit(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * @returns {number | undefined}
     */
    value() {
        const ret = wasm.inspectionmeasurement_value(this.__wbg_ptr);
        return ret[0] === 0 ? undefined : ret[1];
    }
    /**
     * @returns {InspectionWitness[]}
     */
    witnesses() {
        const ret = wasm.inspectionmeasurement_witnesses(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
}
if (Symbol.dispose) InspectionMeasurement.prototype[Symbol.dispose] = InspectionMeasurement.prototype.free;

export class InspectionPair {
    static __wrap(ptr) {
        const obj = Object.create(InspectionPair.prototype);
        obj.__wbg_ptr = ptr;
        InspectionPairFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        InspectionPairFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_inspectionpair_free(ptr, 0);
    }
    /**
     * @returns {InspectionMeasurement[]}
     */
    measurements() {
        const ret = wasm.inspectionpair_measurements(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Float64Array}
     */
    selections() {
        const ret = wasm.inspectionpair_selections(this.__wbg_ptr);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
}
if (Symbol.dispose) InspectionPair.prototype[Symbol.dispose] = InspectionPair.prototype.free;

export class InspectionReport {
    static __wrap(ptr) {
        const obj = Object.create(InspectionReport.prototype);
        obj.__wbg_ptr = ptr;
        InspectionReportFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        InspectionReportFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_inspectionreport_free(ptr, 0);
    }
    /**
     * @returns {InspectionDiagnostic[]}
     */
    diagnostics() {
        const ret = wasm.inspectionreport_diagnostics(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {number}
     */
    integrations() {
        const ret = wasm.inspectionreport_integrations(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {InspectionItem[]}
     */
    items() {
        const ret = wasm.inspectionreport_items(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {InspectionPair[]}
     */
    pairs() {
        const ret = wasm.inspectionreport_pairs(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {number}
     */
    search_used() {
        const ret = wasm.inspectionreport_search_used(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {InspectionMeasurement[]}
     */
    totals() {
        const ret = wasm.inspectionreport_totals(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
}
if (Symbol.dispose) InspectionReport.prototype[Symbol.dispose] = InspectionReport.prototype.free;

/**
 * @enum {0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20}
 */
export const InspectionShapeKind = Object.freeze({
    Point: 0, "0": "Point",
    Axis: 1, "1": "Axis",
    Plane: 2, "2": "Plane",
    Part: 3, "3": "Part",
    Line: 4, "4": "Line",
    Circle: 5, "5": "Circle",
    Ellipse: 6, "6": "Ellipse",
    Helix: 7, "7": "Helix",
    Polyline: 8, "8": "Polyline",
    Nurbs: 9, "9": "Nurbs",
    Cylinder: 10, "10": "Cylinder",
    Cone: 11, "11": "Cone",
    Sphere: 12, "12": "Sphere",
    Torus: 13, "13": "Torus",
    Extrusion: 14, "14": "Extrusion",
    Revolution: 15, "15": "Revolution",
    Loft: 16, "16": "Loft",
    Sweep: 17, "17": "Sweep",
    Offset: 18, "18": "Offset",
    Mesh: 19, "19": "Mesh",
    Other: 20, "20": "Other",
});

/**
 * @enum {0 | 1 | 2 | 3 | 4 | 5 | 6 | 7}
 */
export const InspectionStatus = Object.freeze({
    ClosedForm: 0, "0": "ClosedForm",
    Estimated: 1, "1": "Estimated",
    EstimatedTargetMet: 2, "2": "EstimatedTargetMet",
    WorkLimit: 3, "3": "WorkLimit",
    Unavailable: 4, "4": "Unavailable",
    Unbounded: 5, "5": "Unbounded",
    Unchecked: 6, "6": "Unchecked",
    Incomplete: 7, "7": "Incomplete",
});

export class InspectionWitness {
    static __wrap(ptr) {
        const obj = Object.create(InspectionWitness.prototype);
        obj.__wbg_ptr = ptr;
        InspectionWitnessFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        InspectionWitnessFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_inspectionwitness_free(ptr, 0);
    }
    /**
     * @returns {boolean}
     */
    boundary_by_construction() {
        const ret = wasm.inspectionwitness_boundary_by_construction(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {number | undefined}
     */
    coedge() {
        const ret = wasm.inspectionwitness_coedge(this.__wbg_ptr);
        return ret === Number.MAX_SAFE_INTEGER ? undefined : ret;
    }
    /**
     * @returns {boolean}
     */
    derived() {
        const ret = wasm.inspectionwitness_derived(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {string | undefined}
     */
    entity() {
        const ret = wasm.inspectionwitness_entity(this.__wbg_ptr);
        let v1;
        if (ret[0] !== 0) {
            v1 = getStringFromWasm0(ret[0], ret[1]);
            wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        }
        return v1;
    }
    /**
     * @returns {Float64Array}
     */
    local() {
        const ret = wasm.inspectionwitness_local(this.__wbg_ptr);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * @returns {number | undefined}
     */
    loop_index() {
        const ret = wasm.inspectionwitness_loop_index(this.__wbg_ptr);
        return ret === Number.MAX_SAFE_INTEGER ? undefined : ret;
    }
    /**
     * @returns {number | undefined}
     */
    occurrence() {
        const ret = wasm.inspectionwitness_occurrence(this.__wbg_ptr);
        return ret === Number.MAX_SAFE_INTEGER ? undefined : ret;
    }
    /**
     * @returns {Float64Array}
     */
    point() {
        const ret = wasm.inspectionwitness_point(this.__wbg_ptr);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * @returns {number}
     */
    selection() {
        const ret = wasm.inspectionwitness_selection(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number | undefined}
     */
    tolerance() {
        const ret = wasm.inspectionwitness_tolerance(this.__wbg_ptr);
        return ret[0] === 0 ? undefined : ret[1];
    }
    /**
     * @returns {number | undefined}
     */
    triangle() {
        const ret = wasm.inspectionwitness_triangle(this.__wbg_ptr);
        return ret === Number.MAX_SAFE_INTEGER ? undefined : ret;
    }
    /**
     * @returns {number | undefined}
     */
    u() {
        const ret = wasm.inspectionwitness_u(this.__wbg_ptr);
        return ret[0] === 0 ? undefined : ret[1];
    }
    /**
     * @returns {Float64Array | undefined}
     */
    uv() {
        const ret = wasm.inspectionwitness_uv(this.__wbg_ptr);
        let v1;
        if (ret[0] !== 0) {
            v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
            wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        }
        return v1;
    }
}
if (Symbol.dispose) InspectionWitness.prototype[Symbol.dispose] = InspectionWitness.prototype.free;

/**
 * Something wrong with a part, and the entities it is about.
 */
export class Issue {
    static __wrap(ptr) {
        const obj = Object.create(Issue.prototype);
        obj.__wbg_ptr = ptr;
        IssueFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        IssueFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_issue_free(ptr, 0);
    }
    /**
     * @returns {string[]}
     */
    entities() {
        const ret = wasm.issue_entities(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {IssueKind}
     */
    kind() {
        const ret = wasm.issue_kind(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {string}
     */
    message() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.issue_message(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
}
if (Symbol.dispose) Issue.prototype[Symbol.dispose] = Issue.prototype.free;

/**
 * What kind of disagreement an `Issue` is.
 * @enum {0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16}
 */
export const IssueKind = Object.freeze({
    /**
     * Shells touch, cross or have the wrong containment.
     */
    ShellContainment: 0, "0": "ShellContainment",
    /**
     * An edge names a vertex the part does not have.
     */
    MissingVertex: 1, "1": "MissingVertex",
    /**
     * A face's loop names an edge the part does not have.
     */
    MissingEdge: 2, "2": "MissingEdge",
    /**
     * A shell names a face the part does not have.
     */
    MissingFace: 3, "3": "MissingFace",
    /**
     * An edge's range does not increase, or leaves its curve.
     */
    EdgeRange: 4, "4": "EdgeRange",
    /**
     * An edge's curve ends further from its vertex than their tolerances allow.
     */
    VertexOff: 5, "5": "VertexOff",
    /**
     * A face's loop does not join up.
     */
    OpenLoop: 6, "6": "OpenLoop",
    /**
     * The faces recorded for an edge differ from the faces whose loops use it.
     */
    EdgeIndex: 7, "7": "EdgeIndex",
    /**
     * An edge is used by other than two faces.
     */
    EdgeUses: 8, "8": "EdgeUses",
    /**
     * An edge is used twice the same way, so the faces either side face opposite ways.
     */
    Flipped: 9, "9": "Flipped",
    /**
     * An edge, face or curve names a curve or surface the part does not have.
     */
    MissingGeometry: 10, "10": "MissingGeometry",
    /**
     * A curve on a surface is not on the surface the part records for it.
     */
    CurveSupport: 11, "11": "CurveSupport",
    /**
     * A record holds a copy of an edge, face or shell other than the one the part has under its
     * key.
     */
    StaleHandle: 12, "12": "StaleHandle",
    /**
     * What the part records about which records use which differs from the records.
     */
    CacheIndex: 13, "13": "CacheIndex",
    /**
     * A sheet holds a shell that is not a face shell with at least one face.
     */
    SheetShell: 14, "14": "SheetShell",
    /**
     * A sheet's faces do not all join through edges they share.
     */
    DisconnectedSheet: 15, "15": "DisconnectedSheet",
    /**
     * A wireframe holds a shell that is not a wire or point shell.
     */
    WireframeShell: 16, "16": "WireframeShell",
});

/**
 * Which side of a plane `Part.split` keeps.
 * @enum {0 | 1 | 2}
 */
export const Keep = Object.freeze({
    Above: 0, "0": "Above",
    Below: 1, "1": "Below",
    Both: 2, "2": "Both",
});

/**
 * Where a spline's knots go.
 * @enum {0 | 1}
 */
export const Knots = Object.freeze({
    AtParameters: 0, "0": "AtParameters",
    Averaged: 1, "1": "Averaged",
});

/**
 * A rotation then a translation, which moves locations, parts, sketches, planes and axes.
 */
export class Location {
    static __wrap(ptr) {
        const obj = Object.create(Location.prototype);
        obj.__wbg_ptr = ptr;
        LocationFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        LocationFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_location_free(ptr, 0);
    }
    /**
     * @returns {Location}
     */
    static get IDENTITY() {
        const ret = wasm.location___constant_IDENTITY();
        return Location.__wrap(ret);
    }
    /**
     * Turns about the axis by the angle in degrees.
     * @param {Axis} axis
     * @param {number} angle
     * @returns {Location}
     */
    static about(axis, angle) {
        _assertClass(axis, Axis);
        const ret = wasm.location_about(axis.__wbg_ptr, angle);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Location.__wrap(ret[0]);
    }
    /**
     * Locations on a grid in the xy plane, centred on the origin, running along y for each x in
     * turn.
     * @param {number} x_spacing
     * @param {number} y_spacing
     * @param {number} x_count
     * @param {number} y_count
     * @returns {LocationList}
     */
    static grid(x_spacing, y_spacing, x_count, y_count) {
        const ret = wasm.location_grid(x_spacing, y_spacing, x_count, y_count);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return LocationList.__wrap(ret[0]);
    }
    /**
     * @returns {Location}
     */
    inverse() {
        const ret = wasm.location_inverse(this.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Location.__wrap(ret[0]);
    }
    /**
     * The rotation's matrix, by rows; in JavaScript one flat array of nine.
     * @returns {Float64Array}
     */
    matrix() {
        const ret = wasm.location_matrix(this.__wbg_ptr);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * Moves by `other`, then by this.
     * @param {Location} other
     * @returns {Location}
     */
    mul(other) {
        _assertClass(other, Location);
        const ret = wasm.location_mul(this.__wbg_ptr, other.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Location.__wrap(ret[0]);
    }
    /**
     * @param {Float64Array} p
     * @returns {Float64Array}
     */
    point(p) {
        const ptr0 = passArrayF64ToWasm0(p, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.location_point(this.__wbg_ptr, ptr0, len0);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v2 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v2;
    }
    /**
     * Locations on a circle about z, from `start_angle` over `angular_range` degrees, each
     * turned to face out from the centre where `rotate`.
     * @param {number} radius
     * @param {number} count
     * @param {number | null} [start_angle]
     * @param {number | null} [angular_range]
     * @param {boolean | null} [rotate]
     * @returns {LocationList}
     */
    static polar(radius, count, start_angle, angular_range, rotate) {
        const ret = wasm.location_polar(radius, count, !isLikeNone(start_angle), isLikeNone(start_angle) ? 0 : start_angle, !isLikeNone(angular_range), isLikeNone(angular_range) ? 0 : angular_range, isLikeNone(rotate) ? 0xFFFFFF : rotate ? 1 : 0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return LocationList.__wrap(ret[0]);
    }
    /**
     * @returns {Float64Array}
     */
    position() {
        const ret = wasm.location_position(this.__wbg_ptr);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * Turns by `x` degrees about the x axis, then `y` about the turned y axis, then `z` about the
     * turned z axis.
     * @param {number} x
     * @param {number} y
     * @param {number} z
     * @returns {Location}
     */
    static rotation(x, y, z) {
        const ret = wasm.location_rotation(x, y, z);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Location.__wrap(ret[0]);
    }
    /**
     * @param {number} x
     * @param {number} y
     * @param {number} z
     * @returns {Location}
     */
    static translation(x, y, z) {
        const ret = wasm.location_translation(x, y, z);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Location.__wrap(ret[0]);
    }
    /**
     * @param {Float64Array} v
     * @returns {Float64Array}
     */
    vector(v) {
        const ptr0 = passArrayF64ToWasm0(v, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.location_vector(this.__wbg_ptr, ptr0, len0);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v2 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v2;
    }
}
if (Symbol.dispose) Location.prototype[Symbol.dispose] = Location.prototype.free;

/**
 * r" A list of the class, filled by `push`, which leaves each value usable.
 */
export class LocationList {
    static __wrap(ptr) {
        const obj = Object.create(LocationList.prototype);
        obj.__wbg_ptr = ptr;
        LocationListFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        LocationListFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_locationlist_free(ptr, 0);
    }
    /**
     * @param {number} index
     * @returns {Location | undefined}
     */
    get(index) {
        const ret = wasm.locationlist_get(this.__wbg_ptr, index);
        return ret === 0 ? undefined : Location.__wrap(ret);
    }
    /**
     * @returns {number}
     */
    get length() {
        const ret = wasm.locationlist_length(this.__wbg_ptr);
        return ret >>> 0;
    }
    constructor() {
        const ret = wasm.locationlist_new();
        this.__wbg_ptr = ret;
        LocationListFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * r" Adds a copy of `item`, which stays usable.
     * @param {Location} item
     */
    push(item) {
        _assertClass(item, Location);
        wasm.locationlist_push(this.__wbg_ptr, item.__wbg_ptr);
    }
    /**
     * @returns {Location[]}
     */
    to_array() {
        const ret = wasm.locationlist_to_array(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
}
if (Symbol.dispose) LocationList.prototype[Symbol.dispose] = LocationList.prototype.free;

/**
 * Triangles of a part's faces. Each call of `points`, `triangles`, `faces` or `open_edges`
 * gives a new list, so keep the list to use it many times.
 */
export class Mesh {
    static __wrap(ptr) {
        const obj = Object.create(Mesh.prototype);
        obj.__wbg_ptr = ptr;
        MeshFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        MeshFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_mesh_free(ptr, 0);
    }
    /**
     * How far the triangles may be from the faces, where a bound was found.
     * @returns {number | undefined}
     */
    deviation() {
        const ret = wasm.mesh_deviation(this.__wbg_ptr);
        return ret[0] === 0 ? undefined : ret[1];
    }
    /**
     * The id of each triangle's face.
     * @returns {string[]}
     */
    faces() {
        const ret = wasm.mesh_faces(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * What keeps the mesh from being a closed surface: none where it is one.
     * @returns {MeshIssue[]}
     */
    issues() {
        const ret = wasm.mesh_issues(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * The sides of triangles, as two point indices each, that leave the mesh open; in
     * JavaScript, one flat array.
     * @returns {Uint32Array}
     */
    open_edges() {
        const ret = wasm.mesh_open_edges(this.__wbg_ptr);
        var v1 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * In JavaScript, one flat array of x, y and z.
     * @returns {Float64Array}
     */
    points() {
        const ret = wasm.mesh_points(this.__wbg_ptr);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * Three point indices each; in JavaScript, one flat array.
     * @returns {Uint32Array}
     */
    triangles() {
        const ret = wasm.mesh_triangles(this.__wbg_ptr);
        var v1 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
}
if (Symbol.dispose) Mesh.prototype[Symbol.dispose] = Mesh.prototype.free;

/**
 * Something that keeps a mesh from being a closed surface, where it is, the faces whose
 * triangles it is in, and the edge it is on where it is on one.
 */
export class MeshIssue {
    static __wrap(ptr) {
        const obj = Object.create(MeshIssue.prototype);
        obj.__wbg_ptr = ptr;
        MeshIssueFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        MeshIssueFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_meshissue_free(ptr, 0);
    }
    /**
     * @returns {string[]}
     */
    edges() {
        const ret = wasm.meshissue_edges(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {string[]}
     */
    faces() {
        const ret = wasm.meshissue_faces(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {MeshIssueKind}
     */
    kind() {
        const ret = wasm.meshissue_kind(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {string}
     */
    message() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.meshissue_message(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * @returns {Float64Array | undefined}
     */
    position() {
        const ret = wasm.meshissue_position(this.__wbg_ptr);
        let v1;
        if (ret[0] !== 0) {
            v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
            wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        }
        return v1;
    }
}
if (Symbol.dispose) MeshIssue.prototype[Symbol.dispose] = MeshIssue.prototype.free;

/**
 * What kind of defect a `MeshIssue` is.
 * @enum {0 | 1 | 2 | 3 | 4 | 5 | 6 | 7}
 */
export const MeshIssueKind = Object.freeze({
    /**
     * A triangle names a point the mesh does not have, or one point twice.
     */
    BadTriangle: 0, "0": "BadTriangle",
    /**
     * A point has a coordinate that is not a finite number.
     */
    NotFinite: 1, "1": "NotFinite",
    /**
     * A triangle's corners lie on one line.
     */
    Collapsed: 2, "2": "Collapsed",
    /**
     * A side of a triangle is not used once each way.
     */
    Side: 3, "3": "Side",
    /**
     * The triangles round a point form more than one fan.
     */
    Fans: 4, "4": "Fans",
    /**
     * A face could not be meshed, so it has no triangles.
     */
    FaceNotMeshed: 5, "5": "FaceNotMeshed",
    /**
     * A face could not take a point the faces beside it put on their edge, so the mesh has a gap
     * between them there.
     */
    PointNotJoined: 6, "6": "PointNotJoined",
    /**
     * Two points of the mesh are one point in single precision (`f32`), as STL and GLB files hold
     * them, so the mesh is not closed in such a file.
     */
    SamePointInF32: 7, "7": "SamePointInF32",
});

/**
 * A file a reply made, and the name the reply's JSON gives it, such as `parts/plate.step`.
 */
export class Output {
    static __wrap(ptr) {
        const obj = Object.create(Output.prototype);
        obj.__wbg_ptr = ptr;
        OutputFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        OutputFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_output_free(ptr, 0);
    }
    /**
     * @returns {Uint8Array}
     */
    bytes() {
        const ret = wasm.output_bytes(this.__wbg_ptr);
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * `step`, `stl`, `glb` or `png`.
     * @returns {string}
     */
    kind() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.output_kind(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * @returns {string}
     */
    name() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.output_name(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
}
if (Symbol.dispose) Output.prototype[Symbol.dispose] = Output.prototype.free;

/**
 * A solid with its name and the record of the operation that produced it.
 */
export class Part {
    static __wrap(ptr) {
        const obj = Object.create(Part.prototype);
        obj.__wbg_ptr = ptr;
        PartFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        PartFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_part_free(ptr, 0);
    }
    /**
     * Owner-local definitions for Cinema of each body, sheet and wireframe, and their placements
     * in this part.
     * @param {Map<any, any>} retained
     * @returns {Array<any>}
     */
    __hostBodies(retained) {
        const ret = wasm.part___hostBodies(this.__wbg_ptr, retained);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return takeFromExternrefTable0(ret[0]);
    }
    /**
     * @param {number} index
     * @param {number} version
     * @param {number} chord
     * @param {number} angle
     * @param {string | null} [kind]
     * @returns {Mesh}
     */
    __hostBodyMesh(index, version, chord, angle, kind) {
        var ptr0 = isLikeNone(kind) ? 0 : passStringToWasm0(kind, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        var len0 = WASM_VECTOR_LEN;
        const ret = wasm.part___hostBodyMesh(this.__wbg_ptr, index, version, chord, angle, ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Mesh.__wrap(ret[0]);
    }
    /**
     * @param {number} index
     * @param {number} version
     * @param {string | null} [kind]
     * @returns {Part}
     */
    __hostIsolate(index, version, kind) {
        var ptr0 = isLikeNone(kind) ? 0 : passStringToWasm0(kind, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        var len0 = WASM_VECTOR_LEN;
        const ret = wasm.part___hostIsolate(this.__wbg_ptr, index, version, ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Part.__wrap(ret[0]);
    }
    /**
     * @returns {Part}
     */
    __hostSnapshot() {
        const ret = wasm.part___hostSnapshot(this.__wbg_ptr);
        return Part.__wrap(ret);
    }
    /**
     * Moved so that its box is placed against the origin as asked, along x, y and z.
     * @param {Align | null} [x]
     * @param {Align | null} [y]
     * @param {Align | null} [z]
     */
    align(x, y, z) {
        const ret = wasm.part_align(this.__wbg_ptr, isLikeNone(x) ? 3 : x, isLikeNone(y) ? 3 : y, isLikeNone(z) ? 3 : z);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * @returns {number}
     */
    area() {
        const ret = wasm.part_area(this.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0];
    }
    /**
     * The bodies of this part in ascending body-key order.
     * @returns {Body[]}
     */
    bodies() {
        const ret = wasm.part_bodies(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @param {string} id
     * @returns {Body}
     */
    body(id) {
        const ptr0 = passStringToWasm0(id, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.part_body(this.__wbg_ptr, ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Body.__wrap(ret[0]);
    }
    /**
     * @returns {BoundingBox}
     */
    bounding_box() {
        const ret = wasm.part_bounding_box(this.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return BoundingBox.__wrap(ret[0]);
    }
    /**
     * The centre of mass.
     * @returns {Float64Array}
     */
    centre() {
        const ret = wasm.part_centre(this.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * The edges bevelled `distance` back along each face. It takes the same edges as `fillet`.
     * @param {EdgeList} edges
     * @param {number} distance
     */
    chamfer(edges, distance) {
        _assertClass(edges, EdgeList);
        const ret = wasm.part_chamfer(this.__wbg_ptr, edges.__wbg_ptr, distance);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * The edges bevelled by a face `first` from `reference` and `second` from each edge's other
     * face, measured along each face's normal. Two different distances need a reference face
     * each edge bounds.
     * @param {EdgeList} edges
     * @param {number} first
     * @param {number} second
     * @param {Face} [reference]
     */
    chamfer_offsets(edges, first, second, reference) {
        _assertClass(edges, EdgeList);
        const ret = wasm.part_chamfer_offsets(this.__wbg_ptr, edges.__wbg_ptr, first, second, reference);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * The edges bevelled back `first` along `reference` and `second` along each edge's other
     * face, which must bound `reference`.
     * @param {EdgeList} edges
     * @param {number} first
     * @param {number} second
     * @param {Face} reference
     */
    chamfer_two_distances(edges, first, second, reference) {
        _assertClass(edges, EdgeList);
        _assertClass(reference, Face);
        const ret = wasm.part_chamfer_two_distances(this.__wbg_ptr, edges.__wbg_ptr, first, second, reference.__wbg_ptr);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * `mesh` where the mesh is a closed surface, with points that are one in single precision
     * joined so that it is closed in an STL or GLB file too; otherwise an error naming its issues'
     * faces and edges.
     * @param {number} chord
     * @param {number} angle
     * @returns {Mesh}
     */
    closed_mesh(chord, angle) {
        const ret = wasm.part_closed_mesh(this.__wbg_ptr, chord, angle);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Mesh.__wrap(ret[0]);
    }
    /**
     * @returns {Float64Array | undefined}
     */
    colour() {
        const ret = wasm.part_colour(this.__wbg_ptr);
        let v1;
        if (ret[0] !== 0) {
            v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
            wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        }
        return v1;
    }
    /**
     * A cone along z, centred on the origin.
     * @param {number} bottom_radius
     * @param {number} top_radius
     * @param {number} height
     * @param {Location} [at]
     * @returns {Part}
     */
    static cone(bottom_radius, top_radius, height, at) {
        const ret = wasm.part_cone(bottom_radius, top_radius, height, at);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Part.__wrap(ret[0]);
    }
    /**
     * Whether every face's integrals agreed before halving ran out or stopped lowering their
     * errors.
     * @returns {boolean}
     */
    converged() {
        const ret = wasm.part_converged(this.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0] !== 0;
    }
    /**
     * A hole with a counterbore of `bore_radius`, `bore_depth` deep, at each location.
     * @param {LocationList} locations
     * @param {number} radius
     * @param {number} bore_radius
     * @param {number} bore_depth
     * @param {number | null} [depth]
     */
    counter_bore_hole(locations, radius, bore_radius, bore_depth, depth) {
        _assertClass(locations, LocationList);
        const ret = wasm.part_counter_bore_hole(this.__wbg_ptr, locations.__wbg_ptr, radius, bore_radius, bore_depth, !isLikeNone(depth), isLikeNone(depth) ? 0 : depth);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * A hole with a countersink of `sink_radius`, its sides `angle` degrees apart, at each
     * location.
     * @param {LocationList} locations
     * @param {number} radius
     * @param {number} sink_radius
     * @param {number | null} [depth]
     * @param {number | null} [angle]
     */
    counter_sink_hole(locations, radius, sink_radius, depth, angle) {
        _assertClass(locations, LocationList);
        const ret = wasm.part_counter_sink_hole(this.__wbg_ptr, locations.__wbg_ptr, radius, sink_radius, !isLikeNone(depth), isLikeNone(depth) ? 0 : depth, !isLikeNone(angle), isLikeNone(angle) ? 0 : angle);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * A box of the given sizes along x, y and z, centred on the origin.
     * @param {number} length
     * @param {number} width
     * @param {number} height
     * @param {Location} [at]
     * @returns {Part}
     */
    static cuboid(length, width, height, at) {
        const ret = wasm.part_cuboid(length, width, height, at);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Part.__wrap(ret[0]);
    }
    /**
     * @param {Part} other
     */
    cut(other) {
        _assertClass(other, Part);
        const ret = wasm.part_cut(this.__wbg_ptr, other.__wbg_ptr);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * @param {PartList} others
     */
    cut_all(others) {
        _assertClass(others, PartList);
        const ret = wasm.part_cut_all(this.__wbg_ptr, others.__wbg_ptr);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * The area inside this part's sheets and outside `other`'s, in one plane.
     * @param {Part} other
     */
    cut_sheets(other) {
        _assertClass(other, Part);
        const ret = wasm.part_cut_sheets(this.__wbg_ptr, other.__wbg_ptr);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * A cylinder along z, centred on the origin.
     * @param {number} radius
     * @param {number} height
     * @param {Location} [at]
     * @returns {Part}
     */
    static cylinder(radius, height, at) {
        const ret = wasm.part_cylinder(radius, height, at);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Part.__wrap(ret[0]);
    }
    /**
     * Where `other` differs from this part: what is removed (in this part, not `other`), added
     * (in `other`, not this part) and common to both. `method="auto"` takes the exact Booleans
     * where their results pass the kernel's checks and their volumes add up, and otherwise the
     * Booleans of the parts' meshes; `"exact"` or `"mesh"` takes just one. `chord` defaults to a
     * thousandth of the larger part's box diagonal, from 0.001 to 0.25.
     * @param {Part} other
     * @param {number | null} [chord]
     * @param {number | null} [angle]
     * @param {string | null} [method]
     * @returns {Diff}
     */
    diff(other, chord, angle, method) {
        _assertClass(other, Part);
        var ptr0 = isLikeNone(method) ? 0 : passStringToWasm0(method, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        var len0 = WASM_VECTOR_LEN;
        const ret = wasm.part_diff(this.__wbg_ptr, other.__wbg_ptr, !isLikeNone(chord), isLikeNone(chord) ? 0 : chord, !isLikeNone(angle), isLikeNone(angle) ? 0 : angle, ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Diff.__wrap(ret[0]);
    }
    /**
     * Cuts the tools from a fork of the first part.
     * @param {Part} first
     * @param {PartList} tools
     * @returns {Part}
     */
    static difference(first, tools) {
        _assertClass(first, Part);
        _assertClass(tools, PartList);
        const ret = wasm.part_difference(first.__wbg_ptr, tools.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Part.__wrap(ret[0]);
    }
    /**
     * An independent difference at the supplied placements, without editing either input.
     * @param {Location} location
     * @param {Part} other
     * @param {Location} other_location
     * @returns {Part}
     */
    difference_at(location, other, other_location) {
        _assertClass(location, Location);
        _assertClass(other, Part);
        _assertClass(other_location, Location);
        const ret = wasm.part_difference_at(this.__wbg_ptr, location.__wbg_ptr, other.__wbg_ptr, other_location.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Part.__wrap(ret[0]);
    }
    /**
     * The nearest points of the two parts, the faces they are on and the distance between them,
     * measured on the faces.
     * @param {Part} other
     * @returns {Distance}
     */
    distance_to(other) {
        _assertClass(other, Part);
        const ret = wasm.part_distance_to(this.__wbg_ptr, other.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Distance.__wrap(ret[0]);
    }
    /**
     * The faces turned by `angle` degrees about where they meet the neutral plane. Planes turn,
     * and cylinders along the plane's normal become cones; the faces next to them must meet them
     * in lines and circles.
     * @param {FaceList} faces
     * @param {Plane} neutral
     * @param {number} angle
     */
    draft(faces, neutral, angle) {
        _assertClass(faces, FaceList);
        _assertClass(neutral, Plane);
        const ret = wasm.part_draft(this.__wbg_ptr, faces.__wbg_ptr, neutral.__wbg_ptr, angle);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * @param {string} id
     * @returns {Edge}
     */
    edge(id) {
        const ptr0 = passStringToWasm0(id, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.part_edge(this.__wbg_ptr, ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Edge.__wrap(ret[0]);
    }
    /**
     * @returns {EdgeList}
     */
    edges() {
        const ret = wasm.part_edges(this.__wbg_ptr);
        return EdgeList.__wrap(ret);
    }
    /**
     * @param {Part} other
     */
    exclusive_or(other) {
        _assertClass(other, Part);
        const ret = wasm.part_exclusive_or(this.__wbg_ptr, other.__wbg_ptr);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * The face with this id, such as `"Face(3v1)"`.
     * @param {string} id
     * @returns {Face}
     */
    face(id) {
        const ptr0 = passStringToWasm0(id, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.part_face(this.__wbg_ptr, ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Face.__wrap(ret[0]);
    }
    /**
     * @returns {FaceList}
     */
    faces() {
        const ret = wasm.part_faces(this.__wbg_ptr);
        return FaceList.__wrap(ret);
    }
    /**
     * Analyze this part's holes, thin walls and other recognized features.
     * Positive finite `chord` (mm) and `angle` (degrees) control mesh preparation.
     * @param {number | null} [chord]
     * @param {number | null} [angle]
     * @returns {Features}
     */
    features(chord, angle) {
        const ret = wasm.part_features(this.__wbg_ptr, !isLikeNone(chord), isLikeNone(chord) ? 0 : chord, !isLikeNone(angle), isLikeNone(angle) ? 0 : angle);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Features.__wrap(ret[0]);
    }
    /**
     * The edges rounded to `radius`, convex or concave. Supported: lines between planes, at
     * vertices of three edges whose faces are planes; whole circles between a plane and a cylinder
     * or cone about the circle's axis; and chains of lines and arcs that meet tangentially on a
     * plane, as round an extruded rounded rectangle. Not supported: other edges (ellipses,
     * splines, where two cylinders meet), convex and concave blends meeting at one vertex, and a
     * radius larger than a chain's arc's, which would reach past its axis; one equal to it closes
     * the corner with a sphere. A whole circle's fillet must not reach its axis. Raises
     * `UnsupportedError` for those; try `fillet_cut` then.
     * @param {EdgeList} edges
     * @param {number} radius
     */
    fillet(edges, radius) {
        _assertClass(edges, EdgeList);
        const ret = wasm.part_fillet(this.__wbg_ptr, edges.__wbg_ptr, radius);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * A new part holding, as sheets, the fillet of `radius` between face `a` of `first` and face
     * `b` of `second`: the face a ball makes while it is on the given sides of the faces and
     * touches both inside their bounds. `Flat` gives the straight section between the ball's
     * contacts. The faces are not changed.
     * @param {Part} first
     * @param {Face} a
     * @param {Part} second
     * @param {Face} b
     * @param {number} radius
     * @param {FilletSide | null} [side_a]
     * @param {FilletSide | null} [side_b]
     * @param {FilletSection | null} [section]
     * @returns {Part}
     */
    static fillet_between(first, a, second, b, radius, side_a, side_b, section) {
        _assertClass(first, Part);
        _assertClass(a, Face);
        _assertClass(second, Part);
        _assertClass(b, Face);
        const ret = wasm.part_fillet_between(first.__wbg_ptr, a.__wbg_ptr, second.__wbg_ptr, b.__wbg_ptr, radius, isLikeNone(side_a) ? 2 : side_a, isLikeNone(side_b) ? 2 : side_b, isLikeNone(section) ? 2 : section);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Part.__wrap(ret[0]);
    }
    /**
     * The edges rounded to `radius` by cutting or adding Boolean tools; `fillet` blends faces and
     * never retries this strategy. Supported: lines and arcs, convex ones alone or in chains that
     * meet at sharp corners, and concave ones that meet no other chosen edge. Not supported: more
     * than two blends at a vertex, concave blends meeting at a vertex, and convex and concave
     * edges in one call.
     * @param {EdgeList} edges
     * @param {number} radius
     */
    fillet_cut(edges, radius) {
        _assertClass(edges, EdgeList);
        const ret = wasm.part_fillet_cut(this.__wbg_ptr, edges.__wbg_ptr, radius);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * Each edge rounded by a radius that changes linearly from `start_radius` at the edge's
     * start, the first of `Edge.ends`, to `end_radius` at its end. Equal radii round the edges as
     * `fillet` does; with different radii each edge must be a line between two planes, ending at
     * vertices of three planes no other edge shares.
     * @param {EdgeList} edges
     * @param {number} start_radius
     * @param {number} end_radius
     */
    fillet_varying(edges, start_radius, end_radius) {
        _assertClass(edges, EdgeList);
        const ret = wasm.part_fillet_varying(this.__wbg_ptr, edges.__wbg_ptr, start_radius, end_radius);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * Returns an independently editable part from the current version.
     * @returns {Part}
     */
    fork() {
        const ret = wasm.part_fork(this.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Part.__wrap(ret[0]);
    }
    /**
     * @param {Part} other
     */
    fuse(other) {
        _assertClass(other, Part);
        const ret = wasm.part_fuse(this.__wbg_ptr, other.__wbg_ptr);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * @param {PartList} others
     */
    fuse_all(others) {
        _assertClass(others, PartList);
        const ret = wasm.part_fuse_all(this.__wbg_ptr, others.__wbg_ptr);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * The area inside either part's sheets, as sheets in their plane. Every face of both parts'
     * sheets must lie in one plane. The part's solids are kept as they are.
     * @param {Part} other
     */
    fuse_sheets(other) {
        _assertClass(other, Part);
        const ret = wasm.part_fuse_sheets(this.__wbg_ptr, other.__wbg_ptr);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * The same shape with faces on one surface, and edges along one curve, joined, and seams
     * taken out, as an imported part often needs before other operations accept it.
     */
    heal() {
        const ret = wasm.part_heal(this.__wbg_ptr);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * A hole of `radius` at each location, along its -z, `depth` deep or through the part.
     * @param {LocationList} locations
     * @param {number} radius
     * @param {number | null} [depth]
     */
    hole(locations, radius, depth) {
        _assertClass(locations, LocationList);
        const ret = wasm.part_hole(this.__wbg_ptr, locations.__wbg_ptr, radius, !isLikeNone(depth), isLikeNone(depth) ? 0 : depth);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * The part with its faces cut where `other`'s faces cross them, and along `other`'s edges
     * that lie on them, keeping every piece; its volume does not change, nor does `other`. Returns
     * the new edges and the pieces of the faces cut, to select from. `heal` joins the pieces again.
     * Either part may hold sheets. A wire in either part, or a sheet's edge that would end a cut
     * inside a face, raises `UnsupportedError`.
     * @param {Part} other
     * @returns {Imprinted}
     */
    imprint(other) {
        _assertClass(other, Part);
        const ret = wasm.part_imprint(this.__wbg_ptr, other.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Imprinted.__wrap(ret[0]);
    }
    /**
     * @param {Part} other
     */
    intersect(other) {
        _assertClass(other, Part);
        const ret = wasm.part_intersect(this.__wbg_ptr, other.__wbg_ptr);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * The area inside both parts' sheets, in one plane.
     * @param {Part} other
     */
    intersect_sheets(other) {
        _assertClass(other, Part);
        const ret = wasm.part_intersect_sheets(this.__wbg_ptr, other.__wbg_ptr);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * Intersects two parts in an independent stream.
     * @param {Part} first
     * @param {Part} second
     * @returns {Part}
     */
    static intersection(first, second) {
        _assertClass(first, Part);
        _assertClass(second, Part);
        const ret = wasm.part_intersection(first.__wbg_ptr, second.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Part.__wrap(ret[0]);
    }
    /**
     * An independent intersection at the supplied placements, without editing either input.
     * @param {Location} location
     * @param {Part} other
     * @param {Location} other_location
     * @returns {Part}
     */
    intersection_at(location, other, other_location) {
        _assertClass(location, Location);
        _assertClass(other, Part);
        _assertClass(other_location, Location);
        const ret = wasm.part_intersection_at(this.__wbg_ptr, location.__wbg_ptr, other.__wbg_ptr, other_location.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Part.__wrap(ret[0]);
    }
    /**
     * @returns {boolean}
     */
    is_valid() {
        const ret = wasm.part_is_valid(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * The solid joining the sketches, one region each, in order. Their outlines are matched at
     * equal shares of their lengths, or, where `match_curves`, curve to curve, so that lines are
     * ruled to lines and arcs to arcs: then every sketch needs as many curves.
     * @param {SketchList} sections
     * @param {boolean | null} [match_curves]
     * @returns {Part}
     */
    static loft(sections, match_curves) {
        _assertClass(sections, SketchList);
        const ret = wasm.part_loft(sections.__wbg_ptr, isLikeNone(match_curves) ? 0xFFFFFF : match_curves ? 1 : 0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Part.__wrap(ret[0]);
    }
    /**
     * The side faces of `loft` without its caps, as one sheet.
     * @param {SketchList} sections
     * @param {boolean | null} [match_curves]
     * @returns {Part}
     */
    static loft_open(sections, match_curves) {
        _assertClass(sections, SketchList);
        const ret = wasm.part_loft_open(sections.__wbg_ptr, isLikeNone(match_curves) ? 0xFFFFFF : match_curves ? 1 : 0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Part.__wrap(ret[0]);
    }
    /**
     * The sheet through the chains in order, matched end to end; each chain after the first runs
     * the way that puts its ends nearer the one before's.
     * @param {ChainList} sections
     * @param {boolean | null} [match_curves]
     * @returns {Part}
     */
    static loft_open_chains(sections, match_curves) {
        _assertClass(sections, ChainList);
        const ret = wasm.part_loft_open_chains(sections.__wbg_ptr, isLikeNone(match_curves) ? 0xFFFFFF : match_curves ? 1 : 0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Part.__wrap(ret[0]);
    }
    /**
     * Each face of this part and of `other`, in the same place, sorted by how it is in the other:
     * faces on one surface, within `tolerance` mm or their own tolerances, are the same. Groups of
     * faces come first, then this part's faces alone, then `other`'s.
     * @param {Part} other
     * @param {number} tolerance
     * @returns {FaceMatch[]}
     */
    match_faces(other, tolerance) {
        _assertClass(other, Part);
        const ret = wasm.part_match_faces(this.__wbg_ptr, other.__wbg_ptr, tolerance);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * Triangles within `chord` of the faces, each side turning by at most `angle` degrees. A face
     * that cannot be meshed has no triangles, and `issues` lists it.
     * @param {number} chord
     * @param {number} angle
     * @returns {Mesh}
     */
    mesh(chord, angle) {
        const ret = wasm.part_mesh(this.__wbg_ptr, chord, angle);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Mesh.__wrap(ret[0]);
    }
    /**
     * @param {Plane} plane
     */
    mirror_by(plane) {
        _assertClass(plane, Plane);
        const ret = wasm.part_mirror_by(this.__wbg_ptr, plane.__wbg_ptr);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * @param {Location} location
     */
    move_by(location) {
        _assertClass(location, Location);
        const ret = wasm.part_move_by(this.__wbg_ptr, location.__wbg_ptr);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * @returns {string | undefined}
     */
    name() {
        const ret = wasm.part_name(this.__wbg_ptr);
        let v1;
        if (ret[0] !== 0) {
            v1 = getStringFromWasm0(ret[0], ret[1]);
            wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        }
        return v1;
    }
    /**
     * @returns {number}
     */
    num_edges() {
        const ret = wasm.part_num_edges(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    num_faces() {
        const ret = wasm.part_num_faces(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * How many sheets the part holds: connected face shells, open or closed, with no inside.
     * @returns {number}
     */
    num_sheets() {
        const ret = wasm.part_num_sheets(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * How many solids the part is: its shells that face out, each with any voids inside it.
     * @returns {number}
     */
    num_solids() {
        const ret = wasm.part_num_solids(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    num_vertices() {
        const ret = wasm.part_num_vertices(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * How many wireframes the part holds: wires and lone points.
     * @returns {number}
     */
    num_wireframes() {
        const ret = wasm.part_num_wireframes(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Every face moved out by `distance`, in where it is negative, the edges it opens rounded.
     * Supported: faces that are planes, cylinders, cones, spheres, tori or turned arcs, with edges
     * that are lines and circles, at vertices of three faces. Not supported: other edges, loft
     * and sweep faces, and vertices of more than three faces, as at a chamfered corner. Each
     * sheet moves `distance` along its normals and stays a sheet, as `thicken` moves it.
     * @param {number} distance
     */
    offset(distance) {
        const ret = wasm.part_offset(this.__wbg_ptr, distance);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * The intersection where kernel checks pass, otherwise the meshes' intersection, as a `Clash`.
     * Default chord is 3e-5 of the larger box diagonal, clamped to 0.001–0.05 mm.
     * @param {Part} other
     * @param {number | null} [chord]
     * @returns {Clash}
     */
    overlap(other, chord) {
        _assertClass(other, Part);
        const ret = wasm.part_overlap(this.__wbg_ptr, other.__wbg_ptr, !isLikeNone(chord), isLikeNone(chord) ? 0 : chord);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Clash.__wrap(ret[0]);
    }
    /**
     * The part's complete stream slot and version, used to qualify record sources.
     * @returns {string}
     */
    part_key() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.part_part_key(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * A new part of this part less `other`, what they share, and `other` less this part, each a
     * solid of its own, with the pairs of their faces that lie on each other. Neither input
     * changes. Sheets are refused, as by the Booleans.
     * @param {Part} other
     * @returns {Pieces}
     */
    pieces(other) {
        _assertClass(other, Part);
        const ret = wasm.part_pieces(this.__wbg_ptr, other.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Pieces.__wrap(ret[0]);
    }
    /**
     * A copy at each location.
     * @param {LocationList} locations
     * @returns {Part[]}
     */
    placed_at(locations) {
        _assertClass(locations, LocationList);
        const ret = wasm.part_placed_at(this.__wbg_ptr, locations.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * The part with each face split where the placed sketch's curves, projected along the normal
     * of the sketch's plane either way, land on it first, keeping every piece; a sheet stays one
     * sheet and a solid stays closed. A projection that lands on no face raises
     * `InvalidArgumentError`, and one that ends inside a face `UnsupportedError`.
     * @param {Sketch} sketch
     */
    project(sketch) {
        _assertClass(sketch, Sketch);
        const ret = wasm.part_project(this.__wbg_ptr, sketch.__wbg_ptr);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * The accepted operation's made, changed and removed entities and qualified sources.
     * None where no operation report is attached.
     * @returns {Record | undefined}
     */
    record() {
        const ret = wasm.part_record(this.__wbg_ptr);
        return ret === 0 ? undefined : Record.__wrap(ret);
    }
    /**
     * The part without the feature `faces` make, such as a hole, boss or pocket: each face beside
     * it closes over where it was. The faces must meet the rest of the part only along whole inner
     * loops of the faces beside them, as a hole's or a boss's do.
     * @param {FaceList} faces
     */
    remove_faces(faces) {
        _assertClass(faces, FaceList);
        const ret = wasm.part_remove_faces(this.__wbg_ptr, faces.__wbg_ptr);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * A new part, this one scaled by `factor` about the origin. Planes, cylinders, cones,
     * spheres, tori and NURBS surfaces scale; a part with other surfaces, such as lofts, sweeps
     * and extruded or turned splines, raises `UnsupportedError`.
     * @param {number} factor
     * @returns {Part}
     */
    scaled(factor) {
        const ret = wasm.part_scaled(this.__wbg_ptr, factor);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Part.__wrap(ret[0]);
    }
    /**
     * Sets or clears the part's colour.
     * @param {Float64Array | null} [colour]
     */
    set_colour(colour) {
        var ptr0 = isLikeNone(colour) ? 0 : passArrayF64ToWasm0(colour, wasm.__wbindgen_malloc);
        var len0 = WASM_VECTOR_LEN;
        const ret = wasm.part_set_colour(this.__wbg_ptr, ptr0, len0);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * Sets or clears the face's own colour. The record lists the face under its unchanged id.
     * @param {Face} face
     * @param {Float64Array | null} [colour]
     */
    set_face_colour(face, colour) {
        _assertClass(face, Face);
        var ptr0 = isLikeNone(colour) ? 0 : passArrayF64ToWasm0(colour, wasm.__wbindgen_malloc);
        var len0 = WASM_VECTOR_LEN;
        const ret = wasm.part_set_face_colour(this.__wbg_ptr, face.__wbg_ptr, ptr0, len0);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * @param {string} name
     */
    set_name(name) {
        const ptr0 = passStringToWasm0(name, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.part_set_name(this.__wbg_ptr, ptr0, len0);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * A new part of the sheets that every face of the parts sews into, edges and vertices within
     * `tolerance` of each other made one. Each set of joined faces is one sheet, facing one way,
     * and a closed sheet faces out.
     * @param {PartList} parts
     * @param {number} tolerance
     * @returns {Part}
     */
    static sew(parts, tolerance) {
        _assertClass(parts, PartList);
        const ret = wasm.part_sew(parts.__wbg_ptr, tolerance);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Part.__wrap(ret[0]);
    }
    /**
     * The same as `sew`, with each sheet made a solid. Where a sheet is open, the error is
     * `Opened`, holding the result with its open sheets.
     * @param {PartList} parts
     * @param {number} tolerance
     * @returns {Part}
     */
    static sew_solid(parts, tolerance) {
        _assertClass(parts, PartList);
        const ret = wasm.part_sew_solid(parts.__wbg_ptr, tolerance);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Part.__wrap(ret[0]);
    }
    /**
     * @param {string} id
     * @returns {Sheet}
     */
    sheet(id) {
        const ptr0 = passStringToWasm0(id, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.part_sheet(this.__wbg_ptr, ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Sheet.__wrap(ret[0]);
    }
    /**
     * The sheets of this part in ascending key order.
     * @returns {Sheet[]}
     */
    sheets() {
        const ret = wasm.part_sheets(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * Hollowed to walls `thickness` thick, open at the faces given. It moves faces as `offset`
     * does, with the same limits, and an opening may not be tangent to a wall.
     * With openings, only their solid owners are shelled. Without openings, every solid is
     * shelled. Sheets stay unchanged. Any failure rolls back the entire edit.
     * @param {number} thickness
     * @param {FaceList} openings
     */
    shell(thickness, openings) {
        _assertClass(openings, FaceList);
        const ret = wasm.part_shell(this.__wbg_ptr, thickness, openings.__wbg_ptr);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * Walled outside its faces by walls `thickness` thick, open at the faces given, so that the
     * solid becomes the cavity. The wall is the part's outward offset, with the edges it opens
     * rounded. As for `offset`, the faces must be planes, cylinders, cones, spheres, tori or
     * turned arcs, with edges that are lines and circles, at vertices of three faces. Selection,
     * sheets and rollback are as for `shell`.
     * @param {number} thickness
     * @param {FaceList} openings
     */
    shell_outward(thickness, openings) {
        _assertClass(openings, FaceList);
        const ret = wasm.part_shell_outward(this.__wbg_ptr, thickness, openings.__wbg_ptr);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * Each solid as a part of its own, with the voids inside it, keeping the part's ids and name.
     * @returns {Part[]}
     */
    solids() {
        const ret = wasm.part_solids(this.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @param {number} radius
     * @param {Location} [at]
     * @returns {Part}
     */
    static sphere(radius, at) {
        const ret = wasm.part_sphere(radius, at);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Part.__wrap(ret[0]);
    }
    /**
     * The part's solids cut by the plane, keeping the side asked for; `Keep.Both` keeps each side
     * as a solid of its own in the one part. Sheets and wires stay as they are.
     * @param {Plane} plane
     * @param {Keep} keep
     */
    split(plane, keep) {
        _assertClass(plane, Plane);
        const ret = wasm.part_split(this.__wbg_ptr, plane.__wbg_ptr, keep);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * The part's solids cut by `tool`'s sheets, keeping the side asked for, `Keep.Above` being
     * the side the sheets' faces point to; `Keep.Both` keeps each side as solids of their own.
     * Sheets that stop inside a solid, only touch it or lie along one of its faces, and solids or
     * wires in `tool`, and a tool that cuts no solid, raise `UnsupportedError`. With `Keep.Above`
     * or `Keep.Below`, so does a solid between two sheets that face the same way, which is on both
     * sides of the tool; `Keep.Both` takes it. A solid the sheets do not cut takes the side of the
     * tool face whose surface, extended past the face's edges, is nearest it. Sheets and wires in
     * the part stay as they are.
     * @param {Part} tool
     * @param {Keep} keep
     */
    split_by(tool, keep) {
        _assertClass(tool, Part);
        const ret = wasm.part_split_by(this.__wbg_ptr, tool.__wbg_ptr, keep);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * The part with `face` split along the curves of `sketch` where they are inside it, keeping
     * every piece; a sheet stays one sheet and a solid stays closed. The curves must lie on the
     * face's surface; their parts outside the face or along its edges are left out. A curve that
     * ends inside the face raises `UnsupportedError`.
     * @param {Face} face
     * @param {Sketch} sketch
     */
    split_face(face, sketch) {
        _assertClass(face, Face);
        _assertClass(sketch, Sketch);
        const ret = wasm.part_split_face(this.__wbg_ptr, face.__wbg_ptr, sketch.__wbg_ptr);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * Each sheet replaced by a solid between it and its faces moved `distance` along their
     * normals, against them where negative. Solids stay as they are. At a crease the moved faces
     * are rounded where they move apart and trimmed where they move into each other. Supported:
     * boundary edges that are lines or circles on planes, cylinders or cones, or any edges on
     * planes, and creases that are lines or circles. Not supported: a corner where a crease that
     * opens meets one that closes. A part with no sheets is refused.
     * @param {number} distance
     */
    thicken(distance) {
        const ret = wasm.part_thicken(this.__wbg_ptr, distance);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * A torus about z.
     * @param {number} major_radius
     * @param {number} minor_radius
     * @param {Location} [at]
     * @returns {Part}
     */
    static torus(major_radius, minor_radius, at) {
        const ret = wasm.part_torus(major_radius, minor_radius, at);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Part.__wrap(ret[0]);
    }
    /**
     * Joins the parts in an independent stream. One part gives a fork.
     * @param {PartList} parts
     * @returns {Part}
     */
    static union(parts) {
        _assertClass(parts, PartList);
        const ret = wasm.part_union(parts.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Part.__wrap(ret[0]);
    }
    /**
     * What is wrong with the part: none for a valid part.
     * @returns {Issue[]}
     */
    validate() {
        const ret = wasm.part_validate(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @param {string} id
     * @returns {Vertex}
     */
    vertex(id) {
        const ptr0 = passStringToWasm0(id, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.part_vertex(this.__wbg_ptr, ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Vertex.__wrap(ret[0]);
    }
    /**
     * @returns {VertexList}
     */
    vertices() {
        const ret = wasm.part_vertices(this.__wbg_ptr);
        return VertexList.__wrap(ret);
    }
    /**
     * @returns {number}
     */
    volume() {
        const ret = wasm.part_volume(this.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0];
    }
    /**
     * @param {string} id
     * @returns {Wireframe}
     */
    wireframe(id) {
        const ptr0 = passStringToWasm0(id, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.part_wireframe(this.__wbg_ptr, ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Wireframe.__wrap(ret[0]);
    }
    /**
     * The wireframes of this part in ascending key order.
     * @returns {Wireframe[]}
     */
    wireframes() {
        const ret = wasm.part_wireframes(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
}
if (Symbol.dispose) Part.prototype[Symbol.dispose] = Part.prototype.free;

export class PartList {
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        PartListFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_partlist_free(ptr, 0);
    }
    /**
     * r" A new editable fork of the part at this position.
     * @param {number} index
     * @returns {Part | undefined}
     */
    get(index) {
        const ret = wasm.partlist_get(this.__wbg_ptr, index);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0] === 0 ? undefined : Part.__wrap(ret[0]);
    }
    /**
     * @returns {number}
     */
    get length() {
        const ret = wasm.partlist_length(this.__wbg_ptr);
        return ret >>> 0;
    }
    constructor() {
        const ret = wasm.partlist_new();
        this.__wbg_ptr = ret;
        PartListFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * r" Keeps this version of the part.
     * @param {Part} part
     */
    push(part) {
        _assertClass(part, Part);
        wasm.partlist_push(this.__wbg_ptr, part.__wbg_ptr);
    }
    /**
     * r" A new editable fork of each part.
     * @returns {Part[]}
     */
    to_array() {
        const ret = wasm.partlist_to_array(this.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
}
if (Symbol.dispose) PartList.prototype[Symbol.dispose] = PartList.prototype.free;

/**
 * Lines, arcs, a helix or a spline, end to end: what a sketch is swept along.
 */
export class Path {
    static __wrap(ptr) {
        const obj = Object.create(Path.prototype);
        obj.__wbg_ptr = ptr;
        PathFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        PathFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_path_free(ptr, 0);
    }
    /**
     * The arc about the axis through `centre` along `axis`, from `start`, turning by `angle`
     * degrees.
     * @param {Float64Array} centre
     * @param {Float64Array} axis
     * @param {Float64Array} start
     * @param {number} angle
     * @returns {Path}
     */
    static arc(centre, axis, start, angle) {
        const ptr0 = passArrayF64ToWasm0(centre, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ptr1 = passArrayF64ToWasm0(axis, wasm.__wbindgen_malloc);
        const len1 = WASM_VECTOR_LEN;
        const ptr2 = passArrayF64ToWasm0(start, wasm.__wbindgen_malloc);
        const len2 = WASM_VECTOR_LEN;
        const ret = wasm.path_arc(ptr0, len0, ptr1, len1, ptr2, len2, angle);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Path.__wrap(ret[0]);
    }
    /**
     * @param {Float64Array} a
     * @param {Float64Array} b
     * @param {Float64Array} c
     * @returns {Path}
     */
    static arc_through(a, b, c) {
        const ptr0 = passArrayF64ToWasm0(a, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ptr1 = passArrayF64ToWasm0(b, wasm.__wbindgen_malloc);
        const len1 = WASM_VECTOR_LEN;
        const ptr2 = passArrayF64ToWasm0(c, wasm.__wbindgen_malloc);
        const len2 = WASM_VECTOR_LEN;
        const ret = wasm.path_arc_through(ptr0, len0, ptr1, len1, ptr2, len2);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Path.__wrap(ret[0]);
    }
    /**
     * @returns {Float64Array | undefined}
     */
    end() {
        const ret = wasm.path_end(this.__wbg_ptr);
        let v1;
        if (ret[0] !== 0) {
            v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
            wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        }
        return v1;
    }
    /**
     * The helix about the axis through `centre` along `direction`, `radius` from it, rising
     * `pitch` each turn to `height`.
     * @param {number} pitch
     * @param {number} height
     * @param {number} radius
     * @param {Float64Array | null} [centre]
     * @param {Float64Array | null} [direction]
     * @returns {Path}
     */
    static helix(pitch, height, radius, centre, direction) {
        var ptr0 = isLikeNone(centre) ? 0 : passArrayF64ToWasm0(centre, wasm.__wbindgen_malloc);
        var len0 = WASM_VECTOR_LEN;
        var ptr1 = isLikeNone(direction) ? 0 : passArrayF64ToWasm0(direction, wasm.__wbindgen_malloc);
        var len1 = WASM_VECTOR_LEN;
        const ret = wasm.path_helix(pitch, height, radius, ptr0, len0, ptr1, len1);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Path.__wrap(ret[0]);
    }
    /**
     * The helix about `axis` of `radius`, rising `pitch` each turn to `height`, starting from
     * the axis's origin towards `start`.
     * @param {Axis} axis
     * @param {Float64Array} start
     * @param {number} radius
     * @param {number} pitch
     * @param {number} height
     * @returns {Path}
     */
    static helix_about(axis, start, radius, pitch, height) {
        _assertClass(axis, Axis);
        const ptr0 = passArrayF64ToWasm0(start, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.path_helix_about(axis.__wbg_ptr, ptr0, len0, radius, pitch, height);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Path.__wrap(ret[0]);
    }
    /**
     * The helix of `radius` rising `pitch` each turn to `height`, about the z axis from
     * `(radius, 0, 0)` turning anticlockwise, then moved by `placement`.
     * @param {number} radius
     * @param {number} pitch
     * @param {number} height
     * @param {Location} placement
     * @returns {Path}
     */
    static helix_placed(radius, pitch, height, placement) {
        _assertClass(placement, Location);
        const ret = wasm.path_helix_placed(radius, pitch, height, placement.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Path.__wrap(ret[0]);
    }
    /**
     * The helix of `helix` whose distance from the axis changes linearly with the angle, from
     * `start_radius` at its start to `end_radius` at its end.
     * @param {number} pitch
     * @param {number} height
     * @param {number} start_radius
     * @param {number} end_radius
     * @param {Float64Array | null} [centre]
     * @param {Float64Array | null} [direction]
     * @returns {Path}
     */
    static helix_tapered(pitch, height, start_radius, end_radius, centre, direction) {
        var ptr0 = isLikeNone(centre) ? 0 : passArrayF64ToWasm0(centre, wasm.__wbindgen_malloc);
        var len0 = WASM_VECTOR_LEN;
        var ptr1 = isLikeNone(direction) ? 0 : passArrayF64ToWasm0(direction, wasm.__wbindgen_malloc);
        var len1 = WASM_VECTOR_LEN;
        const ret = wasm.path_helix_tapered(pitch, height, start_radius, end_radius, ptr0, len0, ptr1, len1);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Path.__wrap(ret[0]);
    }
    /**
     * The helix of `helix_about` whose distance from the axis changes linearly with the angle,
     * from `start_radius` at its start to `end_radius` at `height`.
     * @param {Axis} axis
     * @param {Float64Array} start
     * @param {number} start_radius
     * @param {number} end_radius
     * @param {number} pitch
     * @param {number} height
     * @returns {Path}
     */
    static helix_tapered_about(axis, start, start_radius, end_radius, pitch, height) {
        _assertClass(axis, Axis);
        const ptr0 = passArrayF64ToWasm0(start, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.path_helix_tapered_about(axis.__wbg_ptr, ptr0, len0, start_radius, end_radius, pitch, height);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Path.__wrap(ret[0]);
    }
    /**
     * The helix of `helix_placed` whose distance from its axis changes linearly with the angle,
     * from `start_radius` at its start to `end_radius` at `height`.
     * @param {number} start_radius
     * @param {number} end_radius
     * @param {number} pitch
     * @param {number} height
     * @param {Location} placement
     * @returns {Path}
     */
    static helix_tapered_placed(start_radius, end_radius, pitch, height, placement) {
        _assertClass(placement, Location);
        const ret = wasm.path_helix_tapered_placed(start_radius, end_radius, pitch, height, placement.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Path.__wrap(ret[0]);
    }
    /**
     * @param {Float64Array} start
     * @param {Float64Array} end
     * @returns {Path}
     */
    static line(start, end) {
        const ptr0 = passArrayF64ToWasm0(start, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ptr1 = passArrayF64ToWasm0(end, wasm.__wbindgen_malloc);
        const len1 = WASM_VECTOR_LEN;
        const ret = wasm.path_line(ptr0, len0, ptr1, len1);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Path.__wrap(ret[0]);
    }
    /**
     * @param {Float64Array} points
     * @returns {Path}
     */
    static polyline(points) {
        const ptr0 = passArrayF64ToWasm0(points, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.path_polyline(ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Path.__wrap(ret[0]);
    }
    /**
     * The spline through the points in order, leaving the first and reaching the last along the
     * two tangents where given.
     * @param {Float64Array} points
     * @param {Float64Array | null} [tangents]
     * @returns {Path}
     */
    static spline(points, tangents) {
        const ptr0 = passArrayF64ToWasm0(points, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        var ptr1 = isLikeNone(tangents) ? 0 : passArrayF64ToWasm0(tangents, wasm.__wbindgen_malloc);
        var len1 = WASM_VECTOR_LEN;
        const ret = wasm.path_spline(ptr0, len0, ptr1, len1);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Path.__wrap(ret[0]);
    }
    /**
     * The spline the builder describes.
     * @param {PathSplineBuilder} builder
     * @returns {Path}
     */
    static spline_from(builder) {
        _assertClass(builder, PathSplineBuilder);
        const ret = wasm.path_spline_from(builder.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Path.__wrap(ret[0]);
    }
    /**
     * @returns {Float64Array | undefined}
     */
    start() {
        const ret = wasm.path_start(this.__wbg_ptr);
        let v1;
        if (ret[0] !== 0) {
            v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
            wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        }
        return v1;
    }
    /**
     * @returns {Float64Array | undefined}
     */
    start_direction() {
        const ret = wasm.path_start_direction(this.__wbg_ptr);
        let v1;
        if (ret[0] !== 0) {
            v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
            wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        }
        return v1;
    }
    /**
     * This path, then `next` from where this one ends.
     * @param {Path} next
     * @returns {Path}
     */
    then(next) {
        _assertClass(next, Path);
        const ret = wasm.path_then(this.__wbg_ptr, next.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Path.__wrap(ret[0]);
    }
}
if (Symbol.dispose) Path.prototype[Symbol.dispose] = Path.prototype.free;

/**
 * The points and settings of a spline through points. It starts cubic, with chord-length
 * parameters, knots at the parameters and free ends; each setting gives a new builder.
 */
export class PathSplineBuilder {
    static __wrap(ptr) {
        const obj = Object.create(PathSplineBuilder.prototype);
        obj.__wbg_ptr = ptr;
        PathSplineBuilderFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        PathSplineBuilderFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_pathsplinebuilder_free(ptr, 0);
    }
    /**
     * @param {number} degree
     * @returns {PathSplineBuilder}
     */
    degree(degree) {
        const ret = wasm.pathsplinebuilder_degree(this.__wbg_ptr, degree);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return PathSplineBuilder.__wrap(ret[0]);
    }
    /**
     * @param {EndCondition} condition
     * @returns {PathSplineBuilder}
     */
    end(condition) {
        _assertClass(condition, EndCondition);
        const ret = wasm.pathsplinebuilder_end(this.__wbg_ptr, condition.__wbg_ptr);
        return PathSplineBuilder.__wrap(ret);
    }
    /**
     * @param {Knots} knots
     * @returns {PathSplineBuilder}
     */
    knots(knots) {
        const ret = wasm.pathsplinebuilder_knots(this.__wbg_ptr, knots);
        return PathSplineBuilder.__wrap(ret);
    }
    constructor() {
        const ret = wasm.pathsplinebuilder_new();
        this.__wbg_ptr = ret;
        PathSplineBuilderFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * The parameter of each point: those given, or else spaced from the first at zero.
     * @returns {Float64Array}
     */
    parameters() {
        const ret = wasm.pathsplinebuilder_parameters(this.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * @param {Float64Array} point
     * @returns {PathSplineBuilder}
     */
    point(point) {
        const ptr0 = passArrayF64ToWasm0(point, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.pathsplinebuilder_point(this.__wbg_ptr, ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return PathSplineBuilder.__wrap(ret[0]);
    }
    /**
     * Adds `point` at `parameter`. Either every point has a parameter or none has.
     * @param {Float64Array} point
     * @param {number} parameter
     * @returns {PathSplineBuilder}
     */
    point_at(point, parameter) {
        const ptr0 = passArrayF64ToWasm0(point, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.pathsplinebuilder_point_at(this.__wbg_ptr, ptr0, len0, parameter);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return PathSplineBuilder.__wrap(ret[0]);
    }
    /**
     * @param {Float64Array} points
     * @returns {PathSplineBuilder}
     */
    points(points) {
        const ptr0 = passArrayF64ToWasm0(points, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.pathsplinebuilder_points(this.__wbg_ptr, ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return PathSplineBuilder.__wrap(ret[0]);
    }
    /**
     * @param {Spacing} spacing
     * @returns {PathSplineBuilder}
     */
    spacing(spacing) {
        const ret = wasm.pathsplinebuilder_spacing(this.__wbg_ptr, spacing);
        return PathSplineBuilder.__wrap(ret);
    }
    /**
     * @param {EndCondition} condition
     * @returns {PathSplineBuilder}
     */
    start(condition) {
        _assertClass(condition, EndCondition);
        const ret = wasm.pathsplinebuilder_start(this.__wbg_ptr, condition.__wbg_ptr);
        return PathSplineBuilder.__wrap(ret);
    }
}
if (Symbol.dispose) PathSplineBuilder.prototype[Symbol.dispose] = PathSplineBuilder.prototype.free;

/**
 * One solid of `Pieces` and the parts it lies inside.
 */
export class Piece {
    static __wrap(ptr) {
        const obj = Object.create(Piece.prototype);
        obj.__wbg_ptr = ptr;
        PieceFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        PieceFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_piece_free(ptr, 0);
    }
    /**
     * @returns {Body}
     */
    body() {
        const ret = wasm.piece_body(this.__wbg_ptr);
        return Body.__wrap(ret);
    }
    /**
     * Whether the piece lies inside the part `pieces` was called on.
     * @returns {boolean}
     */
    in_target() {
        const ret = wasm.piece_in_target(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * Whether the piece lies inside the other part.
     * @returns {boolean}
     */
    in_tool() {
        const ret = wasm.piece_in_tool(this.__wbg_ptr);
        return ret !== 0;
    }
}
if (Symbol.dispose) Piece.prototype[Symbol.dispose] = Piece.prototype.free;

/**
 * Two parts as the solids of one part: the first less the second, what they share, and the
 * second less the first, with the pairs of their faces that lie on each other.
 */
export class Pieces {
    static __wrap(ptr) {
        const obj = Object.create(Pieces.prototype);
        obj.__wbg_ptr = ptr;
        PiecesFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        PiecesFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_pieces_free(ptr, 0);
    }
    /**
     * The part holding every piece as a solid of its own: a new fork on each call, to edit, whose
     * entities the pieces' bodies and shared faces name until it is edited.
     * @returns {Part}
     */
    part() {
        const ret = wasm.pieces_part(this.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Part.__wrap(ret[0]);
    }
    /**
     * Each piece in that order, the empty ones left out.
     * @returns {Piece[]}
     */
    pieces() {
        const ret = wasm.pieces_pieces(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * The pairs of faces of different pieces on one surface, facing opposite ways, over the same
     * area.
     * @returns {SharedFaces[]}
     */
    shared() {
        const ret = wasm.pieces_shared(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
}
if (Symbol.dispose) Pieces.prototype[Symbol.dispose] = Pieces.prototype.free;

/**
 * A plane: an origin, and x and z directions, z its normal.
 */
export class Plane {
    static __wrap(ptr) {
        const obj = Object.create(Plane.prototype);
        obj.__wbg_ptr = ptr;
        PlaneFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        PlaneFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_plane_free(ptr, 0);
    }
    /**
     * @returns {Plane}
     */
    static get BACK() {
        const ret = wasm.plane___constant_BACK();
        return Plane.__wrap(ret);
    }
    /**
     * @returns {Plane}
     */
    static get BOTTOM() {
        const ret = wasm.plane___constant_BOTTOM();
        return Plane.__wrap(ret);
    }
    /**
     * @returns {Plane}
     */
    static get FRONT() {
        const ret = wasm.plane___constant_FRONT();
        return Plane.__wrap(ret);
    }
    /**
     * @returns {Plane}
     */
    static get LEFT() {
        const ret = wasm.plane___constant_LEFT();
        return Plane.__wrap(ret);
    }
    /**
     * @returns {Plane}
     */
    static get RIGHT() {
        const ret = wasm.plane___constant_RIGHT();
        return Plane.__wrap(ret);
    }
    /**
     * @returns {Plane}
     */
    static get TOP() {
        const ret = wasm.plane___constant_TOP();
        return Plane.__wrap(ret);
    }
    /**
     * @returns {Plane}
     */
    static get XY() {
        const ret = wasm.plane___constant_XY();
        return Plane.__wrap(ret);
    }
    /**
     * @returns {Plane}
     */
    static get XZ() {
        const ret = wasm.plane___constant_XZ();
        return Plane.__wrap(ret);
    }
    /**
     * @returns {Plane}
     */
    static get YX() {
        const ret = wasm.plane___constant_YX();
        return Plane.__wrap(ret);
    }
    /**
     * @returns {Plane}
     */
    static get YZ() {
        const ret = wasm.plane___constant_YZ();
        return Plane.__wrap(ret);
    }
    /**
     * @returns {Plane}
     */
    static get ZX() {
        const ret = wasm.plane___constant_ZX();
        return Plane.__wrap(ret);
    }
    /**
     * @returns {Plane}
     */
    static get ZY() {
        const ret = wasm.plane___constant_ZY();
        return Plane.__wrap(ret);
    }
    /**
     * @param {Location} location
     * @returns {Plane}
     */
    static from_location(location) {
        _assertClass(location, Location);
        const ret = wasm.plane_from_location(location.__wbg_ptr);
        return Plane.__wrap(ret);
    }
    /**
     * @returns {Location}
     */
    location() {
        const ret = wasm.plane_location(this.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Location.__wrap(ret[0]);
    }
    /**
     * @param {Location} location
     * @returns {Plane}
     */
    moved(location) {
        _assertClass(location, Location);
        const ret = wasm.plane_moved(this.__wbg_ptr, location.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Plane.__wrap(ret[0]);
    }
    /**
     * Moved by the location given in the plane's own coordinates.
     * @param {Location} location
     * @returns {Plane}
     */
    moved_local(location) {
        _assertClass(location, Location);
        const ret = wasm.plane_moved_local(this.__wbg_ptr, location.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Plane.__wrap(ret[0]);
    }
    /**
     * @param {Float64Array | null} [origin]
     * @param {Float64Array | null} [x_dir]
     * @param {Float64Array | null} [z_dir]
     */
    constructor(origin, x_dir, z_dir) {
        var ptr0 = isLikeNone(origin) ? 0 : passArrayF64ToWasm0(origin, wasm.__wbindgen_malloc);
        var len0 = WASM_VECTOR_LEN;
        var ptr1 = isLikeNone(x_dir) ? 0 : passArrayF64ToWasm0(x_dir, wasm.__wbindgen_malloc);
        var len1 = WASM_VECTOR_LEN;
        var ptr2 = isLikeNone(z_dir) ? 0 : passArrayF64ToWasm0(z_dir, wasm.__wbindgen_malloc);
        var len2 = WASM_VECTOR_LEN;
        const ret = wasm.plane_new(ptr0, len0, ptr1, len1, ptr2, len2);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        this.__wbg_ptr = ret[0];
        PlaneFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * Moved along its normal by the distance.
     * @param {number} distance
     * @returns {Plane}
     */
    offset(distance) {
        const ret = wasm.plane_offset(this.__wbg_ptr, distance);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Plane.__wrap(ret[0]);
    }
    /**
     * @returns {Float64Array}
     */
    origin() {
        const ret = wasm.plane_origin(this.__wbg_ptr);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * @param {Float64Array} p
     * @returns {Float64Array}
     */
    to_local(p) {
        const ptr0 = passArrayF64ToWasm0(p, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.plane_to_local(this.__wbg_ptr, ptr0, len0);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v2 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v2;
    }
    /**
     * @param {Float64Array} p
     * @returns {Float64Array}
     */
    to_world(p) {
        const ptr0 = passArrayF64ToWasm0(p, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.plane_to_world(this.__wbg_ptr, ptr0, len0);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v2 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v2;
    }
    /**
     * @returns {Float64Array}
     */
    x_dir() {
        const ret = wasm.plane_x_dir(this.__wbg_ptr);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * @returns {Float64Array}
     */
    y_dir() {
        const ret = wasm.plane_y_dir(this.__wbg_ptr);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * @returns {Float64Array}
     */
    z_dir() {
        const ret = wasm.plane_z_dir(this.__wbg_ptr);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
}
if (Symbol.dispose) Plane.prototype[Symbol.dispose] = Plane.prototype.free;

export class Pocket {
    static __wrap(ptr) {
        const obj = Object.create(Pocket.prototype);
        obj.__wbg_ptr = ptr;
        PocketFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        PocketFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_pocket_free(ptr, 0);
    }
    /**
     * @returns {string[]}
     */
    faces() {
        const ret = wasm.pocket_faces(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {string[]}
     */
    floors() {
        const ret = wasm.pocket_floors(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {number}
     */
    region() {
        const ret = wasm.pocket_region(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {Float64Array}
     */
    up() {
        const ret = wasm.pocket_up(this.__wbg_ptr);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
}
if (Symbol.dispose) Pocket.prototype[Symbol.dispose] = Pocket.prototype.free;

/**
 * What an operation made, changed and removed, by entity id.
 */
export class Record {
    static __wrap(ptr) {
        const obj = Object.create(Record.prototype);
        obj.__wbg_ptr = ptr;
        RecordFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        RecordFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_record_free(ptr, 0);
    }
    /**
     * @returns {string[]}
     */
    changed() {
        const ret = wasm.record_changed(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {string[]}
     */
    made() {
        const ret = wasm.record_made(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {string[]}
     */
    removed() {
        const ret = wasm.record_removed(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * Where each made or changed entity came from.
     * @returns {RecordSource[]}
     */
    sources() {
        const ret = wasm.record_sources(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * The target bodies that contributed to each Boolean result body.
     * @returns {RecordSource[]}
     */
    target_bodies() {
        const ret = wasm.record_target_bodies(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * The tool bodies that contributed to each Boolean result body.
     * @returns {RecordSource[]}
     */
    tool_bodies() {
        const ret = wasm.record_tool_bodies(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
}
if (Symbol.dispose) Record.prototype[Symbol.dispose] = Record.prototype.free;

/**
 * A made or changed entity, its source part version, and the source entity.
 */
export class RecordSource {
    static __wrap(ptr) {
        const obj = Object.create(RecordSource.prototype);
        obj.__wbg_ptr = ptr;
        RecordSourceFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        RecordSourceFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_recordsource_free(ptr, 0);
    }
    /**
     * @returns {string}
     */
    entity() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.recordsource_entity(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * The entity it came from, in its source part version.
     * @returns {string}
     */
    from_entity() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.recordsource_from_entity(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * The source part's complete stream slot and version.
     * @returns {string}
     */
    part() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.recordsource_part(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
}
if (Symbol.dispose) RecordSource.prototype[Symbol.dispose] = RecordSource.prototype.free;

/**
 * A face of a mesh region's part and the faces of the two parts it lies on.
 */
export class RegionFace {
    static __wrap(ptr) {
        const obj = Object.create(RegionFace.prototype);
        obj.__wbg_ptr = ptr;
        RegionFaceFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        RegionFaceFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_regionface_free(ptr, 0);
    }
    /**
     * @returns {string}
     */
    face() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.regionface_face(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * Source face ids in key order: the first operand's for 0, the second's for 1.
     * @param {number} part
     * @returns {string[]}
     */
    sources(part) {
        const ret = wasm.regionface_sources(this.__wbg_ptr, part);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
}
if (Symbol.dispose) RegionFace.prototype[Symbol.dispose] = RegionFace.prototype.free;

/**
 * A reply: its JSON, `{"ok": ...}` or `{"error": ...}`, and the files it made, each named in the
 * JSON.
 */
export class Reply {
    static __wrap(ptr) {
        const obj = Object.create(Reply.prototype);
        obj.__wbg_ptr = ptr;
        ReplyFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        ReplyFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_reply_free(ptr, 0);
    }
    /**
     * @returns {boolean}
     */
    is_ok() {
        const ret = wasm.reply_is_ok(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {string}
     */
    json() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.reply_json(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * @returns {Output[]}
     */
    outputs() {
        const ret = wasm.reply_outputs(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
}
if (Symbol.dispose) Reply.prototype[Symbol.dispose] = Reply.prototype.free;

/**
 * The parts one run of a script showed.
 */
export class Run {
    static __wrap(ptr) {
        const obj = Object.create(Run.prototype);
        obj.__wbg_ptr = ptr;
        RunFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        RunFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_run_free(ptr, 0);
    }
    /**
     * The names of the parts shown, in order.
     * @returns {string[]}
     */
    names() {
        const ret = wasm.run_names(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    constructor() {
        const ret = wasm.run_new();
        this.__wbg_ptr = ret;
        RunFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * Sets the display options for this run from JSON. A later call replaces the earlier one.
     * @param {string} display_json
     */
    set_display(display_json) {
        const ptr0 = passStringToWasm0(display_json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.run_set_display(this.__wbg_ptr, ptr0, len0);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * Marks a part as an output, with a name, a colour, a group to put it in when written
     * together, and the numbers of solids and sheets it should have. Without a name it takes the
     * part's own name, else `part`, `part_2` and so on. A part shown twice, or two parts with one
     * name, is an error.
     * @param {Part} part
     * @param {string | null} [name]
     * @param {Float64Array | null} [colour]
     * @param {string | null} [group]
     * @param {number | null} [solids]
     * @param {boolean | null} [faint]
     * @param {boolean | null} [hidden]
     * @param {string[] | null} [highlight]
     * @param {boolean | null} [opaque]
     * @param {number | null} [sheets]
     */
    show(part, name, colour, group, solids, faint, hidden, highlight, opaque, sheets) {
        _assertClass(part, Part);
        var ptr0 = isLikeNone(name) ? 0 : passStringToWasm0(name, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        var len0 = WASM_VECTOR_LEN;
        var ptr1 = isLikeNone(colour) ? 0 : passArrayF64ToWasm0(colour, wasm.__wbindgen_malloc);
        var len1 = WASM_VECTOR_LEN;
        var ptr2 = isLikeNone(group) ? 0 : passStringToWasm0(group, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        var len2 = WASM_VECTOR_LEN;
        var ptr3 = isLikeNone(highlight) ? 0 : passArrayJsValueToWasm0(highlight, wasm.__wbindgen_malloc);
        var len3 = WASM_VECTOR_LEN;
        const ret = wasm.run_show(this.__wbg_ptr, part.__wbg_ptr, ptr0, len0, ptr1, len1, ptr2, len2, !isLikeNone(solids), isLikeNone(solids) ? 0 : solids, isLikeNone(faint) ? 0xFFFFFF : faint ? 1 : 0, isLikeNone(hidden) ? 0xFFFFFF : hidden ? 1 : 0, ptr3, len3, isLikeNone(opaque) ? 0xFFFFFF : opaque ? 1 : 0, !isLikeNone(sheets), isLikeNone(sheets) ? 0 : sheets);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * Shows clash regions as `<name>[0]` and so on, grouped under `name`, defaulting to `clash`,
     * `clash_2`, and so on. An empty clash shows no part.
     * @param {Clash} clash
     * @param {string | null} [name]
     * @param {Float64Array | null} [colour]
     */
    show_clash(clash, name, colour) {
        _assertClass(clash, Clash);
        var ptr0 = isLikeNone(name) ? 0 : passStringToWasm0(name, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        var len0 = WASM_VECTOR_LEN;
        var ptr1 = isLikeNone(colour) ? 0 : passArrayF64ToWasm0(colour, wasm.__wbindgen_malloc);
        var len1 = WASM_VECTOR_LEN;
        const ret = wasm.run_show_clash(this.__wbg_ptr, clash.__wbg_ptr, ptr0, len0, ptr1, len1);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * Marks each region of a diff as an output, in red where removed, green where added and the
     * usual colour where common, named `<name>/removed[0]` and so on. Without a name it is `diff`,
     * `diff_2` and so on.
     * @param {Diff} diff
     * @param {string | null} [name]
     */
    show_diff(diff, name) {
        _assertClass(diff, Diff);
        var ptr0 = isLikeNone(name) ? 0 : passStringToWasm0(name, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        var len0 = WASM_VECTOR_LEN;
        const ret = wasm.run_show_diff(this.__wbg_ptr, diff.__wbg_ptr, ptr0, len0);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * Shows the group's parts in their nesting, under `name` or the group's own name.
     * @param {Group} group
     * @param {string | null} [name]
     * @param {Float64Array | null} [colour]
     */
    show_group(group, name, colour) {
        _assertClass(group, Group);
        var ptr0 = isLikeNone(name) ? 0 : passStringToWasm0(name, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        var len0 = WASM_VECTOR_LEN;
        var ptr1 = isLikeNone(colour) ? 0 : passArrayF64ToWasm0(colour, wasm.__wbindgen_malloc);
        var len1 = WASM_VECTOR_LEN;
        const ret = wasm.run_show_group(this.__wbg_ptr, group.__wbg_ptr, ptr0, len0, ptr1, len1);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
}
if (Symbol.dispose) Run.prototype[Symbol.dispose] = Run.prototype.free;

/**
 * The parts of the committed run of a script, and what is asked about them, in requests and
 * replies of JSON.
 */
export class Session {
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        SessionFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_session_free(ptr, 0);
    }
    /**
     * Checks the run's parts: metrics, validation and STEP, with no preview. The session is
     * unchanged. `events` is called with each phase's name as it starts.
     * @param {Run} run
     * @param {Function | null} [events]
     * @returns {Reply}
     */
    check_run(run, events) {
        _assertClass(run, Run);
        const ret = wasm.session_check_run(this.__wbg_ptr, run.__wbg_ptr, isLikeNone(events) ? 0 : addToExternrefTable0(events));
        return Reply.__wrap(ret);
    }
    /**
     * Makes the run's parts the session's, leaving the run empty.
     * @param {Run} run
     */
    commit(run) {
        _assertClass(run, Run);
        const ret = wasm.session_commit(this.__wbg_ptr, run.__wbg_ptr);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * The names of the run's parts, and their transfer file, without checking them.
     * @param {Run} run
     * @returns {Reply}
     */
    extras(run) {
        _assertClass(run, Run);
        const ret = wasm.session_extras(this.__wbg_ptr, run.__wbg_ptr);
        return Reply.__wrap(ret);
    }
    /**
     * A fork of the part shown as `name`: edits to it never change the session's part.
     * @param {string} name
     * @returns {Part}
     */
    fork_part(name) {
        const ptr0 = passStringToWasm0(name, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.session_fork_part(this.__wbg_ptr, ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Part.__wrap(ret[0]);
    }
    /**
     * Answers a request, as JSON with `method` and `params`: `inspect`, `features`, `validate`,
     * `contacts`, `export` or `describe`. It draws no images: `render` gets a bad-request reply.
     * @param {string} request
     * @param {Function | null} [events]
     * @returns {Reply}
     */
    handle(request, events) {
        const ptr0 = passStringToWasm0(request, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.session_handle(this.__wbg_ptr, ptr0, len0, isLikeNone(events) ? 0 : addToExternrefTable0(events));
        return Reply.__wrap(ret);
    }
    /**
     * @returns {string[]}
     */
    names() {
        const ret = wasm.session_names(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    constructor() {
        const ret = wasm.session_new();
        this.__wbg_ptr = ret;
        SessionFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * Makes the run's parts the session's if the run has parts.
     * @param {Run} run
     * @param {Function | null} [events]
     * @returns {Reply}
     */
    restore(run, events) {
        _assertClass(run, Run);
        const ret = wasm.session_restore(this.__wbg_ptr, run.__wbg_ptr, isLikeNone(events) ? 0 : addToExternrefTable0(events));
        return Reply.__wrap(ret);
    }
    /**
     * A run that collects shown parts. Nothing it does changes the session.
     * @returns {Run}
     */
    start_run() {
        const ret = wasm.session_start_run(this.__wbg_ptr);
        return Run.__wrap(ret);
    }
}
if (Symbol.dispose) Session.prototype[Symbol.dispose] = Session.prototype.free;

/**
 * Two faces of two pieces that lie on each other, facing opposite ways.
 */
export class SharedFaces {
    static __wrap(ptr) {
        const obj = Object.create(SharedFaces.prototype);
        obj.__wbg_ptr = ptr;
        SharedFacesFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        SharedFacesFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_sharedfaces_free(ptr, 0);
    }
    /**
     * The face of the piece listed first.
     * @returns {Face}
     */
    a() {
        const ret = wasm.sharedfaces_a(this.__wbg_ptr);
        return Face.__wrap(ret);
    }
    /**
     * @returns {Face}
     */
    b() {
        const ret = wasm.sharedfaces_b(this.__wbg_ptr);
        return Face.__wrap(ret);
    }
}
if (Symbol.dispose) SharedFaces.prototype[Symbol.dispose] = SharedFaces.prototype.free;

export class SharpCorner {
    static __wrap(ptr) {
        const obj = Object.create(SharpCorner.prototype);
        obj.__wbg_ptr = ptr;
        SharpCornerFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        SharpCornerFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_sharpcorner_free(ptr, 0);
    }
    /**
     * @returns {string[]}
     */
    edges() {
        const ret = wasm.sharpcorner_edges(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {string[]}
     */
    faces() {
        const ret = wasm.sharpcorner_faces(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {string[]}
     */
    vertices() {
        const ret = wasm.sharpcorner_vertices(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
}
if (Symbol.dispose) SharpCorner.prototype[Symbol.dispose] = SharpCorner.prototype.free;

/**
 * A sheet of a part: one connected face shell, open or closed, with no inside. Two sheets are
 * equal when they are the same entity of the same part.
 */
export class Sheet {
    static __wrap(ptr) {
        const obj = Object.create(Sheet.prototype);
        obj.__wbg_ptr = ptr;
        SheetFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        SheetFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_sheet_free(ptr, 0);
    }
    /**
     * The sum of its faces' areas.
     * @param {Part} part
     * @returns {number}
     */
    area(part) {
        _assertClass(part, Part);
        const ret = wasm.sheet_area(this.__wbg_ptr, part.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0];
    }
    /**
     * @param {Part} part
     * @returns {BoundingBox}
     */
    bounding_box(part) {
        _assertClass(part, Part);
        const ret = wasm.sheet_bounding_box(this.__wbg_ptr, part.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return BoundingBox.__wrap(ret[0]);
    }
    /**
     * @param {Part} part
     * @returns {Float64Array | undefined}
     */
    colour(part) {
        _assertClass(part, Part);
        const ret = wasm.sheet_colour(this.__wbg_ptr, part.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        let v1;
        if (ret[0] !== 0) {
            v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
            wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        }
        return v1;
    }
    /**
     * Its edges, each once.
     * @param {Part} part
     * @returns {EdgeList}
     */
    edges(part) {
        _assertClass(part, Part);
        const ret = wasm.sheet_edges(this.__wbg_ptr, part.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return EdgeList.__wrap(ret[0]);
    }
    /**
     * r" Whether the two are the same, however they were found.
     * @param {Sheet} other
     * @returns {boolean}
     */
    equals(other) {
        _assertClass(other, Sheet);
        const ret = wasm.sheet_equals(this.__wbg_ptr, other.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * Its faces, in the order of its shell.
     * @param {Part} part
     * @returns {FaceList}
     */
    faces(part) {
        _assertClass(part, Part);
        const ret = wasm.sheet_faces(this.__wbg_ptr, part.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return FaceList.__wrap(ret[0]);
    }
    /**
     * A new part holding copies of the faces, all of one part, as sheets: one for each set of
     * faces that join. The copies keep the faces' ids; the part is unchanged.
     * @param {Part} part
     * @param {FaceList} faces
     * @returns {Part}
     */
    static from_faces(part, faces) {
        _assertClass(part, Part);
        _assertClass(faces, FaceList);
        const ret = wasm.sheet_from_faces(part.__wbg_ptr, faces.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Part.__wrap(ret[0]);
    }
    /**
     * @returns {string}
     */
    id() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.sheet_id(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * Replaces this sheet in its part with a solid, its free edges first sewn within
     * `tolerance`, and returns the solid. Where the sheet does not close, the error is `Opened`,
     * holding the part as it was and this sheet; the part is unchanged.
     * @param {Part} part
     * @param {number} tolerance
     * @returns {Body}
     */
    into_solid(part, tolerance) {
        _assertClass(part, Part);
        const ret = wasm.sheet_into_solid(this.__wbg_ptr, part.__wbg_ptr, tolerance);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Body.__wrap(ret[0]);
    }
    /**
     * Whether every edge of its faces is used twice, so that it has no free edges.
     * @param {Part} part
     * @returns {boolean}
     */
    is_closed(part) {
        _assertClass(part, Part);
        const ret = wasm.sheet_is_closed(this.__wbg_ptr, part.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0] !== 0;
    }
    /**
     * Moves this sheet in its part and returns its revised handle.
     * @param {Part} part
     * @param {Location} location
     * @returns {Sheet}
     */
    move_by(part, location) {
        _assertClass(part, Part);
        _assertClass(location, Location);
        const ret = wasm.sheet_move_by(this.__wbg_ptr, part.__wbg_ptr, location.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Sheet.__wrap(ret[0]);
    }
    /**
     * Where it is placed in its part.
     * @param {Part} part
     * @returns {Location}
     */
    placement(part) {
        _assertClass(part, Part);
        const ret = wasm.sheet_placement(this.__wbg_ptr, part.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Location.__wrap(ret[0]);
    }
    /**
     * Trims this sheet along the placed sketch's curves, projected along the normal of the
     * sketch's plane either way, keeping the side joined to the face nearest `keep`. Returns the
     * one sheet kept, the piece containing that face: this one, revised.
     * @param {Part} part
     * @param {Sketch} sketch
     * @param {Float64Array} keep
     * @returns {Sheet[]}
     */
    trim(part, sketch, keep) {
        _assertClass(part, Part);
        _assertClass(sketch, Sketch);
        const ptr0 = passArrayF64ToWasm0(keep, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.sheet_trim(this.__wbg_ptr, part.__wbg_ptr, sketch.__wbg_ptr, ptr0, len0);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v2 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v2;
    }
    /**
     * Its vertices, each once.
     * @param {Part} part
     * @returns {VertexList}
     */
    vertices(part) {
        _assertClass(part, Part);
        const ret = wasm.sheet_vertices(this.__wbg_ptr, part.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return VertexList.__wrap(ret[0]);
    }
}
if (Symbol.dispose) Sheet.prototype[Symbol.dispose] = Sheet.prototype.free;

/**
 * Closed regions in a plane, bounded by curves.
 */
export class Sketch {
    static __wrap(ptr) {
        const obj = Object.create(Sketch.prototype);
        obj.__wbg_ptr = ptr;
        SketchFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        SketchFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_sketch_free(ptr, 0);
    }
    /**
     * Moved so that its bounds are placed against the plane's origin as asked, along x and y.
     * @param {Align | null} [x]
     * @param {Align | null} [y]
     * @returns {Sketch}
     */
    aligned(x, y) {
        const ret = wasm.sketch_aligned(this.__wbg_ptr, isLikeNone(x) ? 3 : x, isLikeNone(y) ? 3 : y);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Sketch.__wrap(ret[0]);
    }
    /**
     * @returns {number}
     */
    area() {
        const ret = wasm.sketch_area(this.__wbg_ptr);
        return ret;
    }
    /**
     * The box round the curves in the plane's coordinates: its lowest and highest corners.
     * @returns {Float64Array}
     */
    bounds() {
        const ret = wasm.sketch_bounds(this.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * @param {number} radius
     * @returns {Sketch}
     */
    static circle(radius) {
        const ret = wasm.sketch_circle(radius);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Sketch.__wrap(ret[0]);
    }
    /**
     * @returns {SketchCurveList}
     */
    curves() {
        const ret = wasm.sketch_curves(this.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return SketchCurveList.__wrap(ret[0]);
    }
    /**
     * @param {Sketch} other
     * @returns {Sketch}
     */
    cut(other) {
        _assertClass(other, Sketch);
        const ret = wasm.sketch_cut(this.__wbg_ptr, other.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Sketch.__wrap(ret[0]);
    }
    /**
     * @param {SketchList} others
     * @returns {Sketch}
     */
    cut_all(others) {
        _assertClass(others, SketchList);
        const ret = wasm.sketch_cut_all(this.__wbg_ptr, others.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Sketch.__wrap(ret[0]);
    }
    /**
     * The regions carried `distance` along the plane's normal.
     * @param {number} distance
     * @returns {Part}
     */
    extrude(distance) {
        const ret = wasm.sketch_extrude(this.__wbg_ptr, distance);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Part.__wrap(ret[0]);
    }
    /**
     * @param {Float64Array} direction
     * @param {number} distance
     * @returns {Part}
     */
    extrude_along(direction, distance) {
        const ptr0 = passArrayF64ToWasm0(direction, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.sketch_extrude_along(this.__wbg_ptr, ptr0, len0, distance);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Part.__wrap(ret[0]);
    }
    /**
     * The regions carried `distance` each way along the plane's normal.
     * @param {number} distance
     * @returns {Part}
     */
    extrude_both_ways(distance) {
        const ret = wasm.sketch_extrude_both_ways(this.__wbg_ptr, distance);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Part.__wrap(ret[0]);
    }
    /**
     * The sides of `extrude` without its caps, as sheets: one for each loop of each region,
     * gathered into one part, not fused.
     * @param {number} distance
     * @returns {Part}
     */
    extrude_open(distance) {
        const ret = wasm.sketch_extrude_open(this.__wbg_ptr, distance);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Part.__wrap(ret[0]);
    }
    /**
     * Extruded with its sides turned in by `angle` degrees about the sketch's plane, out where
     * negative; holes widen where the outside narrows.
     * @param {number} distance
     * @param {number} angle
     * @returns {Part}
     */
    extrude_tapered(distance, angle) {
        const ret = wasm.sketch_extrude_tapered(this.__wbg_ptr, distance, angle);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Part.__wrap(ret[0]);
    }
    /**
     * A sheet for each region: the face of the plane it bounds, with its holes. The sheets are
     * gathered into one part, not fused.
     * @returns {Part}
     */
    face() {
        const ret = wasm.sketch_face(this.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Part.__wrap(ret[0]);
    }
    /**
     * Each corner of its loops, where the curves either side meet at an angle, rounded by an arc
     * of `radius` touching both.
     * @param {number} radius
     * @returns {Sketch}
     */
    fillet_corners(radius) {
        const ret = wasm.sketch_fillet_corners(this.__wbg_ptr, radius);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Sketch.__wrap(ret[0]);
    }
    /**
     * The regions the curves bound.
     * @param {SketchCurveList} curves
     * @returns {Sketch}
     */
    static from_curves(curves) {
        _assertClass(curves, SketchCurveList);
        const ret = wasm.sketch_from_curves(curves.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Sketch.__wrap(ret[0]);
    }
    /**
     * @param {Sketch} other
     * @returns {Sketch}
     */
    fuse(other) {
        _assertClass(other, Sketch);
        const ret = wasm.sketch_fuse(this.__wbg_ptr, other.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Sketch.__wrap(ret[0]);
    }
    /**
     * @param {SketchList} others
     * @returns {Sketch}
     */
    fuse_all(others) {
        _assertClass(others, SketchList);
        const ret = wasm.sketch_fuse_all(this.__wbg_ptr, others.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Sketch.__wrap(ret[0]);
    }
    /**
     * @param {Sketch} other
     * @returns {Sketch}
     */
    intersect(other) {
        _assertClass(other, Sketch);
        const ret = wasm.sketch_intersect(this.__wbg_ptr, other.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Sketch.__wrap(ret[0]);
    }
    /**
     * @param {Location} location
     * @returns {Sketch}
     */
    moved(location) {
        _assertClass(location, Location);
        const ret = wasm.sketch_moved(this.__wbg_ptr, location.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Sketch.__wrap(ret[0]);
    }
    /**
     * Grown by `distance`, with arcs at its corners, or shrunk where `distance` is negative.
     * @param {number} distance
     * @returns {Sketch}
     */
    offset(distance) {
        const ret = wasm.sketch_offset(this.__wbg_ptr, distance);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Sketch.__wrap(ret[0]);
    }
    /**
     * A copy at each location, in the plane's coordinates, fused.
     * @param {LocationList} locations
     * @returns {Sketch}
     */
    placed_at(locations) {
        _assertClass(locations, LocationList);
        const ret = wasm.sketch_placed_at(this.__wbg_ptr, locations.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Sketch.__wrap(ret[0]);
    }
    /**
     * The same regions, on another plane.
     * @param {Plane} plane
     * @returns {Sketch}
     */
    placed_on(plane) {
        _assertClass(plane, Plane);
        const ret = wasm.sketch_placed_on(this.__wbg_ptr, plane.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Sketch.__wrap(ret[0]);
    }
    /**
     * @returns {Plane}
     */
    plane() {
        const ret = wasm.sketch_plane(this.__wbg_ptr);
        return Plane.__wrap(ret);
    }
    /**
     * @param {Float64Array} corners
     * @returns {Sketch}
     */
    static polygon(corners) {
        const ptr0 = passArrayF64ToWasm0(corners, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.sketch_polygon(ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Sketch.__wrap(ret[0]);
    }
    /**
     * A rectangle centred on the origin.
     * @param {number} width
     * @param {number} height
     * @returns {Sketch}
     */
    static rectangle(width, height) {
        const ret = wasm.sketch_rectangle(width, height);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Sketch.__wrap(ret[0]);
    }
    /**
     * The polygon of `sides` sides with its corners `radius` from the origin.
     * @param {number} radius
     * @param {number} sides
     * @returns {Sketch}
     */
    static regular_polygon(radius, sides) {
        const ret = wasm.sketch_regular_polygon(radius, sides);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Sketch.__wrap(ret[0]);
    }
    /**
     * The regions turned about the axis by `angle` degrees.
     * @param {Axis} axis
     * @param {number | null} [angle]
     * @returns {Part}
     */
    revolve(axis, angle) {
        _assertClass(axis, Axis);
        const ret = wasm.sketch_revolve(this.__wbg_ptr, axis.__wbg_ptr, !isLikeNone(angle), isLikeNone(angle) ? 0 : angle);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Part.__wrap(ret[0]);
    }
    /**
     * The regions turned by `angle` degrees about an axis anywhere, as drawn on the XY plane
     * with x out from the axis towards `start` and y along the axis.
     * @param {Axis} axis
     * @param {Float64Array} start
     * @param {number | null} [angle]
     * @returns {Part}
     */
    revolve_about(axis, start, angle) {
        _assertClass(axis, Axis);
        const ptr0 = passArrayF64ToWasm0(start, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.sketch_revolve_about(this.__wbg_ptr, axis.__wbg_ptr, ptr0, len0, !isLikeNone(angle), isLikeNone(angle) ? 0 : angle);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Part.__wrap(ret[0]);
    }
    /**
     * The faces of `revolve` other than the regions at the start and end of the turn, as sheets
     * gathered into one part. All the way round, a region's sheets are closed.
     * @param {Axis} axis
     * @param {number | null} [angle]
     * @returns {Part}
     */
    revolve_open(axis, angle) {
        _assertClass(axis, Axis);
        const ret = wasm.sketch_revolve_open(this.__wbg_ptr, axis.__wbg_ptr, !isLikeNone(angle), isLikeNone(angle) ? 0 : angle);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Part.__wrap(ret[0]);
    }
    /**
     * Turned about the plane's origin by `angle` degrees.
     * @param {number} angle
     * @returns {Sketch}
     */
    rotated(angle) {
        const ret = wasm.sketch_rotated(this.__wbg_ptr, angle);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Sketch.__wrap(ret[0]);
    }
    /**
     * @param {number} width
     * @param {number} height
     * @param {number} radius
     * @returns {Sketch}
     */
    static rounded_rectangle(width, height, radius) {
        const ret = wasm.sketch_rounded_rectangle(width, height, radius);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Sketch.__wrap(ret[0]);
    }
    /**
     * A slot whose end centres are `centre_distance` apart.
     * @param {number} centre_distance
     * @param {number} width
     * @returns {Sketch}
     */
    static slot(centre_distance, width) {
        const ret = wasm.sketch_slot(centre_distance, width);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Sketch.__wrap(ret[0]);
    }
    /**
     * A slot `length` long overall.
     * @param {number} length
     * @param {number} width
     * @returns {Sketch}
     */
    static slot_overall(length, width) {
        const ret = wasm.sketch_slot_overall(length, width);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Sketch.__wrap(ret[0]);
    }
    /**
     * The part on one side of the line through `through` along `direction`: its left for
     * `Keep.Above`, its right for `Keep.Below`.
     * @param {Float64Array} through
     * @param {Float64Array} direction
     * @param {Keep} keep
     * @returns {Sketch}
     */
    split(through, direction, keep) {
        const ptr0 = passArrayF64ToWasm0(through, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ptr1 = passArrayF64ToWasm0(direction, wasm.__wbindgen_malloc);
        const len1 = WASM_VECTOR_LEN;
        const ret = wasm.sketch_split(this.__wbg_ptr, ptr0, len0, ptr1, len1, keep);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Sketch.__wrap(ret[0]);
    }
    /**
     * The regions carried along the path, by a Frenet frame where `frenet`, and otherwise by one
     * that turns as little as it can.
     * @param {Path} path
     * @param {boolean | null} [frenet]
     * @returns {Part}
     */
    sweep(path, frenet) {
        _assertClass(path, Path);
        const ret = wasm.sketch_sweep(this.__wbg_ptr, path.__wbg_ptr, isLikeNone(frenet) ? 0xFFFFFF : frenet ? 1 : 0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Part.__wrap(ret[0]);
    }
    /**
     * The faces of `sweep` other than its caps at the path's start and end, as sheets gathered
     * into one part. Along a closed path a region's sheets are closed.
     * @param {Path} path
     * @param {boolean | null} [frenet]
     * @returns {Part}
     */
    sweep_open(path, frenet) {
        _assertClass(path, Path);
        const ret = wasm.sketch_sweep_open(this.__wbg_ptr, path.__wbg_ptr, isLikeNone(frenet) ? 0xFFFFFF : frenet ? 1 : 0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Part.__wrap(ret[0]);
    }
    /**
     * The regions carried along the path without turning: each point of the sketch follows the
     * path moved to start there. The path must keep rising along the sketch's normal, or keep
     * falling; a helix is not supported.
     * @param {Path} path
     * @returns {Part}
     */
    sweep_translated(path) {
        _assertClass(path, Path);
        const ret = wasm.sketch_sweep_translated(this.__wbg_ptr, path.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Part.__wrap(ret[0]);
    }
    /**
     * @param {number} x
     * @param {number} y
     * @returns {Sketch}
     */
    translated(x, y) {
        const ret = wasm.sketch_translated(this.__wbg_ptr, x, y);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Sketch.__wrap(ret[0]);
    }
    /**
     * @param {number} width
     * @param {number} height
     * @param {number} left_angle
     * @param {number} right_angle
     * @returns {Sketch}
     */
    static trapezoid(width, height, left_angle, right_angle) {
        const ret = wasm.sketch_trapezoid(width, height, left_angle, right_angle);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Sketch.__wrap(ret[0]);
    }
}
if (Symbol.dispose) Sketch.prototype[Symbol.dispose] = Sketch.prototype.free;

/**
 * A line, arc, circle or spline in a sketch's plane.
 */
export class SketchCurve {
    static __wrap(ptr) {
        const obj = Object.create(SketchCurve.prototype);
        obj.__wbg_ptr = ptr;
        SketchCurveFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        SketchCurveFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_sketchcurve_free(ptr, 0);
    }
    /**
     * The arc about `centre` from `start`, turning anticlockwise by `angle` degrees, clockwise
     * where negative.
     * @param {Float64Array} centre
     * @param {Float64Array} start
     * @param {number} angle
     * @returns {SketchCurve}
     */
    static arc(centre, start, angle) {
        const ptr0 = passArrayF64ToWasm0(centre, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ptr1 = passArrayF64ToWasm0(start, wasm.__wbindgen_malloc);
        const len1 = WASM_VECTOR_LEN;
        const ret = wasm.sketchcurve_arc(ptr0, len0, ptr1, len1, angle);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return SketchCurve.__wrap(ret[0]);
    }
    /**
     * The arc from `a` through `b` to `c`.
     * @param {Float64Array} a
     * @param {Float64Array} b
     * @param {Float64Array} c
     * @returns {SketchCurve}
     */
    static arc_through(a, b, c) {
        const ptr0 = passArrayF64ToWasm0(a, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ptr1 = passArrayF64ToWasm0(b, wasm.__wbindgen_malloc);
        const len1 = WASM_VECTOR_LEN;
        const ptr2 = passArrayF64ToWasm0(c, wasm.__wbindgen_malloc);
        const len2 = WASM_VECTOR_LEN;
        const ret = wasm.sketchcurve_arc_through(ptr0, len0, ptr1, len1, ptr2, len2);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return SketchCurve.__wrap(ret[0]);
    }
    /**
     * @param {Float64Array} centre
     * @param {number} radius
     * @returns {SketchCurve}
     */
    static circle(centre, radius) {
        const ptr0 = passArrayF64ToWasm0(centre, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.sketchcurve_circle(ptr0, len0, radius);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return SketchCurve.__wrap(ret[0]);
    }
    /**
     * @param {Float64Array} start
     * @param {Float64Array} end
     * @returns {SketchCurve}
     */
    static line(start, end) {
        const ptr0 = passArrayF64ToWasm0(start, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ptr1 = passArrayF64ToWasm0(end, wasm.__wbindgen_malloc);
        const len1 = WASM_VECTOR_LEN;
        const ret = wasm.sketchcurve_line(ptr0, len0, ptr1, len1);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return SketchCurve.__wrap(ret[0]);
    }
    /**
     * The spline through the points in order, leaving the first and reaching the last along the
     * two tangents where given.
     * @param {Float64Array} points
     * @param {Float64Array | null} [tangents]
     * @returns {SketchCurve}
     */
    static spline(points, tangents) {
        const ptr0 = passArrayF64ToWasm0(points, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        var ptr1 = isLikeNone(tangents) ? 0 : passArrayF64ToWasm0(tangents, wasm.__wbindgen_malloc);
        var len1 = WASM_VECTOR_LEN;
        const ret = wasm.sketchcurve_spline(ptr0, len0, ptr1, len1);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return SketchCurve.__wrap(ret[0]);
    }
}
if (Symbol.dispose) SketchCurve.prototype[Symbol.dispose] = SketchCurve.prototype.free;

/**
 * r" A list of the class, filled by `push`, which leaves each value usable.
 */
export class SketchCurveList {
    static __wrap(ptr) {
        const obj = Object.create(SketchCurveList.prototype);
        obj.__wbg_ptr = ptr;
        SketchCurveListFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        SketchCurveListFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_sketchcurvelist_free(ptr, 0);
    }
    /**
     * @param {number} index
     * @returns {SketchCurve | undefined}
     */
    get(index) {
        const ret = wasm.sketchcurvelist_get(this.__wbg_ptr, index);
        return ret === 0 ? undefined : SketchCurve.__wrap(ret);
    }
    /**
     * @returns {number}
     */
    get length() {
        const ret = wasm.sketchcurvelist_length(this.__wbg_ptr);
        return ret >>> 0;
    }
    constructor() {
        const ret = wasm.sketchcurvelist_new();
        this.__wbg_ptr = ret;
        SketchCurveListFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * r" Adds a copy of `item`, which stays usable.
     * @param {SketchCurve} item
     */
    push(item) {
        _assertClass(item, SketchCurve);
        wasm.sketchcurvelist_push(this.__wbg_ptr, item.__wbg_ptr);
    }
    /**
     * @returns {SketchCurve[]}
     */
    to_array() {
        const ret = wasm.sketchcurvelist_to_array(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
}
if (Symbol.dispose) SketchCurveList.prototype[Symbol.dispose] = SketchCurveList.prototype.free;

/**
 * r" A list of the class, filled by `push`, which leaves each value usable.
 */
export class SketchList {
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        SketchListFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_sketchlist_free(ptr, 0);
    }
    /**
     * @param {number} index
     * @returns {Sketch | undefined}
     */
    get(index) {
        const ret = wasm.sketchlist_get(this.__wbg_ptr, index);
        return ret === 0 ? undefined : Sketch.__wrap(ret);
    }
    /**
     * @returns {number}
     */
    get length() {
        const ret = wasm.sketchlist_length(this.__wbg_ptr);
        return ret >>> 0;
    }
    constructor() {
        const ret = wasm.sketchlist_new();
        this.__wbg_ptr = ret;
        SketchListFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * r" Adds a copy of `item`, which stays usable.
     * @param {Sketch} item
     */
    push(item) {
        _assertClass(item, Sketch);
        wasm.sketchlist_push(this.__wbg_ptr, item.__wbg_ptr);
    }
    /**
     * @returns {Sketch[]}
     */
    to_array() {
        const ret = wasm.sketchlist_to_array(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
}
if (Symbol.dispose) SketchList.prototype[Symbol.dispose] = SketchList.prototype.free;

/**
 * What a selection is sorted or grouped by.
 */
export class SortBy {
    static __wrap(ptr) {
        const obj = Object.create(SortBy.prototype);
        obj.__wbg_ptr = ptr;
        SortByFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        SortByFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_sortby_free(ptr, 0);
    }
    /**
     * @returns {SortBy}
     */
    static get AREA() {
        const ret = wasm.sortby___constant_AREA();
        return SortBy.__wrap(ret);
    }
    /**
     * How far each one's centre is from the origin.
     * @returns {SortBy}
     */
    static get DISTANCE() {
        const ret = wasm.sortby___constant_DISTANCE();
        return SortBy.__wrap(ret);
    }
    /**
     * @returns {SortBy}
     */
    static get LENGTH() {
        const ret = wasm.sortby___constant_LENGTH();
        return SortBy.__wrap(ret);
    }
    /**
     * Shapes with no radius are left out.
     * @returns {SortBy}
     */
    static get RADIUS() {
        const ret = wasm.sortby___constant_RADIUS();
        return SortBy.__wrap(ret);
    }
    /**
     * How far each one's centre is along the axis.
     * @param {Axis} axis
     * @returns {SortBy}
     */
    static axis(axis) {
        _assertClass(axis, Axis);
        const ret = wasm.sortby_axis(axis.__wbg_ptr);
        return SortBy.__wrap(ret);
    }
}
if (Symbol.dispose) SortBy.prototype[Symbol.dispose] = SortBy.prototype.free;

/**
 * How a spline's parameters are spaced where its points are given without them.
 * @enum {0 | 1 | 2}
 */
export const Spacing = Object.freeze({
    Uniform: 0, "0": "Uniform",
    ChordLength: 1, "1": "ChordLength",
    Centripetal: 2, "2": "Centripetal",
});

/**
 * The parts of a STEP file, each placed where its instance is, and what reading it found.
 */
export class StepImport {
    static __wrap(ptr) {
        const obj = Object.create(StepImport.prototype);
        obj.__wbg_ptr = ptr;
        StepImportFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        StepImportFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_stepimport_free(ptr, 0);
    }
    /**
     * @returns {number}
     */
    edges_lowered() {
        const ret = wasm.stepimport_edges_lowered(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    faces_skipped() {
        const ret = wasm.stepimport_faces_skipped(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * An independent fork of the part at this position.
     * @param {number} index
     * @returns {Part}
     */
    fork_part(index) {
        const ret = wasm.stepimport_fork_part(this.__wbg_ptr, index);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Part.__wrap(ret[0]);
    }
    /**
     * Each direct part in order. Each call gives new parts that can be edited independently.
     * @returns {Part[]}
     */
    fork_parts() {
        const ret = wasm.stepimport_fork_parts(this.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * The named product tree, containing the same placed parts as `parts`.
     * @returns {Group}
     */
    group() {
        const ret = wasm.stepimport_group(this.__wbg_ptr);
        return Group.__wrap(ret);
    }
    /**
     * @returns {number}
     */
    largest_face_gap() {
        const ret = wasm.stepimport_largest_face_gap(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number}
     */
    largest_gap() {
        const ret = wasm.stepimport_largest_gap(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number}
     */
    largest_recognised() {
        const ret = wasm.stepimport_largest_recognised(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number}
     */
    largest_stated_tolerance() {
        const ret = wasm.stepimport_largest_stated_tolerance(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number}
     */
    num_edges() {
        const ret = wasm.stepimport_num_edges(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    num_faces() {
        const ret = wasm.stepimport_num_faces(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    num_parts() {
        const ret = wasm.stepimport_num_parts(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    recognised() {
        const ret = wasm.stepimport_recognised(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    slivers_collapsed() {
        const ret = wasm.stepimport_slivers_collapsed(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    slivers_kept() {
        const ret = wasm.stepimport_slivers_kept(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    surfaces_recognised() {
        const ret = wasm.stepimport_surfaces_recognised(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    tolerances_capped() {
        const ret = wasm.stepimport_tolerances_capped(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    tolerances_raised() {
        const ret = wasm.stepimport_tolerances_raised(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    tolerances_raised_to_faces() {
        const ret = wasm.stepimport_tolerances_raised_to_faces(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Each warning, naming its instance.
     * @returns {string[]}
     */
    warnings() {
        const ret = wasm.stepimport_warnings(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {number}
     */
    widest_sliver() {
        const ret = wasm.stepimport_widest_sliver(this.__wbg_ptr);
        return ret;
    }
}
if (Symbol.dispose) StepImport.prototype[Symbol.dispose] = StepImport.prototype.free;

/**
 * @enum {0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12}
 */
export const SurfaceKind = Object.freeze({
    Plane: 0, "0": "Plane",
    Cylinder: 1, "1": "Cylinder",
    Cone: 2, "2": "Cone",
    Sphere: 3, "3": "Sphere",
    Torus: 4, "4": "Torus",
    Revolution: 5, "5": "Revolution",
    Extrusion: 6, "6": "Extrusion",
    Loft: 7, "7": "Loft",
    Sweep: 8, "8": "Sweep",
    Offset: 9, "9": "Offset",
    Nurbs: 10, "10": "Nurbs",
    Mesh: 11, "11": "Mesh",
    Other: 12, "12": "Other",
});

/**
 * Two faces separated by a thin region of material.
 */
export class ThinWall {
    static __wrap(ptr) {
        const obj = Object.create(ThinWall.prototype);
        obj.__wbg_ptr = ptr;
        ThinWallFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        ThinWallFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_thinwall_free(ptr, 0);
    }
    /**
     * @param {Part} part
     * @returns {boolean}
     */
    belongs_to(part) {
        _assertClass(part, Part);
        const ret = wasm.thinwall_belongs_to(this.__wbg_ptr, part.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {FaceList}
     */
    faces() {
        const ret = wasm.thinwall_faces(this.__wbg_ptr);
        return FaceList.__wrap(ret);
    }
    /**
     * @returns {Float64Array}
     */
    nearest_points() {
        const ret = wasm.thinwall_nearest_points(this.__wbg_ptr);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * @returns {number}
     */
    thickness() {
        const ret = wasm.thinwall_thickness(this.__wbg_ptr);
        return ret;
    }
}
if (Symbol.dispose) ThinWall.prototype[Symbol.dispose] = ThinWall.prototype.free;

/**
 * r" A list of the class, filled by `push`, which leaves each value usable.
 */
export class ThinWallList {
    static __wrap(ptr) {
        const obj = Object.create(ThinWallList.prototype);
        obj.__wbg_ptr = ptr;
        ThinWallListFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        ThinWallListFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_thinwalllist_free(ptr, 0);
    }
    /**
     * @param {number} index
     * @returns {ThinWall | undefined}
     */
    get(index) {
        const ret = wasm.thinwalllist_get(this.__wbg_ptr, index);
        return ret === 0 ? undefined : ThinWall.__wrap(ret);
    }
    /**
     * @returns {number}
     */
    get length() {
        const ret = wasm.thinwalllist_length(this.__wbg_ptr);
        return ret >>> 0;
    }
    constructor() {
        const ret = wasm.thinwalllist_new();
        this.__wbg_ptr = ret;
        ThinWallListFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * r" Adds a copy of `item`, which stays usable.
     * @param {ThinWall} item
     */
    push(item) {
        _assertClass(item, ThinWall);
        wasm.thinwalllist_push(this.__wbg_ptr, item.__wbg_ptr);
    }
    /**
     * @returns {ThinWall[]}
     */
    to_array() {
        const ret = wasm.thinwalllist_to_array(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
}
if (Symbol.dispose) ThinWallList.prototype[Symbol.dispose] = ThinWallList.prototype.free;

/**
 * A modelled thread, not a cosmetic thread designation.
 */
export class Thread {
    static __wrap(ptr) {
        const obj = Object.create(Thread.prototype);
        obj.__wbg_ptr = ptr;
        ThreadFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        ThreadFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_thread_free(ptr, 0);
    }
    /**
     * @returns {Axis}
     */
    axis() {
        const ret = wasm.thread_axis(this.__wbg_ptr);
        return Axis.__wrap(ret);
    }
    /**
     * @returns {string[]}
     */
    faces() {
        const ret = wasm.thread_faces(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {string[]}
     */
    flanks() {
        const ret = wasm.thread_flanks(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {number}
     */
    major_diameter() {
        const ret = wasm.thread_major_diameter(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {string[]}
     */
    major_faces() {
        const ret = wasm.thread_major_faces(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {number}
     */
    minor_diameter() {
        const ret = wasm.thread_minor_diameter(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {string[]}
     */
    minor_faces() {
        const ret = wasm.thread_minor_faces(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
}
if (Symbol.dispose) Thread.prototype[Symbol.dispose] = Thread.prototype.free;

/**
 * The parts of a transfer file, each placed where its instance is.
 */
export class TransferImport {
    static __wrap(ptr) {
        const obj = Object.create(TransferImport.prototype);
        obj.__wbg_ptr = ptr;
        TransferImportFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        TransferImportFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_transferimport_free(ptr, 0);
    }
    /**
     * @returns {string | undefined}
     */
    display() {
        const ret = wasm.transferimport_display(this.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        let v1;
        if (ret[0] !== 0) {
            v1 = getStringFromWasm0(ret[0], ret[1]);
            wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        }
        return v1;
    }
    /**
     * The entity id in part `part` of each of `file_ids`.
     * @param {number} part
     * @returns {string[]}
     */
    entity_ids(part) {
        const ret = wasm.transferimport_entity_ids(this.__wbg_ptr, part);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * The ids the file names in part `part`, such as `Face(3v1)`, in the order of `entity_ids`.
     * @param {number} part
     * @returns {string[]}
     */
    file_ids(part) {
        const ret = wasm.transferimport_file_ids(this.__wbg_ptr, part);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * An independent fork of the part at this position.
     * @param {number} index
     * @returns {Part}
     */
    fork_part(index) {
        const ret = wasm.transferimport_fork_part(this.__wbg_ptr, index);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Part.__wrap(ret[0]);
    }
    /**
     * Each direct part in order. Each call gives new parts that can be edited independently.
     * @returns {Part[]}
     */
    fork_parts() {
        const ret = wasm.transferimport_fork_parts(this.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * The old occurrence index of each body read from a version 6 file.
     * @returns {Uint32Array}
     */
    legacy_uses() {
        const ret = wasm.transferimport_legacy_uses(this.__wbg_ptr);
        var v1 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {number}
     */
    num_parts() {
        const ret = wasm.transferimport_num_parts(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {string[]}
     */
    warnings() {
        const ret = wasm.transferimport_warnings(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
}
if (Symbol.dispose) TransferImport.prototype[Symbol.dispose] = TransferImport.prototype.free;

/**
 * A vertex of a part. Two vertices are equal when they are the same entity of the same part.
 */
export class Vertex {
    static __wrap(ptr) {
        const obj = Object.create(Vertex.prototype);
        obj.__wbg_ptr = ptr;
        VertexFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        VertexFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_vertex_free(ptr, 0);
    }
    /**
     * @param {Part} part
     * @returns {EdgeList}
     */
    edges(part) {
        _assertClass(part, Part);
        const ret = wasm.vertex_edges(this.__wbg_ptr, part.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return EdgeList.__wrap(ret[0]);
    }
    /**
     * r" Whether the two are the same, however they were found.
     * @param {Vertex} other
     * @returns {boolean}
     */
    equals(other) {
        _assertClass(other, Vertex);
        const ret = wasm.vertex_equals(this.__wbg_ptr, other.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {string}
     */
    id() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.vertex_id(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * @param {Part} part
     * @returns {Float64Array}
     */
    point(part) {
        _assertClass(part, Part);
        const ret = wasm.vertex_point(this.__wbg_ptr, part.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * @returns {string}
     */
    toString() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.vertex_toString(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
}
if (Symbol.dispose) Vertex.prototype[Symbol.dispose] = Vertex.prototype.free;

/**
 * r" A selection of vertices, with selectors that each give a new selection.
 */
export class VertexList {
    static __wrap(ptr) {
        const obj = Object.create(VertexList.prototype);
        obj.__wbg_ptr = ptr;
        VertexListFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        VertexListFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_vertexlist_free(ptr, 0);
    }
    /**
     * These shapes that are not among those of `other`, in order.
     * @param {VertexList} other
     * @returns {VertexList}
     */
    difference(other) {
        _assertClass(other, VertexList);
        const ret = wasm.vertexlist_difference(this.__wbg_ptr, other.__wbg_ptr);
        return VertexList.__wrap(ret);
    }
    /**
     * r" Whether the two are the same, however they were found.
     * @param {VertexList} other
     * @returns {boolean}
     */
    equals(other) {
        _assertClass(other, VertexList);
        const ret = wasm.vertexlist_equals(this.__wbg_ptr, other.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * The shapes the filter matches, in order. In Python the filter may be a function
     * given each shape, which matches where it returns a true value.
     * @param {Part} part
     * @param {Filter} filter
     * @returns {VertexList}
     */
    filter_by(part, filter) {
        _assertClass(part, Part);
        _assertClass(filter, Filter);
        const ret = wasm.vertexlist_filter_by(this.__wbg_ptr, part.__wbg_ptr, filter.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return VertexList.__wrap(ret[0]);
    }
    /**
     * The shapes placed from `min` to `max` along the axis, both included, sorted along it.
     * @param {Part} part
     * @param {Axis} axis
     * @param {number} min
     * @param {number} max
     * @returns {VertexList}
     */
    filter_by_position(part, axis, min, max) {
        _assertClass(part, Part);
        _assertClass(axis, Axis);
        const ret = wasm.vertexlist_filter_by_position(this.__wbg_ptr, part.__wbg_ptr, axis.__wbg_ptr, min, max);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return VertexList.__wrap(ret[0]);
    }
    /**
     * The shapes the filter does not match, in order. In Python the filter may be a
     * function given each shape, which matches where it returns a true value.
     * @param {Part} part
     * @param {Filter} filter
     * @returns {VertexList}
     */
    filter_out(part, filter) {
        _assertClass(part, Part);
        _assertClass(filter, Filter);
        const ret = wasm.vertexlist_filter_out(this.__wbg_ptr, part.__wbg_ptr, filter.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return VertexList.__wrap(ret[0]);
    }
    /**
     * @param {number} index
     * @returns {Vertex | undefined}
     */
    get(index) {
        const ret = wasm.vertexlist_get(this.__wbg_ptr, index);
        return ret === 0 ? undefined : Vertex.__wrap(ret);
    }
    /**
     * Groups at the same place along the axis, in order along it.
     * @param {Part} part
     * @param {Axis} axis
     * @returns {VertexList[]}
     */
    group_along(part, axis) {
        _assertClass(part, Part);
        _assertClass(axis, Axis);
        const ret = wasm.vertexlist_group_along(this.__wbg_ptr, part.__wbg_ptr, axis.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * Groups of equal measure, in order.
     * @param {Part} part
     * @param {SortBy} by
     * @returns {VertexList[]}
     */
    group_by(part, by) {
        _assertClass(part, Part);
        _assertClass(by, SortBy);
        const ret = wasm.vertexlist_group_by(this.__wbg_ptr, part.__wbg_ptr, by.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * The ones furthest along the axis.
     * @param {Part} part
     * @param {Axis} axis
     * @returns {VertexList}
     */
    highest(part, axis) {
        _assertClass(part, Part);
        _assertClass(axis, Axis);
        const ret = wasm.vertexlist_highest(this.__wbg_ptr, part.__wbg_ptr, axis.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return VertexList.__wrap(ret[0]);
    }
    /**
     * @returns {string[]}
     */
    ids() {
        const ret = wasm.vertexlist_ids(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {number}
     */
    get length() {
        const ret = wasm.vertexlist_length(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * The ones least far along the axis.
     * @param {Part} part
     * @param {Axis} axis
     * @returns {VertexList}
     */
    lowest(part, axis) {
        _assertClass(part, Part);
        _assertClass(axis, Axis);
        const ret = wasm.vertexlist_lowest(this.__wbg_ptr, part.__wbg_ptr, axis.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return VertexList.__wrap(ret[0]);
    }
    constructor() {
        const ret = wasm.vertexlist_new();
        this.__wbg_ptr = ret;
        VertexListFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * r" Adds a copy of `item`, which stays usable.
     * @param {Vertex} item
     */
    push(item) {
        _assertClass(item, Vertex);
        wasm.vertexlist_push(this.__wbg_ptr, item.__wbg_ptr);
    }
    /**
     * @returns {VertexList}
     */
    reversed() {
        const ret = wasm.vertexlist_reversed(this.__wbg_ptr);
        return VertexList.__wrap(ret);
    }
    /**
     * Sorted by how far each one's centre is along the axis.
     * @param {Part} part
     * @param {Axis} axis
     * @returns {VertexList}
     */
    sort_along(part, axis) {
        _assertClass(part, Part);
        _assertClass(axis, Axis);
        const ret = wasm.vertexlist_sort_along(this.__wbg_ptr, part.__wbg_ptr, axis.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return VertexList.__wrap(ret[0]);
    }
    /**
     * @param {Part} part
     * @param {SortBy} by
     * @returns {VertexList}
     */
    sort_by(part, by) {
        _assertClass(part, Part);
        _assertClass(by, SortBy);
        const ret = wasm.vertexlist_sort_by(this.__wbg_ptr, part.__wbg_ptr, by.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return VertexList.__wrap(ret[0]);
    }
    /**
     * @returns {Vertex[]}
     */
    to_array() {
        const ret = wasm.vertexlist_to_array(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * These shapes, then those of `other` that are not among them, in order.
     * @param {VertexList} other
     * @returns {VertexList}
     */
    union(other) {
        _assertClass(other, VertexList);
        const ret = wasm.vertexlist_union(this.__wbg_ptr, other.__wbg_ptr);
        return VertexList.__wrap(ret);
    }
}
if (Symbol.dispose) VertexList.prototype[Symbol.dispose] = VertexList.prototype.free;

/**
 * A wireframe of a part: one wire of edges, or one lone point. Two wireframes are equal when they
 * are the same entity of the same part.
 */
export class Wireframe {
    static __wrap(ptr) {
        const obj = Object.create(Wireframe.prototype);
        obj.__wbg_ptr = ptr;
        WireframeFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        WireframeFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_wireframe_free(ptr, 0);
    }
    /**
     * The box round its edges, or its point.
     * @param {Part} part
     * @returns {BoundingBox}
     */
    bounding_box(part) {
        _assertClass(part, Part);
        const ret = wasm.wireframe_bounding_box(this.__wbg_ptr, part.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return BoundingBox.__wrap(ret[0]);
    }
    /**
     * @param {Part} part
     * @returns {Float64Array | undefined}
     */
    colour(part) {
        _assertClass(part, Part);
        const ret = wasm.wireframe_colour(this.__wbg_ptr, part.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        let v1;
        if (ret[0] !== 0) {
            v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
            wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        }
        return v1;
    }
    /**
     * Its edges, each once.
     * @param {Part} part
     * @returns {EdgeList}
     */
    edges(part) {
        _assertClass(part, Part);
        const ret = wasm.wireframe_edges(this.__wbg_ptr, part.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return EdgeList.__wrap(ret[0]);
    }
    /**
     * r" Whether the two are the same, however they were found.
     * @param {Wireframe} other
     * @returns {boolean}
     */
    equals(other) {
        _assertClass(other, Wireframe);
        const ret = wasm.wireframe_equals(this.__wbg_ptr, other.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {string}
     */
    id() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.wireframe_id(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * Moves this wireframe in its part and returns its revised handle.
     * @param {Part} part
     * @param {Location} location
     * @returns {Wireframe}
     */
    move_by(part, location) {
        _assertClass(part, Part);
        _assertClass(location, Location);
        const ret = wasm.wireframe_move_by(this.__wbg_ptr, part.__wbg_ptr, location.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Wireframe.__wrap(ret[0]);
    }
    /**
     * Where it is placed in its part.
     * @param {Part} part
     * @returns {Location}
     */
    placement(part) {
        _assertClass(part, Part);
        const ret = wasm.wireframe_placement(this.__wbg_ptr, part.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Location.__wrap(ret[0]);
    }
    /**
     * Its vertices, each once.
     * @param {Part} part
     * @returns {VertexList}
     */
    vertices(part) {
        _assertClass(part, Part);
        const ret = wasm.wireframe_vertices(this.__wbg_ptr, part.__wbg_ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return VertexList.__wrap(ret[0]);
    }
}
if (Symbol.dispose) Wireframe.prototype[Symbol.dispose] = Wireframe.prototype.free;

/**
 * A transfer file's bytes of a whole model with a change file applied.
 * @param {Uint8Array} model
 * @param {Uint8Array} change
 * @returns {Uint8Array}
 */
export function apply_transfer_change(model, change) {
    const ptr0 = passArray8ToWasm0(model, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ptr1 = passArray8ToWasm0(change, wasm.__wbindgen_malloc);
    const len1 = WASM_VECTOR_LEN;
    const ret = wasm.apply_transfer_change(ptr0, len0, ptr1, len1);
    if (ret[3]) {
        throw takeFromExternrefTable0(ret[2]);
    }
    var v3 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
    return v3;
}

/**
 * Where `b` differs from `a`, as `a.diff(b)` gives it.
 * @param {Part} a
 * @param {Part} b
 * @param {number | null} [chord]
 * @param {number | null} [angle]
 * @param {string | null} [method]
 * @returns {Diff}
 */
export function diff(a, b, chord, angle, method) {
    _assertClass(a, Part);
    _assertClass(b, Part);
    var ptr0 = isLikeNone(method) ? 0 : passStringToWasm0(method, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    var len0 = WASM_VECTOR_LEN;
    const ret = wasm.diff(a.__wbg_ptr, b.__wbg_ptr, !isLikeNone(chord), isLikeNone(chord) ? 0 : chord, !isLikeNone(angle), isLikeNone(angle) ? 0 : angle, ptr0, len0);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return Diff.__wrap(ret[0]);
}

/**
 * The group as one STEP file's bytes: each group an assembly of its members.
 * @param {Group} group
 * @returns {Uint8Array}
 */
export function export_group(group) {
    _assertClass(group, Group);
    const ret = wasm.export_group(group.__wbg_ptr);
    if (ret[3]) {
        throw takeFromExternrefTable0(ret[2]);
    }
    var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
    return v1;
}

/**
 * The parts as one STEP file's bytes.
 * @param {PartList} parts
 * @returns {Uint8Array}
 */
export function export_step(parts) {
    _assertClass(parts, PartList);
    const ret = wasm.export_step(parts.__wbg_ptr);
    if (ret[3]) {
        throw takeFromExternrefTable0(ret[2]);
    }
    var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
    return v1;
}

/**
 * The group as a transfer file's bytes, with each face's mesh and each edge's line within `chord`
 * and `angle` degrees.
 * @param {Group} group
 * @param {number | null} [chord]
 * @param {number | null} [angle]
 * @returns {Uint8Array}
 */
export function export_transfer(group, chord, angle) {
    _assertClass(group, Group);
    const ret = wasm.export_transfer(group.__wbg_ptr, !isLikeNone(chord), isLikeNone(chord) ? 0 : chord, !isLikeNone(angle), isLikeNone(angle) ? 0 : angle);
    if (ret[3]) {
        throw takeFromExternrefTable0(ret[2]);
    }
    var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
    return v1;
}

/**
 * The parts of a STEP file's bytes, each placed where its instance is.
 * @param {Uint8Array} data
 * @returns {StepImport}
 */
export function import_step(data) {
    const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.import_step(ptr0, len0);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return StepImport.__wrap(ret[0]);
}

/**
 * A part of mesh faces from an STL file's bytes: triangles that meet at edges turning by less
 * than `angle` degrees are one face.
 * @param {Uint8Array} data
 * @param {number | null} [angle]
 * @returns {Part}
 */
export function import_stl(data, angle) {
    const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.import_stl(ptr0, len0, !isLikeNone(angle), isLikeNone(angle) ? 0 : angle);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return Part.__wrap(ret[0]);
}

/**
 * The parts of a transfer file's bytes, each placed where its instance is.
 * @param {Uint8Array} data
 * @returns {TransferImport}
 */
export function import_transfer(data) {
    const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.import_transfer(ptr0, len0);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return TransferImport.__wrap(ret[0]);
}

/**
 * The parts as one STEP file's text, each at its own place, named by its name or else `part<i>`.
 * @param {PartList} parts
 * @returns {string}
 */
export function step_text(parts) {
    let deferred2_0;
    let deferred2_1;
    try {
        _assertClass(parts, PartList);
        const ret = wasm.step_text(parts.__wbg_ptr);
        var ptr1 = ret[0];
        var len1 = ret[1];
        if (ret[3]) {
            ptr1 = 0; len1 = 0;
            throw takeFromExternrefTable0(ret[2]);
        }
        deferred2_0 = ptr1;
        deferred2_1 = len1;
        return getStringFromWasm0(ptr1, len1);
    } finally {
        wasm.__wbindgen_free(deferred2_0, deferred2_1, 1);
    }
}

/**
 * The delta between ordered part versions, or from a Boolean's exact left operand to its result.
 * @param {Part} before
 * @param {Part} after
 * @param {number | null} [chord]
 * @param {number | null} [angle]
 * @returns {Uint8Array}
 */
export function transfer_change(before, after, chord, angle) {
    _assertClass(before, Part);
    _assertClass(after, Part);
    const ret = wasm.transfer_change(before.__wbg_ptr, after.__wbg_ptr, !isLikeNone(chord), isLikeNone(chord) ? 0 : chord, !isLikeNone(angle), isLikeNone(angle) ? 0 : angle);
    if (ret[3]) {
        throw takeFromExternrefTable0(ret[2]);
    }
    var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
    return v1;
}
function __wbg_get_imports() {
    const import0 = {
        __proto__: null,
        __wbg___wbindgen_is_null_e343b7d08827ba72: function(arg0) {
            const ret = arg0 === null;
            return ret;
        },
        __wbg___wbindgen_is_undefined_8865fb403f8fe9d8: function(arg0) {
            const ret = arg0 === undefined;
            return ret;
        },
        __wbg___wbindgen_string_get_0380ccaa2f57f0d9: function(arg0, arg1) {
            const obj = arg1;
            const ret = typeof(obj) === 'string' ? obj : undefined;
            var ptr1 = isLikeNone(ret) ? 0 : passStringToWasm0(ret, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            var len1 = WASM_VECTOR_LEN;
            getDataViewMemory0().setInt32(arg0 + 4 * 1, len1, true);
            getDataViewMemory0().setInt32(arg0 + 4 * 0, ptr1, true);
        },
        __wbg___wbindgen_throw_41e9ee4f547fc59a: function(arg0, arg1) {
            throw new Error(getStringFromWasm0(arg0, arg1));
        },
        __wbg__wbg_cb_unref_dcc1a90847f04c41: function(arg0) {
            arg0._wbg_cb_unref();
        },
        __wbg_body_new: function(arg0) {
            const ret = Body.__wrap(arg0);
            return ret;
        },
        __wbg_call_187d372bd5fdd4aa: function() { return handleError(function (arg0, arg1, arg2) {
            const ret = arg0.call(arg1, arg2);
            return ret;
        }, arguments); },
        __wbg_chain_new: function(arg0) {
            const ret = Chain.__wrap(arg0);
            return ret;
        },
        __wbg_diffregion_new: function(arg0) {
            const ret = DiffRegion.__wrap(arg0);
            return ret;
        },
        __wbg_edge_new: function(arg0) {
            const ret = Edge.__wrap(arg0);
            return ret;
        },
        __wbg_edgelist_new: function(arg0) {
            const ret = EdgeList.__wrap(arg0);
            return ret;
        },
        __wbg_face_new: function(arg0) {
            const ret = Face.__wrap(arg0);
            return ret;
        },
        __wbg_facelist_new: function(arg0) {
            const ret = FaceList.__wrap(arg0);
            return ret;
        },
        __wbg_facematch_new: function(arg0) {
            const ret = FaceMatch.__wrap(arg0);
            return ret;
        },
        __wbg_featurediagnostic_new: function(arg0) {
            const ret = FeatureDiagnostic.__wrap(arg0);
            return ret;
        },
        __wbg_featurefaces_new: function(arg0) {
            const ret = FeatureFaces.__wrap(arg0);
            return ret;
        },
        __wbg_group_new: function(arg0) {
            const ret = Group.__wrap(arg0);
            return ret;
        },
        __wbg_has_3ecd46fb997be19c: function(arg0, arg1) {
            const ret = arg0.has(arg1);
            return ret;
        },
        __wbg_hole_new: function(arg0) {
            const ret = Hole.__wrap(arg0);
            return ret;
        },
        __wbg_holestep_new: function(arg0) {
            const ret = HoleStep.__wrap(arg0);
            return ret;
        },
        __wbg_inspectiondiagnostic_new: function(arg0) {
            const ret = InspectionDiagnostic.__wrap(arg0);
            return ret;
        },
        __wbg_inspectionitem_new: function(arg0) {
            const ret = InspectionItem.__wrap(arg0);
            return ret;
        },
        __wbg_inspectionmeasurement_new: function(arg0) {
            const ret = InspectionMeasurement.__wrap(arg0);
            return ret;
        },
        __wbg_inspectionpair_new: function(arg0) {
            const ret = InspectionPair.__wrap(arg0);
            return ret;
        },
        __wbg_inspectionwitness_new: function(arg0) {
            const ret = InspectionWitness.__wrap(arg0);
            return ret;
        },
        __wbg_issue_new: function(arg0) {
            const ret = Issue.__wrap(arg0);
            return ret;
        },
        __wbg_location_new: function(arg0) {
            const ret = Location.__wrap(arg0);
            return ret;
        },
        __wbg_meshissue_new: function(arg0) {
            const ret = MeshIssue.__wrap(arg0);
            return ret;
        },
        __wbg_new_343a093a3c2ffb4e: function(arg0, arg1) {
            const ret = new Error(getStringFromWasm0(arg0, arg1));
            return ret;
        },
        __wbg_new_617a8cdb8bb1130e: function() {
            const ret = new Object();
            return ret;
        },
        __wbg_new_ee2291f50781bf1d: function() {
            const ret = new Array();
            return ret;
        },
        __wbg_output_new: function(arg0) {
            const ret = Output.__wrap(arg0);
            return ret;
        },
        __wbg_part_new: function(arg0) {
            const ret = Part.__wrap(arg0);
            return ret;
        },
        __wbg_piece_new: function(arg0) {
            const ret = Piece.__wrap(arg0);
            return ret;
        },
        __wbg_pocket_new: function(arg0) {
            const ret = Pocket.__wrap(arg0);
            return ret;
        },
        __wbg_push_2baf45db356cf468: function(arg0, arg1) {
            const ret = arg0.push(arg1);
            return ret;
        },
        __wbg_recordsource_new: function(arg0) {
            const ret = RecordSource.__wrap(arg0);
            return ret;
        },
        __wbg_regionface_new: function(arg0) {
            const ret = RegionFace.__wrap(arg0);
            return ret;
        },
        __wbg_set_145a351398b48c65: function() { return handleError(function (arg0, arg1, arg2) {
            const ret = Reflect.set(arg0, arg1, arg2);
            return ret;
        }, arguments); },
        __wbg_set_name_2c630595dc90a7aa: function(arg0, arg1, arg2) {
            arg0.name = getStringFromWasm0(arg1, arg2);
        },
        __wbg_sharedfaces_new: function(arg0) {
            const ret = SharedFaces.__wrap(arg0);
            return ret;
        },
        __wbg_sharpcorner_new: function(arg0) {
            const ret = SharpCorner.__wrap(arg0);
            return ret;
        },
        __wbg_sheet_new: function(arg0) {
            const ret = Sheet.__wrap(arg0);
            return ret;
        },
        __wbg_sketch_new: function(arg0) {
            const ret = Sketch.__wrap(arg0);
            return ret;
        },
        __wbg_sketchcurve_new: function(arg0) {
            const ret = SketchCurve.__wrap(arg0);
            return ret;
        },
        __wbg_thinwall_new: function(arg0) {
            const ret = ThinWall.__wrap(arg0);
            return ret;
        },
        __wbg_thread_new: function(arg0) {
            const ret = Thread.__wrap(arg0);
            return ret;
        },
        __wbg_vertex_new: function(arg0) {
            const ret = Vertex.__wrap(arg0);
            return ret;
        },
        __wbg_vertexlist_new: function(arg0) {
            const ret = VertexList.__wrap(arg0);
            return ret;
        },
        __wbg_wireframe_new: function(arg0) {
            const ret = Wireframe.__wrap(arg0);
            return ret;
        },
        __wbindgen_generic_0000000000000001: function(arg0, arg1) {
            var state0 = {a: arg0, b: arg1};
            var cb0 = (arg0) => {
                const a = state0.a;
                state0.a = 0;
                try {
                    return wasm_bindgen_7702767d821d8969___convert__closures________invoke___golf_bind_58b090e65663d56a___topology__JsFace______false_(a, state0.b, arg0);
                } finally {
                    state0.a = a;
                }
            };
            cb0._wbg_cb_unref = () => state0.a = 0;
            // Cast intrinsic for `Closure(Closure { owned: false, function: Function { arguments: [Ref(RustStruct { name: "Face", unique_crate_identifier: "golf_bind-4409fa0e1ded58f8" })], shim_idx: 1914, ret: Unit, inner_ret: Some(Unit) }, mutable: true }) -> Externref`.
            const ret = cb0;
            return ret;
        },
        __wbindgen_generic_0000000000000002: function(arg0, arg1) {
            var state0 = {a: arg0, b: arg1};
            var cb0 = (arg0) => {
                const a = state0.a;
                state0.a = 0;
                try {
                    return wasm_bindgen_7702767d821d8969___convert__closures________invoke___golf_bind_58b090e65663d56a___placement__JsLocation______false_(a, state0.b, arg0);
                } finally {
                    state0.a = a;
                }
            };
            cb0._wbg_cb_unref = () => state0.a = 0;
            // Cast intrinsic for `Closure(Closure { owned: false, function: Function { arguments: [Ref(RustStruct { name: "Location", unique_crate_identifier: "golf_bind-4409fa0e1ded58f8" })], shim_idx: 1916, ret: Unit, inner_ret: Some(Unit) }, mutable: true }) -> Externref`.
            const ret = cb0;
            return ret;
        },
        __wbindgen_generic_0000000000000003: function(arg0, arg1) {
            var state0 = {a: arg0, b: arg1};
            var cb0 = (arg0) => {
                const a = state0.a;
                state0.a = 0;
                try {
                    return wasm_bindgen_7702767d821d8969___convert__closures________invoke___golf_bind_58b090e65663d56a___part__JsPart______false_(a, state0.b, arg0);
                } finally {
                    state0.a = a;
                }
            };
            cb0._wbg_cb_unref = () => state0.a = 0;
            // Cast intrinsic for `Closure(Closure { owned: false, function: Function { arguments: [Ref(RustStruct { name: "Part", unique_crate_identifier: "golf_bind-4409fa0e1ded58f8" })], shim_idx: 1912, ret: Unit, inner_ret: Some(Unit) }, mutable: true }) -> Externref`.
            const ret = cb0;
            return ret;
        },
        __wbindgen_generic_0000000000000004: function(arg0) {
            // Cast intrinsic for `F64 -> Externref`.
            const ret = arg0;
            return ret;
        },
        __wbindgen_generic_0000000000000005: function(arg0, arg1) {
            // Cast intrinsic for `Ref(String) -> Externref`.
            const ret = getStringFromWasm0(arg0, arg1);
            return ret;
        },
        __wbindgen_init_externref_table: function() {
            const table = wasm.__wbindgen_externrefs;
            const offset = table.grow(4);
            table.set(0, undefined);
            table.set(offset + 0, undefined);
            table.set(offset + 1, null);
            table.set(offset + 2, true);
            table.set(offset + 3, false);
        },
    };
    return {
        __proto__: null,
        "./golf_js_bg.js": import0,
    };
}

function wasm_bindgen_7702767d821d8969___convert__closures________invoke___golf_bind_58b090e65663d56a___topology__JsFace______false_(arg0, arg1, arg2) {
    _assertClass(arg2, Face);
    wasm.wasm_bindgen_7702767d821d8969___convert__closures________invoke___golf_bind_58b090e65663d56a___topology__JsFace______false_(arg0, arg1, arg2.__wbg_ptr);
}

function wasm_bindgen_7702767d821d8969___convert__closures________invoke___golf_bind_58b090e65663d56a___placement__JsLocation______false_(arg0, arg1, arg2) {
    _assertClass(arg2, Location);
    wasm.wasm_bindgen_7702767d821d8969___convert__closures________invoke___golf_bind_58b090e65663d56a___placement__JsLocation______false_(arg0, arg1, arg2.__wbg_ptr);
}

function wasm_bindgen_7702767d821d8969___convert__closures________invoke___golf_bind_58b090e65663d56a___part__JsPart______false_(arg0, arg1, arg2) {
    _assertClass(arg2, Part);
    wasm.wasm_bindgen_7702767d821d8969___convert__closures________invoke___golf_bind_58b090e65663d56a___part__JsPart______false_(arg0, arg1, arg2.__wbg_ptr);
}

const AxisFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_axis_free(ptr, 1));
const BodyFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_body_free(ptr, 1));
const BoundingBoxFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_boundingbox_free(ptr, 1));
const ChainFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_chain_free(ptr, 1));
const ChainListFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_chainlist_free(ptr, 1));
const ClashFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_clash_free(ptr, 1));
const DiffFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_diff_free(ptr, 1));
const DiffRegionFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_diffregion_free(ptr, 1));
const DiffTotalsFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_difftotals_free(ptr, 1));
const DistanceFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_distance_free(ptr, 1));
const EdgeFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_edge_free(ptr, 1));
const EdgeListFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_edgelist_free(ptr, 1));
const EndConditionFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_endcondition_free(ptr, 1));
const FaceFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_face_free(ptr, 1));
const FaceListFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_facelist_free(ptr, 1));
const FaceMatchFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_facematch_free(ptr, 1));
const FeatureDiagnosticFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_featurediagnostic_free(ptr, 1));
const FeatureFacesFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_featurefaces_free(ptr, 1));
const FeaturesFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_features_free(ptr, 1));
const FilterFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_filter_free(ptr, 1));
const GroupFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_group_free(ptr, 1));
const HoleFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_hole_free(ptr, 1));
const HoleListFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_holelist_free(ptr, 1));
const HoleStepFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_holestep_free(ptr, 1));
const ImprintedFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_imprinted_free(ptr, 1));
const InspectionFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_inspection_free(ptr, 1));
const InspectionDiagnosticFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_inspectiondiagnostic_free(ptr, 1));
const InspectionItemFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_inspectionitem_free(ptr, 1));
const InspectionMeasurementFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_inspectionmeasurement_free(ptr, 1));
const InspectionPairFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_inspectionpair_free(ptr, 1));
const InspectionReportFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_inspectionreport_free(ptr, 1));
const InspectionWitnessFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_inspectionwitness_free(ptr, 1));
const IssueFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_issue_free(ptr, 1));
const LocationFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_location_free(ptr, 1));
const LocationListFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_locationlist_free(ptr, 1));
const MeshFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_mesh_free(ptr, 1));
const MeshIssueFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_meshissue_free(ptr, 1));
const OutputFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_output_free(ptr, 1));
const PartFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_part_free(ptr, 1));
const PartListFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_partlist_free(ptr, 1));
const PathFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_path_free(ptr, 1));
const PathSplineBuilderFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_pathsplinebuilder_free(ptr, 1));
const PieceFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_piece_free(ptr, 1));
const PiecesFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_pieces_free(ptr, 1));
const PlaneFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_plane_free(ptr, 1));
const PocketFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_pocket_free(ptr, 1));
const RecordFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_record_free(ptr, 1));
const RecordSourceFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_recordsource_free(ptr, 1));
const RegionFaceFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_regionface_free(ptr, 1));
const ReplyFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_reply_free(ptr, 1));
const RunFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_run_free(ptr, 1));
const SessionFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_session_free(ptr, 1));
const SharedFacesFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_sharedfaces_free(ptr, 1));
const SharpCornerFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_sharpcorner_free(ptr, 1));
const SheetFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_sheet_free(ptr, 1));
const SketchFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_sketch_free(ptr, 1));
const SketchCurveFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_sketchcurve_free(ptr, 1));
const SketchCurveListFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_sketchcurvelist_free(ptr, 1));
const SketchListFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_sketchlist_free(ptr, 1));
const SortByFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_sortby_free(ptr, 1));
const StepImportFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_stepimport_free(ptr, 1));
const ThinWallFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_thinwall_free(ptr, 1));
const ThinWallListFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_thinwalllist_free(ptr, 1));
const ThreadFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_thread_free(ptr, 1));
const TransferImportFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_transferimport_free(ptr, 1));
const VertexFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_vertex_free(ptr, 1));
const VertexListFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_vertexlist_free(ptr, 1));
const WireframeFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_wireframe_free(ptr, 1));

function addToExternrefTable0(obj) {
    const idx = wasm.__externref_table_alloc();
    wasm.__wbindgen_externrefs.set(idx, obj);
    return idx;
}

function _assertClass(instance, klass) {
    if (!(instance instanceof klass)) {
        throw new Error(`expected instance of ${klass.name}`);
    }
}

function getArrayF64FromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return getFloat64ArrayMemory0().subarray(ptr / 8, ptr / 8 + len);
}

function getArrayJsValueFromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    const mem = getDataViewMemory0();
    const result = [];
    for (let i = ptr; i < ptr + 4 * len; i += 4) {
        result.push(wasm.__wbindgen_externrefs.get(mem.getUint32(i, true)));
    }
    wasm.__externref_drop_slice(ptr, len);
    return result;
}

function getArrayU32FromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return getUint32ArrayMemory0().subarray(ptr / 4, ptr / 4 + len);
}

function getArrayU8FromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return getUint8ArrayMemory0().subarray(ptr / 1, ptr / 1 + len);
}

let cachedDataViewMemory0 = null;
function getDataViewMemory0() {
    if (cachedDataViewMemory0 === null || cachedDataViewMemory0.buffer.detached === true || (cachedDataViewMemory0.buffer.detached === undefined && cachedDataViewMemory0.buffer !== wasm.memory.buffer)) {
        cachedDataViewMemory0 = new DataView(wasm.memory.buffer);
    }
    return cachedDataViewMemory0;
}

let cachedFloat64ArrayMemory0 = null;
function getFloat64ArrayMemory0() {
    if (cachedFloat64ArrayMemory0 === null || cachedFloat64ArrayMemory0.byteLength === 0) {
        cachedFloat64ArrayMemory0 = new Float64Array(wasm.memory.buffer);
    }
    return cachedFloat64ArrayMemory0;
}

function getStringFromWasm0(ptr, len) {
    return decodeText(ptr >>> 0, len);
}

let cachedUint32ArrayMemory0 = null;
function getUint32ArrayMemory0() {
    if (cachedUint32ArrayMemory0 === null || cachedUint32ArrayMemory0.byteLength === 0) {
        cachedUint32ArrayMemory0 = new Uint32Array(wasm.memory.buffer);
    }
    return cachedUint32ArrayMemory0;
}

let cachedUint8ArrayMemory0 = null;
function getUint8ArrayMemory0() {
    if (cachedUint8ArrayMemory0 === null || cachedUint8ArrayMemory0.byteLength === 0) {
        cachedUint8ArrayMemory0 = new Uint8Array(wasm.memory.buffer);
    }
    return cachedUint8ArrayMemory0;
}

function handleError(f, args) {
    try {
        return f.apply(this, args);
    } catch (e) {
        const idx = addToExternrefTable0(e);
        wasm.__wbindgen_exn_store(idx);
    }
}

function isLikeNone(x) {
    return x === undefined || x === null;
}

function passArray8ToWasm0(arg, malloc) {
    const ptr = malloc(arg.length * 1, 1) >>> 0;
    getUint8ArrayMemory0().set(arg, ptr / 1);
    WASM_VECTOR_LEN = arg.length;
    return ptr;
}

function passArrayF64ToWasm0(arg, malloc) {
    const ptr = malloc(arg.length * 8, 8) >>> 0;
    getFloat64ArrayMemory0().set(arg, ptr / 8);
    WASM_VECTOR_LEN = arg.length;
    return ptr;
}

function passArrayJsValueToWasm0(array, malloc) {
    const ptr = malloc(array.length * 4, 4) >>> 0;
    for (let i = 0; i < array.length; i++) {
        const add = addToExternrefTable0(array[i]);
        getDataViewMemory0().setUint32(ptr + 4 * i, add, true);
    }
    WASM_VECTOR_LEN = array.length;
    return ptr;
}

function passStringToWasm0(arg, malloc, realloc) {
    if (realloc === undefined) {
        const buf = cachedTextEncoder.encode(arg);
        const ptr = malloc(buf.length, 1) >>> 0;
        getUint8ArrayMemory0().subarray(ptr, ptr + buf.length).set(buf);
        WASM_VECTOR_LEN = buf.length;
        return ptr;
    }

    let len = arg.length;
    let ptr = malloc(len, 1) >>> 0;

    const mem = getUint8ArrayMemory0();

    let offset = 0;

    for (; offset < len; offset++) {
        const code = arg.charCodeAt(offset);
        if (code > 0x7F) break;
        mem[ptr + offset] = code;
    }
    if (offset !== len) {
        if (offset !== 0) {
            arg = arg.slice(offset);
        }
        ptr = realloc(ptr, len, len = offset + arg.length * 3, 1) >>> 0;
        const view = getUint8ArrayMemory0().subarray(ptr + offset, ptr + len);
        const ret = cachedTextEncoder.encodeInto(arg, view);

        offset += ret.written;
        ptr = realloc(ptr, len, offset, 1) >>> 0;
    }

    WASM_VECTOR_LEN = offset;
    return ptr;
}

function takeFromExternrefTable0(idx) {
    const value = wasm.__wbindgen_externrefs.get(idx);
    wasm.__externref_table_dealloc(idx);
    return value;
}

let cachedTextDecoder = new TextDecoder('utf-8', { ignoreBOM: true, fatal: true });
cachedTextDecoder.decode();
const MAX_SAFARI_DECODE_BYTES = 2146435072;
let numBytesDecoded = 0;
function decodeText(ptr, len) {
    numBytesDecoded += len;
    if (numBytesDecoded >= MAX_SAFARI_DECODE_BYTES) {
        cachedTextDecoder = new TextDecoder('utf-8', { ignoreBOM: true, fatal: true });
        cachedTextDecoder.decode();
        numBytesDecoded = len;
    }
    return cachedTextDecoder.decode(getUint8ArrayMemory0().subarray(ptr, ptr + len));
}

const cachedTextEncoder = new TextEncoder();

if (!('encodeInto' in cachedTextEncoder)) {
    cachedTextEncoder.encodeInto = function (arg, view) {
        const buf = cachedTextEncoder.encode(arg);
        view.set(buf);
        return {
            read: arg.length,
            written: buf.length
        };
    };
}

let WASM_VECTOR_LEN = 0;

let wasmModule, wasmInstance, wasm;
function __wbg_finalize_init(instance, module) {
    wasmInstance = instance;
    wasm = instance.exports;
    wasmModule = module;
    cachedDataViewMemory0 = null;
    cachedFloat64ArrayMemory0 = null;
    cachedUint32ArrayMemory0 = null;
    cachedUint8ArrayMemory0 = null;
    wasm.__wbindgen_start();
    return wasm;
}

async function __wbg_load(module, imports) {
    if (typeof Response === 'function' && module instanceof Response) {
        if (!module.ok) {
            throw new Error(`failed to fetch Wasm: ${module.status} ${module.statusText} fetching '${module.url}'`);
        }

        if (typeof WebAssembly.instantiateStreaming === 'function') {
            try {
                return await WebAssembly.instantiateStreaming(module, imports);
            } catch (e) {
                const validResponse = expectedResponseType(module.type);

                if (validResponse && module.headers.get('Content-Type') !== 'application/wasm') {
                    console.warn("`WebAssembly.instantiateStreaming` failed because your server does not serve Wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n", e);

                } else { throw e; }
            }
        }

        const bytes = await module.arrayBuffer();
        return await WebAssembly.instantiate(bytes, imports);
    } else {
        const instance = await WebAssembly.instantiate(module, imports);

        if (instance instanceof WebAssembly.Instance) {
            return { instance, module };
        } else {
            return instance;
        }
    }

    function expectedResponseType(type) {
        switch (type) {
            case 'basic': case 'cors': case 'default': return true;
        }
        return false;
    }
}

function initSync(module) {
    if (wasm !== undefined) return wasm;


    if (module !== undefined) {
        if (Object.getPrototypeOf(module) === Object.prototype) {
            ({module} = module)
        } else {
            console.warn('using deprecated parameters for `initSync()`; pass a single object instead')
        }
    }

    const imports = __wbg_get_imports();
    if (!(module instanceof WebAssembly.Module)) {
        module = new WebAssembly.Module(module);
    }
    const instance = new WebAssembly.Instance(module, imports);
    return __wbg_finalize_init(instance, module);
}

async function __wbg_init(module_or_path) {
    if (wasm !== undefined) return wasm;


    if (module_or_path !== undefined) {
        if (Object.getPrototypeOf(module_or_path) === Object.prototype) {
            ({module_or_path} = module_or_path)
        } else {
            console.warn('using deprecated parameters for the initialization function; pass a single object instead')
        }
    }

    if (module_or_path === undefined) {
        module_or_path = new URL('golf_js_bg.wasm', import.meta.url);
    }
    const imports = __wbg_get_imports();

    if (typeof module_or_path === 'string' || (typeof Request === 'function' && module_or_path instanceof Request) || (typeof URL === 'function' && module_or_path instanceof URL)) {
        module_or_path = fetch(module_or_path);
    }

    const { instance, module } = await __wbg_load(await module_or_path, imports);

    return __wbg_finalize_init(instance, module);
}

export { initSync, __wbg_init as default };
