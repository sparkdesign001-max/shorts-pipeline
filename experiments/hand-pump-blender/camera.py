import sys,time; from env import *
from mech import *
def setup(res=(1080,1920),spp=24):
    sc=C.scene; sc.render.engine='CYCLES'; c=sc.cycles; c.samples=spp; c.use_adaptive_sampling=True; c.adaptive_threshold=.03; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.max_bounces=6; c.diffuse_bounces=2; c.glossy_bounces=3; c.transmission_bounces=6; c.transparent_max_bounces=10; c.caustics_reflective=False; c.caustics_refractive=False; c.sample_clamp_indirect=6
    sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Punchy'; sc.view_settings.exposure=.72; sc.render.resolution_x,sc.render.resolution_y=res; sc.render.image_settings.file_format='JPEG'; sc.render.image_settings.quality=95; sc.render.use_persistent_data=True
def cam():
    c=link(D.objects.new('cam',D.cameras.new('cam'))); c.data.sensor_fit='VERTICAL'; c.data.sensor_height=36; C.scene.camera=c; c.data.clip_end=1500; c.data.clip_start=.02; return c
def aim(c,loc,look,lens=35,f=None,fd=None):
    c.location=loc; c.rotation_euler=(Vector(look)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); c.data.lens=lens; c.data.dof.use_dof=bool(f)
    if f: c.data.dof.focus_distance=fd or (Vector(look)-Vector(loc)).length; c.data.dof.aperture_fstop=f
