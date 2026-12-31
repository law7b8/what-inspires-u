import { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import Mp3File from './Mp3File';
import ImgFile from './ImgFile';
import styles from './FloatingFiles.module.css';

const rand = (min, max) => min + Math.random() * (max - min);
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const CLICK_MOVE_THRESHOLD = 6; // px of pointer travel before a press counts as a drag, not a tap
const HOLD_SCALE = 1.18;
const TOSS_MAX_SPEED = 900; // px/s — caps how hard a fast flick can throw one
// friction — every tick, speed eases down to 0, so a tossed file glides,
// bounces and comes to rest where it lands (the board stays arranged for a
// screenshot). Exponential decay, so it's frame-rate independent and reads
// as a natural, gradually-fading slowdown rather than a linear one.
const FRICTION = 1.6; // higher = comes to rest faster

// The .mp3/.img files dropped into the hero (via DragToLaunch, in
// ImgForm/Mp3Form) — one shared pool, kind-tagged per file
// (f.kind: 'mp3' | 'img') so they coexist and bounce off the same edges in
// the same space. Each one starts exactly where it was dropped
// (file.origin, viewport coords) and stays there until it's picked up and
// moved or tossed (a toss bounces off the screen's edges). One shared
// ticker steps every file; positions are written straight to element
// transforms (never React state) so it stays smooth.
//
// Holdable, Wii-Mii-Channel style: press and hold one and it stops
// floating, lifts/tilts like it's been picked up out of the crowd, and
// follows the pointer exactly while held (sim.held pauses the ticker's own
// physics for just that file — see the tick loop below). Let go after
// dragging it and it's tossed back into the crowd carrying the release
// velocity, same bounce physics as ever from there. Let go without ever
// dragging it (a plain tap) and it opens instead — onOpen(f) is the host
// (Hero) deciding what "open" means (a FileWindow); this component only
// fires the file's own data upward.
//
// onRest(id, x, y) fires once each time a file comes to a stop, in layer
// coords (not viewport), so the host can save it and pass it back as f.pos.
export default function FloatingFiles({ files, onOpen, onRest }) {
    const layerRef = useRef(null);
    const els = useRef(new Map());  // id -> element
    const sims = useRef(new Map()); // id -> simulation state
    const drags = useRef(new Map()); // id -> in-progress hold/drag state
    // the ticker below is set up once, so it reads the latest onRest from here
    const onRestRef = useRef(onRest);
    onRestRef.current = onRest;

    // a file was just put somewhere new: the ticker reports it once it
    // stops; with reduced motion there's no ticker, so report right away
    const markMoved = (id, sim) => {
        if (reducedMotion()) onRestRef.current?.(id, sim.x, sim.y);
        else sim.unsaved = true;
    };

    // start a simulation for each newly added file, drop ones that are gone
    useLayoutEffect(() => {
        const layer = layerRef.current;
        const bounds = layer.getBoundingClientRect();
        const reduced = reducedMotion();

        for (const f of files) {
            if (sims.current.has(f.id)) continue;
            const el = els.current.get(f.id);
            if (!el) continue;
            const w = el.offsetWidth;
            const h = el.offsetHeight;
            // the button is 100px wide but the visible thumbnail inside it
            // (.file > .thumbWrap, same structure for img and mp3 files) is
            // only 76px, centered — so the button's own box has ~12px of
            // empty slack on each side. Bouncing/clamping against the box
            // made files turn around that far short of the screen edge.
            // offsetWidth is layout width, unaffected by the pop-in scale
            // tween running on el.firstChild, so it's safe to read now.
            const thumbWrap = el.firstChild?.firstChild;
            const inset = thumbWrap ? Math.max(0, (w - thumbWrap.offsetWidth) / 2) : 0;
            const sim = { el, w, h, inset, vx: 0, vy: 0, held: false };

            if (f.pos) {
                // restored from a saved board: back where it was left (the
                // ticker's edge clamp pulls it in if the window is smaller now)
                sim.x = f.pos.x;
                sim.y = f.pos.y;
            } else if (reduced) {
                // no flying: just settle somewhere in the hero
                sim.x = rand(0, Math.max(0, bounds.width - w));
                sim.y = rand(0, Math.max(0, bounds.height - h));
                markMoved(f.id, sim);
            } else {
                // starts exactly at the drop point, at rest
                sim.x = f.origin.x - bounds.left - w / 2;
                sim.y = f.origin.y - bounds.top - h / 2;
                sim.unsaved = true;
            }
            if (!reduced) {
                // pops in from small right where it was dropped (or restored)
                gsap.fromTo(el.firstChild, { scale: 0.35, opacity: 0.4 }, { scale: 1, opacity: 1, duration: 0.5, ease: 'back.out(2)' });
            }
            el.style.opacity = '1';
            el.style.transform = `translate3d(${sim.x}px, ${sim.y}px, 0)`;
            sims.current.set(f.id, sim);
        }

        const live = new Set(files.map((f) => f.id));
        for (const id of [...sims.current.keys()]) if (!live.has(id)) sims.current.delete(id);
    }, [files]);

    useLayoutEffect(() => {
        if (reducedMotion()) return;
        const layer = layerRef.current;

        const tick = (time, deltaMs) => {
            const dt = Math.min(deltaMs, 50) / 1000;
            const W = layer.clientWidth;
            const H = layer.clientHeight;

            for (const [id, s] of sims.current) {
                // held ones are being positioned directly by the pointer
                // handlers below instead — the physics sit out until it's
                // let go again
                if (s.held) continue;

                // friction — ease this tick's speed toward 0, direction
                // untouched; snap to a full stop once it's imperceptible
                const decay = Math.exp(-FRICTION * dt);
                s.vx *= decay;
                s.vy *= decay;
                if (Math.hypot(s.vx, s.vy) < 2) { s.vx = 0; s.vy = 0; }

                s.x += s.vx * dt;
                s.y += s.vy * dt;

                // bounce off the hero's edges (clamped, so a resize or a
                // launch from outside the box pulls it back in)
                // left/right walls sit at the VISIBLE thumbnail's edge, not
                // the button box's — see s.inset where sims are created
                if (s.x < -s.inset) { s.x = -s.inset; s.vx = Math.abs(s.vx); }
                else if (s.x + s.w > W + s.inset) { s.x = Math.max(-s.inset, W - s.w + s.inset); s.vx = -Math.abs(s.vx); }
                if (s.y < 0) { s.y = 0; s.vy = Math.abs(s.vy); }
                else if (s.y + s.h > H) { s.y = Math.max(0, H - s.h); s.vy = -Math.abs(s.vy); }

                s.el.style.transform = `translate3d(${s.x}px, ${s.y}px, 0)`;

                if (s.unsaved && s.vx === 0 && s.vy === 0) {
                    s.unsaved = false;
                    onRestRef.current?.(id, s.x, s.y);
                }
            }
        };

        gsap.ticker.add(tick);
        return () => gsap.ticker.remove(tick);
    }, []);

    // picked up — stops floating immediately and lifts/tilts like it's
    // been plucked out of the crowd. Doesn't yet know if this'll end up a
    // drag or a plain tap; that's decided on release, by whether it ever
    // crossed CLICK_MOVE_THRESHOLD.
    const onPickUp = (f) => (e) => {
        const sim = sims.current.get(f.id);
        const el = els.current.get(f.id);
        if (!sim || !el) return;
        el.setPointerCapture(e.pointerId);
        const bounds = layerRef.current.getBoundingClientRect();
        const px = e.clientX - bounds.left;
        const py = e.clientY - bounds.top;
        sim.held = true;
        drags.current.set(f.id, {
            // offset from the sim's own x/y to the exact point grabbed, so
            // it doesn't re-center under the pointer the instant it's picked up
            grabDX: px - sim.x, grabDY: py - sim.y,
            moved: false, lastX: px, lastY: py, lastT: performance.now(), vx: 0, vy: 0,
        });
        if (!reducedMotion()) {
            // power2.out, not back.out — back's overshoot swings the
            // rotation past its target before settling, which reads as the
            // file rocking left/right the instant it's picked up. power2.out
            // still lifts it in smoothly, just without the overshoot.
            gsap.to(el.firstChild, {
                scale: HOLD_SCALE, rotation: rand(-6, 6), duration: 0.18, ease: 'power2.out',
            });
        }
    };

    const onHoldMove = (f) => (e) => {
        const drag = drags.current.get(f.id);
        const sim = sims.current.get(f.id);
        if (!drag || !sim) return;
        const bounds = layerRef.current.getBoundingClientRect();
        const px = e.clientX - bounds.left;
        const py = e.clientY - bounds.top;

        if (!drag.moved && (Math.abs(px - drag.lastX) > CLICK_MOVE_THRESHOLD || Math.abs(py - drag.lastY) > CLICK_MOVE_THRESHOLD)) {
            drag.moved = true;
        }

        // velocity from just this move, in px/s — what it'll be tossed
        // with if released right now
        const now = performance.now();
        const dt = Math.max(1, now - drag.lastT);
        drag.vx = (px - drag.lastX) / (dt / 1000);
        drag.vy = (py - drag.lastY) / (dt / 1000);
        drag.lastX = px; drag.lastY = py; drag.lastT = now;

        sim.x = gsap.utils.clamp(-sim.inset, Math.max(-sim.inset, layerRef.current.clientWidth - sim.w + sim.inset), px - drag.grabDX);
        sim.y = gsap.utils.clamp(0, Math.max(0, layerRef.current.clientHeight - sim.h), py - drag.grabDY);
        sim.el.style.transform = `translate3d(${sim.x}px, ${sim.y}px, 0)`;
    };

    // released — either tossed (carries the last move's velocity back into
    // the physics sim, same bounce behavior as ever from there) or, if it
    // never actually moved, treated as a plain tap that opens the file.
    const onLetGo = (f) => (e) => {
        const drag = drags.current.get(f.id);
        const sim = sims.current.get(f.id);
        const el = els.current.get(f.id);
        drags.current.delete(f.id);
        if (!drag || !sim) return;
        sim.held = false;
        if (!reducedMotion() && el) {
            // power2.out here too (see onPickUp above) — back.out would
            // swing rotation past 0 to the opposite side before settling,
            // the same left/right rocking on the way back down.
            gsap.to(el.firstChild, { scale: 1, rotation: 0, duration: 0.3, ease: 'power2.out' });
        }

        if (drag.moved) {
            const speed = Math.hypot(drag.vx, drag.vy);
            const clampScale = speed > TOSS_MAX_SPEED ? TOSS_MAX_SPEED / speed : 1;
            sim.vx = drag.vx * clampScale;
            sim.vy = drag.vy * clampScale;
            markMoved(f.id, sim);
        } else if (el) {
            onOpen?.(f, el.getBoundingClientRect());
        }
    };

    // a cancelled pointer (e.g. an OS gesture stealing it) just sets it
    // down where it is — never opens the file
    const onHoldCancel = (f) => () => {
        const sim = sims.current.get(f.id);
        const el = els.current.get(f.id);
        drags.current.delete(f.id);
        if (!sim) return;
        sim.held = false;
        if (!reducedMotion() && el) {
            // power2.out here too (see onPickUp above) — back.out would
            // swing rotation past 0 to the opposite side before settling,
            // the same left/right rocking on the way back down.
            gsap.to(el.firstChild, { scale: 1, rotation: 0, duration: 0.3, ease: 'power2.out' });
        }
        sim.vx = 0;
        sim.vy = 0;
        markMoved(f.id, sim);
    };

    return (
        <div className={styles.layer} ref={layerRef}>
            {files.map((f) => (
                <button
                    type="button"
                    key={f.id}
                    className={styles.floater}
                    onPointerDown={onPickUp(f)}
                    onPointerMove={onHoldMove(f)}
                    onPointerUp={onLetGo(f)}
                    onPointerCancel={onHoldCancel(f)}
                    // real pointer taps are handled by onLetGo above (it
                    // knows whether the press ever turned into a drag,
                    // which a plain click event can't tell); this only
                    // ever catches keyboard activation (Enter/Space on a
                    // focused button), same distinction DragToLaunch makes
                    onClick={(e) => { if (e.detail === 0) onOpen?.(f, e.currentTarget.getBoundingClientRect()); }}
                    aria-label={`open ${f.fileName}`}
                    ref={(el) => { if (el) els.current.set(f.id, el); else els.current.delete(f.id); }}
                >
                    {f.kind === 'img'
                        ? <ImgFile cover={f.cover} fileName={f.fileName} />
                        : <Mp3File cover={f.cover} source={f.source} fileName={f.fileName} />}
                </button>
            ))}
        </div>
    );
}
