"""Rebuild 41 in-game cues offline. Input is the credited CC0 archive.
No browser DSP or new loaders. Python 3.12, numpy, scipy.
"""
from pathlib import Path
import audioop, base64, json, hashlib
import numpy as np
from scipy import signal
folder=Path(__file__).parent
read=lambda key:json.loads((folder/key).read_text(encoding="utf-8"))
bank=read('bank.json')
cuts=read('cuts.json')
decode=lambda s:np.frombuffer(audioop.adpcm2lin(base64.b64decode(s),2,None)[0],dtype='<i2')/32768
raw={k:decode(b) for k,b in bank.items()}
rate=32000
tau=np.pi*2
rms=lambda x:np.sqrt(np.mean(x*x))
def unit(x):
    return x/max(1e-8,rms(x))
def band(x,lo,hi):
    return signal.sosfiltfilt(signal.butter(2,[lo,hi],fs=rate,btype='band',output='sos'),x)
def periodic(x,lo,hi):
    f=np.fft.rfftfreq(len(x),1/rate)
    return np.fft.irfft(np.fft.rfft(x)*(1-1/(1+(f/lo)**4))/(1+(f/hi)**4),n=len(x))
# Low mechanical body and softer air/movement layer for every library event.
partners=dict(zip(bank,"rumble turbine pressure nozzle slip impeller tear hiss rush rise lock plate servo charge turbine coil spin pressure pulse puff blast snap0 kick body plate rumble pressure slip fire flare pass whoosh vent crush lock body plate break impact shock sub".split()))
assert len(partners)==41
out={}
sums=hashlib.sha256()
for i,(key,x) in enumerate(raw.items()):
    n=len(x);t=np.arange(n)/rate;u=np.arange(n)/n
    other=raw[partners[key]]
    loop=bool(cuts[key].get('overlapSec'))
    if loop:
        # Keep a periodic signal all the way through modulation and filtering.
        mod=np.sin(tau*u*(2+i%4))
        a=np.interp((u+.003*mod)*n,np.arange(n),x,period=n)
        b=np.interp((u+.17+.007*np.sin(6*tau*u))*len(other),np.arange(len(other)),other,period=len(other))
        core=key in ('impeller','turbine','spin','arc','fry')
        wind=key in ('slip','nozzle','pressure','fire','flare')
        hz=5000 if wind else 2380
        y=.68*unit(periodic(a,43,hz))+.44*unit(periodic(b,59,975 if wind else 1570))
        y*=1+.073*mod+.045*np.cos(tau*u*7)
        if core:
            phase=tau*u*round((89+7*i%54)*n/rate)+.91*mod
            y+=.19*np.sin(phase)+.085*np.sin(phase*3+.4*np.sin(tau*u*3))
        y=periodic(y,35,hz)
        level=.82 if core else .91
    else:
        impact=key in ('shock','sub','kick','body','plate','impact','break','crush','jetPop','blast','burst')
        motor=key in ('rise','servo','lock','catch','coil','charge','coilOff')
        bolt=key in ('pulse','snap0','snap1','snap2','spark','blast')
        lift=key in ('rise','tear','rush','pass','whoosh','vent')
        # Time-varying interpolation for the accelerating and decelerating gestures.
        speed=.92+.05*np.sin(i*1.1)
        bend=.25 if motor or lift else -.19 if bolt else -.1
        phase=(speed*u+bend*u*(u-1))*n
        a=np.interp(phase,np.arange(n),x)
        b=signal.resample(other,n)
        attack=1-np.exp(-t*(300 if impact or bolt else 182))
        tail=np.minimum(1,(1-u)*5)**2
        y=.66*unit(band(a,40,4900 if lift else 3650))+.38*unit(band(b,53,1280 if impact else 2340))
        if impact or bolt:
            pitch=(54+i%7*3)+(490 if bolt else 137)*np.exp(-t*(32 if bolt else 52))
            ang=tau*np.cumsum(pitch)/rate
            y+=(1.68*np.sin(ang)+.56*np.sin(ang*1.47))*np.exp(-t*(14 if bolt else 9))
        if motor or lift:
            pitch=91+i%6*15+np.sin(np.pi*u*.88)**2*(331 if motor else 149)
            if key in ('coilOff','vent'):pitch=pitch[::-1]
            ang=tau*np.cumsum(pitch)/rate
            y+=.32*np.sin(ang+.24*np.sin(ang*2))+.12*np.sin(ang*2.39)
        if motor or bolt:
            # A short metal shell with three irregular reflections.
            for delay,g in [(0.007,.17),(.011,-.11),(.023,.07)]:
                d=int(rate*delay)
                y[d:]+=y[:-d]*g
        y*=attack*tail
        level=.82 if bolt else .93 if impact else .88
    y=.86*np.tanh(unit(y)*max(.024,rms(x)*level)/.86)
    if loop:
        # The ADPCM predictor restarts at zero. Put the seam on a quiet
        # crossing and taper the 1.5 ms shoulders so it cannot click.
        at=np.argmin(np.abs(y)+np.abs(np.roll(y,1)))
        y=np.roll(y,-at)
        fade=np.sin(np.linspace(0,np.pi/2,48))**2
        y[:48]*=fade;y[-48:]*=fade[::-1]
    pcm=np.rint(y*32767).astype('<i2').tobytes()
    out[key]=base64.b64encode(audioop.lin2adpcm(pcm,2,None)[0]).decode()
    assert len(out[key])==len(bank[key]) and out[key]!=bank[key]
for k in sorted(out):
    sums.update((decode(out[k])*32768).astype('<i2').tobytes())
(folder/'bank31.json').write_text(json.dumps(out,separators=(',',':')),encoding='utf-8')
print(sums.hexdigest())
