"""Geometric face identities and sketch planes for live operation comparison."""
import hashlib
import json
import itertools


def describe_parts(parts):
    result = []
    for part in parts:
        faces, planes = {}, []
        low, high = [float("inf")]*3, [float("-inf")]*3
        for face in part.faces():
            box = face.bounding_box(part)
            low = [min(a,b) for a,b in zip(low,box.min())]
            high = [max(a,b) for a,b in zip(high,box.max())]
            values = [face.area(part), *face.centre(part), *box.min(), *box.max()]
            signature = [str(face.kind(part)), *[round(v, 6) for v in values]]
            faces[face.id()] = hashlib.sha256(json.dumps(signature).encode()).hexdigest()[:24]
            if not part.num_solids():
                try:
                    plane = face.plane(part)
                    corners = [plane.to_local(p) for p in itertools.product(*zip(box.min(), box.max()))]
                    planes.append(dict(origin=plane.origin(), x=plane.x_dir(), y=plane.y_dir(),
                                       bounds=[[min(p[i] for p in corners) for i in range(2)],
                                               [max(p[i] for p in corners) for i in range(2)]]))
                except Exception:
                    pass  # Non-planar sheets are not sketch planes.
        result.append(dict(faces=faces, planes=planes, bounds=dict(min=low,max=high) if faces else None))
    return result
