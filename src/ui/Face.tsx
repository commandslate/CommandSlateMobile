// A teammate's face at [size]: its body in its colour, lit from the upper
// left, with its eyes, top and cheeks, posed for its state. It blinks now and
// then while awake.
import { useEffect, useId, useMemo, useState } from "react";
import Svg, { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Mask, Path, RadialGradient, Rect, Stop } from "react-native-svg";

import { bodyPath, cheekSpots, eyeShapes, faceColours, faceOf, stillFrame, topShape, type PresenceState } from "../face";

export function Face(props: { face: Record<string, unknown> | undefined; hue: number; size: number; state?: PresenceState }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const ids = { fill: `${uid}f`, shade: `${uid}s`, clip: `${uid}c`, gloss: `${uid}g`, ground: `${uid}d`, leaf: `${uid}l`, horn: `${uid}h`, bite: `${uid}b` };
  const face = useMemo(() => faceOf(props.face), [props.face]);
  const state = props.state ?? "idle";
  const [blink, setBlink] = useState(false);
  useEffect(() => {
    if (state === "asleep" || props.size < 28) return;
    let shut: ReturnType<typeof setTimeout>;
    const timer = setInterval(() => {
      setBlink(true);
      shut = setTimeout(() => setBlink(false), 140);
    }, 3_400 + (props.hue % 5) * 500);
    return () => (clearInterval(timer), clearTimeout(shut));
  }, [state, props.size, props.hue]);
  const frame = stillFrame(state, blink);
  const colours = faceColours(face.tone, props.hue);
  const detail = props.size >= 20;
  const body = bodyPath(face);
  const top = topShape(face);
  const sphere = face.body === "sphere";
  const place = `translate(14 19) scale(0.72)${frame.turn ? ` rotate(${(frame.turn * 180) / Math.PI} 50 88)` : ""}`;
  const paint = { eye: colours.eye, leaf: `url(#${ids.leaf})`, horn: `url(#${ids.horn})`, halo: "none" };
  const rim = props.size >= 28 ? colours.outline : "none";
  return (
    <Svg width={props.size} height={props.size} viewBox="0 0 100 100">
      <Defs>
        <RadialGradient id={ids.fill} cx={sphere ? "36%" : "34%"} cy={sphere ? "30%" : "26%"} r={sphere ? "78%" : "86%"}>
          <Stop offset="0" stopColor={colours.light} />
          <Stop offset={sphere ? "0.3" : "0.42"} stopColor={colours.top} />
          <Stop offset={sphere ? "0.82" : "1"} stopColor={colours.bottom} />
        </RadialGradient>
        <LinearGradient id={ids.shade} x1="0" y1="0" x2="0.25" y2="1">
          <Stop offset="0.5" stopColor="#000" stopOpacity="0" />
          <Stop offset="1" stopColor="#000" stopOpacity="0.3" />
        </LinearGradient>
        <RadialGradient id={ids.gloss} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#fff" stopOpacity={colours.gloss} />
          <Stop offset="1" stopColor="#fff" stopOpacity="0" />
        </RadialGradient>
        <RadialGradient id={ids.ground} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#000" stopOpacity="0.38" />
          <Stop offset="1" stopColor="#000" stopOpacity="0" />
        </RadialGradient>
        <LinearGradient id={ids.leaf} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#9BE38B" />
          <Stop offset="1" stopColor="#3E9A5A" />
        </LinearGradient>
        <LinearGradient id={ids.horn} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#FFF4DC" />
          <Stop offset="1" stopColor="#BFA57A" />
        </LinearGradient>
        <ClipPath id={ids.clip}>
          <Path d={body} />
        </ClipPath>
      </Defs>
      {detail ? <Ellipse cx="50" cy="94.5" rx="30" ry="4" fill={`url(#${ids.ground})`} /> : null}
      <G transform={place}>
        {top?.back.map(({ d, stalk }, i) =>
          stalk ? (
            <Path key={i} d={d} fill={colours.bottom} />
          ) : (
            <G key={i}>
              <Path d={d} fill={`url(#${ids.fill})`} stroke={colours.outline} strokeWidth={1.6} />
              <Path d={d} fill={`url(#${ids.shade})`} />
            </G>
          ),
        )}
        <Path d={body} fill={`url(#${ids.fill})`} stroke={rim} strokeWidth={1.6} />
        <Path d={body} fill={`url(#${ids.shade})`} />
        {detail ? (
          <G clipPath={`url(#${ids.clip})`}>
            {sphere ? (
              <>
                <Ellipse cx="36" cy="27" rx="17" ry="11" transform="rotate(-35 36 27)" fill={`url(#${ids.gloss})`} />
                <Circle cx="32" cy="24" r="4.5" fill="#fff" opacity={Math.min(1, colours.gloss + 0.35)} />
              </>
            ) : (
              <Ellipse cx="33" cy="20" rx="24" ry="13" transform="rotate(-24 33 20)" fill={`url(#${ids.gloss})`} />
            )}
            <Ellipse cx="62" cy="104" rx="40" ry="10" fill="#fff" opacity={colours.gloss * 0.22} />
          </G>
        ) : null}
        {cheekSpots(face, frame).map((spot, i) => (
          <Ellipse key={`c${i}`} {...spot} fill={face.cheeks === "blush" ? colours.cheek : colours.eye} opacity={face.cheeks === "blush" ? 0.42 : 0.55} />
        ))}
        {eyeShapes(face, frame).map((eye, index) => {
          if (eye.kind === "arc") return <Path key={index} d={eye.path} fill="none" stroke={colours.eye} strokeWidth={eye.stroke} strokeLinecap="round" />;
          const mask = eye.bite ? `${ids.bite}${index}` : undefined;
          const glint = detail && eye.height > eye.width * 0.55 ? Math.min(eye.width, eye.height) * 0.2 : 0;
          return (
            <G key={index} mask={mask ? `url(#${mask})` : undefined}>
              {mask && eye.bite ? (
                <Mask id={mask} maskUnits="userSpaceOnUse" x="-20" y="-20" width="140" height="140">
                  <Rect x="-20" y="-20" width="140" height="140" fill="white" />
                  <Ellipse cx={eye.bite.cx} cy={eye.bite.cy} rx={eye.bite.rx} ry={eye.bite.ry} fill="black" />
                </Mask>
              ) : null}
              <Rect x={eye.x} y={eye.y} width={eye.width} height={eye.height} rx={eye.radius} fill={colours.eye} />
              {glint > 0 ? (
                <>
                  <Circle cx={eye.x + eye.width * 0.32} cy={eye.y + eye.height * 0.3} r={glint} fill="#fff" opacity={0.9} />
                  <Circle cx={eye.x + eye.width * 0.62} cy={eye.y + eye.height * 0.58} r={glint * 0.45} fill="#fff" opacity={0.6} />
                </>
              ) : null}
            </G>
          );
        })}
        {top?.front.map((part, i) =>
          part.paint === "halo" ? (
            <G key={`t${i}`}>
              <Path d={part.d} fill="none" stroke="#F2BE4A" strokeOpacity={0.35} strokeWidth={(part.stroke ?? 4) * 2.2} />
              <Path d={part.d} fill="none" stroke="#FFD86B" strokeWidth={part.stroke} />
            </G>
          ) : (
            <G key={`t${i}`}>
              <Path d={part.d} fill={paint[part.paint]} />
              {detail && part.paint === "eye" ? <Circle cx="47.5" cy="-12.5" r="2.2" fill="#fff" opacity={0.85} /> : null}
            </G>
          ),
        )}
      </G>
    </Svg>
  );
}
