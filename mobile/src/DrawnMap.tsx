import { View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { C } from './theme';
import type { Point } from './types';
export type MapProps = { h: number; to: Point; from?: Point | null; label: string };
const dist = (a: Point, b: Point) => Math.hypot((a.lat - b.lat) * 111, (a.lng - b.lng) * 110);
/** A simple picture of the trip, used on the web and on Android builds without a Google Maps key. It shows how close, not which street. */
export function DrawnMap({ h, to, from, label }: MapProps) {
  const pts = [[83, 98], [220, 112], [228, 217], [312, 224]], done = from ? Math.max(0, Math.min(1, 1 - dist(from, to) / 3)) : 0, seg = Math.min(2, Math.floor(done * 3)), f = done * 3 - seg;
  const x = pts[seg][0] + (pts[seg + 1][0] - pts[seg][0]) * f, y = pts[seg][1] + (pts[seg + 1][1] - pts[seg][1]) * f;
  return <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ height: h, overflow: 'hidden', backgroundColor: '#EFEAEE' }}><Svg width="100%" height="100%" viewBox="0 0 390 300" preserveAspectRatio="xMidYMid slice"><Rect width="390" height="300" fill="#EFEAEE" /><Path d="M250-10h150v110H270z" fill="#CFE5C8" /><Path d="M-10 230c60-20 110 10 160 90H-10z" fill="#BBDDEA" /><G stroke="#FFFFFF" fill="none" strokeLinecap="round"><Path d="M-10 90 400 130M70-10 110 310M210-10 230 310M-10 200 400 230M320-10 310 310" strokeWidth="16" /><Path d="M-10 145 400 180M150-10 165 310M270 90l5 220M-10 40l230 10" strokeWidth="8" /></G>
    {from ? <Path d="M83 98 220 112 228 217 312 224" fill="none" stroke={C.plum} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" /> : null}<G transform="translate(312 224)"><Path d="M0 0c-16-17-22-26-22-36a22 22 0 1 1 44 0c0 10-6 19-22 36z" fill={C.plum} /><Path d="M-10-35l10-9 10 9v11h-20z" fill="#FFFFFF" /></G>
    {from ? <G transform={`translate(${x} ${y})`}><Circle r="30" fill={C.org} opacity="0.22" /><Circle r="18" fill={C.org} stroke="#FFFFFF" strokeWidth="4" /><Path d="M-4-7h8l5 7-5 7h-8l-5-7z" fill={C.ink} /></G> : null}</Svg></View>;
}
