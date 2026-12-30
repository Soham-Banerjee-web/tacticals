import { AnimationClip, AnimationUtils, LoopOnce, LoopRepeat } from "three";
import { clamp, tuneWeapon } from "./sim.js";

// Share the data across actors. Only an actor's playheads and blend weights
// belong to its mixer. Never edit a GLB clip used by a lobby or another rig.
const masked = new WeakMap();
function upperBody(clip) {
  if (masked.has(clip)) return masked.get(clip);
  const tracks = [];
  for (const track of clip.tracks) {
    if (track.ValueTypeName !== "quaternion") continue;
    const name = track.name.slice(0, track.name.lastIndexOf("."));
    const bone = name
      .split(/[\/|\[]/)
      .pop()
      .replace(/[^a-z0-9]/gi, "")
      .replace(/armature/gi, "");
    if (
      !/spine|chest|collar|clavicle|neck|head|shoulder|arm|elbow|wrist|hand|finger|thumb/i.test(
        bone,
      )
    )
      continue;
    tracks.push(track.clone());
  }
  // Subtract the first pose, so a standing reload never straightens a
  // crouched torso, displaces a root, or replaces a planted boot.
  const delta = tracks.length
    ? AnimationUtils.makeClipAdditive(
        new AnimationClip(clip.name + " Upper", clip.duration, tracks),
      )
    : null;
  masked.set(clip, delta);
  return delta;
}
function cycle(clips, clip) {
  return (
    !!clip &&
    (clip === clips.walk ||
      clip === clips.run ||
      clip === clips.sprint ||
      clip === clips.crouch ||
      clip === clips.crawl)
  );
}
function switchBase(actor, clips, clip) {
  const previous = actor.action;
  const phase =
    previous && cycle(clips, actor.baseClip) && cycle(clips, clip)
      ? previous.time / actor.baseClip.duration
      : 0;
  previous?.fadeOut(0.105);
  actor.baseClip = clip;
  actor.action = null;
  if (!clip) return;
  const next = actor.mixer.clipAction(clip).reset().setEffectiveTimeScale(1);
  const once = clip === clips.jump || clip === clips.slide;
  next.setLoop(once ? LoopOnce : LoopRepeat, once ? 1 : Infinity);
  next.clampWhenFinished = once;
  next.time = phase * clip.duration;
  if (previous) next.fadeIn(0.105);
  actor.action = next.play();
}
function layer(actor, key, source, on, progress, response) {
  if (!source) return;
  let channel = actor[key];
  if (!channel) {
    if (!on) return;
    const clip = upperBody(source);
    if (!clip) return;
    const action = actor.mixer.clipAction(clip).setLoop(LoopOnce, 1);
    action.clampWhenFinished = true;
    // Sample the action at the authoritative shot/reload time. This keeps
    // network actors, slow-motion replays and newly visible actors in sync.
    channel = actor[key] = { action, weight: 0 };
  }
  const { action } = channel;
  if (!on && channel.weight === 0) return;
  if (on) {
    if (!channel.weight) {
      action.reset().play();
      action.paused = true;
    }
    action.time = progress * source.duration;
  }
  channel.weight += ((on ? 1 : 0) - channel.weight) * response;
  if (!on && channel.weight < 0.004) {
    action.stop();
    channel.weight = 0;
  } else action.setEffectiveWeight(channel.weight);
}

// Called once per visible actor before mixer.update. Weapon timing never
// drives a transition in the lower-body state machine.
export function locomotion(actor, q, t, dt, shot, dx, dz) {
  const clips = actor.asset.clips;
  const moving = q.motion > 0.19;
  const stance = q.slide
    ? clips.slide
    : q.pose === 2
      ? clips.crawl
      : q.pose === 1
        ? clips.crouch
        : !q.grounded
          ? clips.jump
          : null;
  const base =
    stance ||
    (moving &&
      (q.sprint > 0.35
        ? clips.sprint || clips.run || clips.walk
        : clips.walk || clips.run)) ||
    clips.idle;
  if (actor.baseClip !== base) switchBase(actor, clips, base);
  const travel = Math.hypot(dx, dz);
  const interval = Math.max(dt, 0.001);
  const blend = 1 - Math.exp(-dt * 13);
  const yawDelta = q.yaw - (actor.lastYaw ?? q.yaw);
  const turn = Math.atan2(Math.sin(yawDelta), Math.cos(yawDelta));
  actor.lastYaw = q.yaw;
  const turning =
    dt > 0.18 || travel > 1 ? 0 : clamp(turn / (interval * 5), -1, 1);
  actor.turn = (actor.turn || 0) + (turning - (actor.turn || 0)) * blend;
  if (travel > 0.0001 && travel < 1 && moving) {
    const front = (dx * Math.sin(q.yaw) - dz * Math.cos(q.yaw)) / travel;
    // Hysteresis keeps diagonal strafes from flipping the cycle direction
    // on every small correction to yaw or replicated actor position.
    if (front < -0.43) actor.reverse = true;
    else if (front > -0.18) actor.reverse = false;
    actor.side = (dx * Math.cos(q.yaw) + dz * Math.sin(q.yaw)) / travel;
  } else if (!moving) {
    actor.reverse = false;
    actor.side = 0;
  }
  actor.strafe =
    (actor.strafe || 0) + ((actor.side || 0) - (actor.strafe || 0)) * blend;
  if (actor.action && cycle(clips, base)) {
    const speed = travel > 1 ? 0 : Math.min(10, travel / interval);
    actor.speed =
      (actor.speed ?? speed) + (speed - (actor.speed ?? speed)) * blend;
    const pace = q.pose === 2 ? 1.35 : q.pose ? 2.6 : q.sprinting ? 8 : 4.5;
    actor.action.timeScale = !moving
      ? 0
      : (actor.reverse ? -1 : 1) * clamp(actor.speed / pace, 0.42, 1.5);
  }
  const reloading = q.reload > 0;
  const firing = !reloading && (shot > t || q.action > 0);
  const age = shot > t ? Math.max(0, t + 0.22 - shot) : 0.09 - (q.action || 0);
  const reload = reloading
    ? clamp(1 - q.reload / tuneWeapon(q.k).reload, 0, 1)
    : 0;
  const strike = clamp(age / 0.2, 0, 1);
  actor.upperClip = reloading ? clips.reload : firing ? clips.shoot : null;
  actor.clip = actor.upperClip || base;
  layer(
    actor,
    "firing",
    clips.shoot,
    firing,
    strike,
    1 - Math.exp(-dt * (firing ? 70 : 30)),
  );
  layer(
    actor,
    "reloading",
    clips.reload,
    reloading,
    reload,
    1 - Math.exp(-dt * 23),
  );

  // The supplied clips key the arms but hold the neck and spine static.
  // These small secondary motions survive the hand IK pass. Match the
  // magazine dip, seating push and recoil to the gun rather than the feet.
  const brace = q.pose === 2 ? 0.28 : q.pose === 1 ? 0.74 : 1;
  const kick = firing
    ? (q.k.w === 2 ? 1.48 : q.k.w === 1 ? 0.69 : 1) *
      Math.exp(-12 * age) *
      Math.cos(15 * age) *
      brace
    : 0;
  const dip = Math.sin(reload * Math.PI) * brace;
  const seat = Math.exp(-(((reload - 0.64) / 0.072) ** 2)) * brace;
  actor.impulse =
    (actor.impulse || 0) +
    (kick - (actor.impulse || 0)) * (1 - Math.exp(-dt * 50));
  actor.dip =
    (actor.dip || 0) + (dip - (actor.dip || 0)) * (1 - Math.exp(-dt * 22));
  actor.seat =
    (actor.seat || 0) +
    ((reloading ? seat : 0) - (actor.seat || 0)) * (1 - Math.exp(-dt * 29));
  return moving;
}

// Add after the authored pose, before world-space foot and weapon constraints.
export function upperMotion(actor, q) {
  if (!actor.rig) return;
  const { spine, head } = actor.rig;
  const { impulse, dip, seat } = actor;
  const capture = actor.performance;
  if (capture) {
    const bias = q.pose === 2 ? 0.24 : 1;
    spine.rotateX(capture.chest * bias);
    spine.rotateY(capture.v[5] * 0.057 * bias);
    head.rotateY(capture.head * bias * (1 - 0.68 * capture.aim));
    head.rotateX(-capture.chest * 0.53 * bias);
  }
  const lean = q.slide || q.pose === 2 ? 0 : 1;
  const travel = lean * q.motion;
  const turn = lean * actor.turn * (1 - 0.55 * q.ads);
  const side = actor.strafe * travel;
  spine.rotateX(0.049 * impulse - 0.026 * dip + 0.034 * seat);
  spine.rotateY(
    0.045 * Math.sin(q.seq * 2) * travel + 0.072 * turn + 0.095 * dip,
  );
  spine.rotateZ(-0.075 * side - 0.038 * turn + 0.042 * dip - 0.018 * impulse);
  head.rotateX(-0.027 * impulse - 0.032 * dip);
  head.rotateY(-0.089 * turn - 0.056 * dip);
  head.rotateZ(0.033 * side - 0.019 * dip);
}
