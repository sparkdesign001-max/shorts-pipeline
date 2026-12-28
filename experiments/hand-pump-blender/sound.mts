import { joinVoice, pillCaptionsAss } from '/home/user/shorts-pipeline/src/animate/reel.ts';
import { launchBrowser } from '/home/user/shorts-pipeline/src/animate/clip.ts';
import { makeMusicAndSfx } from '/home/user/shorts-pipeline/src/animate/audio.ts';
import { estimateWordTimes } from '/home/user/shorts-pipeline/src/voice.ts';
import { readFile, writeFile } from 'node:fs/promises';
const dir='/tmp/voice'; const T=JSON.parse(await readFile(dir+'/parts.json','utf8'));
const parts=[] as any[]; for (const [i,text] of T.entries()){ const file=`voice-0${i}.wav`; const b=await readFile(`${dir}/${file}`); const seconds=(b.length-44)/48000; parts.push({text,file,seconds,words:estimateWordTimes(text,seconds)}); }
const v=await joinVoice(parts,dir); const total=v.seconds+0.9; console.log(total);
const b=await launchBrowser(); await writeFile(dir+'/cap.ass',await pillCaptionsAss(v.words,b)); await b.close();
console.log(await makeMusicAndSfx({seconds:total,cuts:[3.24,8.03,13.46,18.4,23.17,29.17,33.27],seed:11,musicFile:dir+'/music.wav',sfxFile:dir+'/sfx.wav'})); process.exit(0);
