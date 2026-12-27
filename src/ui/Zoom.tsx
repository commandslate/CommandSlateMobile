// A picture that is pinched to zoom, dragged while zoomed and double-tapped
// to zoom in and back, with the phone's own touches: Android's scroll view
// does not zoom.
import { useMemo, useRef, type ReactNode } from "react";
import { Animated, PanResponder, View, type GestureResponderEvent } from "react-native";

const MAX = 6;
const DOUBLE_TAP_MS = 280;

const spread = (e: GestureResponderEvent): number => {
  const [a, b] = e.nativeEvent.touches;
  return a && b ? Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY) : 0;
};

export function Zoom(props: { children: ReactNode }) {
  const scale = useRef(new Animated.Value(1)).current;
  const move = useRef(new Animated.ValueXY()).current;
  // Where the picture rests between touches, and what the touch under way began from.
  const at = useRef({ scale: 1, x: 0, y: 0, from: 0, startScale: 1, live: 1, tapped: 0, box: { w: 0, h: 0 } });

  const pan = useMemo(() => {
    const rest = (next: { scale: number; x: number; y: number }, animated: boolean) => {
      const s = at.current;
      const zoom = Math.min(MAX, Math.max(1, next.scale));
      // Never dragged further than its own edge.
      const reachX = (s.box.w * (zoom - 1)) / 2;
      const reachY = (s.box.h * (zoom - 1)) / 2;
      const x = Math.min(reachX, Math.max(-reachX, zoom === 1 ? 0 : next.x));
      const y = Math.min(reachY, Math.max(-reachY, zoom === 1 ? 0 : next.y));
      Object.assign(s, { scale: zoom, x, y });
      if (!animated) return (scale.setValue(zoom), move.setValue({ x, y }));
      Animated.parallel([Animated.spring(scale, { toValue: zoom, useNativeDriver: true, bounciness: 4 }), Animated.spring(move, { toValue: { x, y }, useNativeDriver: true, bounciness: 4 })]).start();
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (e, g) => e.nativeEvent.touches.length === 2 || at.current.scale > 1 || Math.abs(g.dx) + Math.abs(g.dy) > 4,
      onPanResponderTerminationRequest: () => at.current.scale === 1,
      onPanResponderGrant: (e) => {
        at.current.from = spread(e);
        at.current.startScale = at.current.scale;
      },
      onPanResponderMove: (e, g) => {
        const s = at.current;
        if (e.nativeEvent.touches.length === 2) {
          const now = spread(e);
          // A second finger that came down after the first starts the pinch from here.
          if (!s.from) return void ((s.from = now), (s.startScale = s.scale));
          s.live = Math.min(MAX, Math.max(0.8, (s.startScale * now) / s.from));
          scale.setValue(s.live);
          return;
        }
        s.from = 0;
        if (s.scale > 1) move.setValue({ x: s.x + g.dx, y: s.y + g.dy });
      },
      onPanResponderRelease: (e, g) => {
        const s = at.current;
        const pinched = s.from > 0;
        const zoom = pinched ? s.live : s.scale;
        const still = Math.abs(g.dx) + Math.abs(g.dy) < 8 && !pinched;
        const now = Date.now();
        if (still && now - s.tapped < DOUBLE_TAP_MS) {
          s.tapped = 0;
          return rest(s.scale > 1 ? { scale: 1, x: 0, y: 0 } : { scale: 2.5, x: 0, y: 0 }, true);
        }
        s.tapped = still ? now : 0;
        rest({ scale: zoom, x: pinched ? s.x : s.x + g.dx, y: pinched ? s.y : s.y + g.dy }, true);
      },
    });
  }, [scale, move]);

  return (
    <View
      {...pan.panHandlers}
      onLayout={(e) => (at.current.box = { w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      style={{ flex: 1, overflow: "hidden", alignItems: "center", justifyContent: "center" }}
    >
      <Animated.View style={{ width: "100%", height: "100%", alignItems: "center", justifyContent: "center", transform: [{ translateX: move.x }, { translateY: move.y }, { scale }] }}>{props.children}</Animated.View>
    </View>
  );
}
