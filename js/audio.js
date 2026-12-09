// The vinyl loops are original synthesised cues, independent of the playlist recordings.
const LOOPS = [
  { bpm: 88, chords: [[48,55,59,64],[45,52,55,60],[41,48,52,57],[43,50,53,59]],
    melody: [[0,76],[1.5,79],[2.5,76],[3.5,74],[4.5,72],[6,76],[7.5,79],[8,77],[9.5,76],[11,72],[12.5,74],[14,71],[15,74]] },
  { bpm: 67, chords: [[45,52,55,60],[41,48,52,57],[48,55,59,64],[43,50,53,59]],
    melody: [[.5,72],[2,76],[4,77],[6.5,76],[8.5,72],[10,71],[12,69],[13.5,71],[15,74]] },
  { bpm: 73, chords: [[50,57,60,65],[43,50,53,59],[48,55,59,64],[45,52,55,60]],
    melody: [[.75,77],[2.25,72],[3.75,69],[5,71],[6.75,74],[8.75,76],[10.25,74],[11.75,71],[13.25,72],[14.75,67]] },
];
const HOVER_COOLDOWN=90;
const midi=(note)=>440*2**((note-69)/12);
const loops=new Map();
let context;
let master;
let muted=false;
let lastHover=-Infinity;
let vinyl;
let media;
let playbackRequest=0;

function audioContext() {
  if(context&&context.state!=='closed')return context;
  const AudioContext=globalThis.AudioContext??globalThis.webkitAudioContext;
  if(!AudioContext)return null;
  try {
    context=new AudioContext();
    master=context.createGain();
    master.gain.value=muted?0:1;
    master.connect(context.destination);
    loops.clear();
    return context;
  } catch {
    return null;
  }
}

async function unlock() {
  const audio=audioContext();
  if(!audio)return null;
  try {
    if(audio.state!=='running')await audio.resume();
    return audio.state==='running'?audio:null;
  } catch {
    return null;
  }
}

export function setMuted(value) {
  muted=Boolean(value);
  if(context&&master&&context.state!=='closed') {
    master.gain.setTargetAtTime(muted?0:1,context.currentTime,.012);
  }
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(audio, {freq, end=freq, time=0, span, level, type='sine', attack=.008}) {
  const oscillator=audio.createOscillator();
  const envelope=audio.createGain();
  const start=audio.currentTime+time;
  oscillator.type=type;
  oscillator.frequency.setValueAtTime(freq,start);
  if(end!==freq)oscillator.frequency.exponentialRampToValueAtTime(end,start+span*.8);
  envelope.gain.setValueAtTime(.0001,start);
  envelope.gain.linearRampToValueAtTime(level,start+attack);
  envelope.gain.exponentialRampToValueAtTime(.0001,start+span);
  oscillator.connect(envelope).connect(master);
  oscillator.onended=()=>{oscillator.disconnect();envelope.disconnect();};
  oscillator.start(start);
  oscillator.stop(start+span+.01);
}

export function playHover() {
  const now=performance.now();
  if(muted||context?.state!=='running'||now-lastHover<HOVER_COOLDOWN)return false;
  lastHover=now;
  tone(context,{freq:585,end:368,span:.070,level:.025});
  tone(context,{freq:1110,end:740,span:.038,level:.006});
  return true;
}

export async function playClick() {
  if(muted)return false;
  const audio=await unlock();
  if(!audio||muted)return false;
  tone(audio,{freq:520,end:410,span:.075,level:.055});
  tone(audio,{freq:810,time:.019,span:.12,level:.025});
  return true;
}

export async function playLampSwitch(isNight) {
  if(muted)return false;
  const audio=await unlock();
  if(!audio||muted)return false;
  tone(audio,{freq:1480,end:426,span:.032,attack:.002,level:.046,type:'triangle'});
  tone(audio,{freq:isNight?350:420,end:isNight?196:231,time:.024,span:.069,attack:.003,level:.056});
  return true;
}

export async function playPianoNote(freq) {
  if(muted||!Number.isFinite(freq)||freq<=0)return false;
  const audio=await unlock();
  if(!audio||muted||freq*3>=audio.sampleRate/2)return false;
  tone(audio,{freq,span:1.12,level:.12,attack:.012});
  tone(audio,{freq:freq*2,span:.60,level:.041,attack:.009});
  tone(audio,{freq:freq*3,span:.34,level:.014,attack:.007});
  return true;
}

function vinylBuffer(audio,index) {
  if(loops.has(index))return loops.get(index);
  const {bpm,chords,melody}=LOOPS[index];
  const beat=60/bpm;
  const rate=Math.min(audio.sampleRate,24000);
  const buffer=audio.createBuffer(1,Math.round(rate*beat*16),rate);
  const samples=buffer.getChannelData(0);
  const tau=2*Math.PI;

  function note(pitch,start,seconds,level) {
    const first=Math.round(start*beat*rate);
    const duration=Math.round(seconds*rate);
    const phase=tau*midi(pitch)/rate;
    for(let i=0;i<duration;i++) {
      const t=i/duration;
      const envelope=Math.min(1,i/(rate*.019),(duration-i)/(rate*.067))*Math.exp(-3.6*t);
      const wave=Math.sin(i*phase)+.23*Math.sin(i*phase*2)+.06*Math.sin(i*phase*3);
      samples[(first+i)%samples.length]+=wave*level*envelope;
    }
  }
  chords.forEach((chord,bar)=>{
    chord.forEach((pitch,voice)=>{
      note(pitch,bar*4+voice*.045,beat*(voice===0?2.3:3.65),voice===0?.062:.032);
    });
    note(chord[0]-12,bar*4+2,beat*1.65,.041);
    note(chord[2],bar*4+2.5,beat*1.21,.021);
  });
  melody.forEach(([start,pitch])=>note(pitch,start,beat*(index===1?2.1:1.53),.074));

  // Band-limit the seeded noise and ease it at the wrap for a quiet, click-free surface texture.
  let seed=16973+index;
  let low=0;
  for(let i=0;i<samples.length;i++) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const white=seed/2147483648-1;
    low+=.16*(white-low);
    const edge=Math.min(1,i/(rate*.075),(samples.length-i-1)/(rate*.075));
    samples[i]+=edge*(low*.013+(white-low)*.0025);
  }
  loops.set(index,buffer);
  return buffer;
}

function silencePlayback() {
  if(vinyl) {
    const {source,level}=vinyl;
    const now=context.currentTime;
    level.gain.setTargetAtTime(0,now,.018);
    source.stop(now+.075);
    vinyl=null;
  }
  if(media) {
    media.element.pause();
    media.node.disconnect();
    media.element.removeAttribute('src');
    media.element.load();
    media=null;
  }
}

export function stopVinyl() {
  playbackRequest++;
  silencePlayback();
}

/** Start from a trusted click or key press so the browser can unlock audio. */
export async function startVinyl(trackIndex) {
  if(!Number.isInteger(trackIndex)||!LOOPS[trackIndex])return false;
  if(vinyl?.trackIndex===trackIndex)return true;
  stopVinyl();
  const request=playbackRequest;
  const audio=await unlock();
  if(!audio||request!==playbackRequest)return false;
  const source=audio.createBufferSource();
  const level=audio.createGain();
  source.buffer=vinylBuffer(audio,trackIndex);
  source.loop=true;
  level.gain.value=0;
  source.connect(level).connect(master);
  source.onended=()=>{source.disconnect();level.disconnect();};
  source.start();
  level.gain.setTargetAtTime(.64,audio.currentTime,.022);
  vinyl={source,level,trackIndex};
  return true;
}

/** Plays a local or CORS-enabled audio URL through the same mute control. */
export async function playAudioUrl(url) {
  if(typeof url!=='string'||!url.trim())return false;
  stopVinyl();
  const request=playbackRequest;
  const audio=audioContext();
  if(!audio)return false;
  let element;
  try {
    element=new Audio();
    element.crossOrigin='anonymous';
    const node=audio.createMediaElementSource(element);
    node.connect(master);
    media={element,node};
    element.src=url;
    const [running]=await Promise.all([unlock(),element.play()]);
    if(request!==playbackRequest)return false;
    if(!running)stopVinyl();
    return Boolean(running);
  } catch {
    if(request===playbackRequest)stopVinyl();
    return false;
  }
}
