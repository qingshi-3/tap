"""Offline score & synthesizers for 王牌小队. Run with Python 3, numpy, scipy and ffmpeg.
python3 tools/render-bgm.py [skyward | daybreak]  # omit name to render both
"""
from pathlib import Path
import sys
import tempfile
import subprocess
from functools import lru_cache
import numpy as np
from scipy import signal, ndimage
from numpy import pi, sin, exp

SR = 44100
N = SR * 80
DEST = Path(__file__).resolve().parents[1] / 'assets' / 'audio'


def clock(duration):
    return np.arange(round(duration * SR), dtype='f') / SR


def filt(x, hz, kind='low', order=2):
    return signal.sosfilt(signal.butter(order, hz, kind, fs=SR, output='sos'), x, axis=0).astype('f')


def freq(midi):
    return 440 * 2 ** ((midi - 69) / 12)


def gate(t, attack, length, release):
    return (1 - exp(-t / attack)) * exp(-np.maximum(0, t - length) / release)


def saw(p):
    return (p % (2*pi)) / pi - 1


@lru_cache(maxsize=448)
def instrument(name, note, ticks, bpm):
    length = ticks * 15 / bpm
    hz = freq(note)
    release = dict(keys=.32, bell=.4, pad=.47, string=.29, flute=.15, reed=.19,
                   bass=.024, sub=.06, pluck=.054, chord=.07)[name]
    t = clock(length + 6*release)
    p = t * (2*pi*hz)
    if name == 'keys':
        # Tines and the very short hammer transient decay separately.
        a = exp(-t * (1.45 + hz*.001))
        x = sin(p + (1.2*exp(-t*16)+.26*a)*sin(2.003*p))
        x += .22*sin(p*2.002)*exp(-3*t) + .29*sin(p*.998)
        x += .13*sin(7.038*p)*exp(-42*t)
        return x*a*gate(t,.002,length,release)
    if name == 'bell':
        x = sin(p + 1.25*exp(-t*15)*sin(3.006*p)) + .37*sin(p*1.002)
        x += .31*sin(p*2.001)*exp(-2*t) + .18*sin(p*5.44)*exp(-8*t)
        return x*exp(-t*2.41)*min(1.,(720/hz)**.45)*gate(t,.0017,length,release)
    if name == 'flute':
        v = sin(t*32) * np.clip((t-.10)*4, 0, 1)
        p = p + hz*.00073*(v+2*exp(-t*50))
        x = sin(p+.33*sin(p+.32*sin(4*pi*t))) + .19*sin(3*p+.15) + .31*sin(.998*p)
        return x*(.85+.09*sin(t*11))*gate(t,.027,length,release)
    if name in ('pad','string'):
        bright = name == 'string'
        mod = .22*sin(2*pi*t*4.8 + note)
        x = sum(saw(p*r + mod + i*2.02) for i,r in enumerate([.993,1.004,1,.997,1.008]))
        x = filt(x, min(4900, (4.9 if bright else 2.65)*hz+220))
        x = .52*x + .58*sin(p+mod)
        return x*gate(t,.115 if bright else .29,length,release)
    if name == 'reed':
        # Slow filter movement and a soft detuned saw above the breathy core.
        bend = hz*.00062*(2.4*exp(-t*28)+sin(t*29)*np.clip((t-.19)*3,0,1))
        p = p + bend
        x = sin(p + (.19+.58*exp(-t*6))*sin(2*p)) + .35*sin(1.003*p)
        edge = saw(.995*p+.42)+saw(1.005*p+1.06)+.44*saw(2*p)
        x -= (.35+.26*exp(-t*4))*filt(edge,min(2600,hz*5))
        return x*gate(t,.014,length,release)*(.59+.41*exp(-t*3))
    if name in ('bass','sub'):
        x = sin(p+.08*sin(p))
        x += (.34 if name=='bass' else .15)*sin(2*p+.5*exp(-t*12)*sin(p))
        if name == 'bass':
            x -= .51*filt(saw(2*p)+.47*saw(p*.996),1150)*exp(-t*5)
        return np.tanh(x*1.32)*gate(t,.004,length,release)
    if name == 'chord':
        x = .39*(saw(p)+saw(p*1.008+1.4)+saw(p*.994-.9))-.42*sin(p)
        return filt(x,2300)*gate(t,.006,length,release)*(.5+.5*exp(-t*9))
    if name == 'pluck':
        x = sin(p+(.21+1.85*exp(-t*24))*sin(2*p))+.3*sin(p*1.005)
        x -= .29*filt(saw(p*.994),3200)
        return x*exp(-t*8)*gate(t,.002,length,release)


def kit(rng):
    t = clock(1.6)
    z = rng.normal(size=t.size).astype('f')
    high = filt(z, 7200, 'high')
    mid = filt(z, [1300, 9500], 'bandpass')
    def pitch(base, drop, decay):
        return 2*pi*(base*t+drop*decay*(1-exp(-t/decay)))
    k = sin(pitch(49,129,.027)+1.7*(1-exp(-500*t))) * exp(-t*10)
    k += .19*mid*exp(-360*t)
    kick = np.tanh(k*1.85)*gate(t,.00035,.23,.019)
    snap = .66*sin(pitch(188,152,.014))*exp(-23*t)+.29*sin(2*pi*331*t)*exp(-32*t)
    snap += .66*mid*exp(-t*16)
    clap = sum(exp(-np.maximum(t-d,0)*260)*(t>=d) for d in [0,.009,.017,.027])
    clap = filt(z,[950,6700],'bandpass')*(clap+.55*exp(-t*14))
    crash = filt(high,13500)*gate(t,.008, .035, .37)
    rim = (sin(2*pi*490*t)+.66*sin(2*pi*785*t)+mid)*exp(-t*57)
    return dict(kick=kick[:SR//2], snare=snap[:SR//2], rim=rim[:SR//5],
                clap=clap[:SR//2], crash=crash, hat=(high*exp(-62*t))[:SR//6],
                open=(high*exp(-16*t))[:SR//2], shake=(high*gate(t,.009,.014,.024))[:SR//4])


class Score:
    def __init__(self, bpm):
        self.bpm = bpm
        self.step = 15 / bpm
        self.rng = np.random.default_rng(bpm)
        self.kit = kit(self.rng)
        self.parts = {k:np.zeros((N,2),'f') for k in ['beat','low','back','front','echo','hall']}
        self.pump = np.ones(N,'f')

    def put(self, x, pos, amp, pan, part, hall=0, echo=0):
        start = round(pos*self.step*SR) % N
        w = x[:,None]*(amp*np.sqrt(np.array([1-pan,1+pan], 'f')))
        for dest, level in ((part,1),('hall',hall),('echo',echo)):
            if not level:
                continue
            bus = self.parts[dest]
            n = min(len(w), N-start)
            bus[start:start+n] += w[:n]*level
            if n<len(w):
                bus[:len(w)-n] += w[n:]*level

    def note(self, name, pos, key, dur, amp, pan=0, hall=0, echo=0, part='back'):
        self.put(instrument(name,key,dur,self.bpm),pos,amp,pan,part,hall,echo)

    def hit(self, name, pos, amp, pan=0, hall=0):
        self.put(self.kit[name],pos,amp,pan,'beat',hall)
        if name=='kick':
            t = clock(.31)
            j = (round(pos*self.step*SR) + np.arange(len(t))) % N
            depth = .21
            self.pump[j] = np.minimum(self.pump[j],1-depth*gate(t,.001,.042,.068))

    def sweep(self, end, beats, amp):
        t = clock(beats*4*self.step)
        a = (t/t[-1])**2.7
        for pan in [-.76,.76]:
            z = self.rng.normal(size=t.size).astype('f')
            y = filt(z,[700,8900],'bandpass')*a
            self.put(y*gate(t,.04,t[-1]-.052,.012),end-beats*4,amp,pan,'back',.48)

    def phrase(self, bar, line, name, amp, pan, hall, echo):
        # Written in sixteenths, one bar per line. Notes may tie over bar lines.
        for event in line.split():
            start, key, dur = map(float,event.split('/'))
            velocity = (1 if dur >= 3 else .85)*self.rng.uniform(.95,1.04)
            self.note(name,bar*16+start,key,dur,amp*velocity,pan,hall,echo,'front')


    def bounce(self, title):
        buses = self.parts
        # Circular ping-pong delay and a diffuse stereo tail across the loop boundary.
        delay = filt(buses['echo'], 4600)
        for tap in range(1,5):
            repeats = np.roll(delay, round(tap*3*self.step*SR), axis=0)
            repeats *= .46**(tap-1)*np.array([.46,1] if tap%2 else [1,.46],'f')
            buses['back'] += repeats
            buses['hall'] += repeats*.46
        t = clock(3)
        mono = buses['hall'].mean(axis=1)
        for side in range(2):
            ir = self.rng.normal(size=t.size).astype('f') * exp(-t*(3.22 if title=='daybreak' else 2.72))
            ir *= gate(t,.05,2.65,.04)*(t>.026)
            ir = filt(ir,[240,6900],'bandpass')
            ir /= np.linalg.norm(ir)
            wet = signal.fftconvolve(mono, ir)
            wet[:len(ir)-1] += wet[N:]
            buses['back'][:,side] += wet[:N]
        g = self.pump[:,None]
        mix = buses['beat'] + buses['back']*g + buses['low']*g**1.7 + buses['front']*(.7+.3*g)
        # Wrap filter history, soft saturation and short look-ahead peak control.
        mix = filt(np.vstack([mix[-SR:],mix]),29,'high')[SR:]
        mix = np.tanh(mix * (.93 if title=='daybreak' else .95))
        peak = ndimage.maximum_filter1d(np.max(abs(mix),axis=1),size=1201,mode='wrap')
        env = ndimage.uniform_filter1d(peak, size=1031, mode='wrap')
        mix /= np.maximum(.84,env)[:,None]
        mix *= .88
        # Extra audio around the 80s section keeps MP3 encoder edges out of the loop.
        pcm = np.vstack([mix[-SR//2:],mix,mix[:SR//2]]).astype('<f4')
        with tempfile.TemporaryDirectory() as tmp:
            raw = Path(tmp) / 'mix.raw'
            pcm.tofile(raw)
            command = ['ffmpeg','-nostdin','-nostats','-f','f32le','-ar',str(SR),'-ac','2','-i',str(raw)]
            result = subprocess.run(command+['-af','ebur128=peak=true','-f','null','-'],
                                    capture_output=True,check=True)
            summary = result.stderr.decode().rsplit('Summary:',1)[-1]
            loud = float(summary.split('I:')[1].split()[0])
            peak = float(summary.split('Peak:')[1].split()[0])
            target = -16.5 if title=='skyward' else -16.6
            gain = min(target-loud, -1.6-peak)
            print(title, 'LUFS, dBTP, gain', loud, peak, gain, flush=True)
            subprocess.run(command+['-v','error','-af',f'volume={gain}dB','-c:a','libmp3lame',
                                     '-b:a','160k','-y',str(DEST/(title+'.mp3'))],check=True)


# Bass and upper voicings in D major / B minor.
VOICES = {
    'G': (43,[54,57,59,62]), 'A': (45,[52,57,61,64]), 'A6':(45,[54,57,61,64]),
    'F#': (42,[52,57,61,66]), 'B':(35,[54,57,62,66]), 'B9':(35,[54,61,62,69]),
    'E': (40,[55,59,62,66]), 'D':(38,[54,57,62,64]), 'D/F':(42,[54,57,62,69]),
    'As':(45,[52,55,59,62]), 'F7':(42,[52,58,61,66]), 'C':(36,[55,59,62,64]),
    'A/C':(37,[52,57,61,64]), 'Gs':(43,[55,59,62,69]), 'Bs':(35,[54,59,62,66]),
}


def skyward():
    s = Score(96)
    harmony = ('G A6 F# B E D/F Gs As '
               'G A6 F# B E D/F G A '
               'B A/C D G E F# Gs F7 '
               'G A6 F# B9 E D/F C As').split()
    # 「云端来信」 — glass keys, breathy answering voice and a light two-step.
    tune = [
        '0/78/3 3/81/4 8/76/3 11/74/5',
        '2/73/2 4/74/2 6/76/5 12/69/3',
        '0/73/3 3/76/4 8/78/5 14/81/2',
        '0/83/6 7/81/1 8/78/5',
        '0/79/3 3/78/2 6/76/5 12/71/3',
        '0/74/5 6/76/2 8/78/5 14/74/2',
        '0/71/3 3/74/3 6/69/6 13/71/2',
        '0/74/5 6/73/5 12/69/2 14/76/2',
        '0/78/3 3/81/4 8/76/3 11/74/4 15/76/1',
        '0/73/3 4/74/2 6/76/4 10/81/5',
        '0/85/5 6/81/2 8/78/3 11/76/3 14/73/2',
        '0/74/7 8/71/3 12/73/2 14/74/2',
        '0/76/3 3/79/4 8/83/3 11/81/5',
        '0/78/5 6/76/2 8/74/5 14/73/2',
        '0/71/3 3/74/3 6/78/4 10/79/2 12/78/2 14/74/2',
        '0/76/9 12/69/2 14/73/2',
        '0/74/7 8/73/2 10/71/3 14/69/2',
        '0/73/5 6/76/2 8/81/7',
        '0/78/6 6/81/2 8/86/6 14/85/2',
        '0/83/8 10/81/2 12/79/4',
        '0/78/2 2/79/2 4/76/5 10/74/2 12/71/4',
        '0/73/3 3/76/3 6/78/6 14/81/2',
        '0/83/6 6/81/2 8/79/4 12/78/2 14/76/2',
        '0/73/5 6/70/2 8/66/5 14/73/2',
        '0/78/3 3/81/4 8/76/3 11/74/5',
        '2/73/2 4/74/2 6/76/4 10/81/4 14/83/2',
        '0/85/5 6/81/2 8/78/4 12/81/4',
        '0/86/7 8/85/2 10/83/3 14/81/2',
        '0/79/4 4/78/2 6/76/5 12/74/2 14/71/2',
        '0/74/6 6/76/2 8/78/6',
        '0/76/3 3/79/4 8/74/6',
        '0/71/3 3/74/3 6/73/5 12/69/2 14/76/2'
    ]
    for i, chord in enumerate(harmony):
        p = i*16
        root, notes = VOICES[chord]
        full = 8<=i<16 or 20<=i<30
        s.phrase(i,tune[i],'flute' if 8<=i<24 else 'bell',
                 .153 if 8<=i<24 else .142,-.066,.43,.215)
        if 24<=i<30 or 12<=i<16:
            s.phrase(i,tune[i],'flute' if i>=24 else 'bell',.083,.18,.4,.12)
        s.note('sub',p,root,7.6 if full else 10,.121,part='low')
        s.note('sub',p+10,root + (12 if i%2 else 0),4,.087,part='low')
        for j, key in enumerate(notes):
            pan = [-.38,.47,-.62,.24][j]
            s.note('pad',p,key,14,.068 if full else .052,pan,.35)
            s.note('keys',p+.095*j,key,6,.066,pan,.25)
            if full:
                s.note('keys',p+7.05+j*.04,key,2,.044,pan,.24)
        # Broken chord and high, off-centre replies.
        for j, k in enumerate([0,2,1,3,2,0,1,2] if i%2==0 else [1,2,3,1,0,3,2,1]):
            if (j==0 or (j in (2,5) and not full)):
                continue
            s.note('keys',p+2*j+.085*(j%2),notes[k]+(12 if j in (3,5,6) else 0),
                   3.5,.067 if j%3 else .047, .39 if j%2 else -.42,.34,.11)
        if i%4 in [1,3]:
            for j,k in enumerate([1,3,2]):
                s.note('bell',p+9+2*j,notes[k]+24,2,.029,[.5,.14,-.44][j],.46,.28)
        if full or 4<=i<8:
            for off in ([0,7,10] if i%2 else [0,10]):
                s.hit('kick',p+off,.218 if off==0 else .163)
            for off in [4,12]:
                s.hit('rim',p+off+.06,.092,-.14,.28)
                if full:
                    s.hit('clap',p+off,.063,.12,.23)
            for j in range(8):
                s.hit('shake',p+2*j+.1*(j%2),.064 if j%2 else .029,.31 if j%2 else -.31)
            if i%4==3:
                s.hit('rim',p+14.16,.039,.35,.29)
        if i in (8,16,24):
            s.sweep(p,3,.055)
            s.hit('crash',p,.075,.26,.15)
    s.bounce('skyward')


def daybreak():
    # 「破晓航线」 — 32 bars. Leave the space between calls open for card and combat sounds.
    s = Score(96)
    chords = ('B9 G E F7 B A6 G F7 '
              'B D/F G A E B G F7 '
              'E D/F G As B G E F7 '
              'B9 G D A E G As F7').split()
    theme = [
        '0/66/4.8 6/69/2.7 10/64/2.6 13/62/6',
        '6/59/5',
        '0/59/3 4/62/2 6/64/5 12/66/3',
        '2/61/6 10/58/3',
        '0/66/4.8 6/69/2.7 10/64/2.6 13/62/4',
        '2/61/3 6/64/5',
        '0/62/3 4/66/2 6/67/4 11/66/2 13/62/2.5',
        '0/61/6 10/58/2.5 13/61/2',
    ]
    answer = [
        '0/71/6 7/73/1 8/74/4 14/69/2',
        '0/66/6 10/64/2 12/66/3',
        '0/67/3 4/71/6 12/74/3',
        '0/73/5 6/69/4',
        '2/71/3 6/67/4 12/64/3',
        '0/66/5 6/62/5 12/59/2',
        '0/62/3 4/66/3 8/69/5',
        '0/70/6 8/66/3 12/64/2',
    ]
    bridge = [
        '0/64/8 12/59/3', '0/62/8', '2/59/4 8/62/4', '0/64/5 6/61/4',
        '0/66/5 6/69/3 10/71/6', '4/67/4 10/66/3',
        '0/64/6 8/62/3 12/59/3', '0/61/7 12/64/2 14/66/2',
    ]
    return_theme = theme[:2] + [
        '0/69/3 4/74/5 10/73/2 12/69/3',
        '0/64/5 8/61/2 10/64/4',
        '0/67/4 6/71/5 12/74/3',
        '0/71/4 6/69/2 8/67/4 13/66/2',
        '0/64/6 8/62/5',
        '0/61/7 10/58/3',
    ]
    lines = theme + answer + bridge + return_theme
    assert len(lines) == len(chords) and len(lines)*16*s.step == N/SR
    for i, line in enumerate(lines):
        p = i*16
        root, notes = VOICES[chords[i]]
        quiet = 16 <= i < 20 or i == 31
        open_up = 8 <= i < 16 or 24 <= i < 30

        # The four-note call sits an octave below the menu tune.
        if quiet:
            s.phrase(i,line,'keys',.155,-.08,.45,.22)
        else:
            s.phrase(i,line,'reed',.153 if open_up else .163,-.04,.35,.19)
            if i in (0,4,8,10,14,20,24,26,28):
                s.phrase(i,line,'pluck',.049,.12,.29,.105)
        if i in (1,3,5,9,11,17,19,21,25,29):
            # A short glassy answer at the far edge of the mix.
            for j,k in enumerate([2,1]):
                s.note('bell',p+10+3*j,notes[k]+12,3,.049 if not j else .036,
                       .42-j*.78,.46,.24)

        for j,key in enumerate(notes):
            pan = [-.46,.53,-.29,.32][j]
            s.note('pad',p,key,14.4,.052 if quiet else .062,pan,.29)
            if open_up and j in (0,2):
                s.note('string',p+2,key,11,.034,-pan,.31)
        if quiet:
            s.note('sub',p,root,11,.111,part='low')
            for j,k in enumerate([0,2,3]):
                s.note('keys',p+3*j,notes[k],6,.055,-.45+j*.44,.38)
            continue

        # Bass, muted plucks and drums form one loose gesture, with a rest at the turnaround.
        s.note('bass',p,root,7.8 if i%2==0 else 9,.188,part='low')
        if i%4!=3:
            s.note('bass',p+(10 if i%2==0 else 11.8),root+(12 if i%4==1 else 0),
                   3.4,.132,part='low')
        if i%4 in (1,3):
            # A low answer before the next downbeat, even under a sustained chord.
            s.note('pluck',p+14,root+12,1.8,.096,-.07,.12)
        if open_up or i%4==0:
            s.note('chord',p+3.17,root+12,2.5,.086,-.23,.18)
            s.note('chord',p+3.17,notes[0],2.5,.052,.23,.18)
        for off,k in ([(3.17,0),(6.12,2),(12.17,1)] if i%2==0 else [(2.12,1),(6.18,3)]):
            s.note('pluck',p+off,notes[k],2.3,.095 if k==0 else .076,
                   -.44 if off<5 else .38,.21,.16)
        if open_up:
            for j,key in enumerate(notes[1:]):
                s.note('chord',p+6.14+.025*j,key,1.85,.039,.45-j*.41,.23)
        s.hit('kick',p,.369)
        if i%4 in (0,2):
            s.hit('kick',p+10,.218)
        elif open_up and i%4==1:
            s.hit('kick',p+12,.187)
        s.hit('snare',p+8.11,.121 if open_up else .091,-.06,.27)
        s.hit('rim',p+8.14,.049,.16,.22)
        for off in ([2,6,12,14] if open_up else [2,6,14]):
            s.hit('shake',p+off+.14,.047 if off==6 else .032,.29 if off<8 else -.36)
        if i in (8,24):
            s.sweep(p,2,.037)
            s.hit('crash',p,.062,.35,.23)
    s.bounce('daybreak')


if __name__ == '__main__':
    tracks = {'skyward':skyward, 'daybreak':daybreak}
    for title in sys.argv[1:] or tracks:
        tracks[title]()
        instrument.cache_clear()

