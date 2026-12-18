import { Fragment } from 'react';
import { useInView } from '../../lib/motion';

interface SplitTextProps {
  text: string;
  className?: string;
  /** Extra delay before the first word, in ms. */
  delay?: number;
  /** Words (exact match, punctuation included) to render in the accent style. */
  accent?: string[];
}

/**
 * Word-by-word masked reveal. Lines are split on "\n". Screen readers get the plain sentence.
 * Text is fully visible without JavaScript and under reduced motion.
 */
export function SplitText({ text, className, delay = 0, accent = [] }: SplitTextProps) {
  const [ref, inView] = useInView<HTMLSpanElement>({ threshold: 0.25, rootMargin: '0px 0px -8% 0px' });
  let index = 0;
  const lines = text.split('\n');

  return (
    <span
      ref={ref}
      className={`split${className ? ` ${className}` : ''}`}
      data-in={inView}
      style={{ ['--d0' as string]: `${delay}ms` }}
    >
      <span className="sr-only">{text.replace(/\n/g, ' ')}</span>
      <span aria-hidden="true">
        {lines.map((line, li) => (
          <Fragment key={li}>
            {li > 0 && <br />}
            {line.split(' ').map((word, wi) => {
              const i = index++;
              return (
                <Fragment key={`${li}-${wi}`}>
                  {wi > 0 && ' '}
                  <span className="split-mask">
                    <span className={`split-word${accent.includes(word) ? ' split-word--accent' : ''}`} style={{ ['--i' as string]: i }}>
                      {word}
                    </span>
                  </span>
                </Fragment>
              );
            })}
          </Fragment>
        ))}
      </span>
    </span>
  );
}
