import React from 'react';
import Svg, { Rect, Circle, Ellipse, Path, G } from 'react-native-svg';

export const LOGO_COLORS = {
  creamBg: '#FEF7E7',
  paperFill: '#FFFDF7',
  honeyBlob: '#FDE4B2',
  espresso: '#4A2511',
  amber: '#FFB31A',
  lineBeige: '#E4CCB2',
  circleBeige: '#DFC3A6',
  wordCream: '#FFF9EC',
} as const;

/**
 * Shared 200x200 vector primitives for the official Quizzz Logo
 * (Warm Cream Squircle + Tilted Exam Sheet + Golden Check + Twin Sparks + Espresso Badge + "Quizzz" + Smile Swoosh).
 * Used identically by both `BrandLogo` (static docked corner) and `AnimatedQuizzzLogo` (8-layer splash assembly).
 */

export function LogoCanvasLayer({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      <Rect x="0" y="0" width="200" height="200" fill={LOGO_COLORS.creamBg} />
    </Svg>
  );
}

export function LogoBlobsLayer({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      {/* Left warm honey organic blob */}
      <Ellipse
        cx="45"
        cy="88"
        rx="40"
        ry="34"
        transform="rotate(-18 45 88)"
        fill={LOGO_COLORS.honeyBlob}
      />
      {/* Right warm honey organic blob */}
      <Ellipse
        cx="148"
        cy="98"
        rx="46"
        ry="39"
        transform="rotate(14 148 98)"
        fill={LOGO_COLORS.honeyBlob}
      />
      {/* Subtle bottom-right warm accent dome */}
      <Ellipse
        cx="160"
        cy="196"
        rx="28"
        ry="15"
        transform="rotate(-8 160 196)"
        fill={LOGO_COLORS.honeyBlob}
      />
    </Svg>
  );
}

/** Tilted rounded exam paper sheet (rotated -13deg around (96, 76)). */
export function LogoPaperSheetLayer({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      <G transform="rotate(-13 96 76)">
        <Rect
          x="44"
          y="25"
          width="101"
          height="112"
          rx="16"
          fill={LOGO_COLORS.paperFill}
          stroke={LOGO_COLORS.espresso}
          strokeWidth="6.4"
        />
      </G>
    </Svg>
  );
}

export function LogoCheckCircleLayer({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      <G transform="rotate(-13 96 76)">
        <Circle cx="69" cy="54" r="12.6" fill={LOGO_COLORS.amber} />
      </G>
    </Svg>
  );
}

export function LogoCheckMarkLayer({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      <G transform="rotate(-13 96 76)">
        <Path
          d="M 63.2 54.4 L 67.4 58.6 L 75.2 49.4"
          stroke="#FFFFFF"
          strokeWidth="3.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </G>
    </Svg>
  );
}

export function LogoRow1LineLayer({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      <G transform="rotate(-13 96 76)">
        <Rect x="88" y="49" width="44" height="9.4" rx="4.7" fill={LOGO_COLORS.lineBeige} />
      </G>
    </Svg>
  );
}

export function LogoRow2Layer({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      <G transform="rotate(-13 96 76)">
        <Circle
          cx="69"
          cy="82"
          r="9.8"
          fill="none"
          stroke={LOGO_COLORS.circleBeige}
          strokeWidth="3.9"
        />
        <Rect x="88" y="77.2" width="46" height="9.4" rx="4.7" fill={LOGO_COLORS.lineBeige} />
      </G>
    </Svg>
  );
}

export function LogoRow3Layer({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      <G transform="rotate(-13 96 76)">
        <Circle
          cx="69"
          cy="108"
          r="9.8"
          fill="none"
          stroke={LOGO_COLORS.circleBeige}
          strokeWidth="3.9"
        />
        <Rect x="88" y="103.2" width="42" height="9.4" rx="4.7" fill={LOGO_COLORS.lineBeige} />
      </G>
    </Svg>
  );
}

export function LogoSparkTopLayer({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      <Path
        d="M 150.5 42.5 L 154.5 21.5 C 155.8 15.8, 166.5 17.8, 164.8 24.4 L 157.5 44.5 C 155.8 48.2, 149.6 46.5, 150.5 42.5 Z"
        fill={LOGO_COLORS.amber}
      />
    </Svg>
  );
}

export function LogoSparkBottomLayer({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      <Path
        d="M 161.2 48.8 L 175.8 36.8 C 180.6 33.2, 186.4 41.2, 181.2 45.8 L 165.4 55.2 C 161.2 57.2, 157.8 51.8, 161.2 48.8 Z"
        fill={LOGO_COLORS.amber}
      />
    </Svg>
  );
}

/** Cozy bubbly Espresso Brown cloud-pill sticker badge across bottom. */
export function LogoEspressoBadgeLayer({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      <Path
        d="M 46 111
           C 65 110, 76 115, 84 119
           C 93 114, 102 109, 113 111
           C 122 112, 129 116, 136 117
           C 149 116, 166 115, 177 120
           C 188 125, 192 138, 189 152
           C 186 167, 173 175, 155 176
           C 125 178, 86 183, 52 183
           C 25 183, 10 169, 11 146
           C 12 124, 26 112, 46 111 Z"
        fill={LOGO_COLORS.espresso}
      />
    </Svg>
  );
}

export type LogoLetterIndex = 0 | 1 | 2 | 3 | 4 | 5;

/** Individual custom rounded bold cream vector letters for "Quizzz". */
export function LogoWordLetterLayer({
  size,
  index,
}: {
  size: number;
  index: LogoLetterIndex;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      {index === 0 && (
        <G>
          {/* Chunky Q ring */}
          <Circle
            cx="47"
            cy="144"
            r="16.2"
            fill="none"
            stroke={LOGO_COLORS.wordCream}
            strokeWidth="10.4"
          />
          {/* Playful rounded Q tail */}
          <Path
            d="M 52.5 151 L 64.5 162"
            stroke={LOGO_COLORS.wordCream}
            strokeWidth="9.8"
            strokeLinecap="round"
            fill="none"
          />
        </G>
      )}

      {index === 1 && (
        <G>
          {/* Chunky rounded u */}
          <Path
            d="M 76.5 135.5 L 76.5 148.5 C 76.5 156.5, 93.5 156.5, 93.5 148.5 L 93.5 135.5 M 93.5 145 L 93.5 155"
            stroke={LOGO_COLORS.wordCream}
            strokeWidth="8.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </G>
      )}

      {index === 2 && (
        <G>
          {/* Playful i dot + chunky stem */}
          <Circle cx="107.8" cy="123.5" r="5.1" fill={LOGO_COLORS.wordCream} />
          <Path
            d="M 107.8 135.5 L 107.8 153.8"
            stroke={LOGO_COLORS.wordCream}
            strokeWidth="8.8"
            strokeLinecap="round"
            fill="none"
          />
        </G>
      )}

      {index === 3 && (
        <Path
          d="M 120.5 135.5 L 134.8 134.3 L 120.8 152.2 L 135.2 151"
          stroke={LOGO_COLORS.wordCream}
          strokeWidth="7.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      )}

      {index === 4 && (
        <Path
          d="M 141.5 133.8 L 155.8 132.6 L 141.8 150.5 L 156.2 149.3"
          stroke={LOGO_COLORS.wordCream}
          strokeWidth="7.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      )}

      {index === 5 && (
        <Path
          d="M 162.5 132.2 L 176.8 131 L 162.8 148.8 L 177.2 147.6"
          stroke={LOGO_COLORS.wordCream}
          strokeWidth="7.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      )}
    </Svg>
  );
}

/** Tapered golden-amber smile underline swoosh inside the espresso badge. */
export function LogoSmileSwooshLayer({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      <Path
        d="M 69 172.8 Q 116 157.5, 164 161.2 Q 116 165.4, 70 176.2 Z"
        fill={LOGO_COLORS.amber}
      />
    </Svg>
  );
}

/** Complete static assembled vector logo (zero animation overhead, razor-sharp at any DPI). */
export const QuizzzVectorLogoStatic = React.memo(function QuizzzVectorLogoStatic({
  size,
}: {
  size: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      <Rect x="0" y="0" width="200" height="200" fill={LOGO_COLORS.creamBg} />

      {/* Organic Warm Honey Blobs */}
      <Ellipse
        cx="45"
        cy="88"
        rx="40"
        ry="34"
        transform="rotate(-18 45 88)"
        fill={LOGO_COLORS.honeyBlob}
      />
      <Ellipse
        cx="148"
        cy="98"
        rx="46"
        ry="39"
        transform="rotate(14 148 98)"
        fill={LOGO_COLORS.honeyBlob}
      />
      <Ellipse
        cx="160"
        cy="196"
        rx="28"
        ry="15"
        transform="rotate(-8 160 196)"
        fill={LOGO_COLORS.honeyBlob}
      />

      {/* Tilted Quiz Checklist Card */}
      <G transform="rotate(-13 96 76)">
        <Rect
          x="44"
          y="25"
          width="101"
          height="112"
          rx="16"
          fill={LOGO_COLORS.paperFill}
          stroke={LOGO_COLORS.espresso}
          strokeWidth="6.4"
        />
        <Circle cx="69" cy="54" r="12.6" fill={LOGO_COLORS.amber} />
        <Path
          d="M 63.2 54.4 L 67.4 58.6 L 75.2 49.4"
          stroke="#FFFFFF"
          strokeWidth="3.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <Rect x="88" y="49" width="44" height="9.4" rx="4.7" fill={LOGO_COLORS.lineBeige} />

        <Circle
          cx="69"
          cy="82"
          r="9.8"
          fill="none"
          stroke={LOGO_COLORS.circleBeige}
          strokeWidth="3.9"
        />
        <Rect x="88" y="77.2" width="46" height="9.4" rx="4.7" fill={LOGO_COLORS.lineBeige} />

        <Circle
          cx="69"
          cy="108"
          r="9.8"
          fill="none"
          stroke={LOGO_COLORS.circleBeige}
          strokeWidth="3.9"
        />
        <Rect x="88" y="103.2" width="42" height="9.4" rx="4.7" fill={LOGO_COLORS.lineBeige} />
      </G>

      {/* Twin Amber Spark Droplets */}
      <Path
        d="M 150.5 42.5 L 154.5 21.5 C 155.8 15.8, 166.5 17.8, 164.8 24.4 L 157.5 44.5 C 155.8 48.2, 149.6 46.5, 150.5 42.5 Z"
        fill={LOGO_COLORS.amber}
      />
      <Path
        d="M 161.2 48.8 L 175.8 36.8 C 180.6 33.2, 186.4 41.2, 181.2 45.8 L 165.4 55.2 C 161.2 57.2, 157.8 51.8, 161.2 48.8 Z"
        fill={LOGO_COLORS.amber}
      />

      {/* Bubbly Espresso Cloud-Pill Sticker */}
      <Path
        d="M 46 111
           C 65 110, 76 115, 84 119
           C 93 114, 102 109, 113 111
           C 122 112, 129 116, 136 117
           C 149 116, 166 115, 177 120
           C 188 125, 192 138, 189 152
           C 186 167, 173 175, 155 176
           C 125 178, 86 183, 52 183
           C 25 183, 10 169, 11 146
           C 12 124, 26 112, 46 111 Z"
        fill={LOGO_COLORS.espresso}
      />

      {/* Chunky Cream "Quizzz" Letters */}
      <Circle
        cx="47"
        cy="144"
        r="16.2"
        fill="none"
        stroke={LOGO_COLORS.wordCream}
        strokeWidth="10.4"
      />
      <Path
        d="M 52.5 151 L 64.5 162"
        stroke={LOGO_COLORS.wordCream}
        strokeWidth="9.8"
        strokeLinecap="round"
        fill="none"
      />
      <Path
        d="M 76.5 135.5 L 76.5 148.5 C 76.5 156.5, 93.5 156.5, 93.5 148.5 L 93.5 135.5 M 93.5 145 L 93.5 155"
        stroke={LOGO_COLORS.wordCream}
        strokeWidth="8.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <Circle cx="107.8" cy="123.5" r="5.1" fill={LOGO_COLORS.wordCream} />
      <Path
        d="M 107.8 135.5 L 107.8 153.8"
        stroke={LOGO_COLORS.wordCream}
        strokeWidth="8.8"
        strokeLinecap="round"
        fill="none"
      />
      <Path
        d="M 120.5 135.5 L 134.8 134.3 L 120.8 152.2 L 135.2 151"
        stroke={LOGO_COLORS.wordCream}
        strokeWidth="7.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <Path
        d="M 141.5 133.8 L 155.8 132.6 L 141.8 150.5 L 156.2 149.3"
        stroke={LOGO_COLORS.wordCream}
        strokeWidth="7.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <Path
        d="M 162.5 132.2 L 176.8 131 L 162.8 148.8 L 177.2 147.6"
        stroke={LOGO_COLORS.wordCream}
        strokeWidth="7.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />

      {/* Tapered Golden-Amber Smile Swoosh */}
      <Path
        d="M 69 172.8 Q 116 157.5, 164 161.2 Q 116 165.4, 70 176.2 Z"
        fill={LOGO_COLORS.amber}
      />
    </Svg>
  );
});
