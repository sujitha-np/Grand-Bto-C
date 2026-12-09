import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../hooks/useTheme';
import { fs, sw, sh } from '../../utils/responsive';

export interface InlineSpan {
  text: string;
  bold?: boolean;
  italic?: boolean;
}

export type PolicyBlockType =
  | 'title'
  | 'heading'
  | 'paragraph'
  | 'bullet'
  | 'numbered';

export interface PolicyBlock {
  type: PolicyBlockType;
  spans: InlineSpan[];
  order?: number;
}

export const decodeHtmlEntities = (text: string): string => {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'")
    .replace(/&#39;/gi, "'")
    .replace(/&#039;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&ldquo;/gi, '“')
    .replace(/&rdquo;/gi, '”')
    .replace(/&lsquo;/gi, '‘')
    .replace(/&rsquo;/gi, '’')
    .replace(/&ndash;/gi, '–')
    .replace(/&mdash;/gi, '—')
    .replace(/&hellip;/gi, '…')
    .replace(/&#(\d+);/g, (_, dec) => {
      try {
        return String.fromCharCode(parseInt(dec, 10));
      } catch {
        return _;
      }
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      try {
        return String.fromCharCode(parseInt(hex, 16));
      } catch {
        return _;
      }
    });
};

export const parseInlineSpans = (html: string): InlineSpan[] => {
  const text = html.replace(/<br\s*\/?>/gi, '\n');
  const tokens: InlineSpan[] = [];
  const tagRegex =
    /<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>|<(em|i)\b[^>]*>([\s\S]*?)<\/\3>|<span[^>]*style="[^"]*font-weight:\s*(?:bold|[7-9]00)[^"]*"[^>]*>([\s\S]*?)<\/span>|<[^>]+>|([^<]+)/gi;
  let match: RegExpExecArray | null;

  while ((match = tagRegex.exec(text)) !== null) {
    if (match[1]) {
      const inner = decodeHtmlEntities(match[2].replace(/<[^>]+>/g, ''));
      if (inner) {
        tokens.push({ text: inner, bold: true });
      }
    } else if (match[3]) {
      const inner = decodeHtmlEntities(match[4].replace(/<[^>]+>/g, ''));
      if (inner) {
        tokens.push({ text: inner, italic: true });
      }
    } else if (match[5]) {
      const inner = decodeHtmlEntities(match[5].replace(/<[^>]+>/g, ''));
      if (inner) {
        tokens.push({ text: inner, bold: true });
      }
    } else if (match[6]) {
      const plain = decodeHtmlEntities(match[6]);
      if (plain) {
        tokens.push({ text: plain });
      }
    }
  }

  if (tokens.length === 0) {
    const stripped = decodeHtmlEntities(html.replace(/<[^>]+>/g, '').trim());
    if (stripped) {
      tokens.push({ text: stripped });
    }
  }

  return tokens;
};

export const parsePolicyContent = (
  htmlOrText?: string | null,
): PolicyBlock[] => {
  if (!htmlOrText || typeof htmlOrText !== 'string') return [];
  const trimmed = htmlOrText.trim();
  if (!trimmed) return [];

  const isHtml = /<[a-z][\s\S]*>/i.test(trimmed);

  if (isHtml) {
    const blocks: PolicyBlock[] = [];
    const clean = trimmed.replace(/<\/?div\b[^>]*>/gi, '');
    const blockRegex = /<(h[1-6]|ul|ol|p|li)\b[^>]*>([\s\S]*?)<\/\1>/gi;
    let match: RegExpExecArray | null;

    while ((match = blockRegex.exec(clean)) !== null) {
      const tag = match[1].toLowerCase();
      const inner = match[2].trim();
      if (!inner) continue;

      if (tag.startsWith('h')) {
        const level = parseInt(tag[1], 10);
        const spans = parseInlineSpans(inner);
        if (spans.length) {
          blocks.push({
            type: level === 1 && blocks.length === 0 ? 'title' : 'heading',
            spans,
          });
        }
      } else if (tag === 'ul' || tag === 'ol') {
        const liRegex = /<li\b[^>]*>([\s\S]*?)<\/li>/gi;
        let liMatch: RegExpExecArray | null;
        let order = 1;
        while ((liMatch = liRegex.exec(inner)) !== null) {
          const spans = parseInlineSpans(liMatch[1].trim());
          if (spans.length) {
            blocks.push({
              type: tag === 'ul' ? 'bullet' : 'numbered',
              spans,
              order: order++,
            });
          }
        }
      } else if (tag === 'li') {
        const spans = parseInlineSpans(inner);
        if (spans.length) {
          blocks.push({
            type: 'bullet',
            spans,
          });
        }
      } else if (tag === 'p') {
        const spans = parseInlineSpans(inner);
        if (!spans.length) continue;

        const stripped = spans
          .map(s => s.text)
          .join('')
          .trim();
        const isAllBold =
          spans.length > 0 &&
          spans.every(s => Boolean(s.bold) || !s.text.trim());

        if (isAllBold && stripped.length < 150) {
          blocks.push({
            type: blocks.length === 0 ? 'title' : 'heading',
            spans,
          });
        } else {
          blocks.push({
            type: 'paragraph',
            spans,
          });
        }
      }
    }
    return blocks;
  }

  // Plain text fallback (handles Markdown headings, bullet points, numbered items)
  const lines = trimmed
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);
  const blocks: PolicyBlock[] = [];

  for (const line of lines) {
    if (/^#\s+/.test(line)) {
      blocks.push({
        type: 'title',
        spans: [{ text: decodeHtmlEntities(line.replace(/^#\s+/, '')) }],
      });
    } else if (/^#{2,6}\s+/.test(line)) {
      blocks.push({
        type: 'heading',
        spans: [{ text: decodeHtmlEntities(line.replace(/^#{2,6}\s+/, '')) }],
      });
    } else if (/^[*•–+-]\s+/.test(line)) {
      blocks.push({
        type: 'bullet',
        spans: [
          { text: decodeHtmlEntities(line.replace(/^[*•–+-]\s+/, '')) },
        ],
      });
    } else if (/^(\d+)[.)]\s+(.*)/.test(line)) {
      const match = line.match(/^(\d+)[.)]\s+(.*)/);
      const num = parseInt(match?.[1] || '1', 10);
      const rest = (match?.[2] || '').trim();
      if (rest.length < 60 && !rest.endsWith('.')) {
        blocks.push({
          type: 'heading',
          spans: [{ text: decodeHtmlEntities(line) }],
        });
      } else {
        blocks.push({
          type: 'numbered',
          spans: [{ text: decodeHtmlEntities(rest) }],
          order: num,
        });
      }
    } else {
      blocks.push({
        type: 'paragraph',
        spans: [{ text: decodeHtmlEntities(line) }],
      });
    }
  }

  return blocks;
};

interface PolicyContentProps {
  content?: string | null;
  isArabic?: boolean;
}

export default function PolicyContent({
  content,
  isArabic = false,
}: PolicyContentProps) {
  const colors = useTheme();
  const styles = useMemo(
    () => createStyles(colors, isArabic),
    [colors, isArabic],
  );

  const blocks = useMemo(() => parsePolicyContent(content), [content]);

  if (!blocks.length) {
    return null;
  }

  const renderSpans = (spans: InlineSpan[], blockType: PolicyBlockType) => {
    return spans.map((span, index) => {
      const isBold = span.bold;
      const isItalic = span.italic;

      return (
        <Text
          key={index}
          style={[
            isBold &&
              (blockType === 'title' || blockType === 'heading'
                ? styles.boldTextHeading
                : styles.boldTextBody),
            isItalic && styles.italicText,
          ]}
        >
          {span.text}
        </Text>
      );
    });
  };

  return (
    <View style={styles.container}>
      {blocks.map((block, index) => {
        if (block.type === 'title') {
          return (
            <Text key={index} style={styles.title}>
              {renderSpans(block.spans, 'title')}
            </Text>
          );
        }

        if (block.type === 'heading') {
          return (
            <Text key={index} style={styles.heading}>
              {renderSpans(block.spans, 'heading')}
            </Text>
          );
        }

        if (block.type === 'bullet') {
          return (
            <View
              key={index}
              style={[styles.bulletRow, isArabic && styles.bulletRowRTL]}
            >
              <View
                style={[
                  styles.bulletDotWrapper,
                  isArabic && styles.bulletDotWrapperRTL,
                ]}
              >
                <View style={styles.bulletDot} />
              </View>
              <Text style={styles.bulletText}>
                {renderSpans(block.spans, 'bullet')}
              </Text>
            </View>
          );
        }

        if (block.type === 'numbered') {
          return (
            <View
              key={index}
              style={[styles.bulletRow, isArabic && styles.bulletRowRTL]}
            >
              <Text
                style={[
                  styles.numberSymbol,
                  isArabic && styles.numberSymbolRTL,
                ]}
              >
                {block.order !== undefined ? `${block.order}.` : '•'}
              </Text>
              <Text style={styles.bulletText}>
                {renderSpans(block.spans, 'numbered')}
              </Text>
            </View>
          );
        }

        return (
          <Text key={index} style={styles.paragraph}>
            {renderSpans(block.spans, 'paragraph')}
          </Text>
        );
      })}
    </View>
  );
}

const createStyles = (colors: any, isArabic: boolean) =>
  StyleSheet.create({
    container: {
      width: '100%',
    },
    title: {
      fontSize: fs(18),
      fontFamily: colors.fontBold || 'Manrope-Bold',
      color: colors.text,
      lineHeight: fs(26),
      marginTop: sh(2),
      marginBottom: sh(12),
      textAlign: isArabic ? 'right' : 'left',
      writingDirection: isArabic ? 'rtl' : 'ltr',
    },
    heading: {
      fontSize: fs(15),
      fontFamily: colors.fontBold || 'Manrope-Bold',
      color: colors.text,
      lineHeight: fs(22),
      marginTop: sh(18),
      marginBottom: sh(8),
      textAlign: isArabic ? 'right' : 'left',
      writingDirection: isArabic ? 'rtl' : 'ltr',
    },
    paragraph: {
      fontSize: fs(13.5),
      fontFamily: colors.fontRegular || 'Manrope-Regular',
      color: colors.textSecondary || colors.text,
      lineHeight: fs(22),
      marginBottom: sh(10),
      textAlign: isArabic ? 'right' : 'left',
      writingDirection: isArabic ? 'rtl' : 'ltr',
    },
    bulletRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      marginBottom: sh(8),
      paddingLeft: sw(4),
      paddingRight: sw(8),
    },
    bulletRowRTL: {
      flexDirection: 'row-reverse',
      paddingLeft: sw(8),
      paddingRight: sw(4),
    },
    bulletDotWrapper: {
      width: sw(14),
      height: fs(21),
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: sw(8),
    },
    bulletDotWrapperRTL: {
      marginRight: 0,
      marginLeft: sw(8),
    },
    bulletDot: {
      width: sw(5),
      height: sw(5),
      borderRadius: sw(2.5),
      backgroundColor: colors.primary,
    },
    numberSymbol: {
      fontSize: fs(13.5),
      fontFamily: colors.fontSemiBold || 'Manrope-SemiBold',
      color: colors.primary,
      lineHeight: fs(21),
      minWidth: sw(20),
      marginRight: sw(8),
      textAlign: 'left',
    },
    numberSymbolRTL: {
      marginRight: 0,
      marginLeft: sw(8),
      textAlign: 'right',
    },
    bulletText: {
      flex: 1,
      fontSize: fs(13.5),
      fontFamily: colors.fontRegular || 'Manrope-Regular',
      color: colors.textSecondary || colors.text,
      lineHeight: fs(21),
      textAlign: isArabic ? 'right' : 'left',
      writingDirection: isArabic ? 'rtl' : 'ltr',
    },
    boldTextHeading: {
      fontFamily: colors.fontBold || 'Manrope-Bold',
      color: colors.text,
    },
    boldTextBody: {
      fontFamily: colors.fontBold || 'Manrope-Bold',
      color: colors.text,
    },
    italicText: {
      fontStyle: 'italic',
    },
  });
