"use client";
import { useState } from "react";
export function chime() { try { const c = new AudioContext(); [523, 659, 784].forEach((f, i) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; o.connect(g); g.connect(c.destination);
  g.gain.setValueAtTime(0.0001, c.currentTime + i * .12); g.gain.exponentialRampToValueAtTime(.15, c.currentTime + i * .12 + .03); g.gain.exponentialRampToValueAtTime(.0001, c.currentTime + i * .12 + .5); o.start(c.currentTime + i * .12); o.stop(c.currentTime + i * .12 + .6); }); } catch {} }
export function say(t: string) { if (!("speechSynthesis" in window)) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = "en-IN"; u.rate = .95; speechSynthesis.speak(u); }
export default function Voice() { const [on, setOn] = useState(false);
  return <button className="btn o" aria-pressed={on} onClick={() => { setOn(true); chime(); say("Welcome to Awas Connect. Your society, connected."); }}>{on ? "Play welcome again" : "Hear the welcome"}</button>; }
