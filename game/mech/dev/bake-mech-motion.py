"""Blender 5.3, background: blender -b --factory-startup -noaudio -P bake-mech-motion.py
The game solves the two linkages against the terrain. Animate their controls,
not final FK angles that would put every pilot on a different floor.
"""
import json
from pathlib import Path

import bpy

# A half stride. Local X is signed weight transfer, Y is vertical travel in
# metres, Z is fore/aft travel. Rotations are in radians. Endpoints reflect
# about the centre line, including the delayed wrist and shoulder drives.
# frame, hips XYZ, hip yaw, rib pitch, arm drive, wrist, grip
LOAD = {
    'cangyan': [
        (0, .17, -.052, .00, .090, .012,  .95, .052, -.04),
        (4,-.22, -.153, .08, .057, .074,  .91, .133, -.17),
        (8,-.72, -.069, .12, .026, .036,  .65, .157, -.10),
        (14,-1, .097, .01,-.020,-.028, -.11, .024, .09),
        (19,-.72, .059,-.07,-.066,-.026, -.70,-.076, .05),
        (24,-.17,-.052, .00,-.090, .012, -.95,-.052,-.04)],
    'falcon': [
        (0, .10, -.055, .03, .124, .008,  .94, .074,-.04),
        (3,-.47, -.108, .10, .106, .045, 1.08, .131,-.09),
        (8,-.93, .016, .04, .025, .010,  .74, .165, .03),
        (11,-1, .135,-.02,-.026,-.043,  .15, .060, .09),
        (17,-.69, .152,-.05,-.095,-.035,-.73,-.165, .04),
        (24,-.10,-.055, .03,-.124, .008, -.94,-.074,-.04)],
    'ikaruga': [
        (0, .14,-.034,-.02, .052, .006, .68, .048, .00),
        (5,-.18,-.130, .02, .036, .031, .71, .071,-.16),
        (10,-.81,-.068, .07, .021, .024, .52, .085,-.12),
        (15,-1, .042, .05,-.011,-.009,-.05, .021,-.02),
        (20,-.59, .035,-.04,-.039,-.017,-.49,-.049, .04),
        (24,-.14,-.034,-.02,-.052, .006,-.68,-.048, .00)],
}
# Time of load, pitch, arm, stride twist and grip for the four enemy chassis.
for kind, base, delay, pitch, arm, twist, hand in [
    ('grunt','cangyan',0,.77,.84,.89,.82),
    ('heavy','ikaruga',1,1.46,.77,.72,1.05),
    ('ace','falcon',-1,1.17,1.04,1.13,.97),
    ('brawler','cangyan',-1,1.49,1.17,1.16,.62),
]:
    LOAD[kind] = [(f if f in (0,24) else f+delay,x,y,z,r*twist,p*pitch,a*arm,w,h*hand)
                  for f,x,y,z,r,p,a,w,h in LOAD[base]]

# Normalized ankle travel, clearance, ankle pitch (toe high positive), knee
# opening. Profiles are sampled from toe-off until heel strike, never at rest.
ARC = {
    'march': [(0,0,0,-.16,0),(4,.042,.31,-.34,.05),(9,.29,.98,-.26,.10),
              (14,.68,.76,-.032,.076),(20,.951,.21,.163,.023),(24,1,0,.12,0)],
    'run': [(0,0,0,-.16,0),(4,.018,.48,-.45,.04),(8,.146,1.13,-.48,.082),
            (12,.506,1.05,-.16,.087),(18,.926,.37,.194,.047),(24,1,0,.12,0)],
    'back': [(0,0,0,.12,0),(4,.062,.24,.244,.077),(11,.43,.87,.032,.125),
             (17,.83,.48,-.24,.10),(21,.974,.14,-.209,.03),(24,1,0,-.16,0)],
    'out': [(0,0,0,0,0),(4,.11,.24,-.067,.107),(10,.49,.75,-.11,.20),
            (16,.843,.52,.012,.179),(21,.98,.11,.036,.06),(24,1,0,0,0)],
    'in': [(0,0,0,0,0),(5,.071,.30,-.092,.037),(12,.435,.58,-.07,.052),
           (18,.842,.42,-.032,.018),(22,.993,.078,0,0),(24,1,0,0,0)],
    'pivot': [(0,0,0,0,0),(5,.07,.42,-.04,.082),(12,.5,.96,-.08,.177),
              (19,.93,.32,.026,.089),(24,1,0,0,0)],
}
# Non-looping start and catch. Hips compression, rib pitch, arm sweep,
# elbow bend, hand release. These layers are triggered by actual speed changes.
TRANSITION = {
    'drive': [(0,0,0,0,0,0),(4,.23,.11,.055,-.06,-.14),(10,.19,.084,-.067,-.19,-.19),
              (18,-.035,.026,-.03,-.07,-.047),(24,0,0,0,0,0)],
    'stop': [(0,0,0,0,0,0),(5,.41,-.13,-.08,-.15,.08),(9,.58,-.054,-.145,-.27,.19),
             (16,.12,.042,-.045,-.10,.071),(21,-.02,.015,.028,.009,.015),(24,0,0,0,0,0)],
}


def bake(name, rows):
    # Separate controllers keep each channel editable in Blender's graph editor.
    ctrl = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(ctrl)
    for frame, *values in rows:
        for index, value in enumerate(values):
            ctrl['c'+str(index)] = float(value)
            ctrl.keyframe_insert(data_path='["c%d"]' % index, frame=frame)
    action = ctrl.animation_data.action
    action.name = name
    bag = action.layers[0].strips[0].channelbag(ctrl.animation_data.action_slot)
    curves = list(bag.fcurves)
    assert len(curves) == len(rows[0])-1
    for curve in curves:
        for point in curve.keyframe_points:
            point.interpolation = 'BEZIER'
            point.handle_left_type = point.handle_right_type = 'AUTO_CLAMPED'
        curve.update()
    return [round(curve.evaluate(frame)*1000) for frame in range(25) for curve in curves]


bpy.ops.wm.read_factory_settings(use_empty=True)
outfile = Path(__file__).resolve().parents[1] / 'mech-clips.mjs'
with outfile.open('w') as stream:
    stream.write('// Baked in Blender by dev/bake-mech-motion.py. 25 samples, scaled by 1000.\n')
    for name, group in [('LOAD',LOAD),('ARC',ARC),('TRANSITION',TRANSITION)]:
        stream.write('export const %s = {\n' % name)
        for key, rows in group.items():
            data = bake(key, rows)
            stream.write('  %s: %s,\n' % (key,json.dumps(data,separators=(',',':'))))
        stream.write('};\n')
