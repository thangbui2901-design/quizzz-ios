import React from 'react';
import { Text, View, StyleSheet, TextStyle, Platform } from 'react-native';
import { AppColors } from '../theme/theme';

const SUPERSCRIPTS: Record<string, string> = {
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴',
  '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
  '+': '⁺', '-': '⁻', '=': '⁼', '(': '⁽', ')': '⁾',
  n: 'ⁿ', i: 'ⁱ', x: 'ˣ', y: 'ʸ', a: 'ᵃ', b: 'ᵇ',
  c: 'ᶜ', d: 'ᵈ', e: 'ᵉ', k: 'ᵏ', m: 'ᵐ', t: 'ᵗ',
};

const SUBSCRIPTS: Record<string, string> = {
  '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄',
  '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉',
  '+': '₊', '-': '₋', '=': '₌', '(': '₍', ')': '₎',
  a: 'ₐ', e: 'ₑ', i: 'ᵢ', j: 'ⱼ', k: 'ₖ', m: 'ₘ',
  n: 'ₙ', o: 'ₒ', p: 'ₚ', r: 'ᵣ', s: 'ₛ', t: 'ₜ',
  u: 'ᵤ', v: 'ᵥ', x: 'ₓ',
};

const LATEX_SYMBOLS: [RegExp, string][] = [
  [/\\alpha\b/g, 'α'],
  [/\\beta\b/g, 'β'],
  [/\\gamma\b/g, 'γ'],
  [/\\delta\b/g, 'δ'],
  [/\\Delta\b/g, 'Δ'],
  [/\\epsilon\b|\\varepsilon\b/g, 'ε'],
  [/\\theta\b/g, 'θ'],
  [/\\lambda\b/g, 'λ'],
  [/\\mu\b/g, 'μ'],
  [/\\pi\b/g, 'π'],
  [/\\sigma\b/g, 'σ'],
  [/\\Sigma\b/g, 'Σ'],
  [/\\phi\b|\\varphi\b/g, 'φ'],
  [/\\omega\b/g, 'ω'],
  [/\\Omega\b/g, 'Ω'],
  [/\\infty\b/g, '∞'],
  [/\\pm\b/g, '±'],
  [/\\mp\b/g, '∓'],
  [/\\times\b/g, '×'],
  [/\\div\b/g, '÷'],
  [/\\cdot\b/g, '·'],
  [/\\leq?\b/g, '≤'],
  [/\\geq?\b/g, '≥'],
  [/\\neq?\b/g, '≠'],
  [/\\approx\b/g, '≈'],
  [/\\equiv\b/g, '≡'],
  [/\\sum\b/g, '∑'],
  [/\\prod\b/g, '∏'],
  [/\\int\b/g, '∫'],
  [/\\partial\b/g, '∂'],
  [/\\nabla\b/g, '∇'],
  [/\\forall\b/g, '∀'],
  [/\\exists\b/g, '∃'],
  [/\\in\b/g, '∈'],
  [/\\notin\b/g, '∉'],
  [/\\subset\b/g, '⊂'],
  [/\\subseteq\b/g, '⊆'],
  [/\\cup\b/g, '∪'],
  [/\\cap\b/g, '∩'],
  [/\\emptyset\b/g, '∅'],
  [/\\rightarrow\b|\\to\b/g, '→'],
  [/\\leftarrow\b/g, '←'],
  [/\\Rightarrow\b/g, '⇒'],
  [/\\Leftrightarrow\b/g, '⇔'],
  [/\\degree\b/g, '°'],
  [/\\ldots\b|\\cdots\b/g, '…'],
];

function mapScript(str: string, table: Record<string, string>, fallbackPrefix: string): string {
  const chars = [...str];
  if (chars.every(ch => table[ch])) {
    return chars.map(ch => table[ch]).join('');
  }
  return `${fallbackPrefix}(${str})`;
}

export function formatLatexExpression(expr: string): string {
  let out = expr.trim();

  // \text{...} or \mathrm{...}
  out = out.replace(/\\(?:text|mathrm|mathbf)\{([^{}]+)\}/g, '$1');

  // \frac{a}{b} -> (a)/(b)
  for (let i = 0; i < 3; i++) {
    out = out.replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)');
  }

  // \sqrt[n]{x} and \sqrt{x}
  out = out.replace(/\\sqrt\[([^\]]+)\]\{([^{}]+)\}/g, (_, n, x) => `${mapScript(n, SUPERSCRIPTS, '^')}√(${x})`);
  out = out.replace(/\\sqrt\{([^{}]+)\}/g, '√($1)');

  // Symbols
  for (const [regex, rep] of LATEX_SYMBOLS) {
    out = out.replace(regex, rep);
  }

  // Superscripts & subscripts
  out = out.replace(/\^\{([^{}]+)\}/g, (_, inner) => mapScript(inner, SUPERSCRIPTS, '^'));
  out = out.replace(/\^([0-9a-zA-Z+\-])/g, (_, ch) => SUPERSCRIPTS[ch] || `^${ch}`);
  out = out.replace(/_\{([^{}]+)\}/g, (_, inner) => mapScript(inner, SUBSCRIPTS, '_'));
  out = out.replace(/_([0-9a-zA-Z+\-])/g, (_, ch) => SUBSCRIPTS[ch] || `_${ch}`);

  // Clean leftover formatting commands
  out = out.replace(/\\left|\\right/g, '');
  out = out.replace(/\\[,;:!]/g, ' ');
  return out;
}

interface MathTextProps {
  text?: string;
  style?: TextStyle | TextStyle[];
  colors?: AppColors;
  numberOfLines?: number;
}

export function MathText({ text, style, colors, numberOfLines }: MathTextProps) {
  if (!text) return null;

  const hasMath = /(\$\$[\s\S]+?\$\$|(?!<)\$[^$\n]+?\$(?!>))/.test(text);
  if (!hasMath) {
    return (
      <Text style={style} numberOfLines={numberOfLines}>
        {text}
      </Text>
    );
  }

  const parts = text.split(/(\$\$[\s\S]+?\$\$|(?!<)\$[^$\n]+?\$(?!>))/g);
  const hasBlock = parts.some(p => p.startsWith('$$') && p.endsWith('$$') && p.length > 4);
  const mathFont = Platform.OS === 'ios' ? 'Georgia' : 'serif';

  if (!hasBlock) {
    return (
      <Text style={style} numberOfLines={numberOfLines}>
        {parts.map((part, idx) => {
          if (!part) return null;
          if (part.startsWith('$') && part.endsWith('$') && part.length > 2) {
            return (
              <Text
                key={idx}
                style={[
                  styles.inlineMath,
                  {
                    fontFamily: mathFont,
                    color: colors ? colors.primary : undefined,
                  },
                ]}
              >
                {formatLatexExpression(part.slice(1, -1))}
              </Text>
            );
          }
          return <React.Fragment key={idx}>{part}</React.Fragment>;
        })}
      </Text>
    );
  }

  return (
    <View style={styles.blockContainer}>
      {parts.map((part, idx) => {
        if (!part || !part.trim()) return null;
        if (part.startsWith('$$') && part.endsWith('$$') && part.length > 4) {
          return (
            <View
              key={idx}
              style={[
                styles.blockFormula,
                {
                  backgroundColor: colors ? colors.cardAlt : 'rgba(91,79,233,0.08)',
                  borderColor: colors ? colors.border : 'transparent',
                },
              ]}
            >
              <Text
                style={[
                  styles.blockFormulaText,
                  {
                    fontFamily: mathFont,
                    color: colors ? colors.primary : '#5B4FE9',
                  },
                ]}
              >
                {formatLatexExpression(part.slice(2, -2))}
              </Text>
            </View>
          );
        }
        if (part.startsWith('$') && part.endsWith('$') && part.length > 2) {
          return (
            <Text
              key={idx}
              style={[
                style,
                styles.inlineMath,
                {
                  fontFamily: mathFont,
                  color: colors ? colors.primary : undefined,
                },
              ]}
            >
              {formatLatexExpression(part.slice(1, -1))}
            </Text>
          );
        }
        return (
          <Text key={idx} style={style}>
            {part}
          </Text>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  inlineMath: {
    fontWeight: '600',
  },
  blockContainer: {
    gap: 6,
  },
  blockFormula: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  blockFormulaText: {
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
});
