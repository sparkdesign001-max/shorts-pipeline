import glob,os,subprocess,sys,json
import imageio_ffmpeg
FF=imageio_ffmpeg.get_ffmpeg_exe(); N=round(json.load(open('tl.json'))['end']*30); os.makedirs('final',exist_ok=True)
m=[f for f in range(N) if not os.path.exists(f'cloud/{f:05d}.jpg')]; print('missing',m)
if m or not os.path.exists('cloud/base.jpg'): sys.exit(1)
O='final/what-powers-the-world-fixed-camera.mp4'; subprocess.run([sys.executable,'src/post2.py','cloud',O,'music.ogg'],check=True)
r=subprocess.run([FF,'-hide_banner','-i',O,'-af','ebur128=peak=true','-f','null','-'],capture_output=True,text=True).stderr; open('final/check.txt','w').write(r[:2500]+'\n...\n'+r[-1500:]); print(r[-900:])
subprocess.run([FF,'-v','error','-y','-i',O,'-vf','scale=720:-2:flags=lanczos','-c:v','libx264','-preset','medium','-crf','21','-maxrate','4M','-bufsize','8M','-pix_fmt','yuv420p','-c:a','copy','-movflags','+faststart','final/data-race-fixed-camera-720p.mp4'],check=True)
