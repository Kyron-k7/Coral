import numpy as np,wave,os
os.chdir(os.path.join(os.environ['TEMP'],'rbx','film')); w=wave.open('music.wav'); a=np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,2).astype('f8')/32768; n=len(a); t=np.arange(n)/48000
g=np.interp(t,[0,7.4,8,25.7,26.2,31.4,32,36.9,37.1,40],[9,9,0,0,9,9,0,0,3,3]); f=np.fft.rfftfreq(n,1/48000); sh=10**(np.interp(np.log10(np.maximum(f,1)),[np.log10(1200),np.log10(4000)],[0,6])/20)*10**(np.interp(np.log10(np.maximum(f,1)),[np.log10(90),np.log10(200)],[-1.5,0])/20)
a=np.fft.irfft(np.fft.rfft(a,axis=0)*sh[:,None],n,axis=0)*(10**(g/20))[:,None]
# look-ahead limiter at -1 dB
p=np.abs(a).max(1)*1.25; b=240; m=p[:n//b*b].reshape(-1,b).max(1); r=np.minimum(1,.89/np.maximum(m,1e-6)); r=np.minimum.reduce([np.roll(r,k) for k in range(-3,4)]); r=np.convolve(np.pad(r,6,mode='edge'),np.ones(13)/13,'valid'); a=a*1.25*np.interp(np.arange(n),np.arange(len(r))*b+b/2,r)[:,None]; a=np.clip(a,-.93,.93)
o=wave.open('mix.wav','wb'); o.setnchannels(2); o.setsampwidth(2); o.setframerate(48000); o.writeframes((a*32767).astype('<i2').tobytes()); o.close(); m=a.mean(1)
print('peak',abs(a).max().round(3),[round(10*np.log10((m[s*48000:(s+2)*48000]**2).mean()+1e-12)) for s in range(0,40,2)])
