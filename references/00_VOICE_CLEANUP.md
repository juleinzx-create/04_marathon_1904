---
name: "voice-cleanup"
description: "Trim silent pauses from a spoken-voice recording and normalize it to -16 LUFS. Use when the user uploads voice audio and asks to remove pauses, boost volume or normalize."
---

# Voice cleanup: trim pauses + normalize

Default output: pauses shortened to about 0.22 s, loudness -16 LUFS, peak under -1 dBFS, MP3 VBR (-q:a 2). Decode once, work in float WAV and encode to MP3 only once at the end.

## 1. Copy and inspect
Copy the upload into a fresh work dir. Build a histogram of 20 ms frame levels (dB). Speech usually sits between -45 and -20 dB, and room noise or silence between -90 and -55 dB. Choose a silence threshold in the gap between them (-50 dB has worked for this user's recordings). If the speech level is much higher or lower, move the threshold so it stays in that gap.

## 2. Trim pauses (script below)
`python3 -I trim.py in.mp3 trimmed.wav <threshold_db> 0.3 0.22`
- Any quiet run of at least 0.3 s is shortened to 0.22 s, keeping half of the kept gap on each side next to the speech.
- Silence at the start and end is cut down to 0.15 s.
- Each cut gets a 15 ms fade so there are no clicks.

## 3. Normalize
Measure: `ffmpeg -i trimmed.wav -af ebur128=peak=true -f null -` and read I (LUFS).
Gain = -16 - I (dB), plus about 0.2 dB because the limiter takes a little off. Then:
`ffmpeg -i trimmed.wav -af "highpass=f=70,volume=<gain>dB,alimiter=limit=0.79:attack=5:release=50:level=disabled,aresample=44100" -c:a libmp3lame -q:a 2 out.mp3`
Check again: I should be about -16 LUFS and the true peak below 0 dBFS.

## 4. Deliver
Send the MP3 with a caption giving the old and new duration. Report how many pauses were shortened, the gain applied and the final LUFS. Say the result was checked with measurements rather than by listening. Offer -14 LUFS for YouTube or Instagram.

## trim.py
```python
import sys, numpy as np, subprocess
src, dst, th, minpause, keep = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4]), float(sys.argv[5])
sr=44100
raw=subprocess.run(['ffmpeg','-loglevel','error','-i',src,'-ac','2','-ar',str(sr),'-f','f32le','-'],capture_output=True).stdout
x=np.frombuffer(raw,dtype=np.float32).reshape(-1,2).copy()
w=int(sr*0.01); n=len(x)//w
db=20*np.log10(np.sqrt((x[:n*w].mean(1).reshape(n,w)**2).mean(1))+1e-9)
quiet=db<th; runs=[]; i=0
while i<n:
    if quiet[i]:
        j=i
        while j<n and quiet[j]: j+=1
        runs.append((i,j)); i=j
    else: i+=1
fade=int(sr*0.015); pieces=[]; pos=0; removed=0; cnt=0
for a,b in runs:
    s,e=a*w,b*w; dur=(e-s)/sr
    if a==0 or b==n: k=0.15
    else:
        if dur<minpause: continue
        k=keep
    if dur<=k: continue
    if a==0: cs,ce=0,e-int(sr*k)
    elif b==n: cs,ce=s+int(sr*k),len(x)
    else: cs,ce=s+int(sr*k/2),e-int(sr*k/2)
    pieces.append((pos,cs)); pos=ce; removed+=ce-cs; cnt+=1
pieces.append((pos,len(x)))
out=[]
for idx,(s,e) in enumerate(pieces):
    seg=x[s:e].copy()
    if len(seg)==0: continue
    f=min(fade,len(seg)//2); r=np.linspace(0,1,f,dtype=np.float32)[:,None]
    if idx>0: seg[:f]*=r
    if idx<len(pieces)-1: seg[-f:]*=r[::-1]
    out.append(seg)
y=np.concatenate(out)
print(f'shortened {cnt} pauses, removed {removed/sr:.1f}s: {len(x)/sr:.1f}s -> {len(y)/sr:.1f}s')
codec=['-c:a','pcm_f32le'] if dst.endswith('.wav') else ['-c:a','libmp3lame','-q:a','2']
subprocess.run(['ffmpeg','-y','-loglevel','error','-f','f32le','-ar',str(sr),'-ac','2','-i','-',*codec,dst],input=y.tobytes(),check=True)
```