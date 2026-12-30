import type { Breakpoint } from '../hooks/useBreakpoint';

interface Props {
  bp: Breakpoint;
}

export default function WelcomeBanner({ bp }: Props) {
  const showDecoration = bp !== 'xs';
  return (
    <section className="welcome-banner" aria-label="Bienvenida">
      <div className="banner-content">
        <p className="banner-overline">BIENVENIDO A OPENRED</p>
        <h2 className="banner-title">
          <span className="banner-title-line">Menos ruido.</span>
          <span className="banner-title-line">Más conversación.</span>
        </h2>
        <p className="banner-sub">Un lugar para compartir lo que piensas y escuchar a los demás.</p>
      </div>

      {showDecoration && (
        <div className="banner-decor" aria-hidden="true">
          <svg className="banner-orbits" viewBox="0 0 420 260" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMaxYMid meet">
            <g transform="translate(250 130) rotate(-18)">
              {[
                { rx: 52, ry: 24 }, { rx: 74, ry: 34 }, { rx: 98, ry: 45 }, { rx: 122, ry: 56 },
                { rx: 148, ry: 68 }, { rx: 174, ry: 80 }, { rx: 202, ry: 93 }, { rx: 232, ry: 107 },
                { rx: 264, ry: 121 }, { rx: 298, ry: 136 }, { rx: 334, ry: 152 }, { rx: 372, ry: 169 },
                { rx: 412, ry: 187 }, { rx: 454, ry: 206 }, { rx: 498, ry: 226 }
              ].map((e, i) => (
                <ellipse key={i} cx="0" cy="0" rx={e.rx} ry={e.ry}
                  fill="none" stroke="rgba(244,248,255,0.22)" strokeWidth="1" />
              ))}
              {/* two dots */}
              <circle cx="122" cy="-56" r="4.5" fill="#B4DCFF" opacity="0.9" />
              <circle cx="-174" cy="52" r="3.5" fill="#F4F8FF" opacity="0.75" />
              {/* two plus signs */}
              <g transform="translate(170 -20)" fill="none" stroke="#D1E1FA" strokeWidth="1.4" strokeLinecap="round" opacity="0.9">
                <line x1="-6" y1="0" x2="6" y2="0" />
                <line x1="0" y1="-6" x2="0" y2="6" />
              </g>
              <g transform="translate(-70 90)" fill="none" stroke="#B4DCFF" strokeWidth="1.4" strokeLinecap="round" opacity="0.8">
                <line x1="-5" y1="0" x2="5" y2="0" />
                <line x1="0" y1="-5" x2="0" y2="5" />
              </g>
            </g>
          </svg>
        </div>
      )}
    </section>
  );
}
