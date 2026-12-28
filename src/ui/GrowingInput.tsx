// The box a message is written in: one line tall until there is more, then a
// line taller for each, up to a cap past which it scrolls inside.
import { Platform, TextInput, useWindowDimensions, type TextInputProps, type TextStyle } from "react-native";

import { space, useTheme } from "../theme";

const LINE = 24;
const PAD = 18;
/** A line and its padding fall short of what a thumb is asked to hit. */
const LEAST = 46;

/** About a fifth of the screen: with the keyboard up on a small phone, some of the chat still shows above it. */
export const tallest = (height: number): number => Math.min(8, Math.max(2, Math.floor((height * 0.22 - PAD) / LINE))) * LINE + PAD;

// A phone's own text box takes the height of its words. A browser's does so only when told to.
const GROWS = (Platform.OS === "web" ? { fieldSizing: "content" } : {}) as TextStyle;

/**
 * No `rows` or `numberOfLines` here: React Native takes either as the most
 * lines to measure, which holds the box at that height however much is typed.
 */
export function GrowingInput(props: Omit<TextInputProps, "multiline" | "rows" | "numberOfLines" | "style">) {
  const { c } = useTheme();
  const { height } = useWindowDimensions();
  return (
    <TextInput
      {...props}
      multiline
      placeholderTextColor={c.textOff}
      selectionColor={c.accent}
      cursorColor={c.accent}
      style={[{ minHeight: LEAST, maxHeight: tallest(height), color: c.text, fontSize: 17, lineHeight: LINE, paddingTop: 10, paddingBottom: PAD - 10, paddingHorizontal: space.md }, GROWS]}
    />
  );
}
