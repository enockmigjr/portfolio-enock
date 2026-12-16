import type { CSSProperties } from 'react';

export function Asterisk({ className = '' }: { className?: string }) {
  return (
    <svg className={`asterisk ${className}`.trim()} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <path
        d="M50 4c4 0 7 3 7 7v25l18-18c3-3 7-3 10 0s3 7 0 10L67 46h25c4 0 7 3 7 7s-3 7-7 7H67l18 18c3 3 3 7 0 10s-7 3-10 0L57 70v23c0 4-3 7-7 7s-7-3-7-7V70L25 88c-3 3-7 3-10 0s-3-7 0-10l18-18H8c-4 0-7-3-7-7s3-7 7-7h25L15 28c-3-3-3-7 0-10s7-3 10 0l18 18V11c0-4 3-7 7-7z"
        fill="currentColor"
      />
    </svg>
  );
}

interface MarqueeProps {
  items: string[];
  reverse?: boolean;
  duration?: number;
  className?: string;
  separator?: 'star' | 'dot';
}

export function Marquee({ items, reverse = false, duration = 32, className = '', separator = 'star' }: MarqueeProps) {
  const row = (key: string) => (
    <div className="marquee__row" key={key}>
      {items.map((item, index) => (
        <span className="marquee__item" key={`${key}-${index}`}>
          <span>{item}</span>
          {separator === 'star' ? <Asterisk className="marquee__sep" /> : <span className="marquee__dot" aria-hidden="true" />}
        </span>
      ))}
    </div>
  );

  return (
    <div className={`marquee ${reverse ? 'marquee--reverse' : ''} ${className}`.trim()} style={{ '--marquee-duration': `${duration}s` } as CSSProperties}>
      <p className="sr-only">{items.join(' · ')}</p>
      <div className="marquee__belt" aria-hidden="true">
        <div className="marquee__track">
          {row('a')}
          {row('b')}
          {row('c')}
        </div>
      </div>
    </div>
  );
}