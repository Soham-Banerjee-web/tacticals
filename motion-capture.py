"""Retarget CMU BVH clips into body-local trajectories for Three.js.

Optional offline tool (NumPy and SciPy). The checked-in output is all the
game needs. See CREDITS.md for source, unit conversion and reuse terms.
"""
import io
import json
import sys
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation as Rot
from scipy.ndimage import gaussian_filter1d

def read_clip(path):
    skeleton, motion = path.read_text().split("MOTION")
    data = np.loadtxt(io.StringIO(motion.strip()), skiprows=2)
    names, stack, offsets, parents = [], [], {}, {}
    for line in skeleton.splitlines():
        words = line.split()
        if not words:
            continue
        if words[0] in {"ROOT", "JOINT", "End"}:
            name = None if words[0] == "End" else words[1]
            if name:
                names.append(name)
                parents[name] = stack[-1] if stack else None
            stack.append(name)
        elif words[0] == "}" and stack:
            stack.pop()
        elif words[0] == "OFFSET" and stack[-1]:
            offsets[stack[-1]] = np.asarray(words[1:], float)
        elif words[0] == "CHANNELS":
            assert words[-3:] == ["Zrotation", "Yrotation", "Xrotation"]
    assert data.shape[1] == len(names)*3 + 3
    # Calibrate each performer to the target operator's hip-to-ankle span.
    scale = 0.86 / sum(np.linalg.norm(offsets[n]) for n in ("LeftLeg","LeftFoot"))
    pos, rot = {}, {}
    for i, name in enumerate(names):
        local = Rot.from_euler("ZYX", data[:, 3+3*i:6+3*i], degrees=True)
        p = parents[name]
        pos[name] = pos[p]+rot[p].apply(offsets[name]*scale) if p else data[:,:3]*scale
        rot[name] = rot[p]*local if p else local
    return pos, rot

def align(pos, rot, first, last, idle=False):
    span = slice(first,last+1)
    travel = pos["Hips"][last] - pos["Hips"][first]
    if idle:
        travel = rot["Hips"][span].mean().apply([0,0,1])
    yaw = np.arctan2(travel[0],-travel[2])
    facing = Rot.from_rotvec([0,yaw,0])
    xyz = {k: facing.apply(v[span]) for k,v in pos.items()}
    angles = {k: facing*v[span] for k,v in rot.items()}
    return xyz, angles


# Zero-based left foot strike, right foot strike, next left strike. Source
# frame 0 is a calibration pose. For idle use a segment with both feet down.
CLIPS = {
    "walk": ("16_15", 136, 202, 274),
    "jog": ("16_36", 88, 133, 181),
    "run": ("16_55", 36, 75, 112),
    "crouch": ("136_09", 429, 508, 589),
    "idle": ("140_06", 412, 658, 904),
}

def trajectory(source, name, selection):
    clip, left, right, end = selection
    idle = name == "idle"
    raw = source / (clip + ".bvh")
    xyz, angles = align(*read_clip(raw), left, end, idle)
    # Remove the actor's direction of travel. Compute rotations relative
    # to the person's rest orientation without BVH bone-roll assumptions.
    def variation(bone):
        r = angles[bone]
        return r * r.mean().inv()
    hips = variation("Hips")
    chest = hips.inv()*variation("Spine1")
    head = variation("Spine1").inv()*variation("Head")
    delta = xyz["Hips"] - xyz["Hips"][0]
    n = 96 if idle else 48
    u = np.linspace(0,1,n,endpoint=False)
    source_time = np.interp(u,[0,0.5,1],[0,right-left,end-left])
    # Detrend positions and orientation to close the loop. Remove drift
    # from the recorded walk so the simulation alone drives travel.
    combined = np.column_stack((delta, hips.as_rotvec(), chest.as_rotvec(),head.as_rotvec()))
    combined -= np.outer(np.linspace(0,1,len(delta)),combined[-1]-combined[0])
    curve = np.array([np.interp(source_time,np.arange(len(c)),c) for c in combined.T])
    curve -= curve.mean(axis=1,keepdims=True)
    curve = gaussian_filter1d(curve, 1.15, mode="wrap",axis=1)
    # Limit transposed excursions to the available reach of a geared rig.
    limits = ([.033,.012,.018, .048,.092,.055, .042,.084,.05, .077,.125,.053]
              if idle else [.043,.044,.03, .10,.16,.088, .078,.14,.088,.07,.105,.056])
    curve *= np.minimum(1,np.array(limits)/np.maximum(1e-8,np.abs(curve).max(axis=1)))[:,None]
    lifts=[]
    if not idle:
        # Blend ankle and toe height. The final foot solver handles ground
        # contact, stairs and the changing length of each planted phase.
        for side in ("Left","Right"):
            ankle = xyz[side+"Foot"][:,1]
            toe = xyz[side+"ToeBase"][:,1]
            clearance = .72*(ankle-ankle.min()) + .28*(toe-toe.min())
            floor = .012 if name != "jog" else .018
            h = np.maximum(0, np.interp(source_time,np.arange(len(ankle)),clearance)-floor)
            ratio = {"walk":.15, "jog":.24, "run":.30, "crouch":.14}[name] / h.max()
            lifts.append(gaussian_filter1d(h*ratio,.87,mode='wrap'))
    # Millimetres, milliradians, no float parsing in the runtime path.
    return np.rint(np.vstack([curve,*lifts]).T*1000).astype(int).tolist()

if __name__ == "__main__":
    source = Path(sys.argv[1])
    result = {name: trajectory(source,name,s) for name,s in CLIPS.items()}
    dest = Path(__file__).resolve().parent / 'src' / 'captured.json'
    dest.write_text(json.dumps(result,separators=(',',':'))+'\n')
